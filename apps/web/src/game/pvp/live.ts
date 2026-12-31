/* ---------- Live races: up to four real players on the road at the same time ----------
   Realtime Database, block "hillRide" in the shared gopinath-apps project (rules: firebase/pvp/live.block.json).
     rooms/<code>  the room: host, world, players in slots s0–s3, `go` (the start, server time), live poses,
                   finishes, the winner and the code of the rematch room
     open/<code>   public rooms waiting for somebody (quick match)
     rank/<uid>    points: 25 for a win, 5 for a race driven
   Every phone runs its own physics and sends its pose eight times a second; the others draw it a moment
   later. All times are server time since `go`, so a slow phone gains nothing. If the server doesn't have the
   rules yet, or there is no internet, `available()` is false and the Race tab doesn't offer live races. */
import type { DataSnapshot, Database, OnDisconnect } from 'firebase/database';
import { connect, connectDb } from './net';
import { pvpStore } from './race';
import { RACE_M } from './ghost';
import { PX_PER_METRE } from '@shared/constants/game';

type RT = typeof import('firebase/database');
export type Slot = 's0' | 's1' | 's2' | 's3';
export const SLOTS: Slot[] = ['s0', 's1', 's2', 's3'];
/** Your own colour is always the first one. */
export const SLOT_COLOR: Record<Slot, string> = { s0: '#f6b51e', s1: '#38b6ff', s2: '#ff6fae', s3: '#7ed957' };
export interface LivePlayer { s: Slot; uid: string; name: string; veh: string; pw: number; off: boolean }
export interface Fin { d: number; t: number }
export interface LivePose { t: number; x: number; y: number; a: number; in: number }
export interface LiveState {
  phase: 'idle' | 'busy' | 'lobby' | 'race';
  code: string; world: string; host: boolean; auto: boolean; me: Slot; players: LivePlayer[];
  go: number | null; fin: Partial<Record<Slot, Fin>>; win: Slot | null; next: string | null;
  /** points after this race was counted */
  points: { pts: number; plus: number } | null;
  error: 'not-found' | 'full' | 'offline' | 'closed' | null;
}
const IDLE: LiveState = { phase: 'idle', code: '', world: '', host: false, auto: false, me: 's0', players: [], go: null, fin: {}, win: null, next: null, points: null, error: null };
export const WIN_PTS = 25, RACE_PTS = 5;
export const POSE_HZ = 8;
/** Rivals are drawn this far in the past, so there is always a newer pose to glide towards. */
export const DELAY_MS = 220;

// ---------------------------------------------------------------- pure parts (unit tested)
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const roomCode = (rnd: () => number = Math.random) => Array.from({ length: 5 }, () => ALPHABET[Math.floor(rnd() * ALPHABET.length)]).join('');
/** A typed code or a pasted link, or null. */
export function parseRoom(text: string): string | null {
  const m = /(?:[?&]room=)?\b([A-HJ-NP-Z2-9]{5})\s*$/.exec(text.trim().toUpperCase().replace('ROOM=', 'room='));
  return m ? m[1] : null;
}
export const encodePose = (p: LivePose) => [p.t, p.x, p.y].map(Math.round).join(' ') + ` ${p.a.toFixed(3)} ${p.in}`;
export function decodePose(s: unknown): LivePose | null {
  if (typeof s !== 'string') return null;
  const n = s.split(' ').map(Number);
  if (n.length !== 5 || !n.every(Number.isFinite) || Math.abs(n[1]) > 1e6 || Math.abs(n[2]) > 1e5) return null;
  return { t: n[0], x: n[1], y: n[2], a: n[3], in: n[4] };
}
/** The pose at time t from the poses received so far (glides between two; holds the last one). */
export function poseBetween(buf: LivePose[], t: number): LivePose | null {
  if (!buf.length) return null;
  let i = buf.length - 1;
  while (i > 0 && buf[i].t > t) i--;
  const a = buf[i], b = buf[i + 1];
  if (!b || t <= a.t) return a;
  const k = Math.min(1, (t - a.t) / Math.max(1, b.t - a.t));
  return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: a.a + (b.a - a.a) * k, in: a.in };
}
export const beats = (a: Fin, b: Fin) => a.d > b.d || (a.d === b.d && a.t <= b.t);
/** Final or running order: the winner, then finished runs by result, then those still driving by distance. */
export function standings(st: Pick<LiveState, 'players' | 'fin' | 'win'>, metres: (s: Slot) => number): { p: LivePlayer; fin: Fin | null; d: number }[] {
  return st.players.map((p) => ({ p, fin: st.fin[p.s] ?? null, d: st.fin[p.s]?.d ?? Math.min(RACE_M, Math.floor(metres(p.s))) })).sort((a, b) => {
    if (a.p.s === st.win) return -1;
    if (b.p.s === st.win) return 1;
    if (a.fin && b.fin) return beats(a.fin, b.fin) ? -1 : 1;
    return b.d - a.d || (a.fin ? -1 : 1);
  });
}
/** Has this finished run won, whatever the others still do? */
export function hasWon(me: Slot, st: Pick<LiveState, 'players' | 'fin' | 'win'>): boolean {
  const f = st.fin[me];
  if (!f || st.win) return st.win === me;
  return st.players.every((p) => p.s === me || (st.fin[p.s] ? beats(f, st.fin[p.s]!) : f.d >= RACE_M || p.off));
}

