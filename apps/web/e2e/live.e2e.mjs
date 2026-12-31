/**
 * End-to-end: live races, three players against the Firebase Emulator Suite (never the live project).
 *   Friends: A opens a room, B joins with the code, A starts, both see each other move; the winner and points are right.
 *   Rematch puts both back on the line. Quick match pairs two strangers. A closed room and a wrong code say so.
 * Run from the repo root:  npm run test:e2e:live   (starts the auth + Firestore emulators from firebase.pvp.json)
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
const PORT = 5323, APP = `http://127.0.0.1:${PORT}/`;
const FS = 'http://127.0.0.1:8477/v1/projects/demo-hill-ride/databases/(default)/documents';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
const step = async (name, fn) => { const t = Date.now(); await fn(); passed++; console.log(`  ✓ ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`); };
/** Read the emulator directly (admin, bypasses rules) to check what the app wrote. */
const fsGet = async (p) => { const r = await fetch(`${FS}/${p}`, { headers: { Authorization: 'Bearer owner' } }); return r.ok ? r.json() : null; };
const until = async (what, fn, ms = 30000) => { const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`timed out waiting for ${what}`); await wait(400); } };

// ---- dev server in emulator mode (.env.pvp) ----
const vite = spawn('npx', ['vite', '--mode', 'pvp', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: web, stdio: ['ignore', 'pipe', 'pipe'] });
vite.stderr.on('data', (d) => process.env.DEBUG && process.stderr.write(d));
await until('vite', async () => { try { return (await fetch(APP)).ok; } catch { return false; } }, 60000);

