// Firestore rules in gopinath-apps are shared by several apps. This fetches the LIVE rules,
// replaces only the HILL RIDE block (firebase/pvp/hr.rules) - or adds it before the shared
// users / catch-all rules if it isn't there yet - and writes firebase/pvp/firestore.rules,
// keeping every other app's block byte for byte. Run it right before deploying:
//   npm run rules:merge && npm run test:rules && npm run deploy:rules
// (deploy:rules refuses to run if the merged file wasn't made from the live rules.)
import { readFileSync, writeFileSync } from 'node:fs';
import { withFirebaseMcp } from './firebase-mcp.mjs';
import { splice } from './rules-block.mjs';

const block = readFileSync(new URL('../firebase/pvp/hr.rules', import.meta.url), 'utf8');
const live = await withFirebaseMcp((call) => call('firebase_get_security_rules', { type: 'firestore' }));
if (!live.includes('service cloud.firestore')) throw new Error('Could not read live rules:\n' + live);

const merged = splice(live, block);
writeFileSync(new URL('../firebase/pvp/firestore.rules', import.meta.url), merged);
writeFileSync(new URL('../firebase/pvp/live-backup.rules', import.meta.url), live);
writeFileSync(new URL('../firebase/pvp/.merged-from-live', import.meta.url), new Date().toISOString() + '\n');
console.log('Wrote firebase/pvp/firestore.rules from the LIVE rules (backup in firebase/pvp/live-backup.rules)');
