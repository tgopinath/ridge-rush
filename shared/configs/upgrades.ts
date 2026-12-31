import type { UpgradeKind, VehicleDef } from '../types/game';

export const MAX_LEVEL = 50;
/** Up to here each level gives its full step; later levels add smaller ones, so 50 stays drivable. */
export const FULL_STEP_LEVELS = 10;

export const UPGRADES: { kind: UpgradeKind; name: string; effect: string; icon: string }[] = [
  { kind: 'engine', name: 'Engine', effect: 'More torque and top speed', icon: '⚙️' },
  { kind: 'suspension', name: 'Suspension', effect: 'Firmer springs, landings hurt the axle less', icon: '🌀' },
  { kind: 'tires', name: 'Tyres', effect: 'More grip on every surface', icon: '🛞' },
  { kind: 'fuel', name: 'Reinforcement', effect: 'Parts take more punishment before they break', icon: '🛡️' },
  { kind: 'turbo', name: 'Turbo', effect: 'Stronger nitro that lasts longer', icon: '🔥' },
  { kind: 'awd', name: '4WD', effect: 'More drive to the front wheel, then more pull', icon: '🔗' },
  { kind: 'stability', name: 'Stability', effect: 'Air control and a lower centre of mass', icon: '⚖️' },
];

export type UpgradeLevels = Record<UpgradeKind, number>;
export const ZERO_LEVELS: UpgradeLevels = { engine: 0, suspension: 0, tires: 0, fuel: 0, turbo: 0, awd: 0, stability: 0 };

/** Price of buying `level` (1..50) for a vehicle. Pricier vehicles have pricier parts. Steep to level 10, then 2% a level. */
export function upgradePrice(v: VehicleDef, kind: UpgradeKind, level: number): number {
  const scale = Math.min(3000, Math.max(300, v.price * 0.025));
  const kindMul = kind === 'engine' ? 1.2 : kind === 'awd' ? 1.1 : kind === 'fuel' ? 0.8 : 1;
  return Math.round((scale * kindMul * Math.pow(1.48, Math.min(level, FULL_STEP_LEVELS) - 1) * Math.pow(1.02, Math.max(0, level - FULL_STEP_LEVELS))) / 50) * 50;
}

/** The actual physics a vehicle drives with after upgrades. */
export interface EffectiveStats extends VehicleDef { nitroDrainMul: number; /** share of landing damage that still reaches the axle */ landingGuard: number }

/** Level as counted by an effect: levels past 10 are worth `tail` of a step. */
const steps = (level: number, tail: number): number => Math.min(level, FULL_STEP_LEVELS) + Math.max(0, level - FULL_STEP_LEVELS) * tail;
/** Full steps to level 10, then evenly on to `cap` at the last level. */
const towards = (base: number, perLevel: number, level: number, cap: number): number => {
  const early = Math.min(cap, base * (1 + perLevel * Math.min(level, FULL_STEP_LEVELS)));
  return early + (cap - early) * (Math.max(0, level - FULL_STEP_LEVELS) / (MAX_LEVEL - FULL_STEP_LEVELS));
};

export function applyUpgrades(v: VehicleDef, L: UpgradeLevels): EffectiveStats {
  // 4WD levels beyond a full front share turn into extra pull
  const spareAwd = Math.max(0, (v.frontDrive - 1) / 0.1 + L.awd);
  return {
    ...v,
    torque: v.torque * (1 + 0.06 * steps(L.engine, 0.35)),
    maxWheelSpin: v.maxWheelSpin * (1 + 0.035 * steps(L.engine, 0.1)),
    suspensionStiffness: towards(v.suspensionStiffness, 0.04, L.suspension, 0.6),
    suspensionDamping: towards(v.suspensionDamping, 0.06, L.suspension, 0.5),
    landingGuard: 1 - 0.01 * L.suspension,
    traction: v.traction * (1 + 0.03 * steps(L.tires, 0.35)) * (1 + 0.004 * spareAwd),
    toughness: v.toughness * (1 + 0.1 * steps(L.fuel, 0.5)),
    nitroPower: v.nitroPower * (1 + 0.07 * steps(L.turbo, 0.1)),
    nitroDrainMul: 1 - 0.04 * steps(L.turbo, 0.19),
    frontDrive: Math.min(1, v.frontDrive + 0.1 * L.awd),
    airControl: v.airControl * (1 + 0.06 * steps(L.stability, 0.15)),
    ballastDensity: v.ballastDensity * (1 + 0.06 * steps(L.stability, 0.15)),
  };
}

/** 0..1 ratings for the garage bars, from effective stats. */
export function ratings(s: EffectiveStats): { label: string; value: number }[] {
  const clamp = (x: number) => Math.max(0.04, Math.min(1, x));
  return [
    { label: 'Speed', value: clamp((s.maxWheelSpin * (s.wheelRadius[0] + s.wheelRadius[1]) / 2 - 8) / 22) },
    { label: 'Power', value: clamp((s.torque - 0.012) / 0.08) },
    { label: 'Grip', value: clamp(((s.traction - 0.6) / 2) * (0.6 + 0.4 * s.frontDrive)) },
    { label: 'Strength', value: clamp((s.toughness - 40) / 440) },
    { label: 'Air', value: clamp((s.airControl - 0.001) / 0.008) },
  ];
}
