/* ---------- Online races and teams: Firestore in the shared gopinath-apps project ----------
   The game signs in anonymously (its own Firebase app instance, "hill-ride-pvp"; the same project
   and public web config as the Baniantree SDK) and keeps everything in hr_* collections. The rules
   that guard them are firebase/pvp/hr.rules. Everything here is optional: offline or blocked, the
   Race tab says so and the rest of the game doesn't notice.
   Local testing: VITE_PVP_EMULATOR=127.0.0.1 (honoured on localhost only) talks to the Emulator Suite
   from firebase.pvp.json (auth 9477, Firestore 8477) under the demo project demo-hill-ride. */
import type { Firestore, DocumentReference, Transaction } from 'firebase/firestore';
import { decodeGhost, encodeGhost, raceScore, summarize, trimToFinish, type Ghost, RACE_M } from './ghost';
import { applyRace, eloDelta, racePoints, START_RATING, weekIndex, insertBest3, sum, type RatingDoc } from './rating';
import { joinCode, nameKey, teamId } from './names';
import type { Candidate } from './match';

type FS = typeof import('firebase/firestore');
interface Conn { F: FS; db: Firestore; uid: string }

const env = import.meta.env;
const LOCAL = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const EMU = LOCAL && typeof env.VITE_PVP_EMULATOR === 'string' && /^[a-z0-9.-]{1,64}$/i.test(env.VITE_PVP_EMULATOR) ? env.VITE_PVP_EMULATOR : null;
/** Public web config of gopinath-apps (same as games.baniantreee.com/sdk/baniantree.js). Not a secret. */
const CONFIG = {
  apiKey: 'AIzaSyAAfa2HyBS5G2Jduael4xCK-Dx2QNncWms',
  authDomain: 'gopinath-apps.firebaseapp.com',
  projectId: 'gopinath-apps',
  storageBucket: 'gopinath-apps.firebasestorage.app',
  messagingSenderId: '649205795156',
  appId: '1:649205795156:web:4c862128a89af5e98ae0c1',
};
export const usingEmulator = !!EMU;
/** Set VITE_PVP_OFF=true to build without online races. */
export const pvpEnabled = env.VITE_PVP_OFF !== 'true';

let conn: Promise<Conn> | null = null;
function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('offline')), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

export function connect(): Promise<Conn> {
  if (!pvpEnabled) return Promise.reject(new Error('off'));
  conn ??= withTimeout((async () => {
    const [{ initializeApp, getApps }, A, F] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
    const cfg = EMU ? { ...CONFIG, projectId: 'demo-hill-ride', apiKey: 'demo-key' } : CONFIG;
    const app = getApps().find((a) => a.name === 'hill-ride-pvp') ?? initializeApp(cfg, 'hill-ride-pvp');
    const auth = A.getAuth(app);
    const db = F.getFirestore(app);
    if (EMU && !auth.emulatorConfig) {
      A.connectAuthEmulator(auth, `http://${EMU}:${env.VITE_PVP_AUTH_PORT || 9477}`, { disableWarnings: true });
      F.connectFirestoreEmulator(db, EMU, Number(env.VITE_PVP_FS_PORT || 8477));
    }
    await auth.authStateReady();
    const user = auth.currentUser ?? (await A.signInAnonymously(auth)).user;
    return { F, db, uid: user.uid };
  })(), 12000).catch((e) => { conn = null; throw e; });
  return conn;
}

/** The Realtime Database (live races), signed in as the same anonymous player. */
export async function connectDb(): Promise<{ D: typeof import('firebase/database'); db: import('firebase/database').Database }> {
  await connect();
  const [{ getApp }, D] = await Promise.all([import('firebase/app'), import('firebase/database')]);
  const db = D.getDatabase(getApp('hill-ride-pvp'), EMU ? `http://${EMU}:${env.VITE_PVP_DB_PORT || 9478}?ns=demo-hill-ride-default-rtdb` : 'https://gopinath-apps-default-rtdb.asia-southeast1.firebasedatabase.app');
  return { D, db };
}

export const track = (world: string) => `w-${world}`;
const raceId = (uid: string, trk: string, opp: string, ver: number) => `${uid}~${trk}~${opp}~${ver}`;

