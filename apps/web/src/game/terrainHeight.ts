import { valueNoise, hash1 } from './rng';
import { TERRAIN } from '@shared/constants/game';
import type { WorldDef } from '@shared/types/game';

/**
 * Pure height function: y (screen-down) of the ground at world x for a world's seed and shape.
 * Deterministic, so chunks can be built in any order and still meet at their seams.
 * Difficulty grows with distance: taller hills, sharper bumps, more ramps.
 */
export function groundY(x: number, world: Pick<WorldDef, 'seed' | 'shape' | 'ground'>): number {
  if (world.ground) return world.ground(x);
  const { seed, shape } = world;
  const start = TERRAIN.flatStart;
  if (x <= start) return TERRAIN.baseY;
  const d = x - start;
  const ease = Math.min(1, d / 600);
  const difficulty = Math.min(1, d / 60000);

  const rolling = valueNoise(d / 900, seed) * (110 + 150 * difficulty) * shape.roll;
  const hills = valueNoise(d / 340, seed + 11) * (45 + 90 * difficulty) * shape.hills;
  const bumps = valueNoise(d / 95, seed + 23) * (6 + 22 * difficulty) * shape.bumps;
  const climb = Math.max(0, valueNoise(d / 2600, seed + 37)) * (120 + 220 * difficulty) * shape.climb;
  // jump humps: a long smooth rise and a steeper (but rounded) far side, so fast vehicles launch
  // and slow, long or low ones roll over the crest instead of beaching on it
  let ramp = 0;
  const rampPhase = (d / 1700) % 1;
  if (d > 2500 && valueNoise(Math.floor(d / 1700), seed + 51) > 0.15 - shape.ramps * 0.1) {
    const A = (30 + 40 * difficulty) * shape.ramps;
    if (rampPhase > 0.66 && rampPhase <= 0.9) ramp = -A * (1 - Math.cos((Math.PI * (rampPhase - 0.66)) / 0.24)) / 2;
    else if (rampPhase > 0.9) ramp = -A * (1 + Math.cos((Math.PI * (rampPhase - 0.9)) / 0.1)) / 2;
  }
  // craters: a bowl with raised rims
  let crater = 0;
  if (shape.craters > 0 && d > 900) {
    const cell = 1100, ci = Math.floor(d / cell);
    if (hash1(ci, seed + 77) > 0.45) {
      const r = 160 + hash1(ci, seed + 78) * 160;
      const cx = ci * cell + cell / 2, dx = Math.abs(d - cx) / r;
      const depth = (50 + 50 * difficulty) * shape.craters;
      if (dx < 1) crater = depth * (1 - dx * dx) - depth * 0.35;
      else if (dx < 1.5) crater = -depth * 0.35 * Math.cos(((dx - 1) / 0.5) * (Math.PI / 2));
    }
  }
  return TERRAIN.baseY + ease * (rolling + hills + bumps - climb + ramp + crater);
}
