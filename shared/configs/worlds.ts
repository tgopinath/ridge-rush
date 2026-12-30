import type { WorldDef } from '../types/game';

/** Phase 4 ships 4 worlds. The other 8 from the plan arrive in Phase 7. */
export const WORLDS: WorldDef[] = [
  {
    id: 'green-hills', name: 'Green Hills', blurb: 'Tea gardens and a winding ghat road. A gentle place to learn.', price: 0, seed: 20261202,
    gravity: 1.35, groundFriction: 1.0, coinMultiplier: 1,
    shape: { roll: 1, hills: 1, bumps: 1, climb: 1, ramps: 1, craters: 0 },
    palette: { skyTop: 0x1f7a7d, skyBottom: 0xffd9a0, farHills: 0x6f9c93, nearHills: 0x2c6e5e, soilTop: 0xc9a27a, dirt: 0xb5885f, dirtDark: 0x5b3a2c, deep: 0x3d2620,
      lipDark: 0x2b2a30, grass: 0x474650, grassLight: 0xf7e3b8, dust: 0xd9c3a0, stone: 0x8a5f45 },
    decor: [{ key: 'tree', weight: 18, sway: 0.025 }, { key: 'pine', weight: 12, sway: 0.025 }, { key: 'bush', weight: 25, sway: 0.05 }, { key: 'flowers', weight: 20, sway: 0.14 }, { key: 'rock', weight: 25, sway: 0 }],
    tufts: false, sky: 'sun', stars: false, birds: true, wind: 0.3, snowfall: false, physicsNote: 'Normal grip and gravity',
  },
  {
    id: 'desert', name: 'Desert Dunes', blurb: 'Long sandy dunes and big jumps. Sand is a little slippery.', price: 4000, seed: 7741,
    gravity: 1.35, groundFriction: 0.78, coinMultiplier: 1.2,
    shape: { roll: 1.25, hills: 0.7, bumps: 0.5, climb: 1.2, ramps: 1.4, craters: 0 },
    palette: { skyTop: 0x8c2f4b, skyBottom: 0xffb061, farHills: 0xd4694f, nearHills: 0xa8442f, soilTop: 0xf0b56a, dirt: 0xdb9650, dirtDark: 0x8a4326, deep: 0x5e2a1c,
      lipDark: 0x6e3a22, grass: 0x96542f, grassLight: 0xffe2a8, dust: 0xf3c98a, stone: 0xb8683a },
    decor: [{ key: 'cactus', weight: 35, sway: 0 }, { key: 'desert-bush', weight: 25, sway: 0.04 }, { key: 'rock', weight: 30, sway: 0 }, { key: 'bones', weight: 10, sway: 0 }],
    tufts: false, sky: 'sun', stars: false, birds: true, wind: 0.6, snowfall: false, physicsNote: 'Sand: 78% grip',
  },
  {
    id: 'snow', name: 'Snow Mountains', blurb: 'Icy slopes where grip is precious. Snowmobiles shine.', price: 12000, seed: 99120,
    gravity: 1.35, groundFriction: 0.42, coinMultiplier: 1.5,
    shape: { roll: 1.1, hills: 1.2, bumps: 0.8, climb: 1.3, ramps: 1, craters: 0 },
    palette: { skyTop: 0x2c4f7c, skyBottom: 0xf6cfcf, farHills: 0xa9b8d6, nearHills: 0x6f8bb5, soilTop: 0xb9c9de, dirt: 0x9fb2cd, dirtDark: 0x4d6488, deep: 0x31456a,
      lipDark: 0x5b7396, grass: 0xdfeaf5, grassLight: 0xffffff, dust: 0xffffff, stone: 0x7e95b8 },
    decor: [{ key: 'snow-pine', weight: 45, sway: 0.02 }, { key: 'snowman', weight: 6, sway: 0 }, { key: 'ice-rock', weight: 30, sway: 0 }, { key: 'snow-bush', weight: 19, sway: 0.02 }],
    tufts: false, sky: 'pale-sun', stars: false, birds: false, wind: 0.8, snowfall: true, physicsNote: 'Ice: 42% grip',
  },
  {
    id: 'moon', name: 'Moon Mission', blurb: 'Low gravity, huge jumps and craters. Flip carefully.', price: 30000, seed: 1969,
    gravity: 0.5, groundFriction: 0.9, coinMultiplier: 2,
    shape: { roll: 0.9, hills: 1, bumps: 0.6, climb: 0.8, ramps: 1.6, craters: 1 },
    palette: { skyTop: 0x0b0820, skyBottom: 0x4a2a63, farHills: 0x3d3163, nearHills: 0x57457f, soilTop: 0xa79cc4, dirt: 0x8d82ad, dirtDark: 0x3f3560, deep: 0x272042,
      lipDark: 0x4f4575, grass: 0x786c9c, grassLight: 0xe9e2ff, dust: 0xcfc6e6, stone: 0x6a5f8c },
    decor: [{ key: 'moon-rock', weight: 55, sway: 0 }, { key: 'flag', weight: 4, sway: 0 }, { key: 'antenna', weight: 6, sway: 0 }],
    tufts: false, sky: 'moon-night', stars: true, birds: false, wind: 0, snowfall: false, physicsNote: 'Gravity 37%',
  },
];

export const WORLD_BY_ID: Record<string, WorldDef> = Object.fromEntries(WORLDS.map((w) => [w.id, w]));
export const GREEN_HILLS = WORLDS[0];
