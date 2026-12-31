/* ---------- Cloud save blob: what goes into the Baniantree account ----------
   Hill Ride keeps its progress in the shared Baniantree account (Firestore bt_players/{uid},
   games['hill-ride'].save, a JSON string), the same slot the games site fills when the game runs
   there through the SDK. This file is pure: it turns the local profile into a blob and merges a
   blob back in. The local profile is always the working copy; the account is a mirror.

   Merge rules (offline-first, every device can play without the network):
   - counters (xp, runs, distance, flips, race wins, missions done, claimed goal steps): max
   - best distances and upgrade levels: max per world / per part
   - owned vehicles, worlds and cosmetics: union
   - name, paint jobs and selected vehicle/world: last writer wins (prefsAt)
   - coins and gems: a per-device ledger of earned/spent (max per device, balance = sum), so a
     purchase on one device is never undone by an older balance from another device
   - daily streak and today's missions: the later day wins; the same day merges by max/or
   The economy is client-side, like the other Baniantree games: nothing here is checked by a server. */
import { GOALS } from '@shared/configs/goals';
import { VEHICLE_BY_ID } from '@shared/configs/vehicles';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { COSMETIC_SLOTS, type CosmeticSlot } from '@shared/configs/cosmetics';
import type { MissionsDoc, DailyState } from '@shared/configs/progression';
import type { Customization } from '@shared/types/game';
import type { Profile } from './profile';

export const SLUG = 'hill-ride';
/** The games site refuses SDK saves over this size; keep the direct save the same. */
export const MAX_BLOB = 8000;

/** [earned, spent] per device id. */
export type Ledger = Record<string, [number, number]>;
export interface Ledgers { c: Ledger; g: Ledger }

export interface Blob {
  v: 1;
  coins: number; gems: number; xp: number; runs: number; totalDistance: number;
  best: Record<string, number>; vehicles: string[]; worlds: string[]; upgrades: Record<string, Record<string, number>>;
  flips?: number; raceWins?: number; missionsDone?: number; goals?: Record<string, number>;
  // added with the account save (older blobs from the games site don't have these)
  ledger?: Ledgers;
  cosmetics?: string[];
  custom?: Record<string, Partial<Customization>>;
  name?: string;
  sel?: { v: string; w: string };
  prefsAt?: number;
  daily?: DailyState;
  missions?: MissionsDoc;
}

const num = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const int = (n: unknown) => (num(n) && n > 0 ? Math.floor(n) : 0);
const max = (a: number, b: unknown) => (num(b) ? Math.max(a, b) : a);
const sum = (l: Ledger) => Object.values(l).reduce((a, [e, s]) => a + e - s, 0);

/** A ledger that explains the current balance, for a profile saved before ledgers existed. */
export function ensureLedger(p: Profile, device: string): Profile {
  if (p.ledger && sum(p.ledger.c) === p.coins && sum(p.ledger.g) === p.gems) return p;
  // missing (old save) or out of step (edited by hand): this device "earned" the difference
  const c: Ledger = { ...p.ledger?.c }, g: Ledger = { ...p.ledger?.g };
  const fix = (l: Ledger, want: number) => {
    const d = want - sum(l);
    const [e, s] = l[device] ?? [0, 0];
    l[device] = d >= 0 ? [e + d, s] : [e, s - d];
  };
  fix(c, p.coins); fix(g, p.gems);
  return { ...p, ledger: { c, g } };
}

const prefsOf = (p: Profile) => JSON.stringify([p.name, p.custom, p.selectedVehicle, p.selectedWorld]);

/**
 * Called for every change the game makes to the local profile (not for merges): books coin and
 * gem changes to this device's ledger and stamps preference changes.
 */
export function recordLocal(prev: Profile, next: Profile, device: string, now = Date.now()): Profile {
  const base = ensureLedger(prev, device);
  const c = { ...base.ledger!.c }, g = { ...base.ledger!.g };
  const book = (l: Ledger, d: number) => {
    if (!d) return;
    const [e, s] = l[device] ?? [0, 0];
    l[device] = d > 0 ? [e + d, s] : [e, s - d];
  };
  book(c, next.coins - prev.coins); book(g, next.gems - prev.gems);
  const prefsAt = prefsOf(prev) !== prefsOf(next) ? now : next.prefsAt ?? prev.prefsAt;
  return { ...next, ledger: { c, g }, prefsAt };
}