// ---------------------------------------------------------------- store
let state: LiveState = IDLE;
const subs = new Set<() => void>();
const set = (p: Partial<LiveState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const live = { get: () => state, subscribe: (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; } };

let offset = 0;
export const serverNow = () => Date.now() + offset;
const bufs: Partial<Record<Slot, LivePose[]>> = {};
const far: Partial<Record<Slot, number>> = {};
export const rivalPose = (s: Slot, t: number) => poseBetween(bufs[s] ?? [], t);
export const metresOf = (s: Slot) => far[s] ?? 0;
export const setMyMetres = (m: number) => { far[state.me] = m; };

// ---------------------------------------------------------------- connection
interface C { D: RT; db: Database; uid: string }
let cp: Promise<C> | null = null;
async function conn(): Promise<C> {
  cp ??= (async () => {
    const [{ uid }, { D, db }] = await Promise.all([connect(), connectDb()]);
    D.onValue(D.ref(db, '.info/serverTimeOffset'), (s) => { offset = Number(s.val()) || 0; });
    return { D, db, uid };
  })().catch((e) => { cp = null; throw e; });
  return cp;
}
const limit = <T,>(p: Promise<T>, ms = 9000) => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error('offline')), ms))]);

/** Can this device play live races now? */
export async function available(): Promise<boolean> {
  try { const { D, db } = await limit(conn()); await limit(D.get(D.query(D.ref(db, 'hillRide/open'), D.orderByChild('at'), D.limitToLast(1)))); return true; } catch { return false; }
}

// ---------------------------------------------------------------- a room
let stops: (() => void)[] = [];
let disc: OnDisconnect[] = [];
let goTimer = 0, seek = 0, wantStart = false, counted = '';
export interface Ride { veh: string; pw: number }
let ride: Ride = { veh: 'starter-jeep', pw: 100 };
let seekWorld = '';
const at = (c: C, path: string) => c.D.ref(c.db, `hillRide/${path}`);
const mine = (uid: string) => ({ uid, name: pvpStore.get().nick, veh: ride.veh, pw: Math.min(99999, Math.round(ride.pw)) });

function drop(): void {
  stops.forEach((f) => f()); stops = [];
  clearTimeout(goTimer); goTimer = 0; clearInterval(seek); seek = 0; wantStart = false;
  for (const s of SLOTS) { delete bufs[s]; delete far[s]; }
}

/** Leave whatever room this is. Before the start your place is given up (the host closes the room). */
export async function leave(): Promise<void> {
  const s = state;
  drop(); set({ ...IDLE });
  if (!s.code) return;
  try {
    const c = await conn();
    disc.forEach((d) => void d.cancel()); disc = [];
    if (s.go) await c.D.set(at(c, `rooms/${s.code}/p/${s.me}/off`), true);
    else if (s.host) { await c.D.remove(at(c, `open/${s.code}`)).catch(() => undefined); await c.D.remove(at(c, `rooms/${s.code}`)); }
    else await c.D.remove(at(c, `rooms/${s.code}/p/${s.me}`));
  } catch { /* gone already */ }
}

