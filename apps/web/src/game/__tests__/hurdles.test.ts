import { describe, expect, it } from 'vitest';
import { HURDLES, hurdleRate, hurdleSize, layHurdles } from '../hurdles';
import { groundY } from '../terrainHeight';
import { hazardHit } from '../damage';
import { WORLDS } from '@shared/configs/worlds';
import { TERRAIN } from '@shared/constants/game';

const W = TERRAIN.segmentWidth * TERRAIN.segmentsPerChunk;
const lay = (w: (typeof WORLDS)[number], i: number) => layHurdles(w.seed, i, i * W, (i + 1) * W, (x) => Math.atan2(groundY(x + 4, w) - groundY(x - 4, w), 8));

describe('hurdles', () => {
  it('rate and size never drop with distance and never jump', () => {
    for (let m = 100; m < 6000; m += 10) {
      expect(hurdleRate(m + 10)).toBeGreaterThanOrEqual(hurdleRate(m)); expect(hurdleRate(m + 10) - hurdleRate(m)).toBeLessThan(0.05);
      expect(hurdleSize(m + 10)).toBeGreaterThanOrEqual(hurdleSize(m));
    }
    expect(hurdleRate(50)).toBe(0);
  });
  it('every world really gets fuller, 500 m at a time', () => {
    for (const w of WORLDS) {
      const per500 = [0, 1, 2, 3].map((b) => { let n = 0; for (let i = 0; i < 12; i++) n += lay(w, 1 + b * 12 + i).length; return n; });
      expect(per500[1]).toBeGreaterThan(per500[0]); expect(per500[2]).toBeGreaterThan(per500[1]);
      // the hardest worlds reach the ceiling before 2 km and stay there
      expect(per500[3]).toBeGreaterThanOrEqual(per500[2] - (w.difficulty > 4 ? 3 : 0)); expect(per500[3]).toBeGreaterThan(per500[1]);
    }
  });
  it('is the same every time and keeps a gap between hurdles, across chunks too', () => {
    for (const w of WORLDS) {
      const xs = Array.from({ length: 150 }, (_, i) => lay(w, i)).flat().map((h) => h.x);
      for (let k = 1; k < xs.length; k++) expect(xs[k] - xs[k - 1]).toBeGreaterThanOrEqual(HURDLES.minGap - 1e-6);
      expect(lay(w, 40)).toEqual(lay(w, 40));
    }
  });
  it('bigger ones hurt more, but slow driving is always safe', () => {
    expect(hazardHit(10, 1.5).tyres).toBeGreaterThan(hazardHit(10, 0.8).tyres);
    expect(hazardHit(4, 1.8).tyres).toBe(0);
  });
});
