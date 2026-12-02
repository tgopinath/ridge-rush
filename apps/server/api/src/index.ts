/**
 * Hill Ride Cloud Functions — the only code allowed to change a player's economy.
 * Clients can read their own documents but can never write them (see firestore.rules); every
 * coin, gem, purchase, reward and record goes through these callables, inside transactions.
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp, type Transaction, type DocumentReference } from 'firebase-admin/firestore';
import { onCall, HttpsError, type CallableRequest } from 'firebase-functions/v2/https';
import { setGlobalOptions } from 'firebase-functions/v2';
import { VEHICLE_BY_ID } from '../../../../shared/configs/vehicles';
import { WORLD_BY_ID } from '../../../../shared/configs/worlds';
import { MAX_LEVEL, ZERO_LEVELS, upgradePrice, UPGRADES, type UpgradeLevels } from '../../../../shared/configs/upgrades';
import { COSMETIC_SLOTS, type CosmeticSlot } from '../../../../shared/configs/cosmetics';
import {
  checkRun, refuelPrice, MAX_REFUELS, dailyStatus, dayKey, DAILY_REWARDS, generateMissions, levelFromXp, levelUps, missionProgress, xpForRun,
  type MissionsDoc, type RunSummary, type DailyState,
} from '../../../../shared/configs/progression';
import type { Customization, UpgradeKind } from '../../../../shared/types/game';

initializeApp();
setGlobalOptions({ region: 'us-central1', maxInstances: 10 });
const db = getFirestore();

// ------------------------------------------------------------------ documents
interface UserDoc { name: string; xp: number; level: number; coins: number; gems: number; selectedVehicle: string; selectedWorld: string; importedLocal: boolean; createdAt: Timestamp }
interface StatsDoc { runs: number; totalDistance: number; best: Record<string, number>; flips: number; airTime: number }
interface VehiclesDoc { owned: string[]; upgrades: Record<string, UpgradeLevels>; custom: Record<string, Customization>; cosmetics: string[] }
interface WorldsDoc { owned: string[] }
interface MissionsState extends MissionsDoc { daily: DailyState }

const refs = (uid: string) => ({
  user: db.doc(`users/${uid}`) as DocumentReference<UserDoc>,
  stats: db.doc(`playerStats/${uid}`) as DocumentReference<StatsDoc>,
  vehicles: db.doc(`playerVehicles/${uid}`) as DocumentReference<VehiclesDoc>,
  worlds: db.doc(`playerWorlds/${uid}`) as DocumentReference<WorldsDoc>,
  missions: db.doc(`missions/${uid}`) as DocumentReference<MissionsState>,
});

const defaultCustom = (id: string): Customization => ({ paint: VEHICLE_BY_ID[id]?.defaultPaint ?? 'red', rim: 'spoke', tyre: 'lug', sticker: 'none', skin: 'solid', helmet: 'amber', jacket: 'blue' });
const freeCosmetics = () => (Object.keys(COSMETIC_SLOTS) as CosmeticSlot[]).flatMap((s) => COSMETIC_SLOTS[s].filter((c) => c.price === 0).map((c) => `${s}:${c.id}`));

function authed(req: CallableRequest): string {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in first.');
  return req.auth.uid;
}
const fail = (msg: string): never => { throw new HttpsError('failed-precondition', msg); };
const event = (tx: Transaction, uid: string, type: string, data: Record<string, unknown>) =>
  tx.create(db.collection('gameEvents').doc(), { uid, type, data, at: FieldValue.serverTimestamp() });

async function load(tx: Transaction, uid: string) {
  const r = refs(uid);
  const [u, s, v, w, m] = await Promise.all([tx.get(r.user), tx.get(r.stats), tx.get(r.vehicles), tx.get(r.worlds), tx.get(r.missions)]);
  if (!u.exists || !s.exists || !v.exists || !w.exists || !m.exists) fail('Profile not set up yet.');
  return { r, user: u.data()!, stats: s.data()!, vehicles: v.data()!, worlds: w.data()!, missions: m.data()! };
}

/** Today's missions, regenerated when the UTC day changes. */
function freshMissions(uid: string, m: MissionsState, level: number, worlds: string[], vehicles: string[], now: number): MissionsState {
  const day = dayKey(now);
  if (m.day === day) return m;
  const list = generateMissions(uid, day, level, worlds, vehicles);
  return { ...m, day, list, progress: list.map(() => 0), claimed: list.map(() => false) };
}