async function enter(c: C, code: string, me: Slot, host: boolean): Promise<void> {
  drop();
  set({ ...IDLE, phase: 'lobby', code, host, me });
  // closing the app: the host closes a waiting room, a guest gives up the place
  disc = host ? [c.D.onDisconnect(at(c, `open/${code}`)), c.D.onDisconnect(at(c, `rooms/${code}`))] : [c.D.onDisconnect(at(c, `rooms/${code}/p/${me}`))];
  disc.forEach((d) => void d.remove());
  let seen = false;
  const room = at(c, `rooms/${code}`);
  const on = (path: string, fn: (s: DataSnapshot) => void) => stops.push(c.D.onValue(c.D.child(room, path), fn, () => undefined));
  on('host', (s) => { if (s.exists()) seen = true; else if (seen && !state.go) { drop(); disc = []; set({ ...IDLE, error: 'closed' }); } });
  on('w', (s) => { if (s.exists()) set({ world: String(s.val()) }); });
  on('auto', (s) => set({ auto: s.val() === true }));
  on('p', (s) => {
    const v = (s.val() ?? {}) as Record<string, Omit<LivePlayer, 's'>>;
    set({ players: SLOTS.filter((k) => v[k]).map((k) => ({ s: k, uid: v[k].uid, name: String(v[k].name), veh: String(v[k].veh), pw: Number(v[k].pw), off: v[k].off === true })) });
    autoStart(); claim();
  });
  on('go', (s) => {
    if (!s.exists() || state.go) return;
    clearInterval(seek); seek = 0;
    // from now on leaving means "out of the race", not "never here"
    disc.forEach((d) => void d.cancel());
    const d = c.D.onDisconnect(at(c, `rooms/${code}/p/${me}/off`)); void d.set(true); disc = [d];
    set({ go: Number(s.val()), phase: 'race' });
  });
  on('fin', (s) => { set({ fin: (s.val() ?? {}) as LiveState['fin'] }); for (const k of SLOTS) { const f = state.fin[k]; if (f) far[k] = f.d; } claim(); void count(); });
  on('win', (s) => { if (s.exists()) { set({ win: s.val() as Slot }); void count(); } });
  on('next', (s) => { if (s.exists()) set({ next: String(s.val()) }); });
  for (const k of SLOTS) if (k !== me) on(`live/${k}`, (s) => {
    const p = decodePose(s.val()); if (!p) return;
    const b = (bufs[k] ??= []);
    if (b.length && p.t <= b[b.length - 1].t) return;
    b.push(p); if (b.length > 24) b.shift();
    far[k] = Math.max(far[k] ?? 0, Math.min(RACE_M, p.x / PX_PER_METRE));
  });
}

/** The host starts a public or rematch room by itself: at once when full, else shortly after the second player. */
function autoStart(): void {
  if (!state.host || state.go || !(state.auto || wantStart)) return;
  const n = state.players.length;
  if (n < 2) { clearTimeout(goTimer); goTimer = 0; return; }
  if (n >= 4 || !goTimer) { clearTimeout(goTimer); goTimer = window.setTimeout(() => void start(), n >= 4 ? 300 : 2500); }
}

export async function start(): Promise<void> {
  if (!state.host || state.go || state.players.length < 2) return;
  const code = state.code;
  try {
    const c = await conn();
    await c.D.set(at(c, `rooms/${code}/go`), Math.round(serverNow() + 4500));
    await c.D.remove(at(c, `open/${code}`)).catch(() => undefined);
  } catch { goTimer = 0; }
}

async function create(c: C, world: string, o: { auto?: boolean; open?: boolean; code?: string } = {}): Promise<string> {
  const code = o.code ?? roomCode();
  await limit(c.D.set(at(c, `rooms/${code}`), { host: c.uid, w: world, made: c.D.serverTimestamp(), auto: !!o.auto, p: { s0: mine(c.uid) } }));
  if (o.open) await limit(c.D.set(at(c, `open/${code}`), { w: world, at: c.D.serverTimestamp(), by: c.uid }));
  keepRooms({ ...myRooms(), [code]: serverNow() });
  await enter(c, code, 's0', true);
  return code;
}

