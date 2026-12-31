import { describe, expect, it } from 'vitest';
import { applyUpgrades, MAX_LEVEL, UPGRADES, upgradePrice, ZERO_LEVELS } from '@shared/configs/upgrades';
import { VEHICLES } from '@shared/configs/vehicles';

describe('upgrades', () => {
  it('go to level 50 and every level of every part improves something', () => {
    expect(MAX_LEVEL).toBe(50);
    for (const v of VEHICLES) for (const { kind } of UPGRADES) for (let l = 1; l <= MAX_LEVEL; l++) {
      const a = applyUpgrades(v, { ...ZERO_LEVELS, [kind]: l - 1 }), b = applyUpgrades(v, { ...ZERO_LEVELS, [kind]: l });
      expect(b, `${v.id} ${kind} ${l}`).not.toEqual(a);
      expect(upgradePrice(v, kind, l)).toBeGreaterThanOrEqual(l > 1 ? upgradePrice(v, kind, l - 1) : 1);
    }
  });
  it('stay inside what the physics can take', () => {
    for (const v of VEHICLES) {
      const s = applyUpgrades(v, Object.fromEntries(UPGRADES.map((u) => [u.kind, MAX_LEVEL])) as typeof ZERO_LEVELS);
      expect(s.suspensionStiffness).toBeLessThanOrEqual(0.6 + 1e-9); expect(s.suspensionDamping).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(s.nitroDrainMul).toBeGreaterThan(0.2); expect(s.frontDrive).toBeLessThanOrEqual(1);
      expect(s.maxWheelSpin * Math.max(...s.wheelRadius)).toBeLessThan(34);
    }
  });
});
