/* ---------- Race rating (Elo) and weekly race points ----------
   Every number here is re-checked by the Firestore rules (firebase/pvp/hr.rules), so the
   formulas must stay in step with hrEloOk / hrPts / hrIns there. */

export const START_RATING = 1000;
export const MIN_RATING = 100;
export const MAX_RATING = 3000;
export const K = 32;
/** Rated races per player per UTC day (the rules cap it too). */
export const RATED_PER_DAY = 40;
/** Seconds between two rated races (no real race is shorter). */
export const MIN_RACE_GAP_S = 20;

/** Chance of winning, by the Elo formula. */
export const expected = (my: number, opp: number) => 1 / (1 + 10 ** ((opp - my) / 400));

/** Rating change for one race (rounded; the rules accept floor or ceil of the exact value). */
export function eloDelta(my: number, opp: number, won: boolean): number {
  return Math.round(K * ((won ? 1 : 0) - expected(my, opp)));
}

export const clampRating = (r: number) => Math.min(MAX_RATING, Math.max(MIN_RATING, r));

/** Weekly race points for one race: a win is worth 100 (more against a stronger driver, 50–200);
 *  a loss earns up to 49 for how close you got. Teams add up each member's best three a week. */
export function racePoints(won: boolean, myR: number, oppR: number, myS: number, gS: number): number {
  if (won) return Math.min(200, Math.max(50, 100 + Math.floor((oppR - myR) / 8)));
  return gS === 0 ? 0 : Math.floor((49 * myS) / gS);
}

/** Days since 1970-01-01 (UTC) and Monday-based weeks, the same as the Baniantree SDK and the rules. */
export const dayIndex = (now = Date.now()) => Math.floor(now / 86_400_000);
export const weekIndex = (now = Date.now()) => Math.floor((dayIndex(now) + 3) / 7);
/** Monday (UTC) that starts a week index, as YYYY-MM-DD. */
export const weekStart = (wk: number) => new Date((wk * 7 - 3) * 86_400_000).toISOString().slice(0, 10);

/** Keep a member's best three race points this week (highest first). */
export function insertBest3(b: number[], p: number): number[] {
  const out = [...b, p].sort((x, y) => y - x);
  return out.slice(0, 3);
}
export const sum = (b: number[]) => b.reduce((a, x) => a + x, 0);

export interface RatingDoc { r: number; games: number; wins: number; day: number; dayN: number; last: string | null; name: string }

/** The player's rating doc after a rated race. */
export function applyRace(old: RatingDoc, race: { id: string; dr: number; won: boolean }, now = Date.now()): RatingDoc {
  const day = dayIndex(now);
  return {
    ...old,
    r: clampRating(old.r + race.dr),
    games: old.games + 1,
    wins: old.wins + (race.won ? 1 : 0),
    day,
    dayN: old.day === day ? old.dayN + 1 : 1,
    last: race.id,
  };
}

/** Can this player start another rated race now? */
export function canRate(old: RatingDoc | null, lastAtMs: number | null, now = Date.now()): { ok: true } | { ok: false; why: string; waitS?: number } {
  if (!old) return { ok: true };
  if (old.day === dayIndex(now) && old.dayN >= RATED_PER_DAY) return { ok: false, why: `That's ${RATED_PER_DAY} rated races today. Races still count tomorrow.` };
  if (lastAtMs !== null && now - lastAtMs < MIN_RACE_GAP_S * 1000) {
    const waitS = Math.ceil(MIN_RACE_GAP_S - (now - lastAtMs) / 1000);
    return { ok: false, why: `Catch your breath: ${waitS} s`, waitS };
  }
  return { ok: true };
}

/** Rating tiers shown next to names (no flags or countries anywhere). */
export function tier(r: number): string {
  if (r >= 1600) return 'Legend';
  if (r >= 1400) return 'Expert';
  if (r >= 1200) return 'Pro';
  if (r >= 1000) return 'Racer';
  return 'Rookie';
}
