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
  sway: { img: Phaser.GameObjects.Image; amp: number; phase: number }[];
}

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
    g.fillStyle(p.dirt, 1);
    g.fillPoints([...pts, { x: pts[n].x, y: bottom }, { x: pts[0].x, y: bottom }], true);
    // soil strata that follow the surface: topsoil, a band of clay, deep earth
    const band = (depth: number, color: number, alpha = 1) => {
      g.fillStyle(color, alpha);
      g.fillPoints([...pts.map((q) => ({ x: q.x, y: q.y + depth })), { x: pts[n].x, y: bottom }, { x: pts[0].x, y: bottom }], true);
    };
    band(46, p.soilTop);
    band(70, p.dirt);
    band(118, p.dirtDark);
    band(240, p.deep);
    // the deep earth keeps darkening with depth instead of ending in one flat colour
    const darker = (c: number, k: number) => { const r = (c >> 16) & 255, gg = (c >> 8) & 255, b = c & 255; return ((r * k) << 16) | ((gg * k) << 8) | (b * k); };
    band(380, darker(p.deep, 0.86));
    band(560, darker(p.deep, 0.72));
    band(820, darker(p.deep, 0.58));
    // embedded stones and pebbles
    const rnd = mulberry32(this.world.seed ^ (index * 7919));
    for (let k = 0; k < 34; k++) {
      const s = Math.floor(rnd() * n);
      const q = pts[s];
      const depth = 24 + rnd() * 200;
      const big = rnd() < 0.15;
      g.fillStyle(depth > 118 ? p.deep : rnd() > 0.5 ? p.dirtDark : p.stone, 0.75);
      g.fillEllipse(q.x + rnd() * sw, q.y + depth, big ? 16 + rnd() * 12 : 6 + rnd() * 8, big ? 9 + rnd() * 6 : 4 + rnd() * 5);
      if (big) { g.fillStyle(0xffffff, 0.12); g.fillEllipse(q.x + rnd() * sw - 3, q.y + depth - 3, 6, 3); }
    }
    // grass lip with a darker underside and a light top edge
    g.lineStyle(22, p.lipDark, 1);
    g.strokePoints(pts.map((q) => ({ x: q.x, y: q.y + 7 })), false);
    g.lineStyle(14, p.grass, 1);
    g.strokePoints(pts.map((q) => ({ x: q.x, y: q.y + 2 })), false);
    g.lineStyle(5, p.grassLight, 1);
    g.strokePoints(pts.map((q) => ({ x: q.x, y: q.y - 3 })), false);
    // grass "drips" hanging into the soil
    g.fillStyle(p.lipDark, 1);
    for (let k = 0; k < n; k += 2) { const q = pts[k]; g.fillEllipse(q.x + rnd() * sw, q.y + 16, 8 + rnd() * 8, 6 + rnd() * 10); }
    g.lineStyle(22, p.lipDark, 1); g.lineBetween(pts[n].x, pts[n].y + 7, pts[n].x + 2, pts[n].y + 7);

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
    // distance signs every 100 m
    const step = 100 * PX_PER_METRE;
    for (let m = Math.max(1, Math.ceil((x0 - TERRAIN.flatStart) / step)); TERRAIN.flatStart + m * step < x0 + CHUNK_W; m++) {
      const sx = TERRAIN.flatStart + m * step;
      const sy = this.heightAt(sx);
      decor.push(this.scene.add.image(sx, sy + 8, 'sign').setOrigin(0.5, 1).setScale(0.7 / HQ).setDepth(1));
      decor.push(this.scene.add.text(sx, sy - 58, `${m * 100} m`, { fontFamily: '"Barlow Condensed", system-ui, sans-serif', fontSize: '19px', color: '#4a3020', fontStyle: '600' }).setResolution(2).setOrigin(0.5).setDepth(1));
    }

    this.chunks.set(index, { index, bodies, gfx: g, decor, sway });
    this.onChunkBuilt?.(index, x0, x0 + CHUNK_W);
  }

  private destroy(c: Chunk): void {
    const world = this.scene.matter.world;
    if (world) for (const b of c.bodies) world.remove(b);
    c.gfx.destroy();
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
