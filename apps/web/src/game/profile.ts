/**
 * Player profile store with two backends:
 *  - local: progress lives in this browser (works offline, no account; client-trusted).
 *  - cloud: signed in with Firebase. The server owns the economy; this store mirrors the player's
 *    Firestore documents and every change goes through a Cloud Function.
 * The UI reads one `Profile` shape either way.
 */
import { VEHICLE_BY_ID, VEHICLES } from '@shared/configs/vehicles';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { MAX_LEVEL, ZERO_LEVELS, upgradePrice, type UpgradeLevels } from '@shared/configs/upgrades';
import { COSMETIC_SLOTS, find, type CosmeticSlot } from '@shared/configs/cosmetics';
import {
  dailyStatus, dayKey, DAILY_REWARDS, generateMissions, levelFromXp, levelUps, missionProgress, xpForRun,
  type DailyState, type MissionsDoc, type RunSummary,
} from '@shared/configs/progression';
import { GOAL_BY_ID, GOALS, goalReward, goalState, type GoalId } from '@shared/configs/goals';
import { canRide, powerOf } from '@shared/configs/power';
import { ALL_DONE_GEMS, MISSIONS_A_DAY } from '@shared/configs/progression';
import { t } from '../i18n';
import type { Customization, UpgradeKind } from '@shared/types/game';
import { getCloud, cloudConfigured, type Account, type Cloud, type CloudDocs } from './cloud';

export interface Profile {
  name: string;
  coins: number;
  gems: number;
  xp: number;
  runs: number;
  totalDistance: number;
  best: Record<string, number>;
  ownedVehicles: string[];
  ownedWorlds: string[];
  upgrades: Record<string, UpgradeLevels>;
  custom: Record<string, Customization>;
  ownedCosmetics: string[];
  selectedVehicle: string;
  selectedWorld: string;
  missions: MissionsDoc;
  daily: DailyState;
  /** lifetime counters for long-term goals, and how many steps of each goal are claimed */
  flips?: number;
  raceWins?: number;
  missionsDone?: number;
  goals?: Partial<Record<GoalId, number>>;
  importedLocal?: boolean;
  version: 3;
}

export type Mode = 'local' | 'cloud' | 'connecting';
export interface Session { mode: Mode; account: Account | null; cloudAvailable: boolean; syncing: boolean }

const KEY = 'ridge-rush:profile:v2';
const LEGACY = 'ridge-rush:v1';

export const defaultCustom = (vehicleId: string): Customization => ({
  paint: VEHICLE_BY_ID[vehicleId]?.defaultPaint ?? 'red', rim: 'spoke', tyre: 'lug', sticker: 'none', skin: 'solid', helmet: 'amber', jacket: 'blue',
});
const freeCosmetics = () => (Object.keys(COSMETIC_SLOTS) as CosmeticSlot[]).flatMap((s) => COSMETIC_SLOTS[s].filter((c) => c.price === 0).map((c) => `${s}:${c.id}`));
const newMissions = (day: string, level: number, worlds: string[], vehicles: string[]): MissionsDoc => {
  const list = generateMissions('local', day, level, worlds, vehicles);
  return { day, list, progress: list.map(() => 0), claimed: list.map(() => false) };
};

function fresh(): Profile {
  return {
    name: 'Driver', coins: 0, gems: 0, xp: 0, runs: 0, totalDistance: 0, best: {},
    ownedVehicles: ['starter-jeep'], ownedWorlds: ['green-hills'],
    upgrades: { 'starter-jeep': { ...ZERO_LEVELS } }, custom: { 'starter-jeep': defaultCustom('starter-jeep') },
    ownedCosmetics: freeCosmetics(), selectedVehicle: 'starter-jeep', selectedWorld: 'green-hills',
    missions: newMissions(dayKey(Date.now()), 1, ['green-hills'], ['starter-jeep']), daily: { lastDay: null, streak: 0 }, version: 3,
  };
}

function loadLocal(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = { ...fresh(), ...JSON.parse(raw), version: 3 } as Profile;
      p.ownedVehicles = p.ownedVehicles.filter((id) => VEHICLE_BY_ID[id]);
      if (!VEHICLE_BY_ID[p.selectedVehicle]) p.selectedVehicle = 'starter-jeep';
      if (!WORLD_BY_ID[p.selectedWorld]) p.selectedWorld = 'green-hills';
      return p;
    }
    const old = localStorage.getItem(LEGACY);
    if (old) {
      const o = JSON.parse(old) as { best?: Record<string, number>; coins?: number; gems?: number; runs?: number };
      return { ...fresh(), coins: o.coins ?? 0, gems: o.gems ?? 0, runs: o.runs ?? 0, best: o.best ?? {} };
    }
  } catch { /* ignore */ }
  return fresh();
}

