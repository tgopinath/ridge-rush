import { describe, expect, it } from 'vitest';
import { WORLDS, WORLDS_BY_DIFFICULTY } from '@shared/configs/worlds';
import { VEHICLES, VEHICLE_BY_ID } from '@shared/configs/vehicles';
import { powerOf } from '@shared/configs/power';
import { MAX_LEVEL, ZERO_LEVELS } from '@shared/configs/upgrades';
import { GOALS, goalReward, goalState } from '@shared/configs/goals';
import { generateMissions, MISSIONS_A_DAY } from '@shared/configs/progression';
import { dailyChallenge } from '../events';

const levels = (n: number) => Object.fromEntries(Object.keys(ZERO_LEVELS).map((k) => [k, n])) as typeof ZERO_LEVELS;
describe('worlds', () => {
  it('keep the first four in place (shared track codes point at them)', () => expect(WORLDS.slice(0, 4).map((w) => w.id)).toEqual(['green-hills', 'desert', 'snow', 'moon']));
  it('get dearer and ask for more power as they get harder', () => {
    for (let i = 1; i < WORLDS_BY_DIFFICULTY.length; i++) {
      const [a, b] = [WORLDS_BY_DIFFICULTY[i - 1], WORLDS_BY_DIFFICULTY[i]];
      expect(b.minPower, b.id).toBeGreaterThan(a.minPower); expect(b.coinMultiplier, b.id).toBeGreaterThan(a.coinMultiplier - 0.31);
    }
  });
  it('the starter always has the Green Hills, and every world can be reached', () => {
    const starter = VEHICLE_BY_ID['starter-jeep'];
    expect(powerOf(starter, ZERO_LEVELS)).toBe(100);
    expect(WORLDS.filter((w) => w.minPower <= powerOf(starter, ZERO_LEVELS)).map((w) => w.id)).toEqual(['green-hills']);
    const best = Math.max(...VEHICLES.map((v) => powerOf(v, levels(MAX_LEVEL))));
    for (const w of WORLDS) expect(w.minPower, w.id).toBeLessThan(best * 0.7);
  });
  it('every upgrade level of every vehicle never lowers power', () => {
    for (const v of VEHICLES) for (const k of Object.keys(ZERO_LEVELS)) for (let n = 0; n < MAX_LEVEL; n += 7) expect(powerOf(v, { ...ZERO_LEVELS, [k]: Math.min(MAX_LEVEL, n + 7) }), `${v.id} ${k} ${n}`).toBeGreaterThanOrEqual(powerOf(v, { ...ZERO_LEVELS, [k]: n }));
  });
  it('the daily challenge stays in the first four worlds', () => { for (let d = 0; d < 60; d++) expect(WORLDS.slice(0, 4).map((w) => w.id)).toContain(dailyChallenge(Date.UTC(2027, 0, 1 + d)).worldId); });
});
describe('missions and goals', () => {
  it('gives six different missions a day', () => { for (let d = 0; d < 30; d++) { const m = generateMissions('u', `d${d}`, 1 + d, ['green-hills'], ['starter-jeep']); expect(m.length).toBe(MISSIONS_A_DAY); expect(new Set(m.map((x) => x.kind)).size).toBe(MISSIONS_A_DAY); expect(m.every((x) => x.target > 0 && x.reward.coins > 0)).toBe(true); } });
  it('goal steps rise, pay more each time and end', () => {
    for (const g of GOALS) {
      g.steps.forEach((s, i) => { if (i) { expect(s).toBeGreaterThan(g.steps[i - 1]); expect(goalReward(i).coins).toBeGreaterThan(goalReward(i - 1).coins); } });
      expect(goalState(g, g.steps[0], 0).ready).toBe(true); expect(goalState(g, g.steps[0] - 1, 0).ready).toBe(false); expect(goalState(g, 1e9, g.steps.length)).toMatchObject({ step: null, ready: false });
    }
    expect(GOALS.find((g) => g.id === 'worlds')!.steps.at(-1)).toBe(WORLDS.length); expect(GOALS.find((g) => g.id === 'vehicles')!.steps.at(-1)).toBe(VEHICLES.length);
  });
});