// ------------------------------------------------------------------ profile
/** Creates the player's documents on first sign-in (idempotent) and refreshes today's missions. */
export const ensureProfile = onCall(async (req) => {
  const uid = authed(req);
  const now = Date.now();
  return db.runTransaction(async (tx) => {
    const r = refs(uid);
    const [u, m, v, w] = await Promise.all([tx.get(r.user), tx.get(r.missions), tx.get(r.vehicles), tx.get(r.worlds)]);
    if (!u.exists) {
      const list = generateMissions(uid, dayKey(now), 1, ['green-hills'], ['starter-jeep']);
      const name = (req.auth?.token.name as string | undefined)?.slice(0, 16) || 'Driver';
      tx.create(r.user, { name, xp: 0, level: 1, coins: 0, gems: 0, selectedVehicle: 'starter-jeep', selectedWorld: 'green-hills', importedLocal: false, createdAt: Timestamp.now() });
      tx.create(r.stats, { runs: 0, totalDistance: 0, best: {}, flips: 0, airTime: 0 });
      tx.create(r.vehicles, { owned: ['starter-jeep'], upgrades: { 'starter-jeep': { ...ZERO_LEVELS } }, custom: { 'starter-jeep': defaultCustom('starter-jeep') }, cosmetics: freeCosmetics() });
      tx.create(r.worlds, { owned: ['green-hills'] });
      tx.create(r.missions, { day: dayKey(now), list, progress: list.map(() => 0), claimed: list.map(() => false), daily: { lastDay: null, streak: 0 } });
      event(tx, uid, 'profile-created', {});
      return { created: true };
    }
    if (m.exists) {
      const user = u.data()!;
      const next = freshMissions(uid, m.data()!, user.level, w.data()?.owned ?? ['green-hills'], v.data()?.owned ?? ['starter-jeep'], now);
      if (next !== m.data()) tx.set(r.missions, next);
    }
    return { created: false };
  });
});

/**
 * One-time import of progress made offline before signing in. Capped: a tampered local save can
 * bring at most this much value into the cloud account.
 */
const IMPORT_CAP = 60000;
export const importLocal = onCall(async (req) => {
  const uid = authed(req);
  const d = (req.data ?? {}) as { coins?: number; gems?: number; best?: Record<string, number>; vehicles?: string[]; worlds?: string[]; upgrades?: Record<string, UpgradeLevels> };
  return db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    if (p.user.importedLocal) fail('Local progress was already imported.');
    const vehicles = (d.vehicles ?? []).filter((id) => VEHICLE_BY_ID[id] && id !== 'starter-jeep');
    const worlds = (d.worlds ?? []).filter((id) => WORLD_BY_ID[id] && id !== 'green-hills');
    let value = vehicles.reduce((a, id) => a + VEHICLE_BY_ID[id].price, 0) + worlds.reduce((a, id) => a + WORLD_BY_ID[id].price, 0);
    const upgrades: Record<string, UpgradeLevels> = {};
    for (const id of ['starter-jeep', ...vehicles]) {
      const lv = { ...ZERO_LEVELS };
      for (const u of UPGRADES) {
        const target = Math.max(0, Math.min(MAX_LEVEL, Math.floor(d.upgrades?.[id]?.[u.kind] ?? 0)));
        for (let l = 1; l <= target; l++) value += upgradePrice(VEHICLE_BY_ID[id], u.kind, l);
        lv[u.kind] = target;
      }
      upgrades[id] = lv;
    }
    const coins = Math.max(0, Math.floor(d.coins ?? 0)), gems = Math.max(0, Math.min(50, Math.floor(d.gems ?? 0)));
    const full = value + coins <= IMPORT_CAP;
    const grantCoins = full ? coins : Math.min(coins, IMPORT_CAP);
    const best: Record<string, number> = { ...p.stats.best };
    for (const [w, m] of Object.entries(d.best ?? {})) if (WORLD_BY_ID[w] && Number.isFinite(m)) best[w] = Math.max(best[w] ?? 0, Math.min(20000, Math.floor(m)));
    tx.update(p.r.user, { importedLocal: true, coins: FieldValue.increment(grantCoins), gems: FieldValue.increment(gems) });
    tx.update(p.r.stats, { best });
    if (full) {
      tx.update(p.r.vehicles, {
        owned: [...new Set([...p.vehicles.owned, ...vehicles])],
        upgrades: { ...p.vehicles.upgrades, ...upgrades },
        custom: { ...Object.fromEntries(vehicles.map((id) => [id, defaultCustom(id)])), ...p.vehicles.custom },
      });
      tx.update(p.r.worlds, { owned: [...new Set([...p.worlds.owned, ...worlds])] });
    }
    event(tx, uid, 'import-local', { full, value, coins: grantCoins, gems });
    return { full, coins: grantCoins, gems, vehicles: full ? vehicles.length : 0, worlds: full ? worlds.length : 0 };
  });
});