// ---------------------------------------------------------------- ratings
export interface Rating extends RatingDoc { at: number | null }
const toRating = (d: Record<string, unknown> | undefined): Rating | null => d ? {
  r: Number(d.r), games: Number(d.games), wins: Number(d.wins), day: Number(d.day), dayN: Number(d.dayN),
  last: (d.last as string) ?? null, name: String(d.name), at: (d.at as { toMillis?: () => number })?.toMillis?.() ?? null,
} : null;

export async function myUid(): Promise<string> { return (await connect()).uid; }

export async function getRating(uid?: string): Promise<Rating | null> {
  const { F, db, uid: me } = await connect();
  return toRating((await F.getDoc(F.doc(db, 'hr_ratings', uid ?? me))).data());
}

/** The 50 best-rated racers who have raced at least once. */
export async function topRatings(): Promise<{ uid: string; name: string; r: number; mine: boolean }[]> {
  const { F, db, uid } = await connect();
  const s = await withTimeout(F.getDocs(F.query(F.collection(db, 'hr_ratings'), F.orderBy('r', 'desc'), F.limit(80))), 12000);
  return s.docs.filter((d) => Number(d.data().games) > 0).slice(0, 50).map((d) => ({ uid: d.id, name: String(d.data().name), r: Number(d.data().r), mine: d.id === uid }));
}

/** The player's rating, creating the starting one (1000) the first time. */
export async function ensureRating(name: string): Promise<Rating> {
  const { F, db, uid } = await connect();
  const ref = F.doc(db, 'hr_ratings', uid);
  const have = toRating((await F.getDoc(ref)).data());
  if (have) {
    if (have.name !== name) { await F.updateDoc(ref, { name }); have.name = name; }
    return have;
  }
  await F.setDoc(ref, { r: START_RATING, games: 0, wins: 0, day: Math.floor(Date.now() / 86_400_000), dayN: 0, last: null, name, at: F.serverTimestamp() });
  return { r: START_RATING, games: 0, wins: 0, day: Math.floor(Date.now() / 86_400_000), dayN: 0, last: null, name, at: Date.now() };
}

// ---------------------------------------------------------------- ghosts
export interface GhostMeta extends Candidate { world: string; d: number; t: number; n: number }
const toMeta = (uid: string, d: Record<string, unknown>): GhostMeta => ({
  uid, name: String(d.name), r: Number(d.r), score: Number(d.score), ver: Number(d.ver), veh: String(d.veh),
  world: String(d.world), d: Number(d.d), t: Number(d.t), n: Number(d.n),
});

export async function myGhost(world: string): Promise<GhostMeta | null> {
  const { F, db, uid } = await connect();
  const s = await F.getDoc(F.doc(db, 'hr_ghosts', track(world), 'g', uid));
  return s.exists() ? toMeta(uid, s.data()) : null;
}

/** Ghosts on a course with lo <= score <= hi (a single-field range: no composite index needed). */
export async function queryGhosts(world: string, lo: number, hi: number): Promise<GhostMeta[]> {
  const { F, db } = await connect();
  const q = F.query(F.collection(db, 'hr_ghosts', track(world), 'g'), F.where('score', '>=', lo), F.where('score', '<=', hi), F.orderBy('score', 'desc'), F.limit(12));
  return (await F.getDocs(q)).docs.map((d) => toMeta(d.id, d.data()));
}

export async function loadGhost(world: string, uid: string): Promise<{ meta: GhostMeta; ghost: Ghost } | null> {
  const { F, db } = await connect();
  const s = await F.getDoc(F.doc(db, 'hr_ghosts', track(world), 'g', uid));
  if (!s.exists()) return null;
  const d = s.data();
  return { meta: toMeta(uid, d), ghost: await decodeGhost(String(d.data)) };
}

