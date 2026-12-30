/* ---------- Hand-drawn custom tracks ----------
   Pure model shared by the editor, the share code and the game: no Phaser, no DOM.
   Units are metres measured from the start line (x to the right, y up). The game turns
   them into pixels with PX_PER_METRE and TERRAIN.baseY / TERRAIN.flatStart. */
import { PX_PER_METRE, TERRAIN, FUEL } from '@shared/constants/game';
import type { WorldDef } from '@shared/types/game';
import { groundY } from './terrainHeight';

/** Order matters: the share code stores the index, so only ever append. */
export const ITEM_KINDS = ['bronze', 'silver', 'gold', 'gem', 'fuel', 'ramp', 'bump', 'checkpoint', 'finish'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export interface TrackPoint { x: number; y: number }
export interface TrackItem { kind: ItemKind; x: number }
export interface CustomTrack {
  name: string;
  worldId: string;
  /** 0 = straight lines between points, 1 = fully rounded */
  smooth: number;
  /** control points, sorted by x; the first is always the start line at (0, 0) */
  points: TrackPoint[];
  items: TrackItem[];
}

export const LIMITS = {
  maxLength: 3000, // metres
  minGap: 2, // metres between control points
  minY: -50, maxY: 150,
  maxPoints: 240,
  maxItems: 300,
  maxName: 24,
};

export const ITEM_INFO: Record<ItemKind, { label: string; terrain?: boolean; unique?: boolean }> = {
  bronze: { label: 'Bronze coins' },
  silver: { label: 'Silver coins' },
  gold: { label: 'Gold coins' },
  gem: { label: 'Gem' },
  fuel: { label: 'Fuel can' },
  ramp: { label: 'Ramp', terrain: true },
  bump: { label: 'Bump', terrain: true },
  checkpoint: { label: 'Checkpoint' },
  finish: { label: 'Finish', unique: true },
};

/** Ramp: a smooth 7 m run-up to 1.8 m, then a short rounded drop (same feel as the generated jump humps). */
export const RAMP = { run: 7, drop: 1.5, height: 1.8 };
/** Bump: a low log-like hump the default jeep can roll over. */
export const BUMP = { half: 1.5, height: 0.5 };
/** Coin items are a short row like the generated trails. */
export const COIN_ROW = { count: 5, spacing: 44 / PX_PER_METRE };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const round = (v: number, step: number) => Math.round(v / step) * step;

export function blankTrack(worldId = 'green-hills'): CustomTrack {
  return {
    name: 'My track', worldId, smooth: 0.8,
    points: [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 90, y: 6 }, { x: 140, y: 2 }, { x: 200, y: 12 }, { x: 260, y: 4 }, { x: 320, y: 4 }],
    items: [{ kind: 'bronze', x: 60 }, { kind: 'ramp', x: 225 }, { kind: 'fuel', x: 150 }, { kind: 'finish', x: 300 }],
  };
}

/** Puts a track into canonical form: sorted, snapped to the code's grid, inside the limits. */
export function normalizeTrack(t: CustomTrack): CustomTrack {
  const pts = [...t.points]
    .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
    .map((p) => ({ x: clamp(Math.round(p.x), 0, LIMITS.maxLength), y: clamp(round(p.y, 0.5), LIMITS.minY, LIMITS.maxY) + 0 }))
    .sort((a, b) => a.x - b.x);
  const points: TrackPoint[] = [{ x: 0, y: 0 }];
  for (const p of pts) {
    if (p.x < points[points.length - 1].x + LIMITS.minGap) continue;
    if (points.length >= LIMITS.maxPoints) break;
    points.push(p);
  }
  const end = trackEnd(points);
  let finishSeen = false;
  const items = t.items
    .filter((i) => ITEM_KINDS.includes(i.kind) && Number.isFinite(i.x))
    .map((i) => ({ kind: i.kind, x: clamp(Math.round(i.x), 1, end) }))
    .sort((a, b) => a.x - b.x || ITEM_KINDS.indexOf(a.kind) - ITEM_KINDS.indexOf(b.kind))
    .filter((i) => (i.kind === 'finish' ? !finishSeen && (finishSeen = true) : true))
    .slice(0, LIMITS.maxItems);
  return { name: (t.name || '').trim().slice(0, LIMITS.maxName), worldId: t.worldId, smooth: clamp(Math.round(t.smooth * 10) / 10, 0, 1), points, items };
}

/** Last metre items may sit on: the ground runs on flat for a bit after the last point. */
export const trackEnd = (points: TrackPoint[]) => (points.length ? points[points.length - 1].x : 0) + 30;

/** Fritsch–Carlson tangents: no overshoot, so a crest never pokes above the point the player placed. */
function tangents(p: TrackPoint[]): number[] {
  const n = p.length;
  const sec: number[] = [];
  for (let i = 0; i < n - 1; i++) sec.push((p[i + 1].y - p[i].y) / (p[i + 1].x - p[i].x));
  const m: number[] = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (sec[i - 1] * sec[i] <= 0) continue;
    m[i] = (sec[i - 1] + sec[i]) / 2;
    // keep it monotone inside each segment
    const a = m[i] / sec[i - 1], b = m[i] / sec[i];
    const s = a * a + b * b;
    if (s > 9) m[i] *= 3 / Math.sqrt(s);
  }
  return m; // end points stay flat so the start and the run-out are level
}

