/** Shared game types. Used by the web client now; the server will reuse them for validation later. */

export type VehicleArt =
  | 'jeep' | 'monster' | 'sports' | 'bike' | 'tractor' | 'bus' | 'tank' | 'buggy'
  | 'pickup' | 'snowmobile' | 'rally' | 'firetruck' | 'military' | 'supercar' | 'hover'
  | 'scooter' | 'milkvan' | 'taxi' | 'kulfi' | 'lorry' | 'ambulance' | 'digger' | 'hotrod' | 'dragster' | 'rover' | 'rocket' | 'king';

/**
 * Everything that defines a vehicle: shop data, base physics and the geometry the art and the
 * physics share. All lengths are display px, relative to the chassis centre (y points down).
 */
export interface VehicleDef {
  id: string;
  name: string;
  blurb: string;
  price: number; // coins; 0 = owned from the start
  art: VehicleArt;
  defaultPaint: string;

  chassisWidth: number;
  chassisHeight: number;
  chassisDensity: number;
  ballastDensity: number;
  /** [rear, front] wheel radius and x offset */
  wheelRadius: [number, number];
  wheelX: [number, number];
  wheelDensity: number;
  suspensionLength: number;
  suspensionStiffness: number;
  suspensionDamping: number;
  torque: number; // wheel angular accel per step while throttling
  maxWheelSpin: number; // rad/step
  traction: number; // tyre friction
  /** Front wheel's friction multiplier (a snowmobile ski is ~0.1). */
  frontGrip: number;
  airControl: number;
  /** How much punishment the parts take; 100 = the starter. Damage is divided by toughness / 100. */
  toughness: number;
  nitroPower: number;
  /** Share of torque sent to the front wheel at 4WD level 0 (0 = rear-drive, 1 = full 4WD). */
  frontDrive: number;

  /** Driver rig offset from the default (jeep) seat. */
  seat: { x: number; y: number };
  /** Roll-cage / cabin collision block (local centre + size). */
  cab: { x: number; y: number; w: number; h: number };
  exhaust: { x: number; y: number };
  /** Driver rig scale (smaller for low cars) and whether the driver sits inside a closed cab, seen through glass. */
  driverScale?: number;
  closedCab?: boolean;
  /** Handlebars instead of a steering wheel. */
  handlebars?: boolean;
  /** Visual extras */
  tracks?: boolean; // draw a track belt around both wheels
  ski?: boolean; // front wheel drawn as a ski
  hover?: boolean; // no wheels: hover pads push off the ground
  hideWheels?: boolean;
}

/** 'fuel' is the stored key of the Reinforcement upgrade (it used to be the fuel tank); kept so saved levels carry over. */
export type UpgradeKind = 'engine' | 'suspension' | 'tires' | 'fuel' | 'turbo' | 'awd' | 'stability';

export interface WorldDef {
  id: string;
  name: string;
  blurb: string;
  price: number;
  seed: number;
  gravity: number;
  groundFriction: number;
  /** Multipliers for the terrain recipe. */
  shape: { roll: number; hills: number; bumps: number; climb: number; ramps: number; craters: number };
  palette: {
    skyTop: number; skyBottom: number; farHills: number; nearHills: number;
    soilTop: number; dirt: number; dirtDark: number; deep: number;
    lipDark: number; grass: number; grassLight: number; dust: number; stone: number;
  };
  decor: { key: string; weight: number; sway: number }[];
  tufts: boolean;
  sky: 'sun' | 'moon-night' | 'pale-sun';
  stars: boolean;
  birds: boolean;
  wind: number; // ambience level 0..1
  snowfall: boolean;
  /** colour of what falls (snow is white; ash, embers, petals, spores are tinted) */
  flakeTint?: number;
  rain?: boolean;
  /** 1 (gentle) .. 10 (brutal): also makes rocks and potholes build up sooner */
  difficulty: number;
  /** vehicle power (shared/configs/power.ts) needed to ride here */
  minPower: number;
  physicsNote: string;
  coinMultiplier: number;
  /** Hand-drawn ground (custom tracks): y in px for world x in px. Replaces the generated recipe. */
  ground?: (x: number) => number;
}

export type CoinKind = 'bronze' | 'silver' | 'gold';
export type GameOverReason = 'driver-down' | 'breakdown' | 'finished';

/** Live values the HUD reads every frame. */
export interface HudState {
  /** parts, 1 = new, 0 = broken; engine temperature 0..1 */
  engine: number; axle: number; tyres: number; heat: number;
  coins: number; gems: number; distance: number; best: number;
  rpm: number; boost: number; boosting: boolean; speedKmh: number;
  /** a rock or pothole is close and the vehicle is too fast for it */
  slowDown: boolean;
}

export interface RunResult {
  reason: GameOverReason;
  /** what gave way, for a breakdown */
  failure?: string;
  worldId: string;
  vehicleId: string;
  distance: number;
  coins: number;
  gems: number;
  flips: number;
  airTime: number;
  best: number;
  newRecord: boolean;
  /** seconds to the finish flag (custom tracks) */
  time?: number;
}

export interface Customization {
  paint: string; rim: string; tyre: string; sticker: string; skin: string; helmet: string; jacket: string;
}
