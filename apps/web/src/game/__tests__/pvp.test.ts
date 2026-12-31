import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  GhostRecorder, decodeGhost, encodeGhost, formatScore, gap, MAX_DATA_CHARS, MAX_SAMPLES, MAX_SCORE, packGhost, poseAt, RACE_M,
  raceScore, summarize, timeToReach, trimToFinish, unpackGhost, type Ghost, GHOST_HZ, INPUT,
} from '../pvp/ghost';
import { applyRace, canRate, clampRating, eloDelta, expected, insertBest3, racePoints, sum, weekIndex, dayIndex, weekStart, START_RATING, type RatingDoc } from '../pvp/rating';
import { bands, findOpponent, levelFor, pickGhost, type Candidate } from '../pvp/match';
import { ALL_WORDS, BLOCKED, CODE_RE, joinCode, nameKey, nameProblem, nickname, normaliseCode, teamName } from '../pvp/names';
import { mulberry32 } from '../rng';
// @ts-expect-error plain .mjs helper without types
import { splice, outside, BEGIN, END } from '../../../../../scripts/rules-block.mjs';

const START = 300;
/** A believable run: accelerates to ~15 m/s over bumpy ground, rocking, pedals changing. */
function fakeRun(seconds: number, opts: { crashAt?: number } = {}): Ghost {
  const rec = new GhostRecorder(START);
  let x = START, v = 0;
  for (let step = 0; step < seconds * 60; step++) {
    const t = step / 60;
    if (opts.crashAt === undefined || t < opts.crashAt) v = Math.min(15 * 30, v + 4);
    else v = Math.max(0, v - 20);
    x += v / 60;
    const y = 560 + Math.sin(x / 90) * 40;
    const a = Math.sin(t * 1.7) * 0.6 + (opts.crashAt !== undefined && t > opts.crashAt ? (t - opts.crashAt) * 4 : 0);
    const inputs = (t % 3 < 2 ? INPUT.gas : INPUT.brake) | (t % 7 < 1 ? INPUT.nitro : 0);
    rec.step(x, y, a, inputs);
  }
  return rec.ghost();
}

describe('ghost recording and encoding', () => {
  it('samples 10 times a second, relative to the start line', () => {
    const g = fakeRun(5);
    expect(g.hz).toBe(GHOST_HZ);
    expect(g.samples.length).toBe(50);
    expect(g.samples[0].x).toBeCloseTo(4 / 60, 5);
  });

  it('round-trips through bytes within the quantisation (1 px, 1/4096 turn) and keeps the pedals', async () => {
    const g = fakeRun(40);
    for (const deflate of [false, true]) {
      const s = await encodeGhost(g, { deflate });
      expect(s[0]).toBe(deflate ? 'D' : 'R');
      const back = await decodeGhost(s);
      expect(back.samples.length).toBe(g.samples.length);
      back.samples.forEach((p, i) => {
        const q = g.samples[i];
        expect(Math.abs(p.x - q.x)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(p.y - q.y)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(p.a - q.a)).toBeLessThanOrEqual(Math.PI / 4096 + 1e-9);
        expect(p.in).toBe(q.in);
      });
    }
  });

  it('is compact: a minute of driving is a couple of KB, and 10 minutes fits the 40,000-character cap', async () => {
    const minute = await encodeGhost(fakeRun(60));
    expect(minute.length).toBeLessThan(3000);
    const long = fakeRun(700); // longer than the cap: the recorder stops at 10 minutes
    expect(long.samples.length).toBe(MAX_SAMPLES);
    const s = await encodeGhost(long, { deflate: false });
    expect(s.length).toBeLessThan(MAX_DATA_CHARS);
  });

  it('rejects garbage, unknown versions and oversized strings', async () => {
    const raw = packGhost(fakeRun(3));
    const v2 = raw.slice(); v2[0] = 2;
    const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    await expect(decodeGhost('R' + b64(raw))).resolves.toBeTruthy();
    await expect(decodeGhost('R' + b64(v2))).rejects.toThrow(/format/);
    await expect(decodeGhost('R' + b64(raw.slice(0, raw.length - 2)))).rejects.toThrow();
    await expect(decodeGhost('X' + 'AAAA')).rejects.toThrow(/encoding/);
    await expect(decodeGhost('R@@@@')).rejects.toThrow(/characters/);
    await expect(decodeGhost('R' + 'A'.repeat(MAX_DATA_CHARS))).rejects.toThrow(/size/);
    expect(() => unpackGhost(Uint8Array.from([1, 10, 0xff, 0xff, 0xff, 0x7f]))).toThrow(/too long/);
  });
});

