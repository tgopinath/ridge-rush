// Portfolio screenshots of the live Ridge Rush site: 600-wide portrait phone JPEGs in prototype/shots/,
// a landscape phone race shot, and a 1440x900 desktop race shot at prototype/web.jpg.
// Usage: node tools/shots.mjs [url]   (needs playwright-core and Google Chrome)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright-core'); }
catch { pw = require(path.join(process.env.HOME, 'Documents/Practice/hold-the-line/ClockScreenSaver/node_modules/playwright-core')); }
const URL = process.argv[2] || 'https://ridge-rush-seven.vercel.app/';
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'prototype');
const wait = ms => new Promise(r => setTimeout(r, ms));
const browser = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });

async function shot(name, size, steps, file) {
  const mobile = size.width < 1000;
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: mobile ? 600 / Math.min(size.width, size.height) : 1, isMobile: mobile, hasTouch: mobile });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(URL, { waitUntil: 'networkidle' });
  await wait(1500);
  await steps(p);
  await p.screenshot({ path: file || path.join(OUT, 'shots', name + '.jpg'), type: 'jpeg', quality: 86 });
  if (errs.length) console.log(name, 'console errors:', errs);
  await ctx.close();
}
const nav = (label) => async p => { await p.getByRole('button', typeof label === 'string' ? { name: label, exact: true } : { name: label }).first().click(); await wait(900); };
async function drive(p, ms) {
  await p.locator('button.play').first().click({ force: true });
  await wait(2500);
  await p.keyboard.down('ArrowRight'); await wait(ms); await p.keyboard.up('ArrowRight');
  await p.keyboard.down('ArrowRight'); await wait(400);
}

const PHONE = { width: 390, height: 844 };
await shot('home', PHONE, async () => {});
await shot('garage', PHONE, nav('Garage'));
await shot('worlds', PHONE, nav('Worlds'));
await shot('missions', PHONE, nav(/^Missions/));
await shot('race-landscape', { width: 844, height: 390 }, p => drive(p, 3500));
await shot('web', { width: 1440, height: 900 }, p => drive(p, 4000), path.join(OUT, 'web.jpg'));
await shot('web-garage', { width: 1440, height: 900 }, nav('Garage'), path.join(OUT, 'web-garage.jpg'));
await browser.close();
console.log('shots written to', OUT);
