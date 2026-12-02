/** World-unit conversions and tuning shared across the game. */
export const PX_PER_METRE = 30;
export const PHYSICS_STEP_MS = 1000 / 60;
export const MAX_STEPS_PER_FRAME = 5;

export const TERRAIN = {
  segmentWidth: 30,
  segmentsPerChunk: 40,
  baseY: 600,
  thickness: 60,
  flatStart: 700, // px of flat ground at the start line
  keepChunksBehind: 1,
  keepChunksAhead: 2,
};

export const FUEL = {
  idleBurnPerSec: 1.6, // % per second while the engine runs
  throttleBurnPerSec: 3.2, // extra % per second at full throttle
  firstCanMetres: 170,
  canSpacingMetres: 210,
  canSpacingGrowth: 22, // each later can is this many metres further away
  lowFuelThreshold: 0.22,
  stallSeconds: 2.2, // how long the jeep must sit still with an empty tank before game over
};

export const NITRO = {
  drainPerSec: 34,
  airFillPerSec: 9,
  flipBonus: 30,
  coinFill: 1.2,
  startAmount: 40,
};

export const PICKUP_RADIUS = 52;
export const COIN_VALUES = { bronze: 5, silver: 25, gold: 100 } as const;
export const FLIP_COIN_BONUS = 250;
