/* ---------- Daily challenge, weekly event and custom tracks ----------
   Everything here is worked out from the date or from a short track code, so it
   works offline and every player gets the same course on the same day. Event
   runs are practice for the economy: they don't bank coins, XP or world bests
   (so a flat custom track can't be farmed); they keep their own bests here. */
import { WORLDS, WORLD_BY_ID } from '@shared/configs/worlds';
import { dayKey } from '@shared/configs/progression';
import type { WorldDef } from '@shared/types/game';
import { hash1 } from './rng';
import { groundFn, type CustomTrack } from './customTrack';
import { decodeCustomTrack, encodeCustomTrack, extractCode } from './trackCode';

export type Shape = WorldDef['shape'];
export type Rule = 'normal' | 'fragile' | 'low-gravity' | 'heavy';
export interface EventRun {
  id: string;            // storage key, e.g. daily-2026-12-16, week-2026-12-14, track-<code>
  kind: 'daily' | 'weekly' | 'track';
  title: string;
  worldId: string;
  seed: number;
  shape: Shape;
  rule: Rule;
  goals: number[];       // metres; one goal for daily, bronze/silver/gold for weekly, none for tracks
  /** hand-drawn ground, items, checkpoints and finish (tracks made in the editor) */
  custom?: CustomTrack;
  /** test drive from the editor: nothing is recorded and the HUD offers a way back */
  test?: boolean;
  /** share code the run was built from */
  code?: string;
}

export const RULES: Record<Rule, { label: string; damage: number; gravity: number }> = {
  normal: { label: 'Standard rules', damage: 1, gravity: 1 },
  fragile: { label: 'Fragile: double damage', damage: 2, gravity: 1 },
  'low-gravity': { label: 'Low gravity', damage: 1, gravity: 0.7 },
  heavy: { label: 'Heavy gravity', damage: 1, gravity: 1.2 },
};

const dayNum = (key: string) => Math.floor(Date.parse(`${key}T00:00:00Z`) / 86400000);
const pick = <T,>(list: T[], r: number) => list[Math.floor(r * list.length) % list.length];

export function dailyChallenge(now = Date.now()): EventRun {
  const key = dayKey(now), n = dayNum(key);
  // the first four worlds only: everyone can drive the daily, whatever they own
  const world = pick(WORLDS.slice(0, 4), hash1(n, 11));
  const rule = pick<Rule>(['normal', 'normal', 'fragile', 'low-gravity', 'heavy'], hash1(n, 12));
  const goal = 100 * Math.round(5 + hash1(n, 13) * 7); // 500–1200 m
  return { id: `daily-${key}`, kind: 'daily', title: 'Daily challenge', worldId: world.id, seed: 100000 + Math.floor(hash1(n, 14) * 900000), shape: world.shape, rule, goals: [rule === 'fragile' ? Math.round(goal * 0.6 / 100) * 100 : goal] };
}

/** Weeks start on Monday (UTC). */
export function weekKey(now = Date.now()): string {
  const d = new Date(now); const dow = (d.getUTCDay() + 6) % 7;
  return dayKey(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow));
}

const WEEKLY: { title: string; world: string; rule: Rule; tweak: Partial<Shape> }[] = [
  { title: 'Ramp Week', world: 'desert', rule: 'normal', tweak: { ramps: 1.8 } },
  { title: 'Moon Hop', world: 'moon', rule: 'low-gravity', tweak: {} },
  { title: 'Bumpy Roads', world: 'green-hills', rule: 'normal', tweak: { bumps: 2 } },
  { title: 'Glass Axles', world: 'snow', rule: 'fragile', tweak: {} },
  { title: 'Mountain Pass', world: 'green-hills', rule: 'heavy', tweak: { climb: 1.6 } },
];

export function weeklyEvent(now = Date.now()): EventRun & { endsAt: number } {
  const key = weekKey(now), n = Math.floor(dayNum(key) / 7);
  const e = WEEKLY[((n % WEEKLY.length) + WEEKLY.length) % WEEKLY.length];
  const world = WORLD_BY_ID[e.world];
  return {
    id: `week-${key}`, kind: 'weekly', title: e.title, worldId: world.id, seed: 500000 + (n % 100000), shape: { ...world.shape, ...e.tweak },
    rule: e.rule, goals: e.rule === 'fragile' ? [300, 600, 1000] : [600, 1200, 2000], endsAt: Date.parse(`${key}T00:00:00Z`) + 7 * 86400000,
  };
}

// ---- custom tracks: "<world>.<seed>.<six digits>" e.g. "1.48213.574310" ----
export const SHAPE_KEYS: (keyof Shape)[] = ['roll', 'hills', 'bumps', 'climb', 'ramps', 'craters'];
export const SHAPE_LABELS: Record<keyof Shape, string> = { roll: 'Rolling', hills: 'Hills', bumps: 'Bumps', climb: 'Climbs', ramps: 'Jumps', craters: 'Craters' };
const toDigit = (v: number) => Math.max(0, Math.min(9, Math.round(v / 0.2)));

