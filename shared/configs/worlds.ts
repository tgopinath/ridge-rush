import type { WorldDef } from '../types/game';

/** Phase 4 ships 4 worlds. The other 8 from the plan arrive in Phase 7. */
export const WORLDS: WorldDef[] = [
  {
    id: 'green-hills', name: 'Green Hills', blurb: 'Rolling meadows. A gentle place to learn.', price: 0, seed: 20261202,
    gravity: 1.35, groundFriction: 1.0, coinMultiplier: 1,
    shape: { roll: 1, hills: 1, bumps: 1, climb: 1, ramps: 1, craters: 0 },
    palette: { skyTop: 0x4fa8e8, skyBottom: 0xbfe6fb, farHills: 0x8cc6a4, nearHills: 0x5faa58, soilTop: 0xa86e3e, dirt: 0x9a6236, dirtDark: 0x6e4122, deep: 0x5a3418,
      lipDark: 0x2f7a22, grass: 0x4c9f2f, grassLight: 0x86cf46, dust: 0xc9a57c, stone: 0xc08a56 },
    decor: [{ key: 'tree', weight: 18, sway: 0.025 }, { key: 'pine', weight: 12, sway: 0.025 }, { key: 'bush', weight: 25, sway: 0.05 }, { key: 'flowers', weight: 20, sway: 0.14 }, { key: 'rock', weight: 25, sway: 0 }],
    tufts: true, sky: 'sun', stars: false, birds: true, wind: 0.3, snowfall: false, physicsNote: 'Normal grip and gravity',
  },
  {
    id: 'desert', name: 'Desert Dunes', blurb: 'Long sandy dunes and big jumps. Sand is a little slippery.', price: 4000, seed: 7741,
    gravity: 1.35, groundFriction: 0.78, coinMultiplier: 1.2,
    shape: { roll: 1.25, hills: 0.7, bumps: 0.5, climb: 1.2, ramps: 1.4, craters: 0 },
    palette: { skyTop: 0x4aa0e0, skyBottom: 0xffe2b0, farHills: 0xe8b98a, nearHills: 0xd9a06a, soilTop: 0xf0c27a, dirt: 0xe0a95e, dirtDark: 0xc48a45, deep: 0xa66e33,
      lipDark: 0xd39a55, grass: 0xf3cf8a, grassLight: 0xffe7b5, dust: 0xf0d09a, stone: 0xb98a55 },
    decor: [{ key: 'cactus', weight: 35, sway: 0 }, { key: 'desert-bush', weight: 25, sway: 0.04 }, { key: 'rock', weight: 30, sway: 0 }, { key: 'bones', weight: 10, sway: 0 }],
    tufts: false, sky: 'sun', stars: false, birds: true, wind: 0.6, snowfall: false, physicsNote: 'Sand: 78% grip',
  },
  {
    id: 'snow', name: 'Snow Mountains', blurb: 'Icy slopes where grip is precious. Snowmobiles shine.', price: 12000, seed: 99120,
    gravity: 1.35, groundFriction: 0.42, coinMultiplier: 1.5,
    shape: { roll: 1.1, hills: 1.2, bumps: 0.8, climb: 1.3, ramps: 1, craters: 0 },
    palette: { skyTop: 0x7fb4e6, skyBottom: 0xe8f4ff, farHills: 0xc9dcef, nearHills: 0xa9c4df, soilTop: 0xdfe9f3, dirt: 0x9fb2c6, dirtDark: 0x7a8ea4, deep: 0x5d7088,
      lipDark: 0xc4d6e8, grass: 0xf4f9ff, grassLight: 0xffffff, dust: 0xffffff, stone: 0x8396ab },
    decor: [{ key: 'snow-pine', weight: 45, sway: 0.02 }, { key: 'snowman', weight: 6, sway: 0 }, { key: 'ice-rock', weight: 30, sway: 0 }, { key: 'snow-bush', weight: 19, sway: 0.02 }],
    tufts: false, sky: 'pale-sun', stars: false, birds: false, wind: 0.8, snowfall: true, physicsNote: 'Ice: 42% grip',
  },
  {
    id: 'moon', name: 'Moon Mission', blurb: 'Low gravity, huge jumps and craters. Flip carefully.', price: 30000, seed: 1969,
    gravity: 0.5, groundFriction: 0.9, coinMultiplier: 2,
    shape: { roll: 0.9, hills: 1, bumps: 0.6, climb: 0.8, ramps: 1.6, craters: 1 },
    palette: { skyTop: 0x05060f, skyBottom: 0x1b1f3a, farHills: 0x3a3e52, nearHills: 0x55596e, soilTop: 0xb7b9c2, dirt: 0x8d909b, dirtDark: 0x6c6f7a, deep: 0x4e515b,
      lipDark: 0x9a9ca6, grass: 0xc9cbd3, grassLight: 0xe6e7ec, dust: 0xd5d6dc, stone: 0x5c5f69 },
    decor: [{ key: 'moon-rock', weight: 55, sway: 0 }, { key: 'flag', weight: 4, sway: 0 }, { key: 'antenna', weight: 6, sway: 0 }],
    tufts: false, sky: 'moon-night', stars: true, birds: false, wind: 0, snowfall: false, physicsNote: 'Gravity 37%',
  },
];

export const WORLD_BY_ID: Record<string, WorldDef> = Object.fromEntries(WORLDS.map((w) => [w.id, w]));
export const GREEN_HILLS = WORLDS[0];