/** Upload a run as this player's ghost on a course, if it beats the one stored. */
export async function uploadGhost(world: string, g: Ghost, veh: string, name: string): Promise<'saved' | 'kept' | 'too-short'> {
  const ghost = trimToFinish(g);
  if (ghost.samples.length < 10) return 'too-short';
  const { d, t } = summarize(ghost);
  if (d < 1) return 'too-short';
  const score = raceScore(d, t);
  const data = await encodeGhost(ghost);
  const { F, db, uid } = await connect();
  const ref = F.doc(db, 'hr_ghosts', track(world), 'g', uid);
  return F.runTransaction(db, async (tx) => {
    const [old, rating] = await Promise.all([tx.get(ref), tx.get(F.doc(db, 'hr_ratings', uid))]);
    if (old.exists() && Number(old.data().score) >= score) return 'kept' as const;
    tx.set(ref, {
      fmt: 1, ver: old.exists() ? Number(old.data().ver) + 1 : 1, name, r: rating.exists() ? Number(rating.data().r) : START_RATING,
      world, veh, score, d, t, n: ghost.samples.length, data, at: F.serverTimestamp(),
    });
    return 'saved' as const;
  });
}

// ---------------------------------------------------------------- rated races
export interface RaceInput { world: string; opp: string; myD: number; myT: number }
export interface RaceOutcome { won: boolean; dr: number; pts: number; before: number; after: number; myS: number; gS: number; team: string | null }

/** Records a rated race: the receipt, the new rating and (in a team) this week's team points, in one commit. */
export async function commitRace(input: RaceInput): Promise<RaceOutcome> {
  const { F, db, uid } = await connect();
  const trk = track(input.world);
  const wk = weekIndex();
  const ratingRef = F.doc(db, 'hr_ratings', uid);
  const ghostRef = F.doc(db, 'hr_ghosts', trk, 'g', input.opp);
  const playerRef = F.doc(db, 'hr_players', uid);
  const myD = Math.max(0, Math.min(RACE_M, Math.floor(input.myD)));
  const myT = Math.max(100, Math.min(600_000, Math.round(input.myT)));
  return F.runTransaction(db, async (tx: Transaction) => {
    const [rs, gs, ps] = await Promise.all([tx.get(ratingRef), tx.get(ghostRef), tx.get(playerRef)]);
    const rating = toRating(rs.data());
    if (!rating) throw new Error('No rating yet');
    if (!gs.exists()) throw new Error('That ghost is gone');
    const g = gs.data();
    const team = ps.exists() ? ((ps.data().team as string | null) ?? null) : null;
    let memberRef: DocumentReference | null = null, weekRef: DocumentReference | null = null;
    let member: Record<string, unknown> | null = null, week: Record<string, unknown> | null = null, teamName = '';
    if (team) {
      memberRef = F.doc(db, 'hr_teams', team, 'm', uid);
      weekRef = F.doc(db, 'hr_tweek', String(wk), 't', team);
      const [ms, ws, ts] = await Promise.all([tx.get(memberRef), tx.get(weekRef), tx.get(F.doc(db, 'hr_teams', team))]);
      member = ms.exists() ? ms.data() : null;
      week = ws.exists() ? ws.data() : null;
      teamName = String(ts.data()?.name ?? '');
    }
    const myS = raceScore(myD, myT), gS = Number(g.score), oppR = Number(g.r), ver = Number(g.ver);
    const won = myS > gS;
    const dr = eloDelta(rating.r, oppR, won);
    const pts = racePoints(won, rating.r, oppR, myS, gS);
    const rid = raceId(uid, trk, input.opp, ver);
    const next = applyRace(rating, { id: rid, dr, won });
    tx.set(F.doc(db, 'hr_races', rid), { uid, n: next.games, track: trk, opp: input.opp, ver, myR: rating.r, oppR, myD, myT, myS, gS, won, dr, pts, wk, at: F.serverTimestamp() });
    tx.update(ratingRef, { r: next.r, games: next.games, wins: next.wins, day: next.day, dayN: next.dayN, last: rid, at: F.serverTimestamp() });
    if (team && member && memberRef && weekRef) {
      const sameWeek = Number(member.wk) === wk;
      const b = insertBest3(sameWeek ? (member.b as number[]) : [], pts);
      const s = sum(b);
      tx.update(memberRef, { wk, b, s, last: rid });
      const prev = sameWeek ? Number(member.s) : 0;
      if (week) tx.update(weekRef, { s: Number(week.s) + s - prev, lu: uid, lr: rid, at: F.serverTimestamp() });
      else tx.set(weekRef, { name: teamName, s: s - prev, lu: uid, lr: rid, at: F.serverTimestamp() });
    }
    return { won, dr, pts, before: rating.r, after: next.r, myS, gS, team: team && member ? team : null };
  });
}

