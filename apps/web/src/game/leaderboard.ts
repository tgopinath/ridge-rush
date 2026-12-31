/* ---------- Global leaderboards (shared Baniantree boards) ----------
   Boards live on games.baniantreee.com (src/data/boards.json there):
     hill-<world>  farthest run in each world (today, this week, all time)
     hill-daily    farthest on today's daily challenge course (same for everyone)
     hill-weekly   farthest on this week's event course
   All in metres, capped at 100 km by the Firestore rules. Custom tracks, editor
   test drives and the dev showroom never post. Scores go through the Baniantree
   SDK (loaded async by index.html): inside the games site they post to the
   player's Baniantree account; on Hill Ride's own site the SDK signs in a guest
   for this browser; offline the SDK keeps the device's best and the Ranks screen
   says so. The game never waits on any of this. */
import { WORLDS_BY_DIFFICULTY } from '@shared/configs/worlds';
import type { EventRun } from './events';

export type Period = 'day' | 'week' | 'all';
export interface BoardInfo { id: string; label: string; sub: string; periods: Period[]; kind: 'world' | 'daily' | 'weekly'; worldId?: string }

/** Same caps as boards.json on the games site. */
export const MAX_METRES = 100000;

export const BOARDS: BoardInfo[] = [
  ...WORLDS_BY_DIFFICULTY.map((w): BoardInfo => ({ id: `hill-${w.id}`, label: w.name, sub: `Farthest run in ${w.name}.`, periods: ['day', 'week', 'all'], kind: 'world', worldId: w.id })),
  { id: 'hill-daily', label: 'Daily challenge', sub: 'Farthest on today’s course. Same course for everyone.', periods: ['day'], kind: 'daily' },
  { id: 'hill-weekly', label: 'Weekly event', sub: 'Farthest on this week’s event course.', periods: ['week'], kind: 'weekly' },
];
export const BOARD_BY_ID: Record<string, BoardInfo> = Object.fromEntries(BOARDS.map((b) => [b.id, b]));
export const PERIOD_LABEL: Record<Period, string> = { day: 'Today', week: 'This week', all: 'All time' };

export interface Post { board: string; value: number; opts?: { date?: string; periods?: Period[] } }

/** Board for a world's normal runs, or null for a world that has no board. */
export const worldBoard = (worldId: string): string | null => (BOARD_BY_ID[`hill-${worldId}`] ? `hill-${worldId}` : null);

/** Date a daily / weekly event belongs to ("daily-2026-12-30" -> "2026-12-30"; weekly ids carry their Monday). */
export function eventDate(ev: EventRun): string | null {
  const m = /^(?:daily|week)-(\d{4}-\d{2}-\d{2})$/.exec(ev.id);
  return m ? m[1] : null;
}

/** What a finished run posts. Only real scoring modes: normal world runs, the daily challenge and the weekly event. */
export function postsForRun(run: { worldId: string; event?: EventRun; lineup?: boolean }, distance: number): Post[] {
  const value = Math.floor(distance);
  if (run.lineup || !(value >= 1) || value > MAX_METRES) return [];
  const ev = run.event;
  if (!ev) {
    const board = worldBoard(run.worldId);
    return board ? [{ board, value }] : [];
  }
  if (ev.test || ev.custom || ev.kind === 'track') return [];
  const date = eventDate(ev);
  if (!date) return [];
  if (ev.kind === 'daily') return [{ board: 'hill-daily', value, opts: { date } }];
  if (ev.kind === 'weekly') return [{ board: 'hill-weekly', value, opts: { date } }];
  return [];
}

/** Bests made before leaderboards existed (posted to all time only, once per visit). */
export function backfillPosts(best: Record<string, number>): Post[] {
  const out: Post[] = [];
  for (const [w, d] of Object.entries(best ?? {})) {
    const board = worldBoard(w), value = Math.floor(Number(d));
    if (board && value >= 1 && value <= MAX_METRES) out.push({ board, value, opts: { periods: ['all'] } });
  }
  return out;
}