/** Height (metres up) of the drawn line, without ramps or bumps. */
export function baseHeight(points: TrackPoint[], smooth: number, x: number, tans = tangents(points)): number {
  const n = points.length;
  if (n === 0 || x <= points[0].x) return points[0]?.y ?? 0;
  if (x >= points[n - 1].x) return points[n - 1].y;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (points[mid].x <= x) lo = mid; else hi = mid; }
  const a = points[lo], b = points[hi], h = b.x - a.x, t = (x - a.x) / h;
  const lin = a.y + (b.y - a.y) * t;
  if (smooth <= 0) return lin;
  const t2 = t * t, t3 = t2 * t;
  const herm = (2 * t3 - 3 * t2 + 1) * a.y + (t3 - 2 * t2 + t) * h * tans[lo] + (-2 * t3 + 3 * t2) * b.y + (t3 - t2) * h * tans[hi];
  return lin + (herm - lin) * smooth;
}

function featureHeight(items: TrackItem[], x: number): number {
  let add = 0;
  for (const it of items) {
    if (it.kind === 'ramp') {
      const u = x - it.x;
      if (u > 0 && u <= RAMP.run) add += RAMP.height * (1 - Math.cos((Math.PI * u) / RAMP.run)) / 2;
      else if (u > RAMP.run && u < RAMP.run + RAMP.drop) add += RAMP.height * (1 + Math.cos((Math.PI * (u - RAMP.run)) / RAMP.drop)) / 2;
    } else if (it.kind === 'bump') {
      const u = Math.abs(x - it.x);
      if (u < BUMP.half) add += BUMP.height * (1 + Math.cos((Math.PI * u) / BUMP.half)) / 2;
    }
  }
  return add;
}

/** Returns a fast height function (metres up at metres along) for a track. */
export function heightFn(track: CustomTrack): (x: number) => number {
  const pts = track.points.length ? track.points : [{ x: 0, y: 0 }];
  const tans = tangents(pts);
  const shaped = track.items.filter((i) => ITEM_INFO[i.kind].terrain);
  return (x) => baseHeight(pts, track.smooth, x, tans) + (shaped.length ? featureHeight(shaped, x) : 0);
}

/** Ground y in game pixels (screen-down) for world x in pixels: plugs into terrainHeight.groundY. */
export function groundFn(track: CustomTrack): (xPx: number) => number {
  const h = heightFn(track);
  return (xPx) => TERRAIN.baseY - h((xPx - TERRAIN.flatStart) / PX_PER_METRE) * PX_PER_METRE;
}

/** Turns one of the generated worlds (or an old slider code) into editable control points. */
export function sampleGenerated(world: Pick<WorldDef, 'seed' | 'shape'>, length = 1000, step = 10): TrackPoint[] {
  const pts: TrackPoint[] = [{ x: 0, y: 0 }];
  for (let x = step; x <= length; x += step) {
    const y = (TERRAIN.baseY - groundY(TERRAIN.flatStart + x * PX_PER_METRE, world)) / PX_PER_METRE;
    pts.push({ x, y: clamp(round(y, 0.5), LIMITS.minY, LIMITS.maxY) });
  }
  return pts;
}

/** Standard fuel can spots (same spacing as the endless worlds), as track metres. */
export function standardFuelSpots(length: number): number[] {
  const out: number[] = [];
  for (let n = 0; n < 50; n++) {
    const m = FUEL.firstCanMetres + n * FUEL.canSpacingMetres + (FUEL.canSpacingGrowth * n * (n - 1)) / 2;
    if (m >= length) break;
    out.push(m);
  }
  return out;
}

// ------------------------------------------------------------------ validation

export interface Issue { level: 'error' | 'warn'; msg: string; x?: number }
export interface Validation { ok: boolean; issues: Issue[]; finishX: number | null; length: number }

/**
 * What the default vehicle (Ridge Runner, no upgrades) can manage, with a safety margin.
 * Calibrated with the dev test bot driving drawn tracks (see dev/testbot.ts, 4th argument):
 * with full throttle it got up walls whose steepest part was ~68° and stalled from ~71°, in every
 * theme; on one tank it covered ~575 m of flat ground and ~515 m of rolling 20 m hills (fuel burns
 * by time, so climbing costs little extra). People drive less cleanly than the bot, so the limits
 * below are well inside those numbers.
 */
export const DEFAULT_VEHICLE = {
  name: 'Ridge Runner',
  maxClimbDeg: 60, // steeper than this for more than `steepRise` metres of height is a wall
  steepRise: 1.5,
  longClimbDeg: 45, // a long climb steeper than this is flagged as a warning
  longClimbRise: 10,
  dropDeg: 70,
  dropHeight: 6,
  tankRange: 380, // metres of flat ground per tank
  climbCost: 1.5, // every metre climbed costs this many metres of range
};

