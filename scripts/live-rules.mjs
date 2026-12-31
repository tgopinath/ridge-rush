// Realtime Database rules for live races. gopinath-apps shares ONE rules file between many apps, so this reads
// the live file, swaps in (or adds) only the "hillRide" block from firebase/pvp/live.block.json, and leaves every
// other character alone.
//   node scripts/live-rules.mjs            merge and show what would change (nothing is deployed)
//   node scripts/live-rules.mjs --deploy   the same, then re-read, deploy and compare
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PROJECT = 'gopinath-apps', INSTANCE = 'gopinath-apps-default-rtdb';
const read = () => execFileSync('npx', ['firebase-tools', 'database:get', '/.settings/rules', '--project', PROJECT, '--instance', INSTANCE], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'inherit'] }).trimEnd();

/** [start, end) of the value of `"key":` directly inside the object opening at `open` (skips strings and comments). */
function member(src, open, key) {
  let depth = 0, i = open, name = null, nameAt = 0, first = -1;
  const str = () => { let j = i + 1; while (src[j] !== '"') j += src[j] === '\\' ? 2 : 1; return j; };
  for (; i < src.length; i++) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i) + 1; continue; }
    if (c === '"') { const j = str(); if (depth === 1) { name = src.slice(i + 1, j); nameAt = i; if (first < 0) first = i; } i = j; continue; }
    if (c === '{' || c === '[') { if (depth === 1 && name === key) { const from = i; let d = 0; for (; i < src.length; i++) { const e = src[i]; if (e === '"') { i = str(); continue; } if (e === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); continue; } if (e === '{' || e === '[') d++; if ((e === '}' || e === ']') && --d === 0) return { nameAt, from, to: i + 1, first }; } } depth++; continue; }
    if (c === '}' || c === ']') { if (--depth === 0) return { nameAt: -1, from: -1, to: -1, first }; }
  }
  throw new Error('Could not read the rules file');
}

export function merge(live, block) {
  const rules = member(live, live.indexOf('{'), 'rules');
  if (rules.from < 0) throw new Error('No "rules" in the live file');
  const text = JSON.stringify(block, null, 2).split('\n').map((l, i) => (i ? `    ${l}` : l)).join('\n');
  const mine = member(live, rules.from, 'hillRide');
  if (mine.from >= 0) return live.slice(0, mine.from) + text + live.slice(mine.to);
  return `${live.slice(0, mine.first)}"hillRide": ${text},\n    ${live.slice(mine.first)}`;
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const block = JSON.parse(readFileSync(new URL('../firebase/pvp/live.block.json', import.meta.url), 'utf8'));
  const from = process.argv.find((a) => a.startsWith('--from='))?.slice(7);
  const live = from ? readFileSync(from, 'utf8').trimEnd() : read(), merged = merge(live, block);
  const dir = mkdtempSync(path.join(tmpdir(), 'hr-live-'));
  writeFileSync(path.join(dir, 'before.json'), live); writeFileSync(path.join(dir, 'rules.json'), merged);
  writeFileSync(path.join(dir, 'firebase.json'), JSON.stringify({ database: { instance: INSTANCE, rules: 'rules.json' } }));
  console.log(`Live ${live.length} characters, merged ${merged.length}. Files in ${dir}`);
  if (process.argv.includes('--deploy') && !from) {
    if (read() !== live) { console.error('The live rules changed while merging. Run it again.'); process.exit(1); }
    execFileSync('npx', ['firebase-tools', 'deploy', '--only', 'database', '--project', PROJECT, '--config', path.join(dir, 'firebase.json')], { stdio: 'inherit', cwd: dir });
    console.log(read() === merged ? 'Live rules are exactly the merged file.' : 'WARNING: the live rules differ from the merged file; check them.');
  }
}
