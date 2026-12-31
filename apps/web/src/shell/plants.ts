import type { WorldDef } from '@shared/types/game';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
type Draw = (x: number, y: number, s: number, w: WorldDef) => string;
const pine: Draw = (x, y, s) => `<path d="M${x - 13 * s} ${y}l${13 * s} ${-22 * s} ${13 * s} ${22 * s}z" fill="#2c6a58"/><path d="M${x - 10 * s} ${y - 14 * s}l${10 * s} ${-20 * s} ${10 * s} ${20 * s}z" fill="#fff"/>`;
const rock: Draw = (x, y, s, w) => `<path d="M${x - 14 * s} ${y}l${5 * s} ${-13 * s} ${10 * s} ${-3 * s} ${9 * s} ${9 * s} ${3 * s} ${7 * s}z" fill="${hex(w.palette.stone)}"/>`;
/** Little scenery drawings for the menus, one per world (SVG, standing on y). */
const PLANT: Record<string, Draw> = {
  'green-hills': (x, y, s, w) => `<path d="M${x} ${y}v${-16 * s}" stroke="${hex(w.palette.dirtDark)}" stroke-width="${3 * s}"/><circle cx="${x}" cy="${y - 24 * s}" r="${13 * s}" fill="#2f7d4a"/><circle cx="${x - 4 * s}" cy="${y - 29 * s}" r="${6 * s}" fill="#58a866"/>`,
  desert: (x, y, s) => `<path d="M${x} ${y}v${-32 * s}M${x} ${y - 12 * s}h${-9 * s}v${-9 * s}M${x} ${y - 16 * s}h${9 * s}v${-10 * s}" stroke="#3f8a5a" stroke-width="${6 * s}" fill="none" stroke-linecap="round"/>`,
  snow: pine, summit: pine, moon: rock, storm: rock,
  beach: (x, y, s) => `<path d="M${x} ${y}q${2 * s} ${-16 * s} ${7 * s} ${-30 * s}" stroke="#8a5a34" stroke-width="${3.4 * s}" fill="none"/><path d="M${x + 7 * s} ${y - 30 * s}q${-12 * s} ${-8 * s} ${-19 * s} ${5 * s}q${9 * s} ${-5 * s} ${19 * s} ${-5 * s}q${-6 * s} ${-14 * s} ${4 * s} ${-13 * s}q${-1 * s} ${6 * s} ${-4 * s} ${13 * s}q${14 * s} ${-9 * s} ${18 * s} ${6 * s}q${-8 * s} ${-6 * s} ${-18 * s} ${-6 * s}z" fill="#2f9a5c"/>`,
  jungle: (x, y, s) => `<path d="M${x} ${y}v${-18 * s}" stroke="#4a2f1c" stroke-width="${4 * s}"/><ellipse cx="${x}" cy="${y - 27 * s}" rx="${17 * s}" ry="${11 * s}" fill="#1f6b3a"/><ellipse cx="${x + 5 * s}" cy="${y - 33 * s}" rx="${11 * s}" ry="${7 * s}" fill="#5aa845"/>`,
  canyon: (x, y, s) => `<path d="M${x - 8 * s} ${y}l${2 * s} ${-14 * s}h${-3 * s}v${-9 * s}h${4 * s}v${-9 * s}h${11 * s}v${8 * s}h${3 * s}v${10 * s}h${-3 * s}l${3 * s} ${14 * s}z" fill="#c05a36"/><path d="M${x - 3 * s} ${y - 30 * s}v${28 * s}" stroke="#ffd0a0" stroke-opacity=".4" stroke-width="${2.5 * s}"/>`,
  haunted: (x, y, s) => `<path d="M${x} ${y}v${-34 * s}M${x} ${y - 13 * s}l${-9 * s} ${-13 * s}M${x} ${y - 19 * s}l${11 * s} ${-12 * s}M${x - 5 * s} ${y - 20 * s}l${-7 * s} ${-1 * s}" stroke="#17101f" stroke-width="${3 * s}" fill="none" stroke-linecap="round"/><circle cx="${x + 12 * s}" cy="${y - 9 * s}" r="${3 * s}" fill="#ffb43a"/>`,
  monsoon: (x, y, s) => `<path d="M${x} ${y}v${-34 * s}" stroke="#3a2a24" stroke-width="${3 * s}"/><path d="M${x - 14 * s} ${y - 16 * s}h${28 * s}l${-6 * s} ${-7 * s}h${-16 * s}zM${x - 11 * s} ${y - 26 * s}h${22 * s}l${-6 * s} ${-9 * s}h${-10 * s}z" fill="#2f6a5a"/>`,
  volcano: (x, y, s) => `<path d="M${x - 15 * s} ${y}l${5 * s} ${-17 * s} ${9 * s} ${-6 * s} ${11 * s} ${7 * s} ${5 * s} ${16 * s}z" fill="#2a1e22"/><path d="M${x - 5 * s} ${y - 20 * s}l${3 * s} ${7 * s} ${-3 * s} ${6 * s} ${4 * s} ${7 * s}" stroke="#ff7a2a" stroke-width="${2.2 * s}" fill="none"/>`,
  mars: (x, y, s) => `<path d="M${x - 16 * s} ${y}a${16 * s} ${16 * s} 0 0 1 ${32 * s} 0z" fill="#e6ebf0"/><rect x="${x - 4 * s}" y="${y - 9 * s}" width="${8 * s}" height="${6 * s}" rx="${1.5 * s}" fill="#2f6fd6"/>`,
  glacier: (x, y, s) => `<path d="M${x - 11 * s} ${y}v${-15 * s}l${5 * s} ${-8 * s} ${5 * s} ${7 * s}v${-9 * s}l${6 * s} ${-9 * s} ${6 * s} ${9 * s}v${25 * s}z" fill="#8fd6f2"/><path d="M${x - 1 * s} ${y}v${-25 * s}l${6 * s} ${-9 * s}v${34 * s}z" fill="#dff6ff"/>`,
  crystal: (x, y, s) => `<path d="M${x - 12 * s} ${y}v${-13 * s}l${5 * s} ${-8 * s} ${5 * s} ${8 * s}v${13 * s}z" fill="#9a5ae0"/><path d="M${x - 3 * s} ${y}v${-23 * s}l${6 * s} ${-11 * s} ${6 * s} ${11 * s}v${23 * s}z" fill="#35c4e0"/><path d="M${x - 3 * s} ${y}v${-23 * s}l${6 * s} ${-11 * s}v${34 * s}z" fill="#b8f6ff"/>`,
  neon: (x, y, s) => `<rect x="${x - 11 * s}" y="${y - 32 * s}" width="${22 * s}" height="${32 * s}" fill="#0d1130"/><path d="M${x - 7 * s} ${y - 25 * s}h${5 * s}M${x + 2 * s} ${y - 25 * s}h${5 * s}M${x - 7 * s} ${y - 17 * s}h${5 * s}M${x + 2 * s} ${y - 9 * s}h${5 * s}" stroke="#2de0ff" stroke-width="${3 * s}"/><path d="M${x + 2 * s} ${y - 17 * s}h${5 * s}M${x - 11 * s} ${y - 33 * s}h${22 * s}" stroke="#ff3fb0" stroke-width="${3 * s}"/>`,
};
export const plant = (w: WorldDef, x: number, y: number, s: number): string => (PLANT[w.id] ?? PLANT['green-hills'])(x, y, s, w);