/** The blob for the account (no device id in it). */
export function toBlob(p: Profile): Blob {
  return {
    v: 1, coins: int(p.coins), gems: int(p.gems), xp: int(p.xp), runs: int(p.runs), totalDistance: int(p.totalDistance),
    best: p.best, vehicles: p.ownedVehicles, worlds: p.ownedWorlds, upgrades: p.upgrades,
    flips: int(p.flips), raceWins: int(p.raceWins), missionsDone: int(p.missionsDone), goals: { ...p.goals } as Record<string, number>,
    ledger: p.ledger, cosmetics: p.ownedCosmetics, custom: p.custom, name: p.name,
    sel: { v: p.selectedVehicle, w: p.selectedWorld }, prefsAt: p.prefsAt ?? 0, daily: p.daily, missions: p.missions,
  };
}

/** The blob, made to fit MAX_BLOB: today's missions, then paint jobs, are left out of a very large save. */
export function fitBlob(p: Profile): Blob {
  const full = toBlob(p);
  if (JSON.stringify(full).length <= MAX_BLOB) return full;
  const noMissions = { ...full, missions: undefined };
  if (JSON.stringify(noMissions).length <= MAX_BLOB) return noMissions;
  return { ...noMissions, custom: undefined };
}

/** Parses a stored blob; null for anything that isn't one of ours. */
export function parseBlob(raw: unknown): Partial<Blob> | null {
  try {
    const b = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return b && typeof b === 'object' && (b as Blob).v === 1 ? (b as Partial<Blob>) : null;
  } catch { return null; }
}

const cleanLedger = (l: unknown): Ledger => {
  const out: Ledger = {};
  if (!l || typeof l !== 'object') return out;
  for (const [k, v] of Object.entries(l as Record<string, unknown>)) {
    if (Array.isArray(v) && num(v[0]) && num(v[1]) && v[0] >= 0 && v[1] >= 0 && k.length <= 40) out[k] = [Math.floor(v[0]), Math.floor(v[1])];
  }
  return out;
};
const mergeLedger = (a: Ledger, b: Ledger): Ledger => {
  const out: Ledger = { ...a };
  for (const [k, [e, s]] of Object.entries(b)) { const [e0, s0] = out[k] ?? [0, 0]; out[k] = [Math.max(e0, e), Math.max(s0, s)]; }
  return out;
};
const validCosmetic = (key: unknown): key is string => {
  if (typeof key !== 'string') return false;
  const [slot, id] = key.split(':');
  return !!COSMETIC_SLOTS[slot as CosmeticSlot]?.some((c) => c.id === id);
};

function mergeMissions(l: MissionsDoc, r: unknown): MissionsDoc {
  const m = r as MissionsDoc;
  if (!m || typeof m.day !== 'string' || !Array.isArray(m.list) || !Array.isArray(m.progress) || !Array.isArray(m.claimed)) return l;
  if (!l || m.day > l.day) return m;
  if (m.day < l.day) return l;
  const same = l.list.length === m.list.length && l.list.every((x, i) => x.id === m.list[i]?.id);
  if (!same) {
    // two different lists for the same day (rolled on two devices): keep the one played more
    const done = (x: MissionsDoc) => x.claimed.filter(Boolean).length * 10 + x.list.reduce((a, mi, i) => a + Math.min(1, (x.progress[i] ?? 0) / (mi.target || 1)), 0);
    return done(m) > done(l) ? m : l;
  }
  return {
    ...l, progress: l.progress.map((p, i) => max(p, m.progress[i])), claimed: l.claimed.map((c, i) => c || m.claimed[i] === true),
    bonus: l.bonus || m.bonus === true || undefined,
  };
}
function mergeDaily(l: DailyState, r: unknown): DailyState {
  const d = r as DailyState;
  if (!d || typeof d !== 'object' || (d.lastDay !== null && typeof d.lastDay !== 'string') || !num(d.streak)) return l;
  if (!l?.lastDay) return d.lastDay ? d : l;
  if (!d.lastDay || d.lastDay < l.lastDay) return l;
  if (d.lastDay > l.lastDay) return d;
  return { lastDay: l.lastDay, streak: Math.max(l.streak, d.streak) };
}