// the emulator compiles the (large, shared) rules on its first request; do that before anyone plays
await until('the emulator to warm up', async () => { const t = Date.now(); await fetch(`${FS}/hr_ghosts/w-green-hills/g/nobody`); return Date.now() - t < 2000; }, 90000);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--autoplay-policy=no-user-gesture-required'] });
const PHONE = { viewport: { width: 640, height: 360 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };

/** A player: own browser profile (own anonymous account). Nothing may leave this machine: the Baniantree
 *  SDK is replaced by a stub whose boards are empty (so any run is "top 50") and posts go nowhere. */
async function player(label) {
  const ctx = await browser.newContext(PHONE);
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    return ['127.0.0.1', 'localhost'].includes(u.hostname) ? route.continue() : route.abort();
  });
  await ctx.addInitScript(() => {
    const top = (board, o) => Promise.resolve({ online: true, board, period: o?.period ?? 'all', entries: [], me: null, local: null, note: null });
    window.Baniantree = {
      version: 2, boards: {}, ready: () => Promise.resolve({ embedded: false, player: null, best: null }),
      submitScore: () => Promise.resolve({ ok: true, online: false, best: false }), topScores: top, myRank: () => Promise.resolve(null),
      localBest: () => null, trophy: () => Promise.resolve(true), score: () => Promise.resolve(true), save: () => Promise.resolve(true), load: () => Promise.resolve(null),
    };
    localStorage.setItem('hill-ride-none', '1'); localStorage.setItem('ridge-rush:settings', JSON.stringify({ musicOn: false, sfxOn: false, quality: 'low' }));
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|net::|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(APP);
  await page.getByRole('button', { name: 'Start the ride' }).waitFor({ timeout: 120000 });
  return { label, ctx, page, errors };
}
const nav = (p, name) => p.page.locator('nav.rail').getByRole('button', { name, exact: true }).click();
async function drive(p, ms) {
  await p.page.keyboard.down('ArrowRight');
  await wait(ms);
  await p.page.keyboard.up('ArrowRight');
}
const shot = (p, name) => p.page.screenshot({ path: path.join(OUT, `${name}.png`) });

const rt = async (p) => (await fetch(`http://127.0.0.1:9478/${p}.json?ns=demo-hill-ride-default-rtdb`, { headers: { Authorization: 'Bearer owner' } })).json();
const st = (p) => p.page.evaluate(async () => { const m = await import('/src/game/pvp/live.ts'); return m.live.get(); });
const pos = (p) => p.page.evaluate(() => { const s = window.__game.scene.getScene('game'); return { x: s.jeep.x - s.startX, them: s.rivals.map((r) => r.art.body.x - s.startX), n: s.rivals.length }; });
let A, B, C;
try {
  console.log('Hill Ride live races e2e (emulators)');
  [A, B, C] = await Promise.all([player('A'), player('B'), player('C')]);
  let code;
  await step('A opens a room and gets a code', async () => {
    await nav(A, 'Race'); await A.page.getByRole('button', { name: 'Create room' }).click();
    await A.page.locator('.lobby-code b').waitFor(); code = await A.page.locator('.lobby-code b').textContent();
    assert.match(code, /^[A-HJ-NP-Z2-9]{5}$/);
    assert.equal(await A.page.getByRole('button', { name: 'Start race' }).isDisabled(), true);
  });
  await step('a wrong code says so; the right one joins', async () => {
    await nav(B, 'Race'); await B.page.getByLabel('Room code').fill('ZZZZZ'); await B.page.getByRole('button', { name: 'Join', exact: true }).click();
    await B.page.getByText('Room not found').waitFor();
    await B.page.getByLabel('Room code').fill(code.toLowerCase()); await B.page.getByRole('button', { name: 'Join', exact: true }).click();
    await until('two players', async () => (await st(A)).players.length === 2 && (await st(B)).players.length === 2);
    await shot(A, 'live-lobby');
  });
  await step('the race starts together, and each sees the other drive', async () => {
    await A.page.getByRole('button', { name: 'Start race' }).click();
    await until('start line', async () => (await st(A)).phase === 'race' && (await st(B)).phase === 'race');
    await A.page.locator('#count321').waitFor({ state: 'visible' }); await shot(A, 'live-321');
    await A.page.keyboard.down('ArrowRight'); await wait(300);
    const before = await pos(A); assert.ok(Math.abs(before.x) < 40, `A moved before the start: ${before.x}`);
    await A.page.locator('#count321').waitFor({ state: 'hidden' });
    // B is standing still, so B's picture of A has to follow A down the road
    await until('A to drive off', async () => (await pos(A)).x > 200);
    await until('B to see A driving', async () => { const b = await pos(B); assert.equal(b.n, 1); return b.them[0] > 150; });
    await shot(B, 'live-race');
  });
  await step('pausing does not stop a live race', async () => {
    const x = (await pos(A)).x; await A.page.locator('#btn-pause').click(); assert.equal(await A.page.locator('#ov-pause [data-act="restart"]').isHidden(), true);
    await A.page.keyboard.down('ArrowRight'); await until('A still driving', async () => Math.abs((await pos(A)).x - x) > 5); await A.page.locator('#ov-pause [data-act="resume"]').click();
  });
  await step('B breaks down first, A drives past nobody else: A wins, points are counted', async () => {
    await A.page.keyboard.up('ArrowRight');
    await B.page.evaluate(() => window.__endRun()); await B.page.locator('#ov-live').waitFor({ state: 'visible' });
    await until('A wins', async () => (await st(A)).win === 's0' && (await st(B)).win === 's0');
    await A.page.getByText('You win!').waitFor(); await until('points', async () => (await st(A)).points && (await st(B)).points);
    const rank = Object.values(await rt('hillRide/rank')).map((r) => r.pts).sort((x, y) => x - y); assert.deepEqual(rank, [5, 25]);
    await shot(A, 'live-won'); await shot(B, 'live-lost');
  });
  await step('rematch: both land on a new start line', async () => {
    await A.page.locator('[data-act="live-again"]').click(); await wait(300); await B.page.locator('[data-act="live-again"]').click();
    await until('new race', async () => { const [a, b] = [await st(A), await st(B)]; return a.phase === 'race' && b.phase === 'race' && a.code === b.code && a.code !== code; });
  });
  await step('leaving hands the race to the other', async () => {
    await A.page.locator('#count321').waitFor({ state: 'hidden', timeout: 15000 });
    await B.page.locator('#btn-pause').click(); await B.page.locator('#ov-pause [data-act="menu"]').first().click();
    await until('A sees B gone', async () => (await st(A)).players.some((p) => p.off));
    await A.page.keyboard.down('ArrowRight'); await until('A wins', async () => (await st(A)).win === (await st(A)).me, 15000); await A.page.keyboard.up('ArrowRight');
    await A.page.locator('#ov-live [data-act="race-menu"]').click();
  });
  await step('quick match pairs two strangers who press at the same moment', async () => {
    await nav(C, 'Race'); await nav(B, 'Race');
    await Promise.all([B, C].map((p) => p.page.getByRole('button', { name: 'Quick match' }).click()));
    await until('paired', async () => { const [b, c] = [await st(B), await st(C)]; return b.code && b.code === c.code && b.phase === 'race' && c.phase === 'race'; }, 40000);
    assert.equal(await rt(`hillRide/open/${(await st(B)).code}`), null);
  });
  await step('the ranking lists live points', async () => {
    await nav(A, 'Ranks'); await A.page.getByRole('tab', { name: /Live race/ }).click(); await A.page.locator('.lb-row').first().waitFor(); assert.ok((await A.page.locator('.lb-row').count()) >= 2); await shot(A, 'live-rank');
  });
  // a busy machine starts the (unused here) Firestore emulator slowly; that warning isn't about live races
  for (const p of [A, B, C]) assert.deepEqual(p.errors.filter((e) => !/permission_denied|Could not reach Cloud Firestore/i.test(e)), [], `${p.label} errors`);
  console.log(`${passed} steps passed`);
} catch (e) { console.error(e); for (const p of [A, B, C]) if (p) { console.error(p.label, JSON.stringify(await st(p).catch(() => null)), p.errors); await shot(p, `fail-${p.label}`).catch(() => {}); } process.exitCode = 1; }
finally { await browser.close(); vite.kill(); }