describe('ghost playback', () => {
  const g = fakeRun(80);
  it('interpolates between samples and stops at the end', () => {
    const a = g.samples[10], b = g.samples[11], mid = poseAt(g, 1.05);
    expect(mid.x).toBeCloseTo((a.x + b.x) / 2, 6);
    expect(mid.done).toBe(false);
    const end = poseAt(g, 999);
    expect(end.done).toBe(true);
    expect(end.x).toBe(g.samples[g.samples.length - 1].x);
  });
  it('reports metres so far and the time it reached a spot', () => {
    const p = poseAt(g, 20);
    expect(p.metres).toBeGreaterThan(200);
    const t = timeToReach(g, p.metres)!;
    expect(t).toBeGreaterThan(19.5); expect(t).toBeLessThanOrEqual(20.01);
    expect(timeToReach(g, 1e6)).toBeNull();
  });
  it('the live gap: ahead is positive, behind is negative, in metres and seconds', () => {
    const at = poseAt(g, 30).metres;
    const ahead = gap(g, 30, at + 25), behind = gap(g, 30, at - 25);
    expect(ahead.metres).toBeCloseTo(25, 6); expect(behind.metres).toBeCloseTo(-25, 6);
    expect(ahead.seconds!).toBeGreaterThan(0); expect(behind.seconds!).toBeLessThan(0);
  });
  it('summarises a finished sprint by its finish time and a crash by its distance', () => {
    const fin = summarize(g);
    expect(fin.d).toBe(RACE_M);
    expect(fin.t).toBeGreaterThan(60000); expect(fin.t).toBeLessThan(80000);
    expect(trimToFinish(g).samples.length).toBeLessThan(g.samples.length);
    const crash = summarize(fakeRun(40, { crashAt: 25 }));
    expect(crash.d).toBeLessThan(RACE_M); expect(crash.d).toBeGreaterThan(300);
  });
});

describe('race score', () => {
  it('orders runs: farther first, then faster at the finish', () => {
    expect(raceScore(640.7, 50000)).toBe(640);
    expect(raceScore(1000, 70000)).toBeGreaterThan(raceScore(999, 10000));
    expect(raceScore(1000, 60000)).toBeGreaterThan(raceScore(1000, 70000));
    expect(raceScore(1000, 0)).toBe(MAX_SCORE);
    expect(raceScore(-5, 0)).toBe(0);
    expect(formatScore(640)).toBe('640 m');
    expect(formatScore(raceScore(1000, 83400))).toBe('1:23.4');
  });
});

