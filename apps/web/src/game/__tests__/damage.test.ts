import { describe, expect, it } from 'vitest';
import { Condition, DAMAGE, hazardHit, landing, wheelLossKills } from '../damage';

describe('damage', () => {
  it('slow driving and soft landings cost nothing', () => {
    expect(landing(DAMAGE.safeImpact, 0)).toEqual({ axle: 0, fatal: false });
    expect(hazardHit(DAMAGE.safeHazardSpeed)).toEqual({ tyres: 0, axle: 0 });
  });
  it('harder and more tilted landings hurt more, brutal ones kill', () => {
    expect(landing(10, 0).axle).toBeGreaterThan(landing(7, 0).axle);
    expect(landing(8, 1).axle).toBeGreaterThan(landing(8, 0).axle);
    expect(landing(DAMAGE.fatalImpact, 0).fatal).toBe(true);
    expect(landing(12, 0).fatal).toBe(false);
  });
  it('a few rocks at full speed burst the tyres', () => {
    const c = new Condition(1);
    let rocks = 0;
    while (!c.broken && rocks < 20) { rocks++; for (let w = 0; w < 2; w++) { const d = hazardHit(11); c.hurt('tyres', d.tyres); c.hurt('axle', d.axle); } }
    expect(c.broken).toBe('tyres');
    expect(rocks).toBeLessThanOrEqual(3);
  });
  it('flat out with nitro blows the engine, easing off cools it', () => {
    const c = new Condition(1), flat = { gas: true, revs: 1, nitro: true, skid: 0, metres: 0 };
    let t = 0; while (!c.broken && t < 60) { c.run(0.1, flat); t += 0.1; }
    expect(c.broken).toBe('engine'); expect(t).toBeLessThan(10);
    const d = new Condition(1); d.heat = 0.9; for (let i = 0; i < 50; i++) d.run(0.1, { ...flat, gas: false, nitro: false });
    expect(d.heat).toBe(0); expect(d.engine).toBe(1);
  });
  it('tougher vehicles and gentler rules take less, distance makes it worse', () => {
    const weak = new Condition(0.7), strong = new Condition(1.7), far = new Condition(1), fragile = new Condition(1, 2), std = new Condition(1);
    weak.hurt('axle', 0.2); strong.hurt('axle', 0.2); far.hurt('axle', 0.2, 2000); fragile.hurt('axle', 0.2); std.hurt('axle', 0.2);
    expect(strong.axle).toBeGreaterThan(weak.axle);
    expect(far.axle).toBeLessThan(std.axle); expect(fragile.axle).toBeCloseTo(0.6);
  });
});

describe('losing a wheel', () => {
  it('is fatal at speed and only a breakdown when slow', () => {
    expect(wheelLossKills('tyres', 12)).toBe(true);
    expect(wheelLossKills('axle', -12)).toBe(true);
    expect(wheelLossKills('tyres', 5)).toBe(false);
    expect(wheelLossKills('engine', 14)).toBe(false);
  });
});
