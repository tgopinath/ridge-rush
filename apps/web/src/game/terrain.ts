import Phaser from 'phaser';
import { groundY } from './terrainHeight';
import { mulberry32 } from './rng';
import { TERRAIN, PX_PER_METRE } from '@shared/constants/game';
import type { WorldDef } from '@shared/types/game';
import { TEX_SCALE, HQ } from './textures';
import { QUALITY, loadSettings } from './settings';

interface Chunk {
  index: number;
  bodies: MatterJS.BodyType[];
  gfx: Phaser.GameObjects.Graphics;
  decor: Phaser.GameObjects.GameObject[];
  back: Phaser.GameObjects.Graphics; // kerb stones, behind the vehicle
  sway: { img: Phaser.GameObjects.Image; amp: number; phase: number }[];
}

/** Painted roadside boards: the game's rules, said by the road. */
const SLOGANS = ['SLOW IS\nSTILL MOVING', 'AXLES DO NOT\nGROW ON TREES', 'BRAKE FIRST\nBRAG LATER', 'NO MECHANIC\nFOR 100 KM', 'BE GENTLE ON\nMY CURVES', 'FLYING IS\nFOR BIRDS', 'HOT HEAD\nHOT ENGINE'];

export const CHUNK_W = TERRAIN.segmentWidth * TERRAIN.segmentsPerChunk;

/**
 * Endless, seeded terrain built in chunks around the camera.
 * Each chunk owns its static collision segments, its drawing and its decorations,
 * and is destroyed once it falls far enough behind (or ahead of) the camera.
 */
export class Terrain {
  private chunks = new Map<number, Chunk>();
  private q = QUALITY[loadSettings().quality];
  /** Called with (chunkIndex, x0, x1) when a chunk is created so pickups can spawn. */
  onChunkBuilt?: (index: number, x0: number, x1: number) => void;
  onChunkRemoved?: (index: number) => void;

  constructor(private scene: Phaser.Scene, private world: WorldDef, private flat = false) {}

  heightAt(x: number): number { return this.flat ? TERRAIN.baseY : groundY(x, this.world); }

  /** Surface angle (radians) at x. */
  slopeAt(x: number): number {
    return Math.atan2(this.heightAt(x + 4) - this.heightAt(x - 4), 8);
  }

  update(viewLeft: number, viewRight: number): void {
    const first = Math.floor(viewLeft / CHUNK_W) - TERRAIN.keepChunksBehind;
    const last = Math.floor(viewRight / CHUNK_W) + TERRAIN.keepChunksAhead;
    for (let i = first; i <= last; i++) if (!this.chunks.has(i)) this.build(i);
    for (const [i, c] of this.chunks) if (i < first - 1 || i > last + 1) this.destroy(c);
  }

