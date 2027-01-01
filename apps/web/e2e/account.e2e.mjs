/**
 * End-to-end: the cloud save in the Baniantree account, against the Firebase Emulator Suite (never the
 * live project), with the real shared BANIANTREE ACCOUNT rules block (fetched by scripts/fetch-bt-rules.mjs).
 *   Device A has progress from before accounts: it becomes a guest and its progress lands in
 *   bt_players/{uid}.games['hill-ride'].save. A continues with Google (same id). Offline, A buys a world;
 *   it syncs by itself once A is back online.
 *   Device B (other progress) continues with a Google account that already plays other games: it switches
 *   to it, the two progresses merge and the other games' data stays.
 *   Device C (new) continues with A's Google account and gets A's progress.
 *   The rules refuse writes outside the allowed shape and other players' documents.
 * Run from the repo root:  npm run test:e2e:account
 * Needs Google Chrome (Playwright channel 'chrome'). Screenshots (360 px wide) go to $SHOTS_DIR or e2e/shots/.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.join(here, '..');
const require = createRequire(path.join(web, 'package.json'));
const { chromium } = require('playwright-core');
const OUT = process.env.SHOTS_DIR || path.join(here, 'shots');
mkdirSync(OUT, { recursive: true });
const PORT = 5322, APP = `http://127.0.0.1:${PORT}/`;
const FS = 'http://127.0.0.1:8477/v1/projects/demo-hill-ride/databases/(default)/documents';
const AUTH = 'http://127.0.0.1:9477/identitytoolkit.googleapis.com/v1';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
const step = async (name, fn) => { const t = Date.now(); await fn(); passed++; console.log(`  ✓ ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`); };
const until = async (what, fn, ms = 90000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`timed out waiting for ${what}`); await wait(300); } };

// ---- Firestore REST helpers (admin = "Bearer owner" bypasses the rules; a user token goes through them) ----
const val = (v) => {
  if (v === null || v === undefined) return { nullValue: null };
  if (v === 'SERVER_TIME') return { timestampValue: new Date().toISOString() };
  if (typeof v === 'string') return { stringValue: v };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(val) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, val(x)])) } };
};
const unval = (v) => {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(unval);
  if ('mapValue' in v) return Object.fromEntries(Object.entries(v.mapValue.fields ?? {}).map(([k, x]) => [k, unval(x)]));
  return undefined;
};
const getDoc = async (p) => { const r = await fetch(`${FS}/${p}`, { headers: { Authorization: 'Bearer owner' } }); return r.ok ? unval({ mapValue: await r.json() }) : null; };
const adminSet = async (p, data) => {
  const r = await fetch(`${FS}/${p}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'content-type': 'application/json' }, body: JSON.stringify({ fields: val(data).mapValue.fields }) });
  assert.ok(r.ok, `admin write ${p}: ${r.status}`);
};
/** A write through the rules with the user's token; returns the HTTP status. updatedAt = request.time via a transform. */
const userWrite = async (token, p, data) => {
  const body = {
    writes: [{ update: { name: `projects/demo-hill-ride/databases/(default)/documents/${p}`, fields: val(data).mapValue.fields }, updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }] }],
  };
  const r = await fetch(`${FS.replace(/\/documents$/, '/documents')}:commit`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.status;
};
const googleUser = async (sub, email, name) => {
  const r = await fetch(`${AUTH}/accounts:signInWithIdp?key=demo-key`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ requestUri: 'http://localhost', returnSecureToken: true, postBody: `id_token=${encodeURIComponent(JSON.stringify({ sub, email, email_verified: true, name }))}&providerId=google.com` }),
  });
  const j = await r.json(); assert.ok(j.localId, JSON.stringify(j)); return j;
};
const blobOf = (doc) => JSON.parse(doc.games['hill-ride'].save);

