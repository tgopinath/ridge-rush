// Deploys firebase/pvp/firestore.rules to gopinath-apps, but only if `npm run rules:merge` made it
// from the live rules in the last 30 minutes (a stale or local file would wipe other apps' rules).
import { readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { outside } from './rules-block.mjs';

const at = new URL('../firebase/pvp/.merged-from-live', import.meta.url);
let ok = false;
try { ok = Date.now() - statSync(at).mtimeMs < 30 * 60 * 1000; } catch { /* missing */ }
if (!ok) { console.error('Run `npm run rules:merge` first (merged file must come from the live rules, < 30 min old).'); process.exit(1); }
const live = readFileSync(new URL('../firebase/pvp/live-backup.rules', import.meta.url), 'utf8');
const merged = readFileSync(new URL('../firebase/pvp/firestore.rules', import.meta.url), 'utf8');
if (outside(merged) !== outside(live)) { console.error('Merged rules differ from live outside the HILL RIDE block. Aborting.'); process.exit(1); }
execFileSync('npx', ['firebase-tools', 'deploy', '--only', 'firestore:rules', '--project', 'gopinath-apps', '--config', 'firebase.pvp.json'], { stdio: 'inherit' });
