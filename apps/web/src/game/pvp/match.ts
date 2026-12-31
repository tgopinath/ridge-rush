/* ---------- Matchmaking: pick a real player's ghost close to your level ----------
   Ghosts live per course (hr_ghosts/w-<world>/g/<uid>) with a race score (see raceScore).
   We look in a band of scores around the player's own level and widen it until something turns up;
   inside the band the closest scores win, then the closest rating, with a little randomness so the
   same opponent doesn't come up every time. */
import { MAX_SCORE, RACE_M, raceScore } from './ghost';

export interface Candidate { uid: string; name: string; r: number; score: number; ver: number; veh: string }

/** The player's level on a course: their own ghost's score, else their best distance there. */
export function levelFor(own: { score: number } | null, bestMetres: number): number {
  if (own) return own.score;
  return raceScore(Math.min(bestMetres || 0, RACE_M - 1), 0);
}

/** Score bands to try, narrowest first; the last one covers everything. */
export function bands(level: number): [number, number][] {
  const l = Math.max(120, level);
  const out: [number, number][] = [
    [Math.floor(l * 0.8), Math.ceil(l * 1.25)],
    [Math.floor(l * 0.55), Math.ceil(l * 1.8)],
    [0, MAX_SCORE],
  ];
  return out.map(([a, b]) => [Math.max(0, a), Math.min(MAX_SCORE, b)] as [number, number]);
}

/** Choose one opponent. rng returns [0, 1). Never picks the player's own ghost or an excluded one. */
export function pickGhost(cands: Candidate[], me: { uid: string; rating: number; level: number }, rng: () => number = Math.random, exclude: string[] = []): Candidate | null {
  const pool = cands.filter((c) => c.uid !== me.uid && !exclude.includes(c.uid));
  if (!pool.length) return null;
  const lvl = Math.max(120, me.level);
  const cost = (c: Candidate) => Math.abs(c.score - lvl) / lvl + Math.abs(c.r - me.rating) / 800;
  const ranked = [...pool].sort((a, b) => cost(a) - cost(b) || a.uid.localeCompare(b.uid));
  const top = ranked.slice(0, Math.min(4, ranked.length));
  return top[Math.min(top.length - 1, Math.floor(rng() * top.length))];
}

/** Find an opponent by querying band after band. `query(lo, hi)` returns ghosts with lo <= score <= hi. */
export async function findOpponent(query: (lo: number, hi: number) => Promise<Candidate[]>, me: { uid: string; rating: number; level: number }, rng: () => number = Math.random, exclude: string[] = []): Promise<Candidate | null> {
  for (const [lo, hi] of bands(me.level)) {
    const pick = pickGhost(await query(lo, hi), me, rng, exclude);
    if (pick) return pick;
  }
  return null;
}
