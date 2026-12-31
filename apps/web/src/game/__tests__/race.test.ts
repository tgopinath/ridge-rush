import { describe, expect, it, vi } from 'vitest';

vi.mock('../bus', () => ({ bus: { emit: vi.fn() } }));
const { makesTop50, raceResult, parseChallenge, challengeCode } = await import('../pvp/race');
import type { TopResult } from '../leaderboard';
import { RACE_M, raceScore } from '../pvp/ghost';

const board = (values: number[], online = true) => async (b: string, period: 'day' | 'week' | 'all'): Promise<TopResult> =>
  ({ online, board: b, period, entries: values.map((value, i) => ({ rank: i + 1, uid: `u${i}`, name: 'x', photo: null, value, mine: false })), me: null, local: null, note: null });

describe('top-50 ghost uploads', () => {
  it('a board with room, or beating the 50th run, qualifies', async () => {
    expect(await makesTop50('desert', 10, board([500, 400]))).toBe(true);
    const fifty = Array.from({ length: 50 }, (_, i) => 2000 - i * 10); // 50th = 1510
    expect(await makesTop50('desert', 1510, board(fifty))).toBe(true);
    expect(await makesTop50('desert', 1509, board(fifty))).toBe(false);
  });
  it('offline means "don\'t know", and nothing uploads', async () => {
    expect(await makesTop50('desert', 5000, board([], false))).toBeNull();
  });
});

describe('race results', () => {
  const setup = { world: 'green-hills', opp: { uid: 'o', name: 'SwiftYak42', r: 1000, score: 640, ver: 1, veh: 'starter-jeep', world: 'green-hills', d: 640, t: 50000, n: 500 }, ghost: { fmt: 1, hz: 10, samples: [] }, rated: true, challenge: false };
  it('farther wins; at the flag the faster time wins', () => {
    expect(raceResult(setup, 641.2, 52000, true)).toMatchObject({ won: true, myD: 641, myS: 641, gS: 640 });
    expect(raceResult(setup, 640.9, 52000, false).won).toBe(false); // a tie goes to the ghost
    const fast = { ...setup, opp: { ...setup.opp, score: raceScore(RACE_M, 80000), d: RACE_M, t: 80000 } };
    expect(raceResult(fast, 1000, 79000, false).won).toBe(true);
    expect(raceResult(fast, 1000, 81000, false).won).toBe(false);
  });
});

describe('challenge codes', () => {
  it('parse from a bare code or a full link', () => {
    const c = challengeCode('snow', 'AbC123xyz');
    expect(parseChallenge(c)).toEqual({ world: 'snow', uid: 'AbC123xyz' });
    expect(parseChallenge(`https://ridge-rush-seven.vercel.app/?race=${encodeURIComponent(c)}`)).toEqual({ world: 'snow', uid: 'AbC123xyz' });
    expect(parseChallenge('hello there')).toBeNull();
  });
});