export const setPrefs = onCall(async (req) => {
  const uid = authed(req);
  const d = (req.data ?? {}) as { name?: string; selectedVehicle?: string; selectedWorld?: string };
  return db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    const patch: Partial<UserDoc> = {};
    if (typeof d.name === 'string') patch.name = d.name.replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 16) || 'Driver';
    if (d.selectedVehicle) { if (!p.vehicles.owned.includes(d.selectedVehicle)) fail('You don’t own that vehicle.'); patch.selectedVehicle = d.selectedVehicle; }
    if (d.selectedWorld) { if (!p.worlds.owned.includes(d.selectedWorld)) fail('That world is locked.'); patch.selectedWorld = d.selectedWorld; }
    tx.update(p.r.user, patch);
    return { ok: true };
  });
});

// ------------------------------------------------------------------ shop
export const buyVehicle = onCall(async (req) => {
  const uid = authed(req);
  const id = String(req.data?.id ?? '');
  const v = VEHICLE_BY_ID[id] ?? fail('Unknown vehicle.');
  return db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    if (p.vehicles.owned.includes(id)) fail('Already owned.');
    if (p.user.coins < v.price) fail(`Need ${(v.price - p.user.coins).toLocaleString()} more coins`);
    tx.update(p.r.user, { coins: p.user.coins - v.price, selectedVehicle: id });
    tx.update(p.r.vehicles, { owned: [...p.vehicles.owned, id], [`upgrades.${id}`]: { ...ZERO_LEVELS }, [`custom.${id}`]: defaultCustom(id) });
    event(tx, uid, 'buy-vehicle', { id, price: v.price });
    return { ok: true };
  });
});

export const buyUpgrade = onCall(async (req) => {
  const uid = authed(req);
  const id = String(req.data?.vehicleId ?? ''), kind = String(req.data?.kind ?? '') as UpgradeKind;
  const v = VEHICLE_BY_ID[id] ?? fail('Unknown vehicle.');
  if (!UPGRADES.some((u) => u.kind === kind)) fail('Unknown upgrade.');
  return db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    if (!p.vehicles.owned.includes(id)) fail('Buy the vehicle first.');
    const lv = { ...ZERO_LEVELS, ...p.vehicles.upgrades[id] };
    if (lv[kind] >= MAX_LEVEL) fail('Maxed out.');
    const price = upgradePrice(v, kind, lv[kind] + 1);
    if (p.user.coins < price) fail(`Need ${(price - p.user.coins).toLocaleString()} more coins`);
    tx.update(p.r.user, { coins: p.user.coins - price });
    tx.update(p.r.vehicles, { [`upgrades.${id}.${kind}`]: lv[kind] + 1 });
    event(tx, uid, 'buy-upgrade', { id, kind, level: lv[kind] + 1, price });
    return { ok: true };
  });
});

