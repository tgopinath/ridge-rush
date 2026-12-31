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
writeFileSync(new URL('../firebase/pvp/firestore.rules', import.meta.url), splice(snap, block));
rmSync(new URL('../firebase/pvp/.merged-from-live', import.meta.url), { force: true });
console.log('Spliced firebase/pvp/hr.rules into the shared snapshot -> firebase/pvp/firestore.rules (local only)');
