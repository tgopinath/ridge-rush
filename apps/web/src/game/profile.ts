/**
 * Player profile store. The profile in this browser is always the working copy: every purchase,
 * reward and run is applied here at once, so the game works offline. When the player has a
 * Baniantree account (guest or Google, see account.ts), the profile is mirrored into it and merged
 * back on other devices (see save.ts for the merge rules).
 *
 * The economy is client-side, like the other Baniantree games. An earlier design had a
 * server-checked economy on Firebase Cloud Functions (apps/server/api); it was never deployed (the
 * shared Firebase project is on the free Spark plan) and the client no longer uses it.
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
import { ensureLedger, recordLocal, type Ledgers } from './save';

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
  /** coins/gems earned and spent per device, so merges between devices never undo a purchase */
  ledger?: Ledgers;
  /** when the name, paint jobs or selections last changed (last writer wins between devices) */
  prefsAt?: number;
  version: 3;
}

/** local: saved on this device only (offline, or no account yet); connecting: first sync running; cloud: in the account. */
export type Mode = 'local' | 'cloud' | 'connecting';
export interface Account { uid: string; guest: boolean; name: string | null; email: string | null; photo: string | null }
export interface Session {
  mode: Mode; account: Account | null; cloudAvailable: boolean; syncing: boolean;
  /** last successful sync (ms) */
  syncedAt: number | null;
  /** why the last sync failed; it is retried with backoff */
  error: string | null;
  /** running inside games.baniantreee.com: the site keeps the save in the player's account */
  embedded: boolean;
}

const KEY = 'ridge-rush:profile:v2';
const LEGACY = 'ridge-rush:v1';
const DEVICE = 'ridge-rush:device';

/** A random id for this device's coin/gem ledger (never tied to the player). */
export const deviceId: string = (() => {
  try {
    let id = localStorage.getItem(DEVICE);
    if (!id) { id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); localStorage.setItem(DEVICE, id); }
    return id;
  } catch { return 'this-device'; }
})();

export const defaultCustom = (vehicleId: string): Customization => ({
  paint: VEHICLE_BY_ID[vehicleId]?.defaultPaint ?? 'red', rim: 'spoke', tyre: 'lug', sticker: 'none', skin: 'solid', helmet: 'amber', jacket: 'blue',
});
const freeCosmetics = () => (Object.keys(COSMETIC_SLOTS) as CosmeticSlot[]).flatMap((s) => COSMETIC_SLOTS[s].filter((c) => c.price === 0).map((c) => `${s}:${c.id}`));
const newMissions = (day: string, level: number, worlds: string[], vehicles: string[]): MissionsDoc => {
  const list = generateMissions('local', day, level, worlds, vehicles);
  return { day, list, progress: list.map(() => 0), claimed: list.map(() => false) };
};

/** A new player's profile. */
export function fresh(): Profile {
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
// a save from before the account sync gets its coin/gem ledger here (the migration into the account)
let local: Profile = ensureLedger(loadLocal(), deviceId);
let state: Profile = local;
let session: Session = { mode: 'local', account: null, cloudAvailable: true, syncing: false, syncedAt: null, error: null, embedded: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const afterCommit = new Set<() => void>();
/** Runs after each change the game makes to the local save (the account sync listens here). */
export function onLocalCommit(fn: () => void): () => void { afterCommit.add(fn); return () => { afterCommit.delete(fn); }; }

function persist(next: Profile): void {
  local = next;
  state = local;
  try { localStorage.setItem(KEY, JSON.stringify(local)); } catch { /* ignore */ }
  emit();
}
function commitLocal(next: Profile): void {
  persist(recordLocal(local, next, deviceId));
  afterCommit.forEach((fn) => { try { fn(); } catch { /* optional */ } });
}
/** Merges outside progress (the account's copy) into the local save. Doesn't count as a local change. */
export function mergeIntoLocal(fn: (p: Profile) => Profile): void { persist(fn(local)); }
export const setSession = (s: Partial<Session>) => { session = { ...session, ...s }; emit(); };

export const profile = {
  get: () => state,
  subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; },
};
export const sessionStore = { get: () => session, subscribe: profile.subscribe };
/** The local (device) save. */
export const localSave = () => local;

export const upgradesOf = (id: string): UpgradeLevels => ({ ...ZERO_LEVELS, ...state.upgrades[id] });
export const customOf = (id: string): Customization => ({ ...defaultCustom(id), ...state.custom[id] });
export const levelInfo = () => levelFromXp(state.xp);

export type Result = { ok: true; message?: string } | { ok: false; reason: string };
const fail = (reason: string): Result => ({ ok: false, reason });

// ---------------------------------------------------------------- shop & settings
export async function buyVehicle(id: string): Promise<Result> {
  const v = VEHICLE_BY_ID[id];
  if (!v || local.ownedVehicles.includes(id)) return fail('Already owned');
  if (local.coins < v.price) return fail(t('Need {n} more', { n: v.price - local.coins }));
  commitLocal({ ...local, coins: local.coins - v.price, ownedVehicles: [...local.ownedVehicles, id], selectedVehicle: id,
    upgrades: { ...local.upgrades, [id]: { ...ZERO_LEVELS } }, custom: { ...local.custom, [id]: defaultCustom(id) } });
  return { ok: true };
}

export async function buyUpgrade(id: string, kind: UpgradeKind): Promise<Result> {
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
  const w = WORLD_BY_ID[id];
  if (!w || local.ownedWorlds.includes(id)) return fail('Already unlocked');
  if (local.coins < w.price) return fail(t('Need {n} more', { n: w.price - local.coins }));
  commitLocal({ ...local, coins: local.coins - w.price, ownedWorlds: [...local.ownedWorlds, id], selectedWorld: id });
  return { ok: true };
}

export function selectVehicle(id: string): void { if (local.ownedVehicles.includes(id)) commitLocal({ ...local, selectedVehicle: id }); }
export function selectWorld(id: string): void { if (local.ownedWorlds.includes(id)) commitLocal({ ...local, selectedWorld: id }); }
export function rename(name: string): void { const n = name.trim().slice(0, 16) || 'Driver'; commitLocal({ ...local, name: n }); }

// ---------------------------------------------------------------- rewards
/** Missions roll over at UTC midnight. */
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
  const m = localMissionsToday(local);
  if (m !== local.missions) commitLocal({ ...local, missions: m });
}

export async function claimDaily(): Promise<Result> {
  const today = dayKey(Date.now());
  const st = dailyStatus(local.daily, today);
  if (!st.canClaim) return fail('Already claimed today.');
  const r = DAILY_REWARDS[st.index];
  commitLocal({ ...local, coins: local.coins + r.coins, gems: local.gems + r.gems, daily: { lastDay: today, streak: st.streakAfter } });
  return { ok: true, message: rewardText(r) };
}

export async function claimMission(index: number): Promise<Result> {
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
export const goalsAvailable = () => true;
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

/** Called when a race starts. Kept for the scenes; runs are banked on the device (no server round trip). */
export function beginRun(_vehicleId: string, _worldId: string): void { /* nothing to open: the economy is client-side */ }

/** Banks a finished run into the local save (the account sync mirrors it). */
export async function bankRun(r: RunSummary): Promise<BankResult> {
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