// ---- dev server in emulator mode (.env.pvp) ----
const vite = spawn('npx', ['vite', '--mode', 'pvp', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: web, stdio: ['ignore', 'pipe', 'pipe'] });
vite.stderr.on('data', (d) => process.env.DEBUG && process.stderr.write(d));
await until('vite', async () => { try { return (await fetch(APP)).ok; } catch { return false; } }, 60000);
await until('the emulator to warm up', async () => { const t = Date.now(); await fetch(`${FS}/bt_players/nobody`); return Date.now() - t < 2000; }, 300000);

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] });
const PHONE = { viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

/** A device: own browser profile. Nothing leaves this machine: the Baniantree SDK is a stub (standalone, no boards). */
async function device(label, saved) {
  const ctx = await browser.newContext(PHONE);
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    return ['127.0.0.1', 'localhost'].includes(u.hostname) ? route.continue() : route.abort();
  });
  await ctx.addInitScript(([saved]) => {
    const top = (board, o) => Promise.resolve({ online: false, board, period: o?.period ?? 'all', entries: [], me: null, local: null, note: null });
    window.Baniantree = {
      version: 2, boards: {}, ready: () => Promise.resolve({ embedded: false, player: null, best: null }),
      submitScore: () => Promise.resolve({ ok: true, online: false, best: false }), topScores: top, myRank: () => Promise.resolve(null),
      localBest: () => null, trophy: () => Promise.resolve(true), score: () => Promise.resolve(true), save: () => Promise.resolve(true), load: () => Promise.resolve(null),
    };
    localStorage.setItem('ridge-rush:settings', JSON.stringify({ musicOn: false, sfxOn: false, quality: 'low' }));
    if (saved && !localStorage.getItem('ridge-rush:profile:v2')) localStorage.setItem('ridge-rush:profile:v2', JSON.stringify(saved));
  }, [saved ?? null]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|ERR_INTERNET_DISCONNECTED|net::|Failed to load resource|Could not reach Cloud Firestore|WebChannelConnection/.test(m.text())) errors.push(m.text()); });
  await page.goto(APP);
  try { await page.locator('nav.rail').waitFor({ timeout: 300000 }); }
  catch (e) { await page.screenshot({ path: path.join(OUT, `FAIL-${label}-start.png`) }); console.error(label, errors); throw e; }
  const d = {
    label, ctx, page, errors,
    session: () => page.evaluate(() => window.__hillRideAccount?.session() ?? null),
    profile: () => page.evaluate(() => JSON.parse(localStorage.getItem('ridge-rush:profile:v2') || 'null')),
    synced: async (after = 0) => until(`${label} to sync`, async () => { const s = await d.session(); return s && s.mode === 'cloud' && !s.syncing && s.syncedAt > after ? s : null; }),
    google: (claims) => page.evaluate((c) => window.__hillRideAccount.googleWithToken(c), claims),
    openAccount: async () => { await page.locator('.save-chip').click(); await page.getByRole('dialog', { name: 'Account' }).waitFor(); },
    closeAccount: () => page.getByRole('button', { name: 'Close' }).click(),
    shot: async (name) => { await wait(800); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); }, // after the sheet's open animation
  };
  return d;
}

// a player from before accounts: progress saved on the phone only, no ledger yet
const OLD_SAVE = {
  name: 'Asha', coins: 20000, gems: 15, xp: 2400, runs: 31, totalDistance: 25000, best: { 'green-hills': 1250, desert: 600 },
  ownedVehicles: ['starter-jeep'], ownedWorlds: ['green-hills', 'desert'], upgrades: { 'starter-jeep': { engine: 4, suspension: 2, tyres: 3, nitro: 1 } },
  selectedVehicle: 'starter-jeep', selectedWorld: 'green-hills', version: 3,
};