describe('rating math', () => {
  it('Elo: equal ratings swing 16 either way; upsets swing more', () => {
    expect(expected(1000, 1000)).toBe(0.5);
    expect(eloDelta(1000, 1000, true)).toBe(16);
    expect(eloDelta(1000, 1000, false)).toBe(-16);
    expect(eloDelta(1000, 1400, true)).toBe(29);
    expect(eloDelta(1400, 1000, true)).toBe(3);
    expect(eloDelta(1400, 1000, false)).toBe(-29);
  });
  it('is zero-sum between two players and stays within 100..3000', () => {
    for (const [a, b] of [[1000, 1200], [1500, 900], [2000, 2010]]) expect(eloDelta(a, b, true) + eloDelta(b, a, false)).toBeLessThanOrEqual(1);
    expect(clampRating(40)).toBe(100); expect(clampRating(3050)).toBe(3000);
  });
  it('race points: 50–200 for a win, up to 49 for a close loss', () => {
    expect(racePoints(true, 1000, 1000, 700, 640)).toBe(100);
    expect(racePoints(true, 1000, 2000, 700, 640)).toBe(200);
    expect(racePoints(true, 2000, 1000, 700, 640)).toBe(50);
    expect(racePoints(false, 1000, 1000, 320, 640)).toBe(24);
    expect(racePoints(false, 1000, 1000, 640, 640)).toBe(49);
    expect(racePoints(false, 1000, 1000, 0, 0)).toBe(0);
  });
  it('a member keeps their best three of the week', () => {
    let b: number[] = [];
    for (const p of [40, 120, 100, 30, 150]) b = insertBest3(b, p);
    expect(b).toEqual([150, 120, 100]); expect(sum(b)).toBe(370);
  });
  it('applies a race to the rating doc and counts races per day', () => {
    const now = Date.UTC(2026, 11, 31, 12);
    const old: RatingDoc = { r: START_RATING, games: 4, wins: 2, day: dayIndex(now) - 1, dayN: 9, last: null, name: 'SwiftYak42' };
    const a = applyRace(old, { id: 'x', dr: 16, won: true }, now);
    expect(a).toMatchObject({ r: 1016, games: 5, wins: 3, day: dayIndex(now), dayN: 1, last: 'x' });
    expect(applyRace(a, { id: 'y', dr: -15, won: false }, now)).toMatchObject({ r: 1001, games: 6, wins: 3, dayN: 2 });
  });
  it('rate limits: 20 s apart, 40 a day', () => {
    const now = Date.UTC(2026, 11, 31, 12);
    const r: RatingDoc = { r: 1000, games: 1, wins: 0, day: dayIndex(now), dayN: 40, last: null, name: 'x' };
    expect(canRate(r, now - 60000, now).ok).toBe(false);
    expect(canRate({ ...r, dayN: 3 }, now - 5000, now)).toMatchObject({ ok: false, waitS: 15 });
    expect(canRate({ ...r, dayN: 3 }, now - 25000, now).ok).toBe(true);
    expect(canRate(null, null, now).ok).toBe(true);
  });
  it('weeks are Monday-based UTC weeks, like the Baniantree SDK', () => {
    expect(weekIndex(Date.UTC(2026, 11, 28, 0))).toBe(weekIndex(Date.UTC(2027, 0, 3, 23)));      // Mon .. Sun
    expect(weekIndex(Date.UTC(2027, 0, 4, 0))).toBe(weekIndex(Date.UTC(2026, 11, 28, 0)) + 1);   // next Monday
    expect(weekStart(weekIndex(Date.UTC(2026, 11, 31)))).toBe('2026-12-28');
  });
});

describe('matchmaking', () => {
  const ghosts: Candidate[] = [
    { uid: 'a', name: 'A', r: 1000, score: 150, ver: 1, veh: 'starter-jeep' },
    { uid: 'b', name: 'B', r: 1100, score: 420, ver: 1, veh: 'starter-jeep' },
    { uid: 'c', name: 'C', r: 980, score: 460, ver: 2, veh: 'buggy' },
    { uid: 'd', name: 'D', r: 1500, score: 2400, ver: 1, veh: 'tank' },
    { uid: 'me', name: 'Me', r: 1000, score: 440, ver: 1, veh: 'starter-jeep' },
  ];
  const query = async (lo: number, hi: number) => ghosts.filter((g) => g.score >= lo && g.score <= hi);

  it('a player\'s level is their own ghost, else their best distance', () => {
    expect(levelFor({ score: 1500 }, 300)).toBe(1500);
    expect(levelFor(null, 432.9)).toBe(432);
    expect(levelFor(null, 5000)).toBe(999);
  });
  it('bands widen and the last covers every score', () => {
    const b = bands(400);
    expect(b[0][0]).toBeLessThan(400); expect(b[0][1]).toBeGreaterThan(400);
    expect(b[1][0]).toBeLessThan(b[0][0]); expect(b[1][1]).toBeGreaterThan(b[0][1]);
    expect(b[2]).toEqual([0, MAX_SCORE]);
    expect(bands(0)[0][0]).toBeGreaterThan(0); // new players get beginner ghosts, not everyone
  });
  it('picks someone close in score (and rating), never yourself', async () => {
    const rng = mulberry32(7);
    for (let i = 0; i < 30; i++) {
      const p = await findOpponent(query, { uid: 'me', rating: 1000, level: 440 }, rng);
      expect(['b', 'c']).toContain(p!.uid);
    }
  });
  it('widens the band when nobody is close, and returns null when there is nobody else', async () => {
    const p = await findOpponent(query, { uid: 'me', rating: 1000, level: 2000 }, () => 0);
    expect(p!.uid).toBe('d');
    expect(await findOpponent(async () => [ghosts[4]], { uid: 'me', rating: 1000, level: 440 })).toBeNull();
    expect(pickGhost(ghosts, { uid: 'me', rating: 1000, level: 440 }, () => 0, ['b', 'c'])!.uid).toBe('a');
  });
});

