/* ---------- Where the rocks and potholes go ----------
   Pure and seeded (no Phaser), so the ramp can be unit-tested. Hurdles build up steadily with distance:
   first they get more frequent, and they keep getting bigger long after the road is as full as it can be. */
import { mulberry32 } from './rng';
import { PX_PER_METRE, TERRAIN } from '@shared/constants/game';

export type HazardKind = 'rock' | 'pothole';
export interface Hurdle { kind: HazardKind; x: number; size: number }

export const HURDLES = {
  firstMetres: 90,       // clear road before this
  startPerChunk: 0.35,   // about one every 115 m at first
  metresPerExtra: 450,   // one more per 40 m chunk for every 450 m driven
  maxPerChunk: 4,        // one every 10 m, from about 1.7 km
  minGap: 210,           // px between two hurdles: room for a vehicle to settle
  edge: 105,             // half a gap kept clear at chunk ends, so neighbours keep their distance too
  maxSlope: 0.4,
  minSize: 0.75, maxSize: 1.6, fullSizeMetres: 4000,
};

/** Average hurdles per chunk at a distance. */
export const hurdleRate = (m: number): number => m < HURDLES.firstMetres ? 0
  : Math.min(HURDLES.maxPerChunk, HURDLES.startPerChunk + (m - HURDLES.firstMetres) / HURDLES.metresPerExtra);

/** Typical hurdle size at a distance (1 = the drawn size). */
export const hurdleSize = (m: number): number =>
  HURDLES.minSize + (HURDLES.maxSize - HURDLES.minSize) * Math.min(1, Math.max(0, m) / HURDLES.fullSizeMetres);

export function layHurdles(seed: number, index: number, x0: number, x1: number, slopeAt: (x: number) => number, pace = 1): Hurdle[] {
  const H = HURDLES, rnd = mulberry32(seed * 17 + index * 7907);
  // harder worlds get there sooner: `pace` 2 means 500 m feels like 1000 m
  const metres = ((x0 - TERRAIN.flatStart) / PX_PER_METRE) * pace;
  const count = Math.floor(hurdleRate(metres) + rnd());
  const out: Hurdle[] = [];
  // potholes first, then more and more rocks
  const rocks = Math.min(0.65, 0.3 + metres / 5000);
  for (let tries = 0; out.length < Math.min(count, H.maxPerChunk) && tries < 40; tries++) {
    const x = x0 + H.edge + rnd() * (x1 - x0 - 2 * H.edge);
    if (Math.abs(slopeAt(x)) > H.maxSlope || out.some((h) => Math.abs(h.x - x) < H.minGap)) continue;
    out.push({ x, kind: rnd() < rocks ? 'rock' : 'pothole', size: hurdleSize(metres) * (0.88 + rnd() * 0.24) });
  }
  return out.sort((a, b) => a.x - b.x);
}
