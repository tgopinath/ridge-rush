/* ---------- Races against ghosts: glue between the game scene, the HUD and the network ----------
   - After a normal world run that makes a global top 50 (today, this week or all time), the run's
     ghost is uploaded as the player's ghost on that course (only if it beats the one stored).
   - A race replays a real player's ghost next to you; the HUD shows the live gap; at the end a rated
     race updates the race rating (and the team's weekly points), a friendly one (challenge links,
     rematches) changes nothing. Either way a better run replaces your own ghost. */
import { bus } from '../bus';
import { top, type Period } from '../leaderboard';
import { RACE_M, raceScore, type Ghost } from './ghost';
import { commitRace, ensureRating, uploadGhost, type GhostMeta, type RaceOutcome, myGhost } from './net';
import { nickname, nameProblem } from './names';

export interface RaceSetup {
  world: string;
  opp: GhostMeta;
  ghost: Ghost;
  /** counts for rating and team points (matchmade, first race against this ghost version) */
  rated: boolean;
  /** started from a friend's challenge link/code */
  challenge: boolean;
}

/** Live race state the scene writes every frame and the HUD reads. */
export const raceHud = { on: false, name: '', me: 0, them: 0, gapM: 0, gapS: null as number | null, themDone: false, finish: RACE_M,
  /** live races: seconds to the start (null once driving), your place, and everybody's dot on the bar */
  count: null as number | null, place: 0, of: 0, dots: null as { s: string; at: number; color: string }[] | null };

export interface RaceOver { setup: RaceSetup; won: boolean; myD: number; myT: number; myS: number; gS: number; passed: boolean }

// ---------------------------------------------------------------- nickname (device-local)
const KEY = 'hill-ride-pvp';
interface Store { nick: string }
function read(): Store {
  try { const s = JSON.parse(localStorage.getItem(KEY) ?? '') as Store; if (s && typeof s.nick === 'string' && !nameProblem(s.nick)) return s; } catch { /* fresh */ }
  const s = { nick: nickname() };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
  return s;
}
let store: Store | null = null;
const listeners = new Set<() => void>();
export const pvpStore = {
  get: (): Store => (store ??= read()),
  subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  setNick(n: string): void {
    if (nameProblem(n)) return;
    store = { ...pvpStore.get(), nick: n };
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* private mode */ }
    listeners.forEach((f) => f());
  },
};

// ---------------------------------------------------------------- ghost uploads
/** Does this distance make the top 50 of a world board for any period? null = can't tell (offline). */
export async function makesTop50(world: string, metres: number, fetchTop = top): Promise<boolean | null> {
  const periods: Period[] = ['day', 'week', 'all'];
  let online = false;
  for (const p of periods) {
    const r = await fetchTop(`hill-${world}`, p);
    if (!r.online) continue;
    online = true;
    if (r.entries.length < 50 || metres >= r.entries[49].value) return true;
  }
  return online ? false : null;
}

/** A normal world run has ended: upload its ghost when it's a top-50 run. Never throws. */
export async function afterWorldRun(world: string, veh: string, ghost: Ghost, metres: number): Promise<void> {
  try {
    if (!(metres >= 1) || ghost.samples.length < 10) return;
    if ((await makesTop50(world, Math.floor(metres))) !== true) return;
    const nick = pvpStore.get().nick;
    await ensureRating(nick);
    if ((await uploadGhost(world, ghost, veh, nick)) === 'saved') bus.emit('toast', 'Top 50! Your ghost is ready to race', 'bonus');
  } catch { /* optional */ }
}

// ---------------------------------------------------------------- finishing a race
export function raceResult(setup: RaceSetup, myMetres: number, myMs: number, passed: boolean): RaceOver {
  const myD = Math.max(0, Math.min(RACE_M, Math.floor(myMetres)));
  const myT = Math.max(100, Math.round(myMs));
  const myS = raceScore(myD, myT), gS = setup.opp.score;
  return { setup, won: myS > gS, myD, myT, myS, gS, passed };
}

export type Committed = { kind: 'rated'; outcome: RaceOutcome } | { kind: 'friendly'; why: string } | { kind: 'error'; why: string };

/** Commit the race (if rated) and keep the run as the player's ghost if it's their best. */
export async function settleRace(r: RaceOver, ghost: Ghost, veh: string): Promise<{ committed: Committed; ghost: 'saved' | 'kept' | 'too-short' | 'error' }> {
  const s = r.setup;
  let committed: Committed;
  if (!s.rated) committed = { kind: 'friendly', why: s.challenge ? 'Friendly challenge: no rating change.' : 'Rematch: just for fun, no rating change.' };
  else {
    s.rated = false; // a restart of the same race is a friendly rematch
    try { committed = { kind: 'rated', outcome: await commitRace({ world: s.world, opp: s.opp.uid, myD: r.myD, myT: r.myT }) }; }
    catch (e) { committed = { kind: 'error', why: friendly(e) }; }
  }
  let saved: 'saved' | 'kept' | 'too-short' | 'error' = 'kept';
  try {
    // only improves a ghost the player already has (their first one comes from a top-50 run)
    if (await myGhost(s.world)) saved = await uploadGhost(s.world, ghost, veh, pvpStore.get().nick);
  } catch { saved = 'error'; }
  return { committed, ghost: saved };
}

export function friendly(e: unknown): string {
  const msg = String((e as { message?: string })?.message ?? e);
  if (/permission|PERMISSION_DENIED/i.test(msg)) return 'The server didn’t accept this race (too soon after the last one, or already raced).';
  if (/offline|unavailable|network|timeout/i.test(msg)) return 'Offline: this race wasn’t counted.';
  return msg.replace(/^FirebaseError:\s*/, '');
}

// ---------------------------------------------------------------- challenge links
/** "green-hills.<uid>" — the course and the friend's player id. */
export const challengeCode = (world: string, uid: string) => `${world}.${uid}`;
export function parseChallenge(text: string): { world: string; uid: string } | null {
  const m = /(?:[?&]race=)?([a-z-]{3,20})\.([A-Za-z0-9]{6,64})\s*$/.exec(decodeURIComponent(text.trim()));
  return m ? { world: m[1], uid: m[2] } : null;
}
export const challengeLink = (world: string, uid: string) => `${location.origin}${location.pathname}?race=${encodeURIComponent(challengeCode(world, uid))}`;

/** A challenge opened from the address bar, waiting for the Race tab. */
let pending: { world: string; uid: string } | null = null;
export const pendingChallenge = {
  take: () => { const p = pending; pending = null; return p; },
  peek: () => pending,
  set: (c: { world: string; uid: string } | null) => { pending = c; },
};