/**
 * Merges an account blob into the local profile. Never loses anything either side earned;
 * idempotent (merging the same blob twice changes nothing). `device` is this device's ledger id.
 */
export function mergeBlob(local: Profile, s: Partial<Blob>, device: string): Profile {
  const l = ensureLedger(local, device);
  const best = { ...l.best };
  for (const [w, d] of Object.entries(s.best ?? {})) if (WORLD_BY_ID[w]) best[w] = max(best[w] ?? 0, d);
  const vehicles = [...l.ownedVehicles];
  for (const id of Array.isArray(s.vehicles) ? s.vehicles : []) if (VEHICLE_BY_ID[id] && !vehicles.includes(id)) vehicles.push(id);
  const worlds = [...l.ownedWorlds];
  for (const id of Array.isArray(s.worlds) ? s.worlds : []) if (WORLD_BY_ID[id] && !worlds.includes(id)) worlds.push(id);
  const cosmetics = [...l.ownedCosmetics];
  for (const k of Array.isArray(s.cosmetics) ? s.cosmetics : []) if (validCosmetic(k) && !cosmetics.includes(k)) cosmetics.push(k);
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

  // coins and gems: ledgers when both sides have them, else the old "keep the larger balance"
  let c = l.ledger!.c, g = l.ledger!.g;
  if (s.ledger && typeof s.ledger === 'object') {
    c = mergeLedger(c, cleanLedger(s.ledger.c)); g = mergeLedger(g, cleanLedger(s.ledger.g));
  } else {
    const top = (led: Ledger, want: unknown) => {
      const d = int(want) - sum(led);
      if (d <= 0) return led;
      const [e, sp] = led[device] ?? [0, 0];
      return { ...led, [device]: [e + d, sp] as [number, number] };
    };
    c = top(c, s.coins); g = top(g, s.gems);
  }

  // preferences: the newer side wins; vehicles only one side has customised are kept
  let { name, custom, selectedVehicle, selectedWorld, prefsAt } = l;
  if (num(s.prefsAt) && s.prefsAt > (prefsAt ?? 0)) {
    if (typeof s.name === 'string' && s.name.trim()) name = s.name.trim().slice(0, 16);
    const rc: Record<string, Customization> = {};
    for (const [vid, cu] of Object.entries(s.custom ?? {})) if (VEHICLE_BY_ID[vid] && cu && typeof cu === 'object') rc[vid] = { ...custom[vid], ...cu } as Customization;
    custom = { ...custom, ...rc };
    if (s.sel && vehicles.includes(s.sel.v)) selectedVehicle = s.sel.v;
    if (s.sel && worlds.includes(s.sel.w)) selectedWorld = s.sel.w;
    prefsAt = s.prefsAt;
  } else {
    for (const [vid, cu] of Object.entries(s.custom ?? {})) if (VEHICLE_BY_ID[vid] && !custom[vid] && cu && typeof cu === 'object') custom = { ...custom, [vid]: cu as Customization };
  }

  return {
    ...l, name, custom, selectedVehicle, selectedWorld, prefsAt,
    coins: Math.max(0, sum(c)), gems: Math.max(0, sum(g)), ledger: { c, g },
    xp: max(l.xp, s.xp), runs: max(l.runs, s.runs), totalDistance: max(l.totalDistance, s.totalDistance),
    best, ownedVehicles: vehicles, ownedWorlds: worlds, ownedCosmetics: cosmetics, upgrades, goals,
    flips: max(l.flips ?? 0, s.flips), raceWins: max(l.raceWins ?? 0, s.raceWins), missionsDone: max(l.missionsDone ?? 0, s.missionsDone),
    daily: mergeDaily(l.daily, s.daily), missions: mergeMissions(l.missions, s.missions),
  };
}

/** The longest run in any world, for the account's per-game best. */
export const bestDistance = (p: Profile) => Math.max(0, ...Object.values(p.best ?? {}).filter((n) => Number.isFinite(n)));