/** Already raced this exact ghost for rating? (one rated race per ghost version) */
export async function alreadyRaced(world: string, opp: string, ver: number): Promise<boolean> {
  const { F, db, uid } = await connect();
  return (await F.getDoc(F.doc(db, 'hr_races', raceId(uid, track(world), opp, ver)))).exists();
}

// ---------------------------------------------------------------- teams
export const MAX_MEMBERS = 20;
export interface Team { id: string; name: string; open: boolean; owner: string; count: number }
export interface Member { uid: string; name: string; wk: number; b: number[]; s: number; at: number }
const toTeam = (id: string, d: Record<string, unknown>): Team => ({ id, name: String(d.name), open: !!d.open, owner: String(d.owner), count: Number(d.count) });
const toMember = (uid: string, d: Record<string, unknown>): Member => ({
  uid, name: String(d.name), wk: Number(d.wk), b: (d.b as number[]) ?? [], s: Number(d.s), at: (d.at as { toMillis?: () => number })?.toMillis?.() ?? 0,
});

/** The team the player is really in (a stale pointer after being removed counts as none). */
export async function myTeamId(): Promise<string | null> {
  const { F, db, uid } = await connect();
  const p = await F.getDoc(F.doc(db, 'hr_players', uid));
  const tid = p.exists() ? ((p.data().team as string | null) ?? null) : null;
  if (!tid) return null;
  return (await F.getDoc(F.doc(db, 'hr_teams', tid, 'm', uid))).exists() ? tid : null;
}

export interface TeamView { team: Team; members: Member[]; code: string | null; week: number; weekScore: number; me: string }
export async function teamView(tid: string): Promise<TeamView | null> {
  const { F, db, uid } = await connect();
  const wk = weekIndex();
  const [t, ms, w] = await Promise.all([
    F.getDoc(F.doc(db, 'hr_teams', tid)),
    F.getDocs(F.collection(db, 'hr_teams', tid, 'm')),
    F.getDoc(F.doc(db, 'hr_tweek', String(wk), 't', tid)),
  ]);
  if (!t.exists()) return null;
  const members = ms.docs.map((d) => toMember(d.id, d.data()));
  let code: string | null = null;
  if (members.some((m) => m.uid === uid)) {
    try { code = String((await F.getDoc(F.doc(db, 'hr_teams', tid, 'priv', 'code'))).data()?.code ?? '') || null; } catch { code = null; }
  }
  const score = (m: Member) => (m.wk === wk ? m.s : 0);
  members.sort((a, b) => score(b) - score(a) || a.at - b.at);
  return { team: toTeam(t.id, t.data()), members, code, week: wk, weekScore: w.exists() ? Number(w.data().s) : 0, me: uid };
}

export async function openTeams(): Promise<Team[]> {
  const { F, db } = await connect();
  const q = F.query(F.collection(db, 'hr_teams'), F.where('open', '==', true), F.limit(30));
  return (await F.getDocs(q)).docs.map((d) => toTeam(d.id, d.data())).filter((t) => t.count > 0 && t.count < MAX_MEMBERS);
}

export interface BoardRow { tid: string; name: string; s: number; rank: number }
export async function weekBoard(wk = weekIndex()): Promise<BoardRow[]> {
  const { F, db } = await connect();
  const q = F.query(F.collection(db, 'hr_tweek', String(wk), 't'), F.orderBy('s', 'desc'), F.limit(50));
  return (await F.getDocs(q)).docs.map((d, i) => ({ tid: d.id, name: String(d.data().name), s: Number(d.data().s), rank: i + 1 }));
}

export class TeamError extends Error {}

