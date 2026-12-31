import { describe, expect, it } from 'vitest';
import { WORLDS } from '@shared/configs/worlds';
import { decodeTrack, encodeTrack, customRun, eventWorld } from '../events';
import { CODE_PREFIX, decodeCustomTrack, encodeCustomTrack, extractCode } from '../trackCode';
import { blankTrack, normalizeTrack, ITEM_KINDS, LIMITS, type CustomTrack } from '../customTrack';
import { groundY } from '../terrainHeight';
import { TERRAIN } from '@shared/constants/game';

describe('old slider codes', () => {
  it('still decode exactly as before', () => {
    const ev = decodeTrack('1.48213.574310')!;
    expect(ev).not.toBeNull();
    expect(ev.id).toBe('track-1.48213.574310');
    expect(ev.kind).toBe('track');
    expect(ev.worldId).toBe(WORLDS[1].id);
    expect(ev.seed).toBe(48213);
    const want = { roll: 1, hills: 1.4, bumps: 0.8, climb: 0.6, ramps: 0.2, craters: 0 };
    for (const [k, v] of Object.entries(want)) expect(ev.shape[k as keyof typeof want]).toBeCloseTo(v, 9);
    expect(ev.custom).toBeUndefined();
    expect(ev.rule).toBe('normal');
  });

  it('round-trip through the old encoder for every world', () => {
    WORLDS.forEach((w, i) => {
      const code = encodeTrack(w.id, 123456, w.shape);
      expect(code.startsWith(`${i}.123456.`)).toBe(true);
      const ev = decodeTrack(code)!;
      expect(ev.worldId).toBe(w.id);
      expect(ev.seed).toBe(123456);
      expect(encodeTrack(ev.worldId, ev.seed, ev.shape)).toBe(code);
    });
  });

  it('keep the same id (and so the same local best) with leading zeros, spaces or inside a link', () => {
    expect(decodeTrack(' 0.048213.574310 ')!.id).toBe('track-0.48213.574310');
    expect(decodeTrack('https://example.com/?track=2.77.000000')!.id).toBe('track-2.77.000000');
    expect(decodeTrack('Try my Hill Ride track 3.5.999999: https://x.y/?track=3.5.999999')!.seed).toBe(5);
  });

  it('use the generated terrain, not a drawn one', () => {
    const ev = decodeTrack('0.202612.111110')!;
    const w = eventWorld(ev);
    expect(w.ground).toBeUndefined();
    expect(groundY(TERRAIN.flatStart + 3000, w)).toBe(groundY(TERRAIN.flatStart + 3000, { seed: ev.seed, shape: ev.shape }));
  });

  it('reject malformed codes', () => {
    for (const bad of ['', '16.1.111111', '99.1.111111', '1.1234567.111111', '1.1.11111', 'abc', '1.1.1111111']) expect(decodeTrack(bad)).toBeNull();
  });
});

const sample: CustomTrack = {
  name: 'Ridge Ünïcode 🏁', worldId: 'snow', smooth: 0.7,
  points: [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 75, y: 12.5 }, { x: 120, y: -8 }, { x: 400, y: 40 }, { x: 2900, y: -50 }],
  items: [
    { kind: 'bronze', x: 20 }, { kind: 'fuel', x: 150 }, { kind: 'ramp', x: 90 }, { kind: 'bump', x: 60 }, { kind: 'gem', x: 200 },
    { kind: 'checkpoint', x: 300 }, { kind: 'gold', x: 310 }, { kind: 'silver', x: 310 }, { kind: 'finish', x: 2800 },
  ],
};