async function take(c: C, code: string): Promise<'ok' | 'not-found' | 'full'> {
  const snap = await limit(c.D.get(at(c, `rooms/${code}`)));
  if (!snap.exists() || snap.child('go').exists()) return 'not-found';
  if (snap.child('host').val() === c.uid) return 'not-found';
  for (const s of SLOTS) {
    if (snap.child(`p/${s}`).exists()) continue;
    try { await limit(c.D.set(at(c, `rooms/${code}/p/${s}`), mine(c.uid))); } catch { continue; } // somebody was faster
    await enter(c, code, s, false);
    return 'ok';
  }
  return 'full';
}

const fail = (e: unknown) => { void e; drop(); set({ ...IDLE, error: 'offline' }); };

/** A private room for friends: share the code, press Start. */
export async function createRoom(world: string, r: Ride): Promise<void> {
  ride = r; set({ ...IDLE, phase: 'busy' });
  try { const c = await limit(conn()); await create(c, world); void sweep(c); } catch (e) { fail(e); }
}
export async function joinRoom(code: string, r: Ride): Promise<void> {
  if (state.code) await leave();
  ride = r; set({ ...IDLE, phase: 'busy' });
  try { const res = await take(await limit(conn()), code); if (res !== 'ok') set({ ...IDLE, error: res }); } catch (e) { fail(e); }
}

/** Race whoever is waiting, on their road; nobody there: wait in a public room on yours. */
export async function quickMatch(world: string, r: Ride): Promise<void> {
  ride = r; seekWorld = world; set({ ...IDLE, phase: 'busy' });
  try {
    const c = await limit(conn());
    if (await joinOpen(c)) return;
    await create(c, world, { auto: true, open: true });
    void sweep(c);
    // two people who started waiting at the same moment find each other: the later code gives way
    seek = window.setInterval(() => void (async () => {
      const s = state;
      if (!s.host || s.phase !== 'lobby') return;
      await c.D.set(at(c, `open/${s.code}/at`), c.D.serverTimestamp()).catch(() => undefined);
      if (s.players.length > 1) return;
      const other = (await openRooms(c)).find((o) => o.code < s.code);
      if (!other || state.code !== s.code || state.players.length > 1) return;
      await leave(); set({ ...IDLE, phase: 'busy' });
      if ((await take(c, other.code).catch(() => 'full')) !== 'ok') await quickMatch(seekWorld, ride);
    })().catch(() => undefined), 4000);
  } catch (e) { fail(e); }
}
async function openRooms(c: C): Promise<{ code: string; w: string }[]> {
  const s = await limit(c.D.get(c.D.query(at(c, 'open'), c.D.orderByChild('at'), c.D.limitToLast(20))));
  const out: { code: string; w: string }[] = [];
  s.forEach((x) => { const v = x.val() as { w: string; at: number; by: string }; if (v.by !== c.uid && serverNow() - v.at < 15000) out.push({ code: x.key!, w: v.w }); });
  return out;
}
async function joinOpen(c: C): Promise<boolean> {
  const l = await openRooms(c);
  l.sort((a, b) => Number(b.w === seekWorld) - Number(a.w === seekWorld));
  for (const o of l.slice(0, 6)) if ((await take(c, o.code).catch(() => 'full')) === 'ok') return true;
  return false;
}
/** Rooms can't be listed, so each device tidies up the ones it opened, once they are over an hour old. */
const MINE = 'hill-ride-rooms';
const myRooms = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(MINE) ?? '{}') as Record<string, number>; } catch { return {}; } };
const keepRooms = (r: Record<string, number>) => { try { localStorage.setItem(MINE, JSON.stringify(r)); } catch { /* private mode */ } };
async function sweep(c: C): Promise<void> {
  const r = myRooms();
  for (const [code, made] of Object.entries(r)) {
    if (serverNow() - made < 3_660_000) continue;
    await c.D.remove(at(c, `rooms/${code}`)).catch(() => undefined);
    delete r[code];
  }
  keepRooms(r);
}