// ---- the SDK ----
export interface TopEntry { rank: number; uid: string; name: string; photo: string | null; value: number; mine: boolean }
export interface TopResult { online: boolean; board: string; period: Period; entries: TopEntry[]; me: { rank: number; value: number } | null; local: number | null; note: string | null }
export interface Account { embedded: boolean; player?: { name?: string | null; guest?: boolean } | null }
interface Sdk {
  ready(): Promise<Account>;
  submitScore(board: string, value: number, opts?: Post['opts']): Promise<{ ok: boolean; online: boolean; best: boolean }>;
  topScores(board: string, opts: { period: Period; limit?: number; date?: string }): Promise<TopResult>;
  localBest(board: string, opts: { period: Period; date?: string }): number | null;
}
const sdk = (): Sdk | null => (typeof window !== 'undefined' ? ((window as unknown as { Baniantree?: Sdk }).Baniantree ?? null) : null);

/** The SDK script is async; resolves with it, or null if it can't load (offline, blocked). */
let sdkP: Promise<Sdk | null> | null = null;
export function sdkReady(): Promise<Sdk | null> {
  if (sdkP) return sdkP;
  sdkP = new Promise((resolve) => {
    if (sdk()) return resolve(sdk());
    const tag = typeof document !== 'undefined' ? document.getElementById('btsdk') : null;
    if (!tag) return resolve(null);
    tag.addEventListener('load', () => resolve(sdk()));
    tag.addEventListener('error', () => resolve(null));
    setTimeout(() => resolve(sdk()), 8000);
  });
  return sdkP;
}

/** Boards the server has. New worlds get theirs a little after the game does; until then they aren't listed. */
export async function knownBoards(): Promise<BoardInfo[]> {
  const has = ((await sdkReady()) as unknown as { boards?: Record<string, unknown> } | null)?.boards;
  return has && Object.keys(has).length ? BOARDS.filter((b) => b.id in has) : BOARDS;
}

type Listener = (board: string) => void;
const listeners = new Set<Listener>();
/** Called after a score is posted (the Ranks screen reloads if it shows that board). */
export const onPosted = (fn: Listener) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Post scores; never throws, never blocks the game. */
export async function post(posts: Post[]): Promise<void> {
  if (!posts.length) return;
  try {
    const bt = await sdkReady();
    if (!bt?.submitScore) return;
    for (const p of posts) {
      try { await bt.submitScore(p.board, p.value, p.opts); listeners.forEach((f) => f(p.board)); } catch { /* optional */ }
    }
  } catch { /* optional */ }
}

/** A run has ended (called from the game scene). */
export function runEnded(run: { worldId: string; event?: EventRun; lineup?: boolean }, distance: number): void {
  void post(postsForRun(run, distance));
}

let backfilled = false;
/** Once per visit: post world bests set before leaderboards existed, plus today's daily and this week's event best. */
export function backfill(best: Record<string, number>, events: { daily?: { ev: EventRun; best: number }; weekly?: { ev: EventRun; best: number } }): void {
  if (backfilled) return;
  backfilled = true;
  const posts = backfillPosts(best);
  for (const e of [events.daily, events.weekly]) if (e && e.best >= 1) posts.push(...postsForRun({ worldId: e.ev.worldId, event: e.ev }, e.best));
  void post(posts);
}

export async function account(): Promise<Account | null> {
  try { const bt = await sdkReady(); return bt ? await bt.ready() : null; } catch { return null; }
}

/** Top scores, or an offline result when the SDK can't load or reach the server. */
export async function top(board: string, period: Period, date?: string): Promise<TopResult> {
  const offline: TopResult = { online: false, board, period, entries: [], me: null, local: null, note: null };
  try {
    const bt = await sdkReady();
    if (!bt?.topScores) return offline;
    return await bt.topScores(board, { period, limit: 50, date });
  } catch { return offline; }
}

const rankCache = new Map<string, { at: number; p: Promise<number | null> }>();
/** The player's all-time global rank on a board (null offline or unranked). Remembered for five minutes. */
export function myRank(board: string, fresh = false): Promise<number | null> {
  const hit = rankCache.get(board);
  if (hit && !fresh && Date.now() - hit.at < 300000) return hit.p;
  const p = top(board, 'all').then((r) => (r.online ? r.entries.find((e) => e.mine)?.rank ?? r.me?.rank ?? null : null), () => null);
  rankCache.set(board, { at: Date.now(), p });
  void p.then((v) => { if (v === null) rankCache.delete(board); });
  return p;
}

/** This device's best on a board, from the SDK's local copy. */
export function deviceBest(board: string, period: Period, date?: string): number | null {
  try { return sdk()?.localBest?.(board, { period, date }) ?? null; } catch { return null; }
}
