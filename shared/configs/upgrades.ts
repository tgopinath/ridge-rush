import type { UpgradeKind, VehicleDef } from '../types/game';

export const MAX_LEVEL = 10;

export const UPGRADES: { kind: UpgradeKind; name: string; effect: string; icon: string }[] = [
  { kind: 'engine', name: 'Engine', effect: 'More torque and top speed', icon: '⚙️' },
  { kind: 'suspension', name: 'Suspension', effect: 'Firmer springs, better damping', icon: '🌀' },
  { kind: 'tires', name: 'Tyres', effect: 'More grip on every surface', icon: '🛞' },
  { kind: 'fuel', name: 'Reinforcement', effect: 'Parts take 10% more punishment per level', icon: '🛡️' },
  { kind: 'turbo', name: 'Turbo', effect: 'Stronger nitro that lasts longer', icon: '🔥' },
  { kind: 'awd', name: '4WD', effect: 'Sends more power to the front wheel', icon: '🔗' },
  { kind: 'stability', name: 'Stability', effect: 'Air control and a lower centre of mass', icon: '⚖️' },
];

export type UpgradeLevels = Record<UpgradeKind, number>;
export const ZERO_LEVELS: UpgradeLevels = { engine: 0, suspension: 0, tires: 0, fuel: 0, turbo: 0, awd: 0, stability: 0 };

/** Price of buying `level` (1..10) for a vehicle. Pricier vehicles have pricier parts. */
export function upgradePrice(v: VehicleDef, kind: UpgradeKind, level: number): number {
  const scale = Math.max(300, v.price * 0.025);
  const kindMul = kind === 'engine' ? 1.2 : kind === 'awd' ? 1.1 : kind === 'fuel' ? 0.8 : 1;
  return Math.round((scale * kindMul * Math.pow(1.48, level - 1)) / 50) * 50;
}

/** The actual physics a vehicle drives with after upgrades. */
export interface EffectiveStats extends VehicleDef { nitroDrainMul: number }

export function applyUpgrades(v: VehicleDef, L: UpgradeLevels): EffectiveStats {
  return {
    ...v,
    torque: v.torque * (1 + 0.06 * L.engine),
    maxWheelSpin: v.maxWheelSpin * (1 + 0.035 * L.engine),
    suspensionStiffness: Math.min(0.6, v.suspensionStiffness * (1 + 0.04 * L.suspension)),
    suspensionDamping: Math.min(0.5, v.suspensionDamping * (1 + 0.06 * L.suspension)),
    traction: v.traction * (1 + 0.03 * L.tires),
    toughness: v.toughness * (1 + 0.1 * L.fuel),
    nitroPower: v.nitroPower * (1 + 0.07 * L.turbo),
    nitroDrainMul: 1 - 0.04 * L.turbo,
    frontDrive: Math.min(1, v.frontDrive + 0.1 * L.awd),
    airControl: v.airControl * (1 + 0.06 * L.stability),
    ballastDensity: v.ballastDensity * (1 + 0.06 * L.stability),
  };
}

/** 0..1 ratings for the garage bars, from effective stats. */
export function ratings(s: EffectiveStats): { label: string; value: number }[] {
  const clamp = (x: number) => Math.max(0.04, Math.min(1, x));
  return [
    { label: 'Speed', value: clamp((s.maxWheelSpin * (s.wheelRadius[0] + s.wheelRadius[1]) / 2 - 8) / 22) },
    { label: 'Power', value: clamp((s.torque - 0.012) / 0.034) },
    { label: 'Grip', value: clamp(((s.traction - 0.6) / 1.1) * (0.6 + 0.4 * s.frontDrive)) },
    { label: 'Strength', value: clamp((s.toughness - 40) / 240) },
    { label: 'Air', value: clamp((s.airControl - 0.001) / 0.005) },
  ];
}
