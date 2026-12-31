/**
 * Progression rules shared by the server (authoritative) and the offline local mode.
 * Pure functions only — no I/O, no clocks passed implicitly.
 */
import { WORLDS, WORLD_BY_ID } from './worlds';
import { VEHICLES } from './vehicles';
import { FLIP_COIN_BONUS, PX_PER_METRE } from '../constants/game';

// ------------------------------------------------------------------ XP and levels
export interface RunSummary { distance: number; coins: number; gems: number; flips: number; airTime: number; worldId: string; vehicleId: string }

export const xpForRun = (r: Pick<RunSummary, 'distance' | 'flips' | 'airTime' | 'coins'>): number =>
  Math.max(1, Math.round(r.distance / 8 + r.flips * 25 + r.airTime * 4 + r.coins / 60));

/** XP needed to go from `level` to `level + 1`. */
export const xpToNext = (level: number): number => Math.round(120 * Math.pow(level, 1.45));

export function levelFromXp(total: number): { level: number; into: number; need: number } {
  let level = 1, rest = Math.max(0, Math.floor(total));
  while (rest >= xpToNext(level) && level < 200) { rest -= xpToNext(level); level++; }
  return { level, into: rest, need: xpToNext(level) };
}

/** Reward for reaching `level`. */
export const levelReward = (level: number): { coins: number; gems: number } => ({ coins: 150 * level, gems: level % 5 === 0 ? 5 : 0 });

/** Sum of rewards for every level crossed between two XP totals. */
export function levelUps(oldXp: number, newXp: number): { from: number; to: number; coins: number; gems: number } {
  const from = levelFromXp(oldXp).level, to = levelFromXp(newXp).level;
  let coins = 0, gems = 0;
  for (let l = from + 1; l <= to; l++) { const r = levelReward(l); coins += r.coins; gems += r.gems; }
  return { from, to, coins, gems };
}

// ------------------------------------------------------------------ daily rewards (7-day streak)
export const DAILY_REWARDS: { coins: number; gems: number }[] = [
  { coins: 200, gems: 0 }, { coins: 300, gems: 0 }, { coins: 450, gems: 0 }, { coins: 0, gems: 2 },
  { coins: 700, gems: 0 }, { coins: 1000, gems: 0 }, { coins: 1500, gems: 5 },
];

/** UTC calendar day, e.g. "2026-12-02". */
export const dayKey = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const dayNum = (key: string) => Math.floor(Date.parse(`${key}T00:00:00Z`) / 86400000);

export interface DailyState { lastDay: string | null; streak: number }

/** What claiming today would do. `index` is the 0-based slot in DAILY_REWARDS. */
export function dailyStatus(s: DailyState, today: string): { canClaim: boolean; index: number; streakAfter: number } {
  if (s.lastDay === today) return { canClaim: false, index: (s.streak - 1 + 7) % 7, streakAfter: s.streak };
  const consecutive = s.lastDay !== null && dayNum(today) - dayNum(s.lastDay) === 1;
  const streakAfter = consecutive ? s.streak + 1 : 1;
  return { canClaim: true, index: (streakAfter - 1) % 7, streakAfter };
}

// ------------------------------------------------------------------ daily missions
export type MissionKind = 'distance' | 'coins' | 'flips' | 'runs' | 'airtime' | 'world-distance' | 'vehicle-distance' | 'gems' | 'run-coins' | 'run-flips';

/** Missions a day; finishing all of them also pays ALL_DONE_GEMS. */
export const MISSIONS_A_DAY = 6;
export const ALL_DONE_GEMS = 5;

