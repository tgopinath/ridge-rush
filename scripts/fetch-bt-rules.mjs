// Fetches the shared BANIANTREE ACCOUNT rules block (bt_players, bt_scores) from tgopinath/baniantree-games
// into firebase/pvp/bt.block.local.rules (git-ignored: other apps' rules stay out of this repo), so the
// account e2e test runs against the real rules. Read-only: touches nothing live.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const OUT = new URL('../firebase/pvp/bt.block.local.rules', import.meta.url);
const BEGIN = '// ── BANIANTREE ACCOUNT (begin)', END = '// ── BANIANTREE ACCOUNT (end)';
let text = null;
try {
  // works while the repo is private too (uses the gh login)
  text = execFileSync('gh', ['api', 'repos/tgopinath/baniantree-games/contents/firebase/bt.rules', '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
} catch {
  const r = await fetch('https://raw.githubusercontent.com/tgopinath/baniantree-games/main/firebase/bt.rules');
  if (r.ok) text = await r.text();
}
if (!text || !text.includes(BEGIN) || !text.includes(END)) {
  console.error('Could not fetch the BANIANTREE ACCOUNT rules block (gh login or network needed).');
  process.exit(1);
}
const block = text.slice(text.indexOf(BEGIN), text.indexOf(END) + END.length);
writeFileSync(OUT, '    ' + block + '\n');
console.log(`Fetched the BANIANTREE ACCOUNT rules block (${block.split('\n').length} lines) -> firebase/pvp/bt.block.local.rules`);
