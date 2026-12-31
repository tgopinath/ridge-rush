/* ---------- Baniantree account (games.baniantreee.com) ----------
   When Hill Ride runs inside the games site, the SDK sends trophies, the best
   distance and a small progress snapshot to the player's account. On its own,
   the SDK keeps them in this browser. Everything is optional: if the script is
   missing, blocked or offline, nothing here does anything. The snapshot only
   touches the local (device) save, never the Firebase account. */
import { GOALS } from '@shared/configs/goals';
import { VEHICLES, VEHICLE_BY_ID } from '@shared/configs/vehicles';
import { WORLDS, WORLD_BY_ID } from '@shared/configs/worlds';
import type { EventResult, EventRun } from './events';
import { profile, localSave, mergeIntoLocal, setAfterLocalCommit, type Profile } from './profile';

interface BtSdk {
  ready(): Promise<{ embedded: boolean }>;
  trophy(id: string, title: string, emoji: string): Promise<unknown>;
  score(n: number): Promise<unknown>;
  save(data: unknown): Promise<unknown>;
  load(): Promise<unknown>;
}
const sdk = (): BtSdk | undefined => (window as unknown as { Baniantree?: BtSdk }).Baniantree;

const sent = new Set<string>();
function award(id: string, title: string, emoji: string): void {
  if (sent.has(id)) return;
  try { const b = sdk(); if (b) { sent.add(id); void b.trophy(id, title, emoji); } } catch { /* optional */ }
}
let postedBest = 0;
function btScore(n: number): void {
  if (!(n > postedBest)) return;
  try { const b = sdk(); if (b) { postedBest = n; void b.score(n); } } catch { /* optional */ }
}

const bestDistance = (p: Profile) => Math.max(0, ...Object.values(p.best ?? {}).filter((n) => Number.isFinite(n)));
const TROPHIES: { id: string; title: string; emoji: string; has: (p: Profile) => boolean }[] = [
  { id: 'dist-500', title: 'Half a kilometre', emoji: '🛣️', has: (p) => bestDistance(p) >= 500 },
  { id: 'dist-1000', title: '1 km run', emoji: '🏁', has: (p) => bestDistance(p) >= 1000 },
  { id: 'dist-2000', title: '2 km hill legend', emoji: '🚀', has: (p) => bestDistance(p) >= 2000 },
  { id: 'garage-2', title: 'New ride', emoji: '🚙', has: (p) => p.ownedVehicles.length >= 2 },
  { id: 'garage-5', title: 'Five in the garage', emoji: '🚗', has: (p) => p.ownedVehicles.length >= 5 },
  { id: 'garage-full', title: 'Full garage', emoji: '🏆', has: (p) => VEHICLES.every((v) => p.ownedVehicles.includes(v.id)) },
  { id: 'world-desert', title: 'Desert Dunes unlocked', emoji: '🏜️', has: (p) => p.ownedWorlds.includes('desert') },
  { id: 'world-snow', title: 'Snow Mountains unlocked', emoji: '❄️', has: (p) => p.ownedWorlds.includes('snow') },
  { id: 'world-moon', title: 'Moon Mission unlocked', emoji: '🌙', has: (p) => p.ownedWorlds.includes('moon') },
  { id: 'world-8', title: 'Eight worlds unlocked', emoji: '🗺️', has: (p) => p.ownedWorlds.length >= 8 },
  { id: 'world-all', title: 'Every world unlocked', emoji: '🌍', has: (p) => WORLDS.every((w) => p.ownedWorlds.includes(w.id)) },
];

/** Trophies for the daily challenge, streaks and weekly medals. */
export function onEventResult(ev: EventRun, r: EventResult): void {
  if (ev.kind === 'daily' && r.reached) award('daily-first', 'Daily challenger', '📅');
  if (ev.kind === 'daily' && r.streak >= 3) award('daily-streak-3', 'Three-day streak', '🔥');
  if (ev.kind === 'daily' && r.streak >= 7) award('daily-streak-7', 'Week-long streak', '🗓️');
  if (ev.kind === 'weekly' && r.reached >= 1) award('weekly-bronze', 'Weekly event medal', '🥉');
  if (ev.kind === 'weekly' && r.reached >= 3) award('weekly-gold', 'Weekly event gold', '🥇');
  if (ev.kind === 'track' && r.best >= 500) award('track-500', 'Custom track 500 m', '🛠️');
}