/** Checks the finish can be reached by the default vehicle: walls, fuel gaps and item placement. */
export function validateTrack(track: CustomTrack, v = DEFAULT_VEHICLE): Validation {
  const issues: Issue[] = [];
  const pts = track.points;
  const length = pts.length ? pts[pts.length - 1].x : 0;
  const finishes = track.items.filter((i) => i.kind === 'finish');
  const finishX = finishes.length ? finishes[0].x : null;
  if (pts.length < 2 || length < 50) issues.push({ level: 'error', msg: 'The track is too short. Drag out at least 50 m of ground.' });
  if (finishX === null) issues.push({ level: 'error', msg: 'Add a finish flag so the track can be completed.' });
  if (finishes.length > 1) issues.push({ level: 'error', msg: 'Only one finish flag is allowed.', x: finishes[1].x });
  if (finishX !== null && finishX < 30) issues.push({ level: 'error', msg: 'Move the finish at least 30 m from the start.', x: finishX });

  const end = finishX ?? length;
  const h = heightFn(track);
  const step = 0.25;
  // ---- walls and long climbs: walk the ground and measure each uphill stretch ----
  const tanWall = Math.tan((v.maxClimbDeg * Math.PI) / 180), tanLong = Math.tan((v.longClimbDeg * Math.PI) / 180);
  const tanDrop = Math.tan((v.dropDeg * Math.PI) / 180);
  let wallRise = 0, wallStart = 0, longRise = 0, longStart = 0, dropFall = 0, dropStart = 0;
  let wallFlagged = false, longFlagged = false, dropFlagged = false;
  let longIssue: Issue | null = null;
  for (let x = 0; x < end; x += step) {
    const dy = h(x + step) - h(x), g = dy / step;
    if (g > tanWall) { if (wallRise === 0) wallStart = x; wallRise += dy; } else { wallRise = 0; wallFlagged = false; }
    if (g > tanLong) { if (longRise === 0) longStart = x; longRise += dy; } else { longRise = 0; longFlagged = false; }
    if (g < -tanDrop) { if (dropFall === 0) dropStart = x; dropFall -= dy; } else { dropFall = 0; dropFlagged = false; }
    if (wallRise > v.steepRise && !wallFlagged) {
      wallFlagged = true;
      // a wall inside a long climb: the wall is the real problem, drop the softer note
      if (longIssue && longRise > 0) { issues.splice(issues.indexOf(longIssue), 1); longIssue = null; }
      issues.push({ level: 'error', msg: `Too steep to climb at ${Math.round(wallStart)} m. ${v.name} can’t get up slopes over ${v.maxClimbDeg}°.`, x: wallStart });
    }
    if (longRise > v.longClimbRise && !longFlagged && !wallFlagged) {
      longFlagged = true;
      longIssue = { level: 'warn', msg: `Long steep climb at ${Math.round(longStart)} m. It may need a run-up.`, x: longStart };
      issues.push(longIssue);
    }
    if (dropFall > v.dropHeight && !dropFlagged) {
      dropFlagged = true;
      issues.push({ level: 'warn', msg: `Sheer drop at ${Math.round(dropStart)} m. Expect a hard landing.`, x: dropStart });
    }
  }

  // ---- fuel: every stretch between refills must fit in one tank ----
  const refills = track.items.filter((i) => (i.kind === 'fuel' || i.kind === 'checkpoint') && i.x < end).map((i) => i.x);
  const stops = [0, ...refills, end].sort((a, b) => a - b);
  for (let k = 0; k < stops.length - 1; k++) {
    const a = stops[k], b = stops[k + 1];
    if (b - a < 1) continue;
    let climb = 0;
    for (let x = a; x < b; x += 1) climb += Math.max(0, h(Math.min(b, x + 1)) - h(x));
    const cost = b - a + climb * v.climbCost;
    if (cost > v.tankRange) {
      issues.push({ level: 'error', msg: `Fuel runs out between ${Math.round(a)} m and ${Math.round(b)} m. Add a fuel can or checkpoint.`, x: a + (b - a) / 2 });
    } else if (cost > v.tankRange * 0.85) {
      issues.push({ level: 'warn', msg: `Fuel is tight between ${Math.round(a)} m and ${Math.round(b)} m.`, x: a + (b - a) / 2 });
    }
  }

  // ---- items that can't count ----
  if (finishX !== null) {
    const after = track.items.filter((i) => i.x > finishX && i.kind !== 'finish');
    if (after.length) issues.push({ level: 'warn', msg: `${after.length} item${after.length === 1 ? '' : 's'} after the finish won’t be reached.`, x: after[0].x });
  }
  const order = (l: Issue['level']) => (l === 'error' ? 0 : 1);
  issues.sort((a, b) => order(a.level) - order(b.level) || (a.x ?? -1) - (b.x ?? -1));
  return { ok: !issues.some((i) => i.level === 'error'), issues, finishX, length };
}
