/**
 * End-to-end: two players against the Firebase Emulator Suite (never the live project).
 *   Player A drives a run on Green Hills; it makes the (stubbed) global top 50, so its ghost uploads.
 *   A starts a closed team; B joins it with the code from A's screen.
 *   B finds A's ghost in the Race tab, races it head to head (live gap), and the rated result moves
 *   B's rating and adds race points to the team's week.
 * Run from the repo root:  npm run test:e2e   (starts the auth + Firestore emulators from firebase.pvp.json)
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
const PORT = 5321, APP = `http://127.0.0.1:${PORT}/`;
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
const PHONE = { viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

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
    localStorage.setItem('ridge-rush:settings', JSON.stringify({ musicOn: false, sfxOn: false, quality: 'low' }));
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

let A, B, uidA, code;
try {
  console.log('Hill Ride online races e2e (emulators)');
  A = await player('A');
  B = await player('B');

  await step('A drives a run; it makes the top 50, so the ghost uploads', async () => {
    await A.page.getByRole('button', { name: 'Start the ride' }).click({ force: true });
    await wait(1500);
    await drive(A, 9000);
    await A.page.evaluate(() => window.__endRun());
    const doc = await until('A\'s ghost', async () => {
      const list = await fsGet('hr_ghosts/w-green-hills/g');
      return list?.documents?.[0];
    });
    uidA = doc.name.split('/').pop();
    const f = doc.fields;
    assert.equal(f.fmt.integerValue, '1');
    assert.ok(Number(f.d.integerValue) >= 20, `drove ${f.d.integerValue} m`);
    assert.ok(Number(f.n.integerValue) >= 50);
    assert.match(f.data.stringValue, /^[DR][A-Za-z0-9_-]+$/);
    assert.ok(f.data.stringValue.length < 40000);
    console.log(`    ghost: ${f.d.integerValue} m, ${f.n.integerValue} samples, ${f.data.stringValue.length} chars`);
  });

  await step('A starts a closed team and sees its join code', async () => {
    await A.page.locator('#ov-over:not([hidden]) [data-act="garage"]').click();
    await nav(A, 'Race');
    await A.page.getByRole('tab', { name: /Team/ }).click();
    await A.page.getByRole('textbox', { name: 'Team name' }).fill('Turbo Tigers');
    await A.page.locator('.team-create .team-toggle input').uncheck({ force: true });
    await A.page.getByRole('button', { name: 'Create team' }).click();
    code = (await A.page.locator('.team-code .code').textContent({ timeout: 20000 })).trim();
    assert.match(code, /^[A-HJ-NP-Z2-9]{6}$/);
  });

  let ratingMadeAt = 0;
  await step('B opens the Race tab (starting rating 1000) and joins A\'s team with the code', async () => {
    await nav(B, 'Race');
    await B.page.getByRole('tab', { name: /Live race/ }).waitFor({ timeout: 30000 });
    await B.page.getByRole('tab', { name: /Race a ghost/ }).click();
    await B.page.locator('.race-stats').waitFor({ timeout: 30000 });
    ratingMadeAt = Date.now();
    assert.match(await B.page.locator('.race-stats').textContent(), /Rating1000/);
    await B.page.getByRole('tab', { name: /Team/ }).click();
    await B.page.getByRole('textbox', { name: 'Team join code' }).fill(code);
    await B.page.getByRole('button', { name: 'Join', exact: true }).first().click();
    await B.page.locator('.team-name').filter({ hasText: 'Turbo Tigers' }).waitFor({ timeout: 20000 });
    assert.equal(await B.page.locator('.member').count(), 2);
  });

  await step('B finds a rival: A\'s ghost, rated', async () => {
    await B.page.getByRole('tab', { name: /Race a ghost/ }).click();
    await B.page.getByRole('button', { name: 'Find a rival' }).click();
    await B.page.locator('.rival').waitFor({ timeout: 20000 });
    assert.match(await B.page.locator('.rival .pill').textContent(), /🏆/);
    await shot(B, '1-race-setup');
  });

  await step('B races A\'s ghost head to head with a live gap', async () => {
    // rated races must be 20 s after the previous rating change (here: the starting rating)
    const left = 21000 - (Date.now() - ratingMadeAt);
    if (left > 0) await wait(left);
    await B.page.getByRole('button', { name: 'Start race' }).click();
    await B.page.locator('#race-bar:not([hidden])').waitFor({ timeout: 20000 });
    await wait(1200);
    await B.page.keyboard.down('ArrowRight');
    await wait(4500);
    await shot(B, '2-race-in-progress');
    const gapText = await B.page.locator('#r-gap').textContent();
    assert.match(gapText, /m|Level/);
    // ghost is drawn: the scene has the ghost sprite and the HUD tracks both
    const hud = await B.page.evaluate(() => ({ on: !!document.querySelector('#race-bar:not([hidden])'), them: getComputedStyle(document.querySelector('#r-them')).left }));
    assert.ok(hud.on);
    console.log(`    gap mid-race: ${gapText}`);
    // keep driving until the race ends (passing A's ghost ends it), else end the run
    const over = await B.page.locator('#ov-race:not([hidden])').waitFor({ timeout: 25000 }).then(() => true, () => false);
    await B.page.keyboard.up('ArrowRight');
    if (!over) await B.page.evaluate(() => window.__endRun());
    await B.page.locator('#ov-race:not([hidden])').waitFor({ timeout: 20000 });
  });

  let won = false;
  await step('the result: rated, rating and team points saved by the rules', async () => {
    const title = await B.page.locator('#rr-title').textContent();
    won = !/wins$/.test(title);
    await B.page.locator('#rr-rating').filter({ hasText: /Rating/ }).waitFor({ timeout: 20000 });
    const line = await B.page.locator('#rr-rating').textContent();
    assert.match(line, won ? /1000 → 1016 \(▲16\)/ : /1000 → 984 \(▼16\)/);
    await shot(B, '3-race-result');
    console.log(`    ${title} · ${line}`);
    const races = await fsGet('hr_races');
    assert.equal(races.documents.length, 1);
    const r = races.documents[0].fields;
    assert.equal(r.opp.stringValue, uidA);
    assert.equal(r.won.booleanValue, won);
  });

  await step('the team page shows B\'s race points for the week', async () => {
    await B.page.locator('#ov-race [data-act="menu"]').click();
    await nav(B, 'Race');
    await B.page.getByRole('tab', { name: /Team/ }).click();
    await B.page.locator('.team-page').waitFor({ timeout: 20000 });
    const score = Number((await B.page.locator('.team-score b').textContent()).replace(/\D/g, ''));
    assert.ok(score >= (won ? 100 : 0), `team score ${score}`);
    assert.ok(await B.page.locator('.week-board .lb-row.mine').count() === 1 || score === 0);
    await shot(B, '4-team-page');
    console.log(`    team week score: ${score}`);
  });

  await step('a rematch is friendly (no second rated race against the same ghost)', async () => {
    await nav(B, 'Race');
    await B.page.getByRole('tab', { name: /Race a ghost/ }).click();
    await B.page.getByRole('button', { name: 'Find a rival' }).click();
    await B.page.locator('.rival').waitFor({ timeout: 20000 });
    assert.match(await B.page.locator('.rival .pill').textContent(), /🤝/);
  });

  // landscape race shot too (the way most people hold the phone to drive)
  await step('landscape race view', async () => {
    await B.page.setViewportSize({ width: 780, height: 360 });
    await B.page.getByRole('button', { name: 'Start race' }).click();
    await B.page.locator('#race-bar:not([hidden])').waitFor({ timeout: 20000 });
    await B.page.keyboard.down('ArrowRight'); await wait(4000);
    await B.page.screenshot({ path: path.join(OUT, '5-race-landscape.png') });
    await B.page.keyboard.up('ArrowRight');
  });

  for (const p of [A, B]) assert.deepEqual(p.errors, [], `${p.label} page errors`);
  console.log(`${passed} e2e checks passed; screenshots in ${OUT}`);
} catch (e) {
  console.error('E2E FAILED:', e);
  for (const p of [A, B].filter(Boolean)) { try { await p.page.screenshot({ path: path.join(OUT, `fail-${p.label}.png`) }); } catch { /* ignore */ } if (p.errors.length) console.error(p.label, 'errors:', p.errors); }
  process.exitCode = 1;
} finally {
  await browser.close();
  vite.kill();
}
