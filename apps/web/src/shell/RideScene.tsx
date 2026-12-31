import type { ReactNode } from 'react';
import type { WorldDef } from '@shared/types/game';
import { plant } from './plants';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const TILE = 480;
/** A ridge that repeats every TILE px, as an SVG path. */
function ridge(h: number, amp: number, waves: [number, number][], base: number): string {
  let d = `M0 ${h}`;
  for (let x = 0; x <= TILE; x += 12) d += `L${x} ${(base + amp * waves.reduce((s, [k, p]) => s + Math.sin((x / TILE) * Math.PI * 2 * k + p) / k, 0)).toFixed(1)}`;
  return `${d}L${TILE} ${h}Z`;
}
const tile = (h: number, body: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${h}" viewBox="0 0 ${TILE} ${h}">${body}</svg>`)}")`;

const cache = new Map<string, { far: string; near: string; side: string; road: string }>();
function layers(w: WorldDef) {
  const hit = cache.get(w.id); if (hit) return hit;
  const p = w.palette;
  const out = {
    far: tile(90, `<path d="${ridge(90, 20, [[2, 0.4], [3, 2], [5, 1]], 38)}" fill="${hex(p.farHills)}"/>`),
    near: tile(80, `<path d="${ridge(80, 14, [[2, 2.2], [3, 0.3]], 34)}" fill="${hex(p.nearHills)}"/>`),
    side: tile(60, [[40, 1], [118, 0.7], [205, 1.15], [290, 0.8], [372, 1], [440, 0.65]].map(([x, s]) => plant(w, x, 60, s)).join('')),
    road: tile(46, `<rect width="${TILE}" height="46" fill="${hex(p.dirt)}"/><rect y="30" width="${TILE}" height="16" fill="${hex(p.dirtDark)}"/>`
      + Array.from({ length: 12 }, (_, i) => `<rect x="${i * 40 + 4}" y="${i % 2 ? 19 : 17}" width="26" height="7" rx="2" fill="${hex(p.stone)}"/>`).join('')
      + `<rect width="${TILE}" height="11" fill="${hex(p.grass)}"/>` + Array.from({ length: 12 }, (_, i) => `<rect x="${i * 40}" y="4" width="20" height="3" fill="${hex(p.grassLight)}"/>`).join('')),
  };
  cache.set(w.id, out);
  return out;
}

/** The chosen vehicle driving through the chosen world: hills, roadside and road slide by at their own speeds. */
export function RideScene({ w, children }: { w: WorldDef; children: ReactNode }) {
  const l = layers(w), p = w.palette;
  return (
    <div className={`ride ${w.sky}`} style={{ background: `linear-gradient(${hex(p.skyTop)}, ${hex(p.skyBottom)} 72%)` }}>
      <span className="ride-sun" aria-hidden />
      <i className="ride-l far" style={{ backgroundImage: l.far }} /><i className="ride-l near" style={{ backgroundImage: l.near }} />
      <i className="ride-l side" style={{ backgroundImage: l.side }} /><i className="ride-l road" style={{ backgroundImage: l.road }} />
      <div className="ride-car">{children}<span className="ride-smoke" aria-hidden><i /><i /><i /></span></div>
    </div>
  );
}