describe('drawn-track codes (HR2)', () => {
  it('round-trip a track exactly (after normalising)', () => {
    const code = encodeCustomTrack(sample);
    expect(code.startsWith(CODE_PREFIX)).toBe(true);
    expect(code).toMatch(/^HR2-[A-Za-z0-9_-]+$/);
    expect(decodeCustomTrack(code)).toEqual(normalizeTrack(sample));
    // and stable: encoding the decoded track gives the same code
    expect(encodeCustomTrack(decodeCustomTrack(code)!)).toBe(code);
  });

  it('cover every item kind and every world', () => {
    WORLDS.forEach((w, wi) => {
      const t: CustomTrack = { ...blankTrack(w.id), items: ITEM_KINDS.map((kind, i) => ({ kind, x: 10 + i * 20 })) };
      const back = decodeCustomTrack(encodeCustomTrack(t))!;
      expect(back.worldId).toBe(WORLDS[wi].id);
      expect(back.items.map((i) => i.kind).sort()).toEqual(ITEM_KINDS.filter((k) => k !== 'fuel').sort());
    });
  });

  it('round-trip random tracks', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let n = 0; n < 200; n++) {
      const points = [{ x: 0, y: 0 }];
      for (let k = 0; k < 1 + Math.floor(rnd() * 60); k++) points.push({ x: points[points.length - 1].x + 2 + Math.floor(rnd() * 80), y: Math.round((rnd() * 200 - 50) * 2) / 2 });
      const items = Array.from({ length: Math.floor(rnd() * 40) }, () => ({ kind: ITEM_KINDS[Math.floor(rnd() * ITEM_KINDS.length)], x: 1 + Math.floor(rnd() * 500) }));
      const t = normalizeTrack({ name: `T${n}`, worldId: WORLDS[n % WORLDS.length].id, smooth: Math.round(rnd() * 10) / 10, points, items });
      expect(decodeCustomTrack(encodeCustomTrack(t))).toEqual(t);
    }
  });

  it('stay short enough to paste: a 1 km, 100-point track is well under 600 characters', () => {
    const points = Array.from({ length: 101 }, (_, i) => ({ x: i * 10, y: Math.round(Math.sin(i / 3) * 20) }));
    const code = encodeCustomTrack({ name: 'Long one', worldId: 'green-hills', smooth: 1, points, items: [{ kind: 'finish', x: 1000 }] });
    expect(code.length).toBeLessThan(600);
  });

  it('reject typos, truncation and junk', () => {
    const code = encodeCustomTrack(sample);
    const flip = code.slice(0, 20) + (code[20] === 'A' ? 'B' : 'A') + code.slice(21);
    expect(decodeCustomTrack(flip)).toBeNull();
    expect(decodeCustomTrack(code.slice(0, -3))).toBeNull();
    expect(decodeCustomTrack(`${code}AA`)).toBeNull();
    expect(decodeCustomTrack('HR2-')).toBeNull();
    expect(decodeCustomTrack('HR2-!!!!')).toBeNull();
    expect(decodeTrack('HR2-AAAAAAAAAAAA')).toBeNull();
  });

  it('load through the shared decoder, from a bare code or a pasted message with a link', () => {
    const code = encodeCustomTrack(sample);
    const a = decodeTrack(code)!, b = decodeTrack(`Try my Hill Ride track “x”: https://h.example/?track=${encodeURIComponent(code)}`)!;
    expect(a.custom).toEqual(normalizeTrack(sample));
    expect(a.title).toBe(sample.name);
    expect(a.id).toBe(b.id);
    expect(a.id).toBe(customRun(normalizeTrack(sample)).id);
    expect(a.id.length).toBeLessThan(24);
    expect(extractCode(`see ${code} now`)).toBe(code);
  });

  it('give the run a drawn ground that follows the points', () => {
    const ev = decodeTrack(encodeCustomTrack(sample))!;
    const w = eventWorld(ev);
    expect(w.ground).toBeTypeOf('function');
    // 75 m is a control point 12.5 m up; flat start before the line
    expect(groundY(TERRAIN.flatStart + 75 * 30, w)).toBeCloseTo(TERRAIN.baseY - 12.5 * 30, 5);
    expect(groundY(TERRAIN.flatStart - 100, w)).toBe(TERRAIN.baseY);
  });

  it('normalise: start pinned at 0,0, points sorted, gaps and limits enforced, one finish', () => {
    const t = normalizeTrack({
      name: 'x'.repeat(60), worldId: 'moon', smooth: 0.73,
      points: [{ x: 50, y: 999 }, { x: 10, y: 3.3 }, { x: 11, y: 4 }, { x: 0, y: 9 }],
      items: [{ kind: 'finish', x: 40 }, { kind: 'finish', x: 20 }, { kind: 'fuel', x: 30 }, { kind: 'rock', x: 9999 }],
    });
    expect(t.points).toEqual([{ x: 0, y: 0 }, { x: 10, y: 3.5 }, { x: 50, y: LIMITS.maxY }]);
    expect(t.items.filter((i) => i.kind === 'finish')).toEqual([{ kind: 'finish', x: 20 }]);
    expect(t.items.find((i) => i.kind === 'rock')!.x).toBe(80);
    // fuel cans from old tracks are dropped
    expect(t.items.some((i) => i.kind === 'fuel')).toBe(false);
    expect(t.name.length).toBe(LIMITS.maxName);
    expect(t.smooth).toBe(0.7);
  });
});
