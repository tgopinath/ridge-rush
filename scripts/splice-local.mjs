// Builds firebase/pvp/firestore.rules for the emulator tests: the shared gopinath-apps rules with our
// HILL RIDE block spliced in. Uses a local copy of the real shared rules when there is one
// (firebase/pvp/shared-snapshot.local.rules, git-ignored: other apps' rules stay out of this public
// repo), else the committed stand-in firebase/pvp/shared-skeleton.rules.
// Touches nothing live. Deploying goes through `npm run rules:merge`, which re-reads the live rules.
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { splice } from './rules-block.mjs';

const local = new URL('../firebase/pvp/shared-snapshot.local.rules', import.meta.url);
const base = existsSync(local) ? local : new URL('../firebase/pvp/shared-skeleton.rules', import.meta.url);
console.log(`Base rules: ${base.pathname.split('/').pop()}`);
const snap = readFileSync(base, 'utf8');
const block = readFileSync(new URL('../firebase/pvp/hr.rules', import.meta.url), 'utf8');
let rules = splice(snap, block);
// the shared BANIANTREE ACCOUNT block (bt_players, the cloud save), when fetched by scripts/fetch-bt-rules.mjs
const bt = new URL('../firebase/pvp/bt.block.local.rules', import.meta.url);
if (existsSync(bt) && !rules.includes('BANIANTREE ACCOUNT (begin)')) {
  const at = rules.indexOf('    // ── HILL RIDE (begin)');
  rules = rules.slice(0, at) + readFileSync(bt, 'utf8').trimEnd() + '\n\n' + rules.slice(at);
  console.log('Added the BANIANTREE ACCOUNT block from firebase/pvp/bt.block.local.rules');
}
writeFileSync(new URL('../firebase/pvp/firestore.rules', import.meta.url), rules);
rmSync(new URL('../firebase/pvp/.merged-from-live', import.meta.url), { force: true });
console.log('Spliced firebase/pvp/hr.rules into the shared snapshot -> firebase/pvp/firestore.rules (local only)');