let A, B, C;
try {
  console.log('Hill Ride cloud save e2e (Baniantree account, emulators, real bt rules)');
  let uidA;

  await step('device A: old local progress becomes a guest account save (migration)', async () => {
    A = await device('A', OLD_SAVE);
    const s = await A.synced();
    assert.equal(s.account.guest, true);
    uidA = s.account.uid;
    const doc = await until('A doc', () => getDoc(`bt_players/${uidA}`));
    const b = blobOf(doc);
    assert.equal(b.coins, 20000); assert.equal(b.gems, 15); assert.equal(b.xp, 2400);
    assert.deepEqual(b.worlds.sort(), ['desert', 'green-hills']);
    assert.equal(b.upgrades['starter-jeep'].engine, 4);
    const [[, led]] = Object.entries(b.ledger.c);
    assert.deepEqual(led, [20000, 0]);
    assert.equal(doc.games['hill-ride'].best, 1250);
    assert.deepEqual(Object.keys(doc).sort(), ['coins', 'games', 'got', 'name', 'seen', 'updatedAt', 'xp']);
    await A.openAccount();
    await A.page.getByTestId('cloud-status').getByText(/Saved to your account/).waitFor();
    await A.page.getByText('Guest', { exact: true }).waitFor();
    await A.shot('account-guest-synced');
  });

  await step('the rules: wrong shape and other players are refused, the right shape is allowed', async () => {
    const anon = await (await fetch(`${AUTH}/accounts:signUp?key=demo-key`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"returnSecureToken":true}' })).json();
    const ok = { xp: 0, coins: 0, got: [], seen: [], games: { 'hill-ride': { save: '{"v":1}' } }, name: null };
    assert.equal(await userWrite(anon.idToken, `bt_players/${anon.localId}`, ok), 200);
    assert.equal(await userWrite(anon.idToken, `bt_players/${anon.localId}`, { ...ok, extra: 1 }), 403);
    assert.equal(await userWrite(anon.idToken, `bt_players/${uidA}`, ok), 403);
  });

  await step('A continues with Google: same id, status shows the Google account', async () => {
    const before = (await A.session()).syncedAt;
    assert.equal(await A.google({ sub: 'g-asha', email: 'asha@example.com', name: 'Asha K' }), 'linked');
    const s = await A.synced(before);
    assert.equal(s.account.uid, uidA);
    assert.equal(s.account.guest, false);
    await A.page.getByText('asha@example.com').first().waitFor();
    const doc = await getDoc(`bt_players/${uidA}`);
    assert.equal(doc.name, 'Asha K');
    await A.shot('account-google-synced');
    await A.closeAccount();
  });

  await step('A buys a world offline: saved on the device, synced by itself when back online', async () => {
    await A.ctx.setOffline(true);
    await A.page.locator('nav.rail').getByRole('button', { name: 'Worlds', exact: true }).click();
    await A.page.locator('article.world', { hasText: 'Snow Mountains' }).getByRole('button', { name: /Unlock for/ }).click();
    await until('the purchase', async () => (await A.profile()).ownedWorlds.includes('snow'));
    assert.equal((await A.profile()).coins, 8000);
    await until('offline status', async () => (await A.session()).mode === 'local', 40000);
    await A.page.locator('nav.rail').getByRole('button', { name: 'Home', exact: true }).click();
    await A.openAccount();
    await A.page.getByTestId('cloud-status').getByText(/Offline|Couldn’t reach/).waitFor();
    await A.shot('account-offline');
    let doc = await getDoc(`bt_players/${uidA}`);
    assert.ok(!blobOf(doc).worlds.includes('snow'), 'nothing reached the account while offline');
    await A.ctx.setOffline(false);
    doc = await until('the offline purchase to reach the account', async () => { const d = await getDoc(`bt_players/${uidA}`); return blobOf(d).worlds.includes('snow') ? d : null; }, 60000);
    const b = blobOf(doc);
    assert.equal(b.coins, 8000);
    const [[, led]] = Object.entries(b.ledger.c);
    assert.deepEqual(led, [20000, 12000]);
    await A.page.getByTestId('cloud-status').getByText(/Saved to your account/).waitFor({ timeout: 30000 });
    await A.closeAccount();
  });

  await step('device B switches to a Google account that already plays: both progresses merge, other games kept', async () => {
    const g = await googleUser('g-bala', 'bala@example.com', 'Bala');
    await adminSet(`bt_players/${g.localId}`, {
      xp: 77, coins: 33, got: ['first-game'], seen: ['boost'], name: 'Bala',
      games: {
        boost: { best: 12, plays: 4, save: '{"points":12}', updatedAt: 1 },
        'hill-ride': { best: 900, plays: 5, updatedAt: 1, save: JSON.stringify({ v: 1, coins: 700, gems: 2, xp: 300, runs: 5, totalDistance: 3000, best: { 'green-hills': 900 }, vehicles: ['starter-jeep', 'monster-truck'], worlds: ['green-hills'], upgrades: {}, ledger: { c: { other: [700, 0] }, g: { other: [2, 0] } } }) },
      },
      updatedAt: 'SERVER_TIME',
    });
    B = await device('B', { ...OLD_SAVE, name: 'B', coins: 300, gems: 0, xp: 50, runs: 2, totalDistance: 400, best: { 'green-hills': 200 }, ownedWorlds: ['green-hills'], upgrades: {} });
    const guest = await B.synced();
    assert.equal(await B.google({ sub: 'g-bala', email: 'bala@example.com', name: 'Bala' }), 'switched');
    const s = await B.synced(guest.syncedAt);
    assert.equal(s.account.uid, g.localId);
    const p = await B.profile();
    assert.equal(p.coins, 1000); // 300 from this device + 700 in the account
    assert.equal(p.xp, 300);
    assert.ok(p.ownedVehicles.includes('monster-truck'));
    const doc = await getDoc(`bt_players/${g.localId}`);
    assert.deepEqual(doc.games.boost, { best: 12, plays: 4, save: '{"points":12}', updatedAt: 1 });
    assert.equal(doc.xp, 77); assert.equal(doc.coins, 33); assert.deepEqual(doc.got, ['first-game']);
    assert.equal(blobOf(doc).coins, 1000);
    assert.equal(doc.games['hill-ride'].best, 900);
  });

  await step('device C (new) continues with A’s Google account and gets A’s progress', async () => {
    C = await device('C');
    const guest = await C.synced();
    assert.equal(await C.google({ sub: 'g-asha', email: 'asha@example.com', name: 'Asha K' }), 'switched');
    await C.synced(guest.syncedAt);
    const p = await C.profile();
    assert.equal(p.coins, 8000);
    assert.ok(p.ownedWorlds.includes('snow') && p.ownedWorlds.includes('desert'));
    assert.equal(p.best['green-hills'], 1250);
    assert.equal(p.name, 'Asha');
    await C.openAccount();
    await C.page.getByText('asha@example.com').first().waitFor();
    await C.shot('account-new-device-restored');
  });

  for (const d of [A, B, C]) assert.deepEqual(d.errors, [], `${d.label} page errors`);
  console.log(`\n${passed} steps passed. Screenshots in ${OUT}`);
} catch (e) {
  for (const d of [A, B, C].filter(Boolean)) { try { await d.shot(`FAIL-${d.label}`); } catch { /* closed */ } if (d.errors.length) console.error(d.label, d.errors); }
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  vite.kill();
}
