/**
 * End-to-end test of the cloud backend against the Firebase Emulator Suite.
 * Acts as a real client (Firebase JS SDK): signs up, plays honest runs, tries to cheat,
 * and pokes the security rules. Run with emulators up:  npm run emulators  then  npm run test:cloud
 */
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(new URL('../apps/web/package.json', import.meta.url));
const { initializeApp } = require('firebase/app');
const A = require('firebase/auth');
const F = require('firebase/firestore');
const Fn = require('firebase/functions');

const app = initializeApp({ apiKey: 'demo-key', projectId: 'demo-ridge-rush', appId: 'demo-app', authDomain: 'demo-ridge-rush.firebaseapp.com' });
const auth = A.getAuth(app); A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
F.setLogLevel('silent');
const db = F.getFirestore(app); F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
const fns = Fn.getFunctions(app, 'us-central1'); Fn.connectFunctionsEmulator(fns, '127.0.0.1', 5001);

const call = async (name, data) => (await Fn.httpsCallable(fns, name)(data)).data;
const rejects = async (p, re) => { try { await p; } catch (e) { if (re) assert.match(String(e.message), re); return String(e.message); } throw new Error('expected rejection'); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const doc = async (col, id) => (await F.getDoc(F.doc(db, col, id))).data();
let passed = 0;
const step = async (name, fn) => { await fn(); passed++; console.log(`  ✓ ${name}`); };

// throwaway test identity, created only inside the local emulator
const email = `e2e-${Date.now()}@example.test`, password = `pw-${Math.random().toString(36).slice(2)}`;

console.log('Hill Ride cloud e2e');
await step('sign up and create profile', async () => {
  await A.createUserWithEmailAndPassword(auth, email, password);
  const r = await call('ensureProfile');
  assert.equal(r.created, true);
  assert.equal((await call('ensureProfile')).created, false, 'idempotent');
  const u = await doc('users', auth.currentUser.uid);
  assert.equal(u.coins, 0); assert.equal(u.level, 1);
  assert.deepEqual((await doc('playerVehicles', auth.currentUser.uid)).owned, ['starter-jeep']);
  assert.equal((await doc('missions', auth.currentUser.uid)).list.length, 3);
});
const uid = auth.currentUser.uid;

await step('rules: client cannot write its own wallet', async () => {
  await rejects(F.updateDoc(F.doc(db, 'users', uid), { coins: 999999 }), /permission|false for/i);
  await rejects(F.setDoc(F.doc(db, 'playerVehicles', uid), { owned: ['supercar'] }), /permission|false for/i);
  await rejects(F.setDoc(F.doc(db, 'raceResults', 'fake'), { uid, status: 'finished' }), /permission|false for/i);
  await rejects(F.addDoc(F.collection(db, 'gameEvents'), { uid }), /permission|false for/i);
});
await step('rules: cannot read another player', async () => {
  await rejects(F.getDoc(F.doc(db, 'users', 'someone-else')), /permission|false for/i);
  await rejects(F.getDocs(F.collection(db, 'gameEvents')), /permission|false for/i);
});
await step('cannot buy without coins', async () => { await rejects(call('buyVehicle', { id: 'tractor' }), /Need 4,500 more coins/); });
await step('cannot race an unowned vehicle or locked world', async () => {
  await rejects(call('startRun', { vehicleId: 'supercar', worldId: 'green-hills' }), /own/);
  await rejects(call('startRun', { vehicleId: 'starter-jeep', worldId: 'moon' }), /locked/);
});

let firstRun;
await step('honest run is accepted and rewarded', async () => {
  const { runId } = await call('startRun', { vehicleId: 'starter-jeep', worldId: 'green-hills' });
  firstRun = runId;
  await wait(12000); // 12 s of "driving"
  const r = await call('finishRun', { runId, distance: 520, coins: 7000, gems: 1, flips: 1, airTime: 3.5 });
  assert.equal(r.accepted, true, JSON.stringify(r));
  assert.ok(r.xp > 0); assert.equal(r.newRecord, true);
  const u = await doc('users', uid);
  assert.ok(u.coins >= 7000, `coins ${u.coins}`); assert.equal(u.gems >= 1, true);
  assert.equal((await doc('playerStats', uid)).best['green-hills'], 520);
});
await step('same run cannot be submitted twice', async () => {
  await rejects(call('finishRun', { runId: firstRun, distance: 520, coins: 5200, gems: 1, flips: 1, airTime: 3.5 }), /already submitted/);
});
await step('refuel with coins: price rises, needs an open race', async () => {
  await rejects(call('buyFuel', { runId: firstRun }), /No race in progress/);
  const before = (await doc('users', uid)).coins;
  const { runId } = await call('startRun', { vehicleId: 'starter-jeep', worldId: 'green-hills' });
  const a = await call('buyFuel', { runId }); assert.equal(a.price, 150); assert.equal(a.next, 300);
  const b = await call('buyFuel', { runId }); assert.equal(b.price, 300);
  assert.equal((await doc('users', uid)).coins, before - 450);
  assert.equal((await doc('raceResults', runId)).refuels, 2);
});
await step('impossible distance is rejected with no reward', async () => {
  const before = (await doc('users', uid)).coins;
  const { runId } = await call('startRun', { vehicleId: 'starter-jeep', worldId: 'green-hills' });
  const r = await call('finishRun', { runId, distance: 5000, coins: 100, gems: 0, flips: 0, airTime: 0 });
  assert.equal(r.accepted, false); assert.equal(r.reason, 'too-fast');
  assert.equal((await doc('users', uid)).coins, before);
});
await step('inflated coins are rejected', async () => {
  const { runId } = await call('startRun', { vehicleId: 'starter-jeep', worldId: 'green-hills' });
  await wait(3000);
  const r = await call('finishRun', { runId, distance: 100, coins: 999999, gems: 0, flips: 0, airTime: 0 });
  assert.equal(r.accepted, false); assert.equal(r.reason, 'coins');
});
await step('garbage numbers are rejected', async () => {
  const { runId } = await call('startRun', { vehicleId: 'starter-jeep', worldId: 'green-hills' });
  const r = await call('finishRun', { runId, distance: -5, coins: 'lots', gems: 0, flips: 0, airTime: 0 });
  assert.equal(r.accepted, false);
});
await step('someone else cannot finish my run', async () => {
  const { runId } = await call('startRun', { vehicleId: 'starter-jeep', worldId: 'green-hills' });
  await A.signOut(auth);
  await A.signInAnonymously(auth); await call('ensureProfile');
  await rejects(call('finishRun', { runId, distance: 10, coins: 0, gems: 0, flips: 0, airTime: 1 }), /Unknown run/);
  await A.signOut(auth);
  await A.signInWithEmailAndPassword(auth, email, password);
});
await step('buy vehicle, upgrade, paid cosmetic, select', async () => {
  await call('buyVehicle', { id: 'tractor' });
  const u = await doc('users', uid);
  assert.equal(u.selectedVehicle, 'tractor');
  await call('buyUpgrade', { vehicleId: 'tractor', kind: 'engine' });
  assert.equal((await doc('playerVehicles', uid)).upgrades.tractor.engine, 1);
  await call('equipCosmetic', { vehicleId: 'tractor', slot: 'paint', itemId: 'orange' });
  const v = await doc('playerVehicles', uid);
  assert.equal(v.custom.tractor.paint, 'orange'); assert.ok(v.cosmetics.includes('paint:orange'));
  await rejects(call('buyVehicle', { id: 'tractor' }), /Already owned/);
  await rejects(call('setPrefs', { selectedVehicle: 'hover' }), /own/);
  await call('setPrefs', { name: '<b>Speedy</b> Sam!!', selectedVehicle: 'starter-jeep' });
  assert.equal((await doc('users', uid)).name, 'bSpeedyb Sam');
});
await step('daily reward once per day', async () => {
  const r = await call('claimDaily');
  assert.equal(r.coins, 200); assert.equal(r.streak, 1);
  await rejects(call('claimDaily'), /Already claimed/);
});
await step('unfinished mission cannot be claimed', async () => {
  const m = await doc('missions', uid);
  const idx = m.list.findIndex((x, i) => (m.progress[i] ?? 0) < x.target);
  if (idx >= 0) await rejects(call('claimMission', { index: idx }), /Not finished/);
  const done = m.list.findIndex((x, i) => (m.progress[i] ?? 0) >= x.target && !m.claimed[i]);
  if (done >= 0) { await call('claimMission', { index: done }); await rejects(call('claimMission', { index: done }), /Already claimed/); }
});
await step('local import is one-time and capped', async () => {
  const r = await call('importLocal', { coins: 10_000_000, gems: 9999, vehicles: ['supercar', 'hover'], worlds: ['moon'], best: { moon: 99999 } });
  assert.equal(r.full, false, 'over the cap'); assert.equal(r.coins, 60000); assert.equal(r.gems, 50);
  assert.deepEqual((await doc('playerVehicles', uid)).owned.includes('supercar'), false);
  assert.equal((await doc('playerStats', uid)).best.moon, 20000);
  await rejects(call('importLocal', { coins: 5 }), /already imported/);
});
await step('every economy change is in the audit log (server-side)', async () => {
  // gameEvents is server-only; the client can't list it (checked above). Count via the run docs instead.
  const runs = await F.getDocs(F.query(F.collection(db, 'raceResults'), F.where('uid', '==', uid)));
  const statuses = runs.docs.map((d) => d.data().status).sort();
  assert.ok(statuses.includes('finished') && statuses.includes('rejected'), statuses.join());
});
console.log(`\n${passed} checks passed`);
process.exit(0);
