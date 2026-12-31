/* ---------- Baniantree account (games.baniantreee.com) ----------
   When Hill Ride runs inside the games site, the SDK sends trophies, the best
   distance and the progress blob (save.ts) to the player's account through the
   site. Standalone, trophies and scores stay in this browser and account.ts keeps
   the save in the account directly. Everything is optional: if the script is
   missing, blocked or offline, nothing here does anything. */
import { VEHICLES } from '@shared/configs/vehicles';
import { WORLDS } from '@shared/configs/worlds';
import type { EventResult, EventRun } from './events';
import { profile, localSave, mergeIntoLocal, onLocalCommit, deviceId, setSession, type Profile } from './profile';
import { MAX_BLOB, mergeBlob, parseBlob, fitBlob, bestDistance } from './save';

interface BtSdk {
  ready(): Promise<{ embedded: boolean }>;
  trophy(id: string, title: string, emoji: string): Promise<unknown>;
  score(n: number): Promise<unknown>;
  save(data: unknown): Promise<unknown>;
  load(): Promise<unknown>;
}
const sdk = (): BtSdk | undefined => (window as unknown as { Baniantree?: BtSdk }).Baniantree;

const sent = new Set<string>();
function award(id: string, title: string, emoji: string): void {
  if (sent.has(id)) return;
  try { const b = sdk(); if (b) { sent.add(id); void b.trophy(id, title, emoji); } } catch { /* optional */ }
}
let postedBest = 0;
function btScore(n: number): void {
  if (!(n > postedBest)) return;
  try { const b = sdk(); if (b) { postedBest = n; void b.score(n); } } catch { /* optional */ }
}

const TROPHIES: { id: string; title: string; emoji: string; has: (p: Profile) => boolean }[] = [
  { id: 'dist-500', title: 'Half a kilometre', emoji: '🛣️', has: (p) => bestDistance(p) >= 500 },
  { id: 'dist-1000', title: '1 km run', emoji: '🏁', has: (p) => bestDistance(p) >= 1000 },
  { id: 'dist-2000', title: '2 km hill legend', emoji: '🚀', has: (p) => bestDistance(p) >= 2000 },
  { id: 'garage-2', title: 'New ride', emoji: '🚙', has: (p) => p.ownedVehicles.length >= 2 },
  { id: 'garage-5', title: 'Five in the garage', emoji: '🚗', has: (p) => p.ownedVehicles.length >= 5 },
  { id: 'garage-full', title: 'Full garage', emoji: '🏆', has: (p) => VEHICLES.every((v) => p.ownedVehicles.includes(v.id)) },
  { id: 'world-desert', title: 'Desert Dunes unlocked', emoji: '🏜️', has: (p) => p.ownedWorlds.includes('desert') },
  { id: 'world-snow', title: 'Snow Mountains unlocked', emoji: '❄️', has: (p) => p.ownedWorlds.includes('snow') },
  { id: 'world-moon', title: 'Moon Mission unlocked', emoji: '🌙', has: (p) => p.ownedWorlds.includes('moon') },
  { id: 'world-8', title: 'Eight worlds unlocked', emoji: '🗺️', has: (p) => p.ownedWorlds.length >= 8 },
  { id: 'world-all', title: 'Every world unlocked', emoji: '🌍', has: (p) => WORLDS.every((w) => p.ownedWorlds.includes(w.id)) },
];

/** Trophies for the daily challenge, streaks and weekly medals. */
export function onEventResult(ev: EventRun, r: EventResult): void {
  if (ev.kind === 'daily' && r.reached) award('daily-first', 'Daily challenger', '📅');
  if (ev.kind === 'daily' && r.streak >= 3) award('daily-streak-3', 'Three-day streak', '🔥');
  if (ev.kind === 'daily' && r.streak >= 7) award('daily-streak-7', 'Week-long streak', '🗓️');
  if (ev.kind === 'weekly' && r.reached >= 1) award('weekly-bronze', 'Weekly event medal', '🥉');
  if (ev.kind === 'weekly' && r.reached >= 3) award('weekly-gold', 'Weekly event gold', '🥇');
  if (ev.kind === 'track' && r.best >= 500) award('track-500', 'Custom track 500 m', '🛠️');
}

function check(): void {
  try {
    if (!sdk()) return;
    const p = profile.get();
    for (const t of TROPHIES) if (t.has(p)) award(t.id, t.title, t.emoji);
    btScore(bestDistance(p));
  } catch { /* optional */ }
}

// ---- cloud save inside the games site: the site keeps the same blob as account.ts (save.ts) ----
let cloudReady = false;
let cloudTimer: number | null = null;
function cloudSave(): void {
  if (!cloudReady) return;
  if (cloudTimer) clearTimeout(cloudTimer);
  cloudTimer = window.setTimeout(() => {
    try {
      const blob = fitBlob(localSave());
      if (JSON.stringify(blob).length <= MAX_BLOB) void sdk()?.save(blob);
    } catch { /* optional */ }
  }, 1500);
}

async function cloudLoad(): Promise<void> {
  try {
    const b = sdk();
    if (!b) return;
    profile.subscribe(check);
    check();
    if (!(await b.ready()).embedded) return;
    setSession({ embedded: true, mode: 'cloud', account: null, error: null });
    const s = parseBlob(await b.load());
    if (s) mergeIntoLocal((l) => mergeBlob(l, s, deviceId));
    cloudReady = true;
    onLocalCommit(cloudSave);
    cloudSave();
    check();
  } catch { /* optional */ }
}

/** Call once at startup; waits for the async SDK script if it hasn't loaded yet. */
export function initBaniantree(): void {
  if (sdk()) void cloudLoad();
  else document.getElementById('btsdk')?.addEventListener('load', () => void cloudLoad());
}