export interface Mission { id: string; kind: MissionKind; target: number; worldId?: string; vehicleId?: string; reward: { coins: number; xp: number }; text: string }
export interface MissionsDoc { day: string; list: Mission[]; progress: number[]; claimed: boolean[]; bonus?: boolean }

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A day's missions for a player on a day, deterministic, scaled to level, using things they own. */
export function generateMissions(uid: string, day: string, level: number, ownedWorlds: string[], ownedVehicles: string[], count = MISSIONS_A_DAY): Mission[] {
  const r = rng(hashStr(`${uid}|${day}`));
  const s = 1 + Math.min(4, (level - 1) * 0.15);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const round = (n: number, step: number) => Math.max(step, Math.round(n / step) * step);
  const extra: Pick<Record<MissionKind, () => Mission>, 'gems' | 'run-coins' | 'run-flips'> = {
    gems: () => { const t = Math.max(1, Math.round(1.5 * s)); return { id: '', kind: 'gems', target: t, reward: { coins: 250 * t, xp: 40 }, text: `Collect ${t} gems today` }; },
    'run-coins': () => { const t = round(350 * s, 50); return { id: '', kind: 'run-coins', target: t, reward: { coins: Math.round(t * 0.9), xp: 50 }, text: `Collect ${t} coins in one run` }; },
    'run-flips': () => { const t = Math.max(1, Math.round(1.2 * s)); return { id: '', kind: 'run-flips', target: t, reward: { coins: 450 * t, xp: 60 }, text: `Do ${t} flip${t > 1 ? 's' : ''} in one run` }; },
  };
  const make = {
    distance: () => { const t = round(400 * s, 50); return { id: '', kind: 'distance', target: t, reward: { coins: Math.round(t * 0.9), xp: 40 }, text: `Drive ${t} m in one run` }; },
    coins: () => { const t = round(600 * s, 50); return { id: '', kind: 'coins', target: t, reward: { coins: Math.round(t * 0.5), xp: 40 }, text: `Collect ${t} coins today` }; },
    flips: () => { const t = Math.max(1, Math.round(2 * s)); return { id: '', kind: 'flips', target: t, reward: { coins: 300 * t, xp: 50 }, text: `Do ${t} flip${t > 1 ? 's' : ''} today` }; },
    runs: () => { const t = Math.round(3 + s); return { id: '', kind: 'runs', target: t, reward: { coins: 120 * t, xp: 30 }, text: `Finish ${t} runs today` }; },
    airtime: () => { const t = Math.round(6 * s); return { id: '', kind: 'airtime', target: t, reward: { coins: 60 * t, xp: 40 }, text: `Spend ${t} s in the air today` }; },
    'world-distance': () => {
      const w = WORLD_BY_ID[pick(ownedWorlds)] ?? WORLDS[0]; const t = round(300 * s, 50);
      return { id: '', kind: 'world-distance', target: t, worldId: w.id, reward: { coins: Math.round(t * 1.1), xp: 50 }, text: `Reach ${t} m in ${w.name}` };
    },
    'vehicle-distance': () => {
      const v = VEHICLES.find((x) => x.id === pick(ownedVehicles)) ?? VEHICLES[0]; const t = round(300 * s, 50);
      return { id: '', kind: 'vehicle-distance', target: t, vehicleId: v.id, reward: { coins: Math.round(t * 1.1), xp: 50 }, text: `Drive ${t} m with ${v.name} in one run` };
    },
  } as Record<MissionKind, () => Mission>;
  Object.assign(make, extra);
  const kinds = Object.keys(make) as MissionKind[];
  const chosen: MissionKind[] = [];
  while (chosen.length < Math.min(count, kinds.length)) { const k = pick(kinds); if (!chosen.includes(k)) chosen.push(k); }
  return chosen.map((k, i) => ({ ...make[k](), id: `${day}-${i}` }));
}

/** New progress value for a mission after one run. One-run goals keep the best, daily totals add up. */
export function missionProgress(m: Mission, current: number, run: RunSummary): number {
  switch (m.kind) {
    case 'distance': return Math.max(current, run.distance);
    case 'coins': return current + run.coins;
    case 'flips': return current + run.flips;
    case 'gems': return current + run.gems;
    case 'run-coins': return Math.max(current, run.coins);
    case 'run-flips': return Math.max(current, run.flips);
    case 'runs': return current + 1;
    case 'airtime': return Math.round((current + run.airTime) * 10) / 10;
    case 'world-distance': return run.worldId === m.worldId ? Math.max(current, run.distance) : current;
    case 'vehicle-distance': return run.vehicleId === m.vehicleId ? Math.max(current, run.distance) : current;
  }
}

// ------------------------------------------------------------------ distance milestones
/** Every 100 m pays a bonus that grows with distance: +10 at 100 m, +20 at 200 m, +30 at 300 m… */
export const MILESTONE_STEP = 100;
export const milestoneCoins = (k: number): number => 10 * k;
/** Total milestone coins for a distance (before the world's coin multiplier). */
export const milestoneTotal = (distance: number): number => { const n = Math.floor(distance / MILESTONE_STEP); return 5 * n * (n + 1); };

// ------------------------------------------------------------------ run plausibility (anti-cheat)
/** Fastest believable average speed, m/s, including nitro and downhill (supercar tops out near 42 m/s). */
export const MAX_AVG_SPEED = 55;
export const MAX_RUN_MS = 45 * 60 * 1000;

/**
 * Server-side sanity checks on a reported run. These bound what a tampered client can claim; they
 * cannot prove a run is genuine (that would need a deterministic input replay — see docs).
 */
export function checkRun(run: RunSummary, elapsedMs: number): { ok: true } | { ok: false; reason: string } {
  const secs = elapsedMs / 1000;
  const nums = [run.distance, run.coins, run.gems, run.flips, run.airTime];
  if (nums.some((n) => typeof n !== 'number' || !Number.isFinite(n) || n < 0)) return { ok: false, reason: 'bad-numbers' };
  if (!WORLD_BY_ID[run.worldId]) return { ok: false, reason: 'bad-world' };
  if (elapsedMs > MAX_RUN_MS) return { ok: false, reason: 'too-long' };
  if (run.distance > secs * MAX_AVG_SPEED + 20) return { ok: false, reason: 'too-fast' };
  if (run.airTime > secs + 1) return { ok: false, reason: 'air-time' };
  if (run.flips > run.airTime / 0.6 + 1) return { ok: false, reason: 'flips' };
  const mult = WORLD_BY_ID[run.worldId].coinMultiplier;
  const coinCap = (run.distance * 15 + 400 + milestoneTotal(run.distance)) * mult + run.flips * FLIP_COIN_BONUS + run.airTime * 25;
  if (run.coins > coinCap) return { ok: false, reason: 'coins' };
  if (run.gems > run.distance / 150 + 2) return { ok: false, reason: 'gems' };
  return { ok: true };
}

export const PX_PER_M = PX_PER_METRE;
