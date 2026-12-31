/* ---------- Wear, breakdowns and fatal hits ----------
   Pure rules (no Phaser) so they can be unit-tested. A vehicle has three parts, each 1 = new, 0 = broken.
   Nothing repairs them during a run: the only way to last is to drive with care. */
export type Part = 'engine' | 'axle' | 'tyres';
export const PARTS: Part[] = ['engine', 'axle', 'tyres'];
export const PART_FAIL: Record<Part, string> = { engine: 'Engine blown', axle: 'Axle snapped', tyres: 'Tyre burst' };

export const DAMAGE = {
  /** speed into the ground (px per physics step) a landing can take for free, and the one nobody survives */
  safeImpact: 5,
  fatalImpact: 17,
  /** losing a wheel above this speed (about 60 km/h) is fatal */
  fatalWheelLossSpeed: 8.4,
  /** px/step over a rock or pothole without harm (4.9 is about 35 km/h) */
  safeHazardSpeed: 4.9,
  /** engine temperature per second */
  heatThrottle: 0.03, heatRevs: 0.05, heatNitro: 0.26, coolPerSec: 0.2,
  /** engine wear per second while overheated */
  overheatWear: 0.2,
  skidWear: 0.03,
  /** below this a part is failing: the vehicle limps and the HUD flashes */
  failing: 0.35,
};

/** Rougher roads the farther you go: ×1 at the start, ×2 from 2 km. */
export const roadWear = (metres: number): number => 1 + Math.min(1, Math.max(0, metres) / 2000);

/** Axle damage of a landing. `tilt`: angle between the vehicle and the road (nose or tail first hurts more). */
export function landing(impact: number, tilt: number): { axle: number; fatal: boolean } {
  const hit = impact * (1 + Math.max(0, Math.abs(tilt) - 0.35) * 0.8);
  if (hit <= DAMAGE.safeImpact) return { axle: 0, fatal: false };
  return { axle: 0.04 + 0.5 * Math.pow((hit - DAMAGE.safeImpact) / 7, 1.4), fatal: hit >= DAMAGE.fatalImpact };
}

/** Damage each wheel takes from a rock or pothole at a given speed. Bigger ones hurt more. */
export function hazardHit(speed: number, size = 1): { tyres: number; axle: number } {
  const over = Math.abs(speed) - DAMAGE.safeHazardSpeed;
  if (over <= 0) return { tyres: 0, axle: 0 };
  const d = (0.05 + over * 0.022) * size;
  return { tyres: d, axle: d * 0.45 };
}

export class Condition {
  engine = 1; axle = 1; tyres = 1;
  heat = 0;
  /** strength: the vehicle's toughness / 100. rule: event multiplier. */
  constructor(private strength: number, private rule = 1) {}

  hurt(part: Part, amount: number, metres = 0): void {
    this[part] = Math.max(0, this[part] - (amount * this.rule * roadWear(metres)) / this.strength);
  }

  /** Continuous wear for one frame. */
  run(dt: number, s: { gas: boolean; revs: number; nitro: boolean; skid: number; metres: number }): void {
    const D = DAMAGE;
    const rate = (s.gas ? D.heatThrottle + D.heatRevs * s.revs : -D.coolPerSec) + (s.nitro ? D.heatNitro : 0);
    this.heat = Math.max(0, Math.min(1, this.heat + rate * dt));
    if (this.heat >= 1) this.hurt('engine', D.overheatWear * dt, s.metres);
    if (s.skid > 0.3) this.hurt('tyres', D.skidWear * s.skid * dt, s.metres);
  }

  get broken(): Part | null { return PARTS.find((p) => this[p] <= 0) ?? null; }
  /** Engine output left, 0..1: a failing engine loses pull. */
  get power(): number { return this.engine <= 0 ? 0 : this.engine < DAMAGE.failing ? 0.72 : 1; }
}

/** Losing a wheel at speed throws the vehicle and kills the driver; a blown engine only strands them. */
export const wheelLossKills = (part: Part, speed: number): boolean => part !== 'engine' && Math.abs(speed) >= DAMAGE.fatalWheelLossSpeed;