export const equipCosmetic = onCall(async (req) => {
  const uid = authed(req);
  const vehicleId = String(req.data?.vehicleId ?? ''), slot = String(req.data?.slot ?? '') as CosmeticSlot, itemId = String(req.data?.itemId ?? '');
  const item = COSMETIC_SLOTS[slot]?.find((c) => c.id === itemId) ?? fail('Unknown item.');
  return db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    if (!p.vehicles.owned.includes(vehicleId)) fail('Buy the vehicle first.');
    const key = `${slot}:${item.id}`;
    const userPatch: Partial<UserDoc> = {};
    const vehPatch: Record<string, unknown> = { [`custom.${vehicleId}.${slot}`]: item.id };
    if (!p.vehicles.cosmetics.includes(key)) {
      const wallet = item.currency === 'gems' ? p.user.gems : p.user.coins;
      if (wallet < item.price) fail(`Need ${(item.price - wallet).toLocaleString()} more ${item.currency}`);
      userPatch[item.currency] = wallet - item.price;
      vehPatch.cosmetics = [...p.vehicles.cosmetics, key];
      event(tx, uid, 'buy-cosmetic', { key, price: item.price, currency: item.currency });
    }
    if (!p.vehicles.custom[vehicleId]) vehPatch[`custom.${vehicleId}`] = { ...defaultCustom(vehicleId), [slot]: item.id };
    if (Object.keys(userPatch).length) tx.update(p.r.user, userPatch);
    tx.update(p.r.vehicles, vehPatch);
    return { ok: true };
  });
});

export const buyWorld = onCall(async (req) => {
  const uid = authed(req);
  const id = String(req.data?.id ?? '');
  const w = WORLD_BY_ID[id] ?? fail('Unknown world.');
  return db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    if (p.worlds.owned.includes(id)) fail('Already unlocked.');
    if (p.user.coins < w.price) fail(`Need ${(w.price - p.user.coins).toLocaleString()} more coins`);
    tx.update(p.r.user, { coins: p.user.coins - w.price, selectedWorld: id });
    tx.update(p.r.worlds, { owned: [...p.worlds.owned, id] });
    event(tx, uid, 'buy-world', { id, price: w.price });
    return { ok: true };
  });
});

// ------------------------------------------------------------------ runs
/** Opens a run: the server notes the start time, so it can judge the reported result later. */
export const startRun = onCall(async (req) => {
  const uid = authed(req);
  const vehicleId = String(req.data?.vehicleId ?? ''), worldId = String(req.data?.worldId ?? '');
  const run = db.collection('raceResults').doc();
  await db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    if (!p.vehicles.owned.includes(vehicleId)) fail('You don’t own that vehicle.');
    if (!p.worlds.owned.includes(worldId)) fail('That world is locked.');
    tx.create(run, { uid, vehicleId, worldId, status: 'started', startedAt: FieldValue.serverTimestamp() });
  });
  return { runId: run.id };
});

/**
 * Closes a run exactly once, checks it is plausible for the time it took, then grants coins, gems
 * and XP, updates records and mission progress. A rejected run grants nothing.
 */
export const finishRun = onCall(async (req) => {
  const uid = authed(req);
  const d = req.data ?? {};
  const runRef = db.doc(`raceResults/${String(d.runId ?? 'x')}`);
  const now = Date.now();
  return db.runTransaction(async (tx) => {
    const runSnap = await tx.get(runRef);
    const p = await load(tx, uid);
    const run = runSnap.data();
    if (!run || run.uid !== uid) fail('Unknown run.');
    if (run!.status !== 'started') fail('This run was already submitted.');
    const summary: RunSummary = {
      distance: Math.floor(Number(d.distance)), coins: Math.floor(Number(d.coins)), gems: Math.floor(Number(d.gems)),
      flips: Math.floor(Number(d.flips)), airTime: Number(d.airTime), worldId: run!.worldId, vehicleId: run!.vehicleId,
    };
    const elapsed = now - (run!.startedAt as Timestamp).toMillis();
    const verdict = checkRun(summary, elapsed);
    if (!verdict.ok) {
      tx.update(runRef, { status: 'rejected', reason: verdict.reason, finishedAt: FieldValue.serverTimestamp(), reported: summary });
      event(tx, uid, 'run-rejected', { runId: runRef.id, reason: verdict.reason, elapsed, ...summary });
      return { accepted: false, reason: verdict.reason };
    }
    const xp = xpForRun(summary);
    const ups = levelUps(p.user.xp, p.user.xp + xp);
    const prevBest = p.stats.best[summary.worldId] ?? 0;
    const newRecord = summary.distance > prevBest;
    // missions
    const m = freshMissions(uid, p.missions, p.user.level, p.worlds.owned, p.vehicles.owned, now);
    const progress = m.list.map((mi, i) => Math.min(mi.target, missionProgress(mi, m.progress[i] ?? 0, summary)));
    const completed = m.list.filter((mi, i) => progress[i] >= mi.target && (m.progress[i] ?? 0) < mi.target).map((mi) => mi.text);

    tx.update(p.r.user, {
      coins: p.user.coins + summary.coins + ups.coins, gems: p.user.gems + summary.gems + ups.gems,
      xp: p.user.xp + xp, level: levelFromXp(p.user.xp + xp).level,
    });
    tx.update(p.r.stats, {
      runs: p.stats.runs + 1, totalDistance: p.stats.totalDistance + summary.distance, flips: p.stats.flips + summary.flips,
      airTime: p.stats.airTime + summary.airTime, [`best.${summary.worldId}`]: Math.max(prevBest, summary.distance),
    });
    tx.set(p.r.missions, { ...m, progress });
    tx.update(runRef, { status: 'finished', finishedAt: FieldValue.serverTimestamp(), result: summary, xp, elapsedMs: elapsed });
    return { accepted: true, xp, levelUp: ups.to > ups.from ? ups : null, best: Math.max(prevBest, summary.distance), newRecord, completed };
  });
});