// ---------------------------------------------------------------- the race
/** Called by the scene; sends at most POSE_HZ poses a second. */
let lastSent = 0;
export function sendPose(p: LivePose): void {
  if (state.phase !== 'race' || state.fin[state.me] || (p.t >= lastSent && p.t - lastSent < 1000 / POSE_HZ)) return;
  lastSent = p.t;
  const { code, me } = state;
  void conn().then((c) => c.D.set(at(c, `rooms/${code}/live/${me}`), encodePose(p))).catch(() => undefined);
}
export async function finishRace(metres: number, ms: number): Promise<void> {
  if (state.phase !== 'race' || state.fin[state.me]) return;
  const { code, me } = state, f = { d: Math.max(0, Math.min(RACE_M, Math.floor(metres))), t: Math.max(100, Math.min(900000, Math.round(ms))) };
  far[me] = f.d;
  try { const c = await conn(); await c.D.set(at(c, `rooms/${code}/fin/${me}`), f); } catch { /* counted as left */ }
}
let claiming = '';
function claim(): void {
  if (state.phase !== 'race' || state.win || !hasWon(state.me, state) || claiming === state.code) return;
  const { code, me } = state; claiming = code;
  void conn().then((c) => c.D.set(at(c, `rooms/${code}/win`), me)).catch(() => { claiming = ''; });
}
/** Add this race to the points ranking, once it has a winner. */
async function count(): Promise<void> {
  const { code, me, win, fin } = state;
  if (state.phase !== 'race' || !win || !fin[me] || counted === code) return;
  counted = code;
  try {
    const c = await conn(), r = at(c, `rank/${c.uid}`), o = ((await c.D.get(r)).val() ?? { pts: 0, n: 0, wins: 0 }) as { pts: number; n: number; wins: number };
    const plus = win === me ? WIN_PTS : RACE_PTS;
    await c.D.set(r, { name: pvpStore.get().nick, pts: o.pts + plus, n: o.n + 1, wins: o.wins + (win === me ? 1 : 0), last: code, s: me, at: c.D.serverTimestamp() });
    if (state.code === code) set({ points: { pts: o.pts + plus, plus } });
  } catch { /* the race still happened */ }
}

/** Same people, same road, again: the first to ask opens the room, the others join it. */
export async function rematch(): Promise<void> {
  const { code, next, world } = state;
  if (!code) return;
  try {
    const c = await limit(conn());
    if (next) { await leave(); set({ ...IDLE, phase: 'busy' }); if ((await take(c, next)) !== 'ok') set({ ...IDLE, error: 'closed' }); return; }
    const mineCode = roomCode();
    const res = await c.D.runTransaction(at(c, `rooms/${code}/next`), (v) => (v === null ? mineCode : undefined));
    const agreed = String(res.snapshot.val());
    await leave(); set({ ...IDLE, phase: 'busy' });
    if (agreed === mineCode) await create(c, world, { auto: true, code: mineCode });
    else for (let i = 0; i < 6; i++) { if ((await take(c, agreed)) === 'ok') return; await new Promise((r) => setTimeout(r, 500)); }
  } catch (e) { fail(e); }
}

// ---------------------------------------------------------------- ranking
export async function topLive(): Promise<{ uid: string; name: string; pts: number; wins: number; mine: boolean }[]> {
  const { D, db, uid } = await limit(conn());
  const s = await limit(D.get(D.query(D.ref(db, 'hillRide/rank'), D.orderByChild('pts'), D.limitToLast(50))));
  const out: { uid: string; name: string; pts: number; wins: number; mine: boolean }[] = [];
  s.forEach((x) => { const v = x.val(); out.push({ uid: x.key!, name: String(v.name), pts: Number(v.pts), wins: Number(v.wins), mine: x.key === uid }); });
  return out.reverse();
}

export const roomLink = (code: string) => `${location.origin}${location.pathname}?room=${code}`;
let pendingRoom: string | null = null;
/** A friend's room link, waiting for the Race tab. */
export const pendingJoin = { set: (c: string | null) => { pendingRoom = c; }, take: () => { const c = pendingRoom; pendingRoom = null; return c; }, peek: () => pendingRoom };