export async function createTeam(name: string, open: boolean, nick: string): Promise<string> {
  const { F, db, uid } = await connect();
  const key = nameKey(name);
  for (let attempt = 0; attempt < 4; attempt++) {
    const tid = teamId(), code = joinCode();
    const res = await F.runTransaction(db, async (tx) => {
      const [nm, cd] = await Promise.all([tx.get(F.doc(db, 'hr_teamnames', key)), tx.get(F.doc(db, 'hr_teamcodes', code))]);
      if (nm.exists()) throw new TeamError('That team name is taken.');
      if (cd.exists()) return null;
      tx.set(F.doc(db, 'hr_teamnames', key), { tid });
      tx.set(F.doc(db, 'hr_teamcodes', code), { tid });
      tx.set(F.doc(db, 'hr_teams', tid), { name, key, open, owner: uid, count: 1, lj: uid, at: F.serverTimestamp() });
      tx.set(F.doc(db, 'hr_teams', tid, 'priv', 'code'), { code });
      tx.set(F.doc(db, 'hr_teams', tid, 'm', uid), { name: nick, at: F.serverTimestamp(), wk: 0, b: [], s: 0, last: null });
      tx.set(F.doc(db, 'hr_players', uid), { team: tid, name: nick, at: F.serverTimestamp() });
      return tid;
    });
    if (res) return res;
  }
  throw new TeamError('Could not make a join code. Try again.');
}

export async function teamByCode(code: string): Promise<Team | null> {
  const { F, db } = await connect();
  const c = await F.getDoc(F.doc(db, 'hr_teamcodes', code));
  if (!c.exists()) return null;
  const t = await F.getDoc(F.doc(db, 'hr_teams', String(c.data().tid)));
  return t.exists() ? toTeam(t.id, t.data()) : null;
}

export async function joinTeam(tid: string, nick: string, code?: string): Promise<void> {
  const { F, db, uid } = await connect();
  await F.runTransaction(db, async (tx) => {
    const teamRef = F.doc(db, 'hr_teams', tid);
    const [t, me] = await Promise.all([tx.get(teamRef), tx.get(F.doc(db, 'hr_teams', tid, 'm', uid))]);
    if (!t.exists()) throw new TeamError('That team doesn’t exist.');
    if (me.exists()) return;
    const team = toTeam(t.id, t.data());
    if (team.count >= MAX_MEMBERS) throw new TeamError('That team is full (20 drivers).');
    if (!team.open && !code) throw new TeamError('This team needs a join code.');
    if (!team.open) tx.set(F.doc(db, 'hr_teams', tid, 'joins', uid), { code });
    tx.set(F.doc(db, 'hr_teams', tid, 'm', uid), { name: nick, at: F.serverTimestamp(), wk: 0, b: [], s: 0, last: null });
    tx.update(teamRef, { count: team.count + 1, lj: uid });
    tx.set(F.doc(db, 'hr_players', uid), { team: tid, name: nick, at: F.serverTimestamp() });
  });
}

/** Leave (uid = yourself) or, as the owner, remove a member. Their points this week leave with them. */
export async function removeMember(tid: string, who: string | null, nick: string): Promise<void> {
  const { F, db, uid } = await connect();
  const target = who ?? uid;
  const others = (await F.getDocs(F.collection(db, 'hr_teams', tid, 'm'))).docs.map((d) => toMember(d.id, d.data())).filter((m) => m.uid !== target).sort((a, b) => a.at - b.at);
  const wk = weekIndex();
  await F.runTransaction(db, async (tx) => {
    const teamRef = F.doc(db, 'hr_teams', tid), mRef = F.doc(db, 'hr_teams', tid, 'm', target), wRef = F.doc(db, 'hr_tweek', String(wk), 't', tid);
    const [t, m, w] = await Promise.all([tx.get(teamRef), tx.get(mRef), tx.get(wRef)]);
    if (!t.exists() || !m.exists()) return;
    const team = toTeam(t.id, t.data()), mem = toMember(m.id, m.data());
    const count = team.count - 1;
    const owner = team.owner === target && count > 0 ? others[0]?.uid ?? team.owner : team.owner;
    tx.delete(mRef);
    tx.update(teamRef, { count, lj: target, owner });
    if (mem.wk === wk && mem.s > 0 && w.exists()) tx.update(wRef, { s: Number(w.data().s) - mem.s, lu: target, at: F.serverTimestamp() });
    if (target === uid) tx.set(F.doc(db, 'hr_players', uid), { team: null, name: nick, at: F.serverTimestamp() });
  });
}

export async function setOpen(tid: string, open: boolean): Promise<void> {
  const { F, db } = await connect();
  await F.updateDoc(F.doc(db, 'hr_teams', tid), { open });
}