/** Refill the tank mid-race with coins from the wallet. Price rises with each refuel in the run. */
export const buyFuel = onCall(async (req) => {
  const uid = authed(req);
  const runRef = db.doc(`raceResults/${String(req.data?.runId ?? 'x')}`);
  return db.runTransaction(async (tx) => {
    const runSnap = await tx.get(runRef);
    const p = await load(tx, uid);
    const run = runSnap.data();
    if (!run || run.uid !== uid || run.status !== 'started') fail('No race in progress.');
    const n = Number(run!.refuels ?? 0);
    if (n >= MAX_REFUELS) fail('No more refuels this race.');
    const price = refuelPrice(n);
    if (p.user.coins < price) fail(`Need ${(price - p.user.coins).toLocaleString()} more coins`);
    tx.update(p.r.user, { coins: p.user.coins - price });
    tx.update(runRef, { refuels: n + 1 });
    event(tx, uid, 'buy-fuel', { runId: runRef.id, price, n: n + 1 });
    return { price, refuels: n + 1, next: refuelPrice(n + 1) };
  });
});

// ------------------------------------------------------------------ rewards
export const claimDaily = onCall(async (req) => {
  const uid = authed(req);
  const today = dayKey(Date.now());
  return db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    const st = dailyStatus(p.missions.daily ?? { lastDay: null, streak: 0 }, today);
    if (!st.canClaim) fail('Already claimed today — come back tomorrow.');
    const reward = DAILY_REWARDS[st.index];
    tx.update(p.r.user, { coins: p.user.coins + reward.coins, gems: p.user.gems + reward.gems });
    tx.update(p.r.missions, { daily: { lastDay: today, streak: st.streakAfter } });
    event(tx, uid, 'claim-daily', { day: today, streak: st.streakAfter, ...reward });
    return { ...reward, streak: st.streakAfter };
  });
});

export const claimMission = onCall(async (req) => {
  const uid = authed(req);
  const index = Number(req.data?.index);
  return db.runTransaction(async (tx) => {
    const p = await load(tx, uid);
    const m = p.missions;
    if (m.day !== dayKey(Date.now())) fail('That mission has expired.');
    const mission = m.list[index] ?? fail('Unknown mission.');
    if (m.claimed[index]) fail('Already claimed.');
    if ((m.progress[index] ?? 0) < mission.target) fail('Not finished yet.');
    const ups = levelUps(p.user.xp, p.user.xp + mission.reward.xp);
    tx.update(p.r.user, {
      coins: p.user.coins + mission.reward.coins + ups.coins, gems: p.user.gems + ups.gems,
      xp: p.user.xp + mission.reward.xp, level: levelFromXp(p.user.xp + mission.reward.xp).level,
    });
    tx.update(p.r.missions, { claimed: m.claimed.map((c, i) => c || i === index) });
    event(tx, uid, 'claim-mission', { id: mission.id, ...mission.reward });
    return { ...mission.reward, levelUp: ups.to > ups.from ? ups : null };
  });
});
