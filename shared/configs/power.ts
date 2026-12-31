import type { VehicleDef, WorldDef } from '../types/game';
import { applyUpgrades, type UpgradeLevels } from './upgrades';
import { powerScore } from './vehicles';

/** Vehicle power as shown to players: 100 = the untouched starter. Every upgrade raises it. */
export function powerOf(v: VehicleDef, levels: UpgradeLevels): number {
  const s = applyUpgrades(v, levels);
  // what the raw stats don't show: softer landings and longer nitro
  const extra = 0.4 * Math.log(1 / s.landingGuard) + 0.25 * Math.log(1 / s.nitroDrainMul);
  return Math.max(10, Math.round(100 * Math.exp(0.5 * (powerScore(s) + extra))));
}
export const canRide = (w: WorldDef, power: number): boolean => power >= w.minPower;