function check(): void {
  try {
    if (!sdk()) return;
    const p = profile.get();
    for (const t of TROPHIES) if (t.has(p)) award(t.id, t.title, t.emoji);
    btScore(bestDistance(p));
  } catch { /* optional */ }
}

// ---- cloud save: compact snapshot of the device save, merged by max on load ----
interface Snap {
  v: 1; coins: number; gems: number; xp: number; runs: number; totalDistance: number;
  best: Record<string, number>; vehicles: string[]; worlds: string[]; upgrades: Record<string, Record<string, number>>;
  flips?: number; raceWins?: number; missionsDone?: number; goals?: Record<string, number>;
}
function snapshot(): Snap {
  const l = localSave();
  return { v: 1, coins: l.coins, gems: l.gems, xp: l.xp, runs: l.runs, totalDistance: l.totalDistance, best: l.best,
    vehicles: l.ownedVehicles, worlds: l.ownedWorlds, upgrades: l.upgrades,
    flips: l.flips ?? 0, raceWins: l.raceWins ?? 0, missionsDone: l.missionsDone ?? 0, goals: { ...l.goals } as Record<string, number> };
}

let cloudReady = false;
let cloudTimer: number | null = null;
function cloudSave(): void {
  if (!cloudReady) return;
  if (cloudTimer) clearTimeout(cloudTimer);
  cloudTimer = window.setTimeout(() => { try { void sdk()?.save(snapshot()); } catch { /* optional */ } }, 1500);
}

const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const max = (a: number, b: unknown) => (num(b) ? Math.max(a, b) : a);
function merge(l: Profile, s: Partial<Snap>): Profile {
  const best = { ...l.best };
  for (const [w, d] of Object.entries(s.best ?? {})) if (WORLD_BY_ID[w]) best[w] = max(best[w] ?? 0, d);
  const vehicles = [...l.ownedVehicles];
  for (const id of Array.isArray(s.vehicles) ? s.vehicles : []) if (VEHICLE_BY_ID[id] && !vehicles.includes(id)) vehicles.push(id);
  const worlds = [...l.ownedWorlds];
  for (const id of Array.isArray(s.worlds) ? s.worlds : []) if (WORLD_BY_ID[id] && !worlds.includes(id)) worlds.push(id);
  const upgrades = { ...l.upgrades };
  for (const [vid, lv] of Object.entries(s.upgrades ?? {})) {
    if (!VEHICLE_BY_ID[vid] || !lv || typeof lv !== 'object') continue;
    const cur: Record<string, number> = { ...upgrades[vid] };
    for (const [k, n] of Object.entries(lv)) cur[k] = max(cur[k] ?? 0, n);
    upgrades[vid] = cur as Profile['upgrades'][string];
  }
  // claimed steps never go back, so a new device can't collect the same reward twice
  const goals: Record<string, number> = { ...l.goals };
  for (const g of GOALS) { const n = max(goals[g.id] ?? 0, s.goals?.[g.id]); if (n) goals[g.id] = Math.min(n, g.steps.length); }
  return { ...l, coins: max(l.coins, s.coins), gems: max(l.gems, s.gems), xp: max(l.xp, s.xp), runs: max(l.runs, s.runs),
    totalDistance: max(l.totalDistance, s.totalDistance), best, ownedVehicles: vehicles, ownedWorlds: worlds, upgrades,
    flips: max(l.flips ?? 0, s.flips), raceWins: max(l.raceWins ?? 0, s.raceWins), missionsDone: max(l.missionsDone ?? 0, s.missionsDone), goals };
}

async function cloudLoad(): Promise<void> {
  try {
    const b = sdk();
    if (!b) return;
    profile.subscribe(check);
    check();
    if (!(await b.ready()).embedded) return;
    const s = (await b.load()) as Partial<Snap> | null;
    if (s && s.v === 1) mergeIntoLocal((l) => merge(l, s));
    cloudReady = true;
    setAfterLocalCommit(cloudSave);
    cloudSave();
    check();
  } catch { /* optional */ }
}

/** Call once at startup; waits for the async SDK script if it hasn't loaded yet. */
export function initBaniantree(): void {
  if (sdk()) void cloudLoad();
  else document.getElementById('btsdk')?.addEventListener('load', () => void cloudLoad());
}