export function encodeTrack(worldId: string, seed: number, shape: Shape): string {
  const w = Math.max(0, WORLDS.findIndex((x) => x.id === worldId));
  return `${w}.${Math.abs(Math.floor(seed)) % 1000000}.${SHAPE_KEYS.map((k) => toDigit(shape[k])).join('')}`;
}

/** Old slider codes ("1.48213.574310") only. */
export function decodeSliderTrack(code: string): EventRun | null {
  const m = /^(\d{1,2})\.(\d{1,6})\.(\d{6})$/.exec(code.trim());
  if (!m || !WORLDS[+m[1]]) return null;
  const world = WORLDS[+m[1]];
  const shape = Object.fromEntries(SHAPE_KEYS.map((k, i) => [k, +m[3][i] * 0.2])) as unknown as Shape;
  const canon = `${m[1]}.${+m[2]}.${m[3]}`;
  return { id: `track-${canon}`, kind: 'track', title: `Custom track ${canon}`, worldId: world.id, seed: +m[2], shape, rule: 'normal', goals: [], code: canon };
}

/** Short stable id for a long code, so local bests stay keyed per track. */
function codeId(code: string): string {
  let a = 0x811c9dc5, b = 0x9e3779b1;
  for (let i = 0; i < code.length; i++) { const c = code.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822507); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** Run for a hand-drawn track. */
export function customRun(track: CustomTrack, opts: { test?: boolean } = {}): EventRun {
  const code = encodeCustomTrack(track);
  const world = WORLD_BY_ID[track.worldId] ?? WORLDS[0];
  return {
    id: `track-${codeId(code)}`, kind: 'track', title: track.name || 'Custom track', worldId: world.id, seed: world.seed, shape: world.shape,
    rule: 'normal', goals: [], custom: track, test: opts.test, code,
  };
}

/** Any share code (old slider code, new drawn-track code, or a pasted link containing one). */
export function decodeTrack(text: string): EventRun | null {
  const code = extractCode(text);
  const old = decodeSliderTrack(code);
  if (old) return old;
  const t = decodeCustomTrack(code);
  return t ? customRun(t) : null;
}

export function trackLink(code: string): string {
  return `${location.origin}${location.pathname}?track=${encodeURIComponent(code)}`;
}

/** World as the run sees it: same art and physics, event seed/shape, rule gravity. */
export function eventWorld(ev: EventRun): WorldDef {
  const base = WORLD_BY_ID[ev.worldId] ?? WORLDS[0];
  return { ...base, seed: ev.seed, shape: ev.shape, gravity: base.gravity * RULES[ev.rule].gravity, ground: ev.custom ? groundFn(ev.custom) : undefined };
}

// ---- local bests and daily streak ----
const KEY = 'hill-ride-events';
interface Store { best: Record<string, number>; streak: { lastDay: string | null; count: number }; times?: Record<string, number> }
function read(): Store {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '') as Store; if (s && s.best) return s; } catch { /* fresh */ }
  return { best: {}, streak: { lastDay: null, count: 0 } };
}
const listeners = new Set<() => void>();
let cache = read();
export const eventStore = {
  get: () => cache,
  subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
};

export interface EventResult { best: number; newBest: boolean; reached: number; firstClear: boolean; streak: number; time?: number; bestTime?: number }

/** Records a finished event run. `reached` = number of goals now met. */
export function recordEvent(ev: EventRun, distance: number, now = Date.now(), finishTime?: number): EventResult {
  const s = read();
  const prev = s.best[ev.id] ?? 0;
  const best = Math.max(prev, distance);
  const before = ev.goals.filter((g) => prev >= g).length;
  const reached = ev.goals.filter((g) => best >= g).length;
  if (ev.kind === 'daily' && reached > 0 && before === 0) {
    const today = dayKey(now);
    const yesterday = dayKey(now - 86400000);
    s.streak = { lastDay: today, count: s.streak.lastDay === yesterday ? s.streak.count + 1 : s.streak.lastDay === today ? s.streak.count : 1 };
  }
  // keep the store small: drop daily/weekly bests older than ~3 weeks
  const cutoff = dayKey(now - 21 * 86400000);
  for (const k of Object.keys(s.best)) { const d = /^(daily|week)-(.+)$/.exec(k); if (d && d[2] < cutoff) delete s.best[k]; }
  s.best[ev.id] = best;
  let bestTime: number | undefined;
  if (finishTime !== undefined) {
    s.times = s.times ?? {};
    bestTime = Math.min(s.times[ev.id] ?? Infinity, finishTime);
    s.times[ev.id] = bestTime;
  } else bestTime = s.times?.[ev.id];
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
  cache = s; listeners.forEach((f) => f());
  return { best, newBest: distance > prev, reached, firstClear: reached > before, streak: s.streak.count, time: finishTime, bestTime };
}

export const streakAlive = (s: Store, now = Date.now()) => s.streak.lastDay === dayKey(now) || s.streak.lastDay === dayKey(now - 86400000) ? s.streak.count : 0;