describe('names', () => {
  it('generated nicknames and team names are always allowed', () => {
    const r = mulberry32(3);
    for (let i = 0; i < 500; i++) { expect(nameProblem(nickname(r))).toBeNull(); expect(nameProblem(teamName(r))).toBeNull(); }
    for (const a of ALL_WORDS.TEAM_ADJ) for (const n of ALL_WORDS.TEAM_NOUNS) expect(nameProblem(`${a} ${n}`)).toBeNull();
    for (const a of ALL_WORDS.ADJ) for (const n of ALL_WORDS.ANIMALS) expect(nameProblem(`${a}${n}99`)).toBeNull();
  });
  it('blocks rude words, look-alike digits included, but not innocent words around them', () => {
    for (const bad of ['Sh1t Racers', 'b1tch', 'FUCK yaks', 'Nu de', 'p0rn hub', 'Dicky Racers']) expect(nameProblem(bad)).not.toBeNull();
    for (const ok of ['Class Act', 'Scrap Heap', 'Grape Gophers', 'Shell Riders', 'Peacock Pass', 'Hello Hills']) expect(nameProblem(ok)).toBeNull();
    expect(nameProblem('ab')).not.toBeNull(); expect(nameProblem('Racers!')).not.toBeNull(); expect(nameProblem('1234')).not.toBeNull();
    expect(nameKey('Turbo T1gers')).toBe(nameKey('TURBO TIGERS'));
  });
  it('join codes skip look-alike characters', () => {
    const r = mulberry32(9);
    for (let i = 0; i < 200; i++) expect(joinCode(r)).toMatch(CODE_RE);
    expect(normaliseCode(' k7m-q2d ')).toBe('K7MQ2D');
  });
  it('the Firestore rules carry the same block list', () => {
    const rules = readFileSync(join(__dirname, '../../../../../firebase/pvp/hr.rules'), 'utf8');
    const m = /hrClean\(k\) \{\s*return !k\.matches\('\.\*\(([^)]*)\)\.\*'\);/.exec(rules);
    expect(m?.[1].split('|')).toEqual(BLOCKED);
  });
});

describe('rules merge (scripts/rules-block.mjs)', () => {
  const shared = readFileSync(join(__dirname, '../../../../../firebase/pvp/shared-skeleton.rules'), 'utf8');
  const block = readFileSync(join(__dirname, '../../../../../firebase/pvp/hr.rules'), 'utf8');
  it('adds the HILL RIDE block once and leaves every other app\'s rules byte for byte', () => {
    const merged = splice(shared, block);
    expect(merged.split(BEGIN).length).toBe(2);
    expect(merged.indexOf(BEGIN)).toBeLessThan(merged.indexOf('match /users/{uid}/{rest=**}'));
    expect(outside(merged)).toBe(shared);
  });
  it('replaces an existing block in place (idempotent)', () => {
    const once = splice(shared, block);
    expect(splice(once, block)).toBe(once);
    const edited = splice(once, block.replace('hr_ collections.', 'hr_ collections (v2).'));
    expect(outside(edited)).toBe(outside(once));
    expect(edited).toContain('(v2)');
    expect(() => splice(shared, 'no markers')).toThrow();
    expect(END).toContain('HILL RIDE (end)');
  });
});
