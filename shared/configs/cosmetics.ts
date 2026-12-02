/** Cosmetic-only items. They never change physics (no pay-to-win). */
export interface Cosmetic { id: string; name: string; price: number; currency: 'coins' | 'gems'; color?: number; color2?: number }

export const PAINTS: Cosmetic[] = [
  { id: 'red', name: 'Ridge Red', price: 0, currency: 'coins', color: 0xd8342c },
  { id: 'blue', name: 'Lake Blue', price: 0, currency: 'coins', color: 0x2f6fd6 },
  { id: 'yellow', name: 'Sunflower', price: 0, currency: 'coins', color: 0xf2b416 },
  { id: 'green', name: 'Tractor Green', price: 0, currency: 'coins', color: 0x3c9a3c },
  { id: 'orange', name: 'Tangerine', price: 400, currency: 'coins', color: 0xf07a1a },
  { id: 'lime', name: 'Lime Zest', price: 400, currency: 'coins', color: 0x86c53a },
  { id: 'cyan', name: 'Lagoon', price: 400, currency: 'coins', color: 0x1fb3c9 },
  { id: 'purple', name: 'Grape', price: 600, currency: 'coins', color: 0x7b47d6 },
  { id: 'white', name: 'Glacier', price: 600, currency: 'coins', color: 0xeef1f5 },
  { id: 'black', name: 'Midnight', price: 800, currency: 'coins', color: 0x2b2d33 },
  { id: 'olive', name: 'Olive Drab', price: 500, currency: 'coins', color: 0x6b7a3a },
  { id: 'sand', name: 'Dune', price: 500, currency: 'coins', color: 0xc8a96a },
  { id: 'magenta', name: 'Flamingo', price: 900, currency: 'coins', color: 0xe0399b },
  { id: 'gold', name: 'Gold Leaf', price: 12, currency: 'gems', color: 0xe3b23c },
];

export const RIMS: Cosmetic[] = [
  { id: 'spoke', name: '5-Spoke', price: 0, currency: 'coins', color: 0xc5ccd4 },
  { id: 'steel', name: 'Steelie', price: 300, currency: 'coins', color: 0x5b6068 },
  { id: 'gold', name: 'Gold Star', price: 1500, currency: 'coins', color: 0xe3b23c },
  { id: 'neon', name: 'Neon Ring', price: 8, currency: 'gems', color: 0x4ff0ff },
];

export const TYRES: Cosmetic[] = [
  { id: 'lug', name: 'Mud Lugs', price: 0, currency: 'coins' },
  { id: 'slick', name: 'Street', price: 300, currency: 'coins' },
  { id: 'whitewall', name: 'Whitewall', price: 700, currency: 'coins' },
];

export const STICKERS: Cosmetic[] = [
  { id: 'none', name: 'None', price: 0, currency: 'coins' },
  { id: 'number', name: 'Race No. 7', price: 200, currency: 'coins' },
  { id: 'star', name: 'Star', price: 300, currency: 'coins' },
  { id: 'bolt', name: 'Lightning', price: 500, currency: 'coins' },
  { id: 'flame', name: 'Flames', price: 900, currency: 'coins' },
];

export const SKINS: Cosmetic[] = [
  { id: 'solid', name: 'Solid', price: 0, currency: 'coins' },
  { id: 'stripes', name: 'Rally Stripes', price: 600, currency: 'coins' },
  { id: 'checker', name: 'Checkered', price: 1200, currency: 'coins' },
  { id: 'camo', name: 'Camo', price: 1500, currency: 'coins' },
  { id: 'galaxy', name: 'Galaxy', price: 15, currency: 'gems' },
];

export const HELMETS: Cosmetic[] = [
  { id: 'amber', name: 'Amber', price: 0, currency: 'coins', color: 0xffb21c, color2: 0xd8342c },
  { id: 'sky', name: 'Sky', price: 200, currency: 'coins', color: 0x3fa7ff, color2: 0xffffff },
  { id: 'mint', name: 'Mint', price: 200, currency: 'coins', color: 0x4fd18b, color2: 0x1d6b44 },
  { id: 'rose', name: 'Rose', price: 300, currency: 'coins', color: 0xff6fa8, color2: 0xffffff },
  { id: 'carbon', name: 'Carbon', price: 600, currency: 'coins', color: 0x2b2d33, color2: 0xffc61a },
];

export const JACKETS: Cosmetic[] = [
  { id: 'blue', name: 'Denim', price: 0, currency: 'coins', color: 0x2f6fd6, color2: 0x24539e },
  { id: 'red', name: 'Pit Crew', price: 200, currency: 'coins', color: 0xd8342c, color2: 0x8f1d18 },
  { id: 'green', name: 'Ranger', price: 200, currency: 'coins', color: 0x3c9a3c, color2: 0x24642a },
  { id: 'black', name: 'Leather', price: 500, currency: 'coins', color: 0x33353b, color2: 0x1b1c20 },
  { id: 'white', name: 'Champion', price: 900, currency: 'coins', color: 0xf2f4f7, color2: 0xc9ced6 },
];

export const COSMETIC_SLOTS = {
  paint: PAINTS, rim: RIMS, tyre: TYRES, sticker: STICKERS, skin: SKINS, helmet: HELMETS, jacket: JACKETS,
} as const;
export type CosmeticSlot = keyof typeof COSMETIC_SLOTS;

export const find = (slot: CosmeticSlot, id: string): Cosmetic =>
  COSMETIC_SLOTS[slot].find((c) => c.id === id) ?? COSMETIC_SLOTS[slot][0];