  private build(index: number): void {
    const { segmentWidth: sw, segmentsPerChunk: n, thickness } = TERRAIN;
    const x0 = index * CHUNK_W;
    const pts: { x: number; y: number }[] = [];
    for (let s = 0; s <= n; s++) { const x = x0 + s * sw; pts.push({ x, y: this.heightAt(x) }); }

    // --- collision: one static rectangle per segment, top edge flush with the surface ---
    const bodies: MatterJS.BodyType[] = [];
    for (let s = 0; s < n; s++) {
      const a = pts[s], b = pts[s + 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const nx = -dy / len, ny = dx / len; // normal pointing into the ground
      const body = this.scene.matter.add.rectangle(
        (a.x + b.x) / 2 + nx * thickness / 2,
        (a.y + b.y) / 2 + ny * thickness / 2,
        len + 3, thickness,
        { isStatic: true, angle: Math.atan2(dy, dx), friction: 10, frictionStatic: 0.5, /* surface grip is applied on the tyres (see Vehicle) */ restitution: 0, label: 'ground' },
      );
      bodies.push(body);
    }

    // --- drawing ---
    const p = this.world.palette;
    const g = this.scene.add.graphics().setDepth(2);
    const bottom = TERRAIN.baseY + 2400;
    const top = (x: number) => { const t = Math.max(0, Math.min(n - 1e-6, (x - x0) / sw)), i = Math.floor(t); return pts[i].y + (pts[i + 1].y - pts[i].y) * (t - i); };
    const band = (depth: number, color: number) => {
      g.fillStyle(color, 1);
      g.fillPoints([...pts.map((q) => ({ x: q.x, y: q.y + depth })), { x: pts[n].x, y: bottom }, { x: pts[0].x, y: bottom }], true);
    };
    const darker = (c: number, f: number) => { const r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255; return ((r * f) << 16) | ((gg * f) << 8) | (b * f); };
    const rnd = mulberry32(this.world.seed ^ (index * 7919));
    // the hillside under the road: flat poster-like slabs of rock
    band(0, p.dirtDark);
    band(150, p.deep);
    band(330, darker(p.deep, 0.8));
    band(560, darker(p.deep, 0.62));
    // retaining wall: courses of dressed stone that follow the road
    const rows = 5, rh = 26;
    for (let r = 0; r < rows; r++) {
      let sx = x0 + (r % 2 ? 0 : -24);
      while (sx < x0 + CHUNK_W) {
        const w = 40 + rnd() * 34, a = Math.max(x0, sx + 2), b = Math.min(x0 + CHUNK_W, sx + w - 2);
        if (b - a > 6) {
          const y1 = 18 + r * rh + 2, y2 = y1 + rh - 5;
          const tone = rnd(); g.fillStyle(darker(tone < 0.5 ? p.soilTop : tone < 0.88 ? p.dirt : p.stone, 1 - r * 0.07), 1);
          g.fillPoints([{ x: a + 3, y: top(a) + y1 }, { x: b - 3, y: top(b) + y1 }, { x: b, y: top(b) + y1 + 4 }, { x: b, y: top(b) + y2 - 3 }, { x: b - 4, y: top(b) + y2 }, { x: a + 4, y: top(a) + y2 }, { x: a, y: top(a) + y2 - 3 }, { x: a, y: top(a) + y1 + 4 }], true);
          g.fillStyle(0xffffff, 0.16); g.fillPoints([{ x: a + 4, y: top(a) + y1 + 2 }, { x: b - 5, y: top(b) + y1 + 2 }, { x: b - 5, y: top(b) + y1 + 5 }, { x: a + 4, y: top(a) + y1 + 5 }], true);
        }
        sx += w;
      }
    }
    // drain holes in the wall and cracks in the rock
    for (let q = 0; q < 3; q++) { const hx = x0 + (q + 0.3 + rnd() * 0.4) * (CHUNK_W / 3); g.fillStyle(darker(p.deep, 0.6), 1); g.fillCircle(hx, top(hx) + 84, 8); g.fillStyle(p.lipDark, 0.45); g.fillRect(hx - 3, top(hx) + 88, 6, 34); }
    // road slab with a painted edge line
    g.lineStyle(20, p.lipDark, 1);
    g.strokePoints(pts.map((q) => ({ x: q.x, y: q.y + 9 })), false);
    g.lineStyle(10, p.grass, 1);
    g.strokePoints(pts.map((q) => ({ x: q.x, y: q.y + 4 })), false);
    g.lineStyle(3, p.grassLight, 1);
    for (let q = 0; q < n; q += 2) g.lineBetween(pts[q].x, pts[q].y + 4, pts[q + 1].x, pts[q + 1].y + 4);
    // kerb stones along the far side, painted in two colours
    const k = this.scene.add.graphics().setDepth(1.4);
    const kerb: [number, number] = this.world.id === 'desert' ? [0xf7e3b8, 0xc23b2a] : this.world.id === 'snow' ? [0xffffff, 0xd8412f] : this.world.id === 'moon' ? [0xe9e2ff, 0x2de0c2] : this.world.difficulty > 1 ? [this.world.palette.grassLight, this.world.palette.nearHills] : [0xfff6e0, 0x2a2628];
    for (let kx = x0 + 10, q = 0; kx < x0 + CHUNK_W - 20; kx += 60, q++) {
      const a = kx, b = kx + 34, ya = top(a), yb = top(b);
      k.fillStyle(0x2a1a14, 1); k.fillPoints([{ x: a - 2, y: ya + 4 }, { x: a - 1, y: ya - 21 }, { x: b + 1, y: yb - 21 }, { x: b + 2, y: yb + 4 }], true);
      k.fillStyle(kerb[q % 2], 1); k.fillPoints([{ x: a, y: ya + 4 }, { x: a + 1, y: ya - 19 }, { x: b - 1, y: yb - 19 }, { x: b, y: yb + 4 }], true);
    }

    // --- decorations (behind the ground line) ---
    const decor: Phaser.GameObjects.GameObject[] = [];
    const sway: Chunk['sway'] = [];
    // grass tufts along the lip (in front of the ground, behind the jeep)
    for (let tx = x0 + rnd() * 40; this.world.tufts && tx < x0 + CHUNK_W; tx += (34 + rnd() * 60) / this.q.decor) {
      if (Math.abs(this.slopeAt(tx)) > 0.7) continue;
      const tuft = this.scene.add.image(tx, this.heightAt(tx) + 4, 'tuft').setOrigin(0.5, 1).setScale((0.7 + rnd() * 0.5) / HQ).setDepth(2.6);
      if (rnd() < 0.5) tuft.setFlipX(true);
      decor.push(tuft); sway.push({ img: tuft, amp: 0.12, phase: tx * 0.02 });
    }
    let x = x0 + rnd() * 200;
    while (x < x0 + CHUNK_W) {
      const y = this.heightAt(x);
      const total = this.world.decor.reduce((a, d) => a + d.weight, 0);
      let pick = rnd() * total;
      const item = this.world.decor.find((d) => (pick -= d.weight) < 0) ?? this.world.decor[0];
      const slope = Math.abs(this.slopeAt(x));
      if (slope < 0.55 && x > 300) {
        const scale = TEX_SCALE * (0.8 + rnd() * 0.5);
        const img = this.scene.add.image(x, y + 10, item.key).setOrigin(0.5, 1).setScale(scale).setDepth(1);
        if (rnd() < 0.5 && item.key !== 'flag') img.setFlipX(true);
        decor.push(img);
        if (item.sway > 0) sway.push({ img, amp: item.sway, phase: x * 0.013 });
      }
      x += (90 + rnd() * 260) / this.q.decor;
    }
    // a milestone every 100 m, and a painted safety board between some of them
    const step = 100 * PX_PER_METRE;
    for (let m = Math.max(1, Math.ceil((x0 - TERRAIN.flatStart) / step)); TERRAIN.flatStart + m * step < x0 + CHUNK_W; m++) {
      const sx = TERRAIN.flatStart + m * step;
      const sy = this.heightAt(sx);
      decor.push(this.scene.add.image(sx, sy + 6, 'milestone').setOrigin(0.5, 1).setScale(0.95 / HQ).setDepth(1.5));
      decor.push(this.scene.add.text(sx, sy - 30, `${m * 100}`, { fontFamily: '"Overpass", system-ui, sans-serif', fontSize: '21px', color: '#2a1a14', fontStyle: '800' }).setResolution(2).setOrigin(0.5).setDepth(1.51));
    }
    for (let m = Math.max(0, Math.ceil((x0 - TERRAIN.flatStart) / step - 0.55)); TERRAIN.flatStart + (m + 0.55) * step < x0 + CHUNK_W; m++) {
      if (m % 2) continue;
      const sx = TERRAIN.flatStart + (m + 0.55) * step, sy = this.heightAt(sx);
      decor.push(this.scene.add.image(sx, sy + 8, 'slogan').setOrigin(0.5, 1).setScale(1 / HQ).setDepth(1.3));
      decor.push(this.scene.add.text(sx, sy - 105, SLOGANS[(m / 2) % SLOGANS.length], { fontFamily: '"Overpass", system-ui, sans-serif', fontSize: '17px', color: '#2a1a14', fontStyle: '800', align: 'center', lineSpacing: -1 }).setResolution(2).setOrigin(0.5).setDepth(1.31));
    }

    this.chunks.set(index, { index, bodies, gfx: g, back: k, decor, sway });
    this.onChunkBuilt?.(index, x0, x0 + CHUNK_W);
  }

  private destroy(c: Chunk): void {
    const world = this.scene.matter.world;
    if (world) for (const b of c.bodies) world.remove(b);
    c.gfx.destroy(); c.back.destroy();
    for (const d of c.decor) d.destroy();
    this.chunks.delete(c.index);
    this.onChunkRemoved?.(c.index);
  }

  /** Wind sway for plants (pivot at their base). */
  animate(time: number): void {
    const t = time / 1000;
    for (const c of this.chunks.values()) for (const s of c.sway) s.img.setRotation(Math.sin(t * 1.6 + s.phase) * s.amp + Math.sin(t * 3.1 + s.phase * 2) * s.amp * 0.3);
  }

  destroyAll(): void { for (const c of [...this.chunks.values()]) this.destroy(c); }
}