// ---------------------------------------------------------------- store
let local: Profile = loadLocal();
let state: Profile = local;
let session: Session = { mode: cloudConfigured ? 'connecting' : 'local', account: null, cloudAvailable: cloudConfigured, syncing: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

let afterLocalCommit: (() => void) | null = null;
/** Optional hook run after each local save (used by the Baniantree account sync). */
export function setAfterLocalCommit(fn: (() => void) | null): void { afterLocalCommit = fn; }

function commitLocal(next: Profile): void {
  local = next;
  try { localStorage.setItem(KEY, JSON.stringify(local)); } catch { /* ignore */ }
  if (session.mode !== 'cloud') { state = local; emit(); }
  try { afterLocalCommit?.(); } catch { /* optional */ }
}
/** Merge outside progress (Baniantree account snapshot) into the local save. */
export function mergeIntoLocal(fn: (p: Profile) => Profile): void { commitLocal(fn(local)); }
const setSession = (s: Partial<Session>) => { session = { ...session, ...s }; emit(); };

export const profile = {
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
};
export const sessionStore = { get: () => session, subscribe: profile.subscribe };
/** The local (device) save, used for the one-time import offer after signing in. */
export const localSave = () => local;

export const upgradesOf = (id: string): UpgradeLevels => ({ ...ZERO_LEVELS, ...state.upgrades[id] });
export const customOf = (id: string): Customization => ({ ...defaultCustom(id), ...state.custom[id] });
export const levelInfo = () => levelFromXp(state.xp);

export type Result = { ok: true; message?: string } | { ok: false; reason: string };
const fail = (reason: string): Result => ({ ok: false, reason });

// ---------------------------------------------------------------- cloud wiring
let cloudApi: Cloud | null = null;
let unwatch: (() => void) | null = null;

function fromCloud(d: CloudDocs): Profile | null {
  const u = d.users, s = d.playerStats, v = d.playerVehicles, w = d.playerWorlds, m = d.missions;
  if (!u || !s || !v || !w || !m) return null;
  return {
    name: u.name, coins: u.coins, gems: u.gems, xp: u.xp, runs: s.runs, totalDistance: s.totalDistance, best: s.best ?? {},
    ownedVehicles: v.owned, ownedWorlds: w.owned, upgrades: v.upgrades ?? {}, custom: v.custom ?? {}, ownedCosmetics: v.cosmetics ?? [],
    selectedVehicle: u.selectedVehicle, selectedWorld: u.selectedWorld,
    missions: { day: m.day, list: m.list, progress: m.progress, claimed: m.claimed }, daily: m.daily ?? { lastDay: null, streak: 0 },
    importedLocal: u.importedLocal, version: 3,
  };
}

/** Connects to Firebase if configured; call once at startup. */
export async function initSession(): Promise<void> {
  const c = getCloud();
  if (!c) { setSession({ mode: 'local' }); return; }
  try {
    cloudApi = await c;
  } catch {
    setSession({ mode: 'local', cloudAvailable: false }); return;
  }
  cloudApi.onAccount(async (acc) => {
    unwatch?.(); unwatch = null;
    if (!acc) { state = local; setSession({ mode: 'local', account: null }); return; }
    setSession({ mode: 'connecting', account: acc, syncing: true });
    try { await cloudApi!.call('ensureProfile'); } catch (e) { setSession({ syncing: false }); console.warn(e); }
    unwatch = cloudApi!.watch(acc.uid, (docs) => {
      const p = fromCloud(docs);
      if (!p) return;
      state = p;
      setSession({ mode: 'cloud', syncing: false });
    });
  });
}

const isCloud = () => session.mode === 'cloud' && cloudApi !== null;
async function call(name: string, data?: unknown): Promise<Result> {
  try { await cloudApi!.call(name, data); return { ok: true }; } catch (e) { return fail((e as Error).message); }
}

// account actions (cloud only)
export const auth = {
  signUp: (email: string, pw: string) => cloudApi!.signUp(email, pw),
  signIn: (email: string, pw: string) => cloudApi!.signIn(email, pw),
  guest: () => cloudApi!.signInGuest(),
  link: async (email: string, pw: string) => { await cloudApi!.linkEmail(email, pw); setSession({ account: { ...session.account!, email, guest: false } }); },
  signOut: () => cloudApi!.signOut(),
  /** One-time, server-capped import of this device's local progress into the signed-in account. */
  async importLocal(): Promise<Result> {
    const l = local;
    try {
      const r = await cloudApi!.call<{ full: boolean; coins: number; gems: number }>('importLocal', {
        coins: l.coins, gems: l.gems, best: l.best, vehicles: l.ownedVehicles, worlds: l.ownedWorlds, upgrades: l.upgrades,
      });
      return { ok: true, message: r.full ? 'Your local progress is now in your account.' : `Imported ${r.coins.toLocaleString()} coins (the rest was over the import limit).` };
    } catch (e) { return fail((e as Error).message); }
  },
};

// ---------------------------------------------------------------- shop & settings
export async function buyVehicle(id: string): Promise<Result> {
  if (isCloud()) return call('buyVehicle', { id });
  const v = VEHICLE_BY_ID[id];
  if (!v || local.ownedVehicles.includes(id)) return fail('Already owned');
  if (local.coins < v.price) return fail(t('Need {n} more', { n: v.price - local.coins }));
  commitLocal({ ...local, coins: local.coins - v.price, ownedVehicles: [...local.ownedVehicles, id], selectedVehicle: id,
    upgrades: { ...local.upgrades, [id]: { ...ZERO_LEVELS } }, custom: { ...local.custom, [id]: defaultCustom(id) } });
  return { ok: true };
}

export async function buyUpgrade(id: string, kind: UpgradeKind): Promise<Result> {
  if (isCloud()) return call('buyUpgrade', { vehicleId: id, kind });
  const v = VEHICLE_BY_ID[id];
  if (!local.ownedVehicles.includes(id)) return fail('Buy the vehicle first');
  const lv = { ...ZERO_LEVELS, ...local.upgrades[id] };
  if (lv[kind] >= MAX_LEVEL) return fail('Maxed out');
  const price = upgradePrice(v, kind, lv[kind] + 1);
  if (local.coins < price) return fail(t('Need {n} more', { n: price - local.coins }));
  commitLocal({ ...local, coins: local.coins - price, upgrades: { ...local.upgrades, [id]: { ...lv, [kind]: lv[kind] + 1 } } });
  return { ok: true };
}

export async function equipCosmetic(vehicleId: string, slot: CosmeticSlot, itemId: string): Promise<Result> {
  if (isCloud()) return call('equipCosmetic', { vehicleId, slot, itemId });
  const item = find(slot, itemId);
  const key = `${slot}:${item.id}`;
  let next = local;
  if (!local.ownedCosmetics.includes(key)) {
    const wallet = item.currency === 'gems' ? local.gems : local.coins;
    if (wallet < item.price) return fail(t('Need {n} more', { n: item.price - wallet }));
    next = { ...next, ownedCosmetics: [...next.ownedCosmetics, key], [item.currency]: wallet - item.price };
  }
  commitLocal({ ...next, custom: { ...next.custom, [vehicleId]: { ...customOf(vehicleId), [slot]: item.id } } });
  return { ok: true };
}

export async function buyWorld(id: string): Promise<Result> {
  if (isCloud()) return call('buyWorld', { id });
  const w = WORLD_BY_ID[id];
  if (!w || local.ownedWorlds.includes(id)) return fail('Already unlocked');
  if (local.coins < w.price) return fail(t('Need {n} more', { n: w.price - local.coins }));
  commitLocal({ ...local, coins: local.coins - w.price, ownedWorlds: [...local.ownedWorlds, id], selectedWorld: id });
  return { ok: true };
}

/** Selections update the screen instantly; in cloud mode the server confirms in the background. */
function optimistic(patch: Partial<Profile>, cloudData: Record<string, string>): void {
  if (isCloud()) { state = { ...state, ...patch }; emit(); void call('setPrefs', cloudData); }
  else commitLocal({ ...local, ...patch });
}
export function selectVehicle(id: string): void { if (state.ownedVehicles.includes(id)) optimistic({ selectedVehicle: id }, { selectedVehicle: id }); }
export function selectWorld(id: string): void { if (state.ownedWorlds.includes(id)) optimistic({ selectedWorld: id }, { selectedWorld: id }); }
export function rename(name: string): void { const n = name.trim().slice(0, 16) || 'Driver'; optimistic({ name: n }, { name: n }); }

// ---------------------------------------------------------------- rewards
/** Missions roll over at UTC midnight (local mode; the server does this itself in cloud mode). */
function localMissionsToday(p: Profile): MissionsDoc {
  const day = dayKey(Date.now());
  const m = p.missions;
  if (m?.day === day && m.list.length >= MISSIONS_A_DAY) return m;
  // only ask for distances in worlds one of the player's vehicles may ride in
  const top = Math.max(...p.ownedVehicles.map((id) => powerIn(p, id)));
  const next = newMissions(day, levelFromXp(p.xp).level, p.ownedWorlds.filter((id) => WORLD_BY_ID[id] && canRide(WORLD_BY_ID[id], top)), p.ownedVehicles);
  if (m?.day !== day) return next;
  // a day started on an older version: keep its missions and top the list up
  const add = next.list.filter((x) => !m.list.some((y) => y.kind === x.kind)).slice(0, MISSIONS_A_DAY - m.list.length).map((x, i) => ({ ...x, id: `${day}-${m.list.length + i}` }));
  return { ...m, list: [...m.list, ...add], progress: [...m.progress, ...add.map(() => 0)], claimed: [...m.claimed, ...add.map(() => false)] };
}
export function refreshLocalMissions(): void {
  if (isCloud()) return;
  const m = localMissionsToday(local);
  if (m !== local.missions) commitLocal({ ...local, missions: m });
}

export async function claimDaily(): Promise<Result> {
  if (isCloud()) {
    try { const r = await cloudApi!.call<{ coins: number; gems: number; streak: number }>('claimDaily'); return { ok: true, message: rewardText(r) }; }
    catch (e) { return fail((e as Error).message); }
  }
  const today = dayKey(Date.now());
  const st = dailyStatus(local.daily, today);
  if (!st.canClaim) return fail('Already claimed today.');
  const r = DAILY_REWARDS[st.index];
  commitLocal({ ...local, coins: local.coins + r.coins, gems: local.gems + r.gems, daily: { lastDay: today, streak: st.streakAfter } });
  return { ok: true, message: rewardText(r) };
}

export async function claimMission(index: number): Promise<Result> {
  if (isCloud()) {
    try { const r = await cloudApi!.call<{ coins: number; xp: number }>('claimMission', { index }); return { ok: true, message: rewardText(r) }; }
    catch (e) { return fail((e as Error).message); }
  }
  const m = localMissionsToday(local);
  const mission = m.list[index];
  if (!mission || m.claimed[index]) return fail('Already claimed.');
  if ((m.progress[index] ?? 0) < mission.target) return fail('Not finished yet.');
  const ups = levelUps(local.xp, local.xp + mission.reward.xp);
  const claimed = m.claimed.map((c, i) => c || i === index);
  const all = claimed.every(Boolean) && !m.bonus, gems = all ? ALL_DONE_GEMS : 0;
  commitLocal({ ...local, coins: local.coins + mission.reward.coins + ups.coins, gems: local.gems + ups.gems + gems, xp: local.xp + mission.reward.xp,
    missionsDone: (local.missionsDone ?? 0) + 1, missions: { ...m, claimed, bonus: m.bonus || all } });
  return { ok: true, message: rewardText({ ...mission.reward, gems }) };
}

// ---------------------------------------------------------------- long-term goals (saved on this device / Baniantree account)
export const goalsAvailable = () => !isCloud();
export function goalValue(p: Profile, id: GoalId): number {
  const ups = Object.entries(p.upgrades).filter(([v]) => p.ownedVehicles.includes(v)).map(([, l]) => Object.values(l));
  switch (id) {
    case 'worlds': return p.ownedWorlds.length;
    case 'vehicles': return p.ownedVehicles.length;
    case 'part': return Math.max(0, ...ups.flat());
    case 'upgrades': return ups.flat().reduce((a, b) => a + b, 0);
    case 'distance': return Math.floor(p.totalDistance / 1000);
    case 'best': return Math.floor(Math.max(0, ...Object.values(p.best)));
    case 'power': return Math.max(0, ...p.ownedVehicles.map((v) => powerIn(p, v)));
    case 'runs': return p.runs;
    case 'flips': return p.flips ?? 0;
    case 'races': return p.raceWins ?? 0;
    case 'missions': return p.missionsDone ?? 0;
    case 'streak': return p.daily.streak;
  }
}
export const goalReady = (p: Profile): boolean => goalsAvailable() && GOALS.some((g) => goalState(g, goalValue(p, g.id), p.goals?.[g.id] ?? 0).ready);
export function claimGoal(id: GoalId): Result {
  if (isCloud()) return fail('Not available');
  const done = local.goals?.[id] ?? 0, st = goalState(GOAL_BY_ID[id], goalValue(local, id), done);
  if (!st.ready) return fail('Not finished yet.');
  const r = goalReward(done);
  commitLocal({ ...local, coins: local.coins + r.coins, gems: local.gems + r.gems, goals: { ...local.goals, [id]: done + 1 } });
  return { ok: true, message: rewardText(r) };
}
export function countRaceWin(): void { commitLocal({ ...local, raceWins: (local.raceWins ?? 0) + 1 }); }

// ---------------------------------------------------------------- power
const powerIn = (p: Profile, id: string): number => (VEHICLE_BY_ID[id] ? powerOf(VEHICLE_BY_ID[id], { ...ZERO_LEVELS, ...p.upgrades[id] }) : 0);
/** Power of a vehicle with its upgrades (worlds ask for a minimum). */
export const vehiclePower = (id: string): number => powerIn(state, id);
/** The strongest owned vehicle, when the selected one is too weak for a world. */
export function strongestOwned(): string { return [...state.ownedVehicles].sort((a, b) => vehiclePower(b) - vehiclePower(a))[0]; }

const rewardText = (r: { coins?: number; gems?: number; xp?: number }) =>
  ['🪙 +' + (r.coins ?? 0).toLocaleString(), r.gems ? `💎 +${r.gems}` : '', r.xp ? `+${r.xp} XP` : ''].filter(Boolean).join(' · ');

// ---------------------------------------------------------------- runs
export interface BankResult {
  accepted: boolean; reason?: string; xp: number; coins: number; gems: number;
  levelUp: { from: number; to: number; coins: number; gems: number } | null;
  best: number; newRecord: boolean; completed: string[]; saved: 'cloud' | 'local' | 'not-saved';
}

let pendingRun: Promise<string | null> | null = null;

/** Called when a race starts. In cloud mode the server opens the run and notes the time. */
export function beginRun(vehicleId: string, worldId: string): void {
  pendingRun = isCloud()
    ? cloudApi!.call<{ runId: string }>('startRun', { vehicleId, worldId }).then((r) => r.runId).catch(() => null)
    : Promise.resolve(null);
}

/** Banks a finished run: server-validated in cloud mode, applied directly in local mode. */
export async function bankRun(r: RunSummary): Promise<BankResult> {
  if (isCloud()) {
    const runId = await pendingRun;
    pendingRun = null;
    if (!runId) return { accepted: false, reason: 'offline', xp: 0, coins: 0, gems: 0, levelUp: null, best: state.best[r.worldId] ?? 0, newRecord: false, completed: [], saved: 'not-saved' };
    try {
      const res = await cloudApi!.call<{ accepted: boolean; reason?: string; xp?: number; levelUp?: BankResult['levelUp']; best?: number; newRecord?: boolean; completed?: string[] }>(
        'finishRun', { runId, distance: r.distance, coins: r.coins, gems: r.gems, flips: r.flips, airTime: r.airTime });
      return { accepted: res.accepted, reason: res.reason, xp: res.xp ?? 0, coins: res.accepted ? r.coins : 0, gems: res.accepted ? r.gems : 0, levelUp: res.levelUp ?? null,
        best: res.best ?? state.best[r.worldId] ?? 0, newRecord: !!res.newRecord, completed: res.completed ?? [], saved: res.accepted ? 'cloud' : 'not-saved' };
    } catch (e) {
      return { accepted: false, reason: (e as Error).message, xp: 0, coins: 0, gems: 0, levelUp: null, best: state.best[r.worldId] ?? 0, newRecord: false, completed: [], saved: 'not-saved' };
    }
  }
  const p = local;
  const xp = xpForRun(r);
  const ups = levelUps(p.xp, p.xp + xp);
  const prev = p.best[r.worldId] ?? 0;
  const m = localMissionsToday(p);
  const progress = m.list.map((mi, i) => Math.min(mi.target, missionProgress(mi, m.progress[i] ?? 0, r)));
  const completed = m.list.filter((mi, i) => progress[i] >= mi.target && (m.progress[i] ?? 0) < mi.target).map((mi) => mi.text);
  commitLocal({
    ...p, coins: p.coins + r.coins + ups.coins, gems: p.gems + r.gems + ups.gems, xp: p.xp + xp, runs: p.runs + 1, flips: (p.flips ?? 0) + r.flips,
    totalDistance: p.totalDistance + r.distance, best: { ...p.best, [r.worldId]: Math.max(prev, r.distance) }, missions: { ...m, progress },
  });
  return { accepted: true, xp, coins: r.coins, gems: r.gems, levelUp: ups.to > ups.from ? ups : null, best: Math.max(prev, r.distance), newRecord: r.distance > prev, completed, saved: 'local' };
}

export const ALL_VEHICLES = VEHICLES;
