import Phaser from 'phaser';
import { mulberry32 } from './rng';
import { Terrain } from './terrain';
import { COIN_VALUES, PX_PER_METRE, TERRAIN } from '@shared/constants/game';
import type { CoinKind } from '@shared/types/game';
import { TEX_SCALE } from './textures';
import { COIN_ROW, type TrackItem } from './customTrack';

export type PickupKind = CoinKind | 'gem';
export type HazardKind = 'rock' | 'pothole';
export interface Hazard { kind: HazardKind; x: number; r: number; sprites: Phaser.GameObjects.Image[]; chunk: number; hit: [boolean, boolean] }

interface Pickup { id: string; kind: PickupKind; x: number; y: number; sprite: Phaser.GameObjects.Image; chunk: number; phase: number }

/**
 * Coins, gems and road hazards (rockfalls, potholes) laid out per terrain chunk from the world seed.
 * Collected ids are remembered so a chunk rebuilt after reversing doesn't respawn them.
 */
export class Pickups {
  private items: Pickup[] = [];
  private collected = new Set<string>();
  private hazards: Hazard[] = [];

  /** `placed`: hand-placed items of a custom track (metres); replaces the generated coins and hazards. */
  constructor(private scene: Phaser.Scene, private terrain: Terrain, private seed: number, private placed?: TrackItem[]) {}

  spawnChunk(index: number, x0: number, x1: number): void {
    if (this.placed) { this.spawnPlaced(index, x0, x1); return; }
    const rnd = mulberry32(this.seed * 31 + index * 104729);
    if (x1 < TERRAIN.flatStart + 200) return;

    // coin trails: 1–2 per chunk, following the ground at a fixed height
    const metres = (x0 - TERRAIN.flatStart) / PX_PER_METRE;
    const trails = rnd() < 0.55 ? 2 : 1;
    for (let t = 0; t < trails; t++) {
      const start = x0 + 80 + rnd() * (x1 - x0 - 520);
      const count = 5 + Math.floor(rnd() * 5);
      const r = rnd();
      // rarer, more valuable coins further out
      const kind: CoinKind = r < Math.min(0.07, metres / 16000) ? 'gold' : r < Math.min(0.4, 0.08 + metres / 3000) ? 'silver' : 'bronze';
      const lift = 46 + rnd() * 20;
      for (let c = 0; c < count; c++) {
        const cx = start + c * 44;
        this.add(`c${index}_${t}_${c}`, kind, cx, this.terrain.heightAt(cx) - lift, index);
      }
    }
    // gems are rare
    if (rnd() < 0.12 && metres > 120) {
      const gx = x0 + 200 + rnd() * (x1 - x0 - 400);
      this.add(`g${index}`, 'gem', gx, this.terrain.heightAt(gx) - 120, index);
    }
    // hazards: none on the first stretch, then more and more of them, always on fairly level road
    const hz = mulberry32(this.seed * 17 + index * 7907);
    const count = metres < 90 ? 0 : Math.min(4, 1 + Math.floor(metres / 600 + hz()));
    let last = -1e9;
    for (let k = 0; k < count; k++) {
      const hx = x0 + ((k + 0.15 + hz() * 0.7) / count) * (x1 - x0), kind: HazardKind = hz() < 0.55 ? 'rock' : 'pothole';
      if (Math.abs(this.terrain.slopeAt(hx)) > 0.4 || hx - last < 260) continue;
      last = hx; this.addHazard(kind, hx, index);
    }
  }

  private spawnPlaced(index: number, x0: number, x1: number): void {
    const px = (m: number) => TERRAIN.flatStart + m * PX_PER_METRE;
    this.placed!.forEach((it, n) => {
      if (it.kind === 'bronze' || it.kind === 'silver' || it.kind === 'gold') {
        for (let c = 0; c < COIN_ROW.count; c++) {
          const cx = px(it.x + c * COIN_ROW.spacing);
          if (cx >= x0 && cx < x1) this.add(`p${n}_${c}`, it.kind, cx, this.terrain.heightAt(cx) - 52, index);
        }
      } else if (it.kind === 'rock') {
        const x = px(it.x);
        if (x >= x0 && x < x1) this.addHazard('rock', x, index);
      } else if (it.kind === 'gem') {
        const x = px(it.x);
        if (x >= x0 && x < x1) this.add(`p${n}`, it.kind, x, this.terrain.heightAt(x) - (100), index);
      }
    });
  }

  private addHazard(kind: HazardKind, x: number, chunk: number): void {
    const y = this.terrain.heightAt(x), slope = this.terrain.slopeAt(x), sc = this.scene;
    const main = kind === 'rock'
      ? sc.add.image(x, y + 5, 'rockfall').setOrigin(0.5, 1).setScale(TEX_SCALE * 1.5).setDepth(2.7)
      : sc.add.image(x, y - 3, 'pothole').setOrigin(0.5, 0).setScale(TEX_SCALE * 1.7).setDepth(2.7);
    main.setRotation(slope);
    // a warning triangle well before it, so there is time to brake
    const sx = x - 330;
    const sign = sc.add.image(sx, this.terrain.heightAt(sx) + 6, `warn-${kind}`).setOrigin(0.5, 1).setScale(TEX_SCALE * 1.25).setDepth(1.6);
    this.hazards.push({ kind, x, r: kind === 'rock' ? 26 : 30, sprites: [main, sign], chunk, hit: [false, false] });
  }

  /** Hazards a wheel is on right now (each wheel hits each hazard once). */
  hazardsUnder(wheels: { x: number; y: number; r: number }[]): { h: Hazard; wheel: number }[] {
    const out: { h: Hazard; wheel: number }[] = [];
    for (const h of this.hazards) wheels.forEach((w, i) => {
      if (h.hit[i] || Math.abs(w.x - h.x) > h.r) return;
      if (this.terrain.heightAt(w.x) - (w.y + w.r) > (h.kind === 'rock' ? 16 : 5)) return; // jumped clean over it
      h.hit[i] = true; out.push({ h, wheel: i });
    });
    return out;
  }

  /** Distance (px) to the next hazard ahead of x. */
  nextHazard(x: number): number {
    let d = Infinity;
    for (const h of this.hazards) if (h.x > x && h.x - x < d) d = h.x - x;
    return d;
  }

  private add(id: string, kind: PickupKind, x: number, y: number, chunk: number): void {
    if (this.collected.has(id)) return;
    const key = kind === 'gem' ? 'gem' : `coin-${kind}`;
    const scale = kind === 'gem' ? TEX_SCALE * 0.9 : TEX_SCALE * (kind === 'gold' ? 0.85 : 0.72);
    const sprite = this.scene.add.image(x, y, key).setScale(scale).setDepth(3);
    this.items.push({ id, kind, x, y, sprite, chunk, phase: x * 0.013 });
  }

  removeChunk(index: number): void {
    this.items = this.items.filter((p) => { if (p.chunk !== index) return true; p.sprite.destroy(); return false; });
    this.hazards = this.hazards.filter((h) => { if (h.chunk !== index) return true; h.sprites.forEach((s) => s.destroy()); return false; });
  }

  /** Animate idle pickups and return everything touched by any of the probe points. */
  update(time: number, probes: { x: number; y: number; r: number }[]): Pickup[] {
    const hits: Pickup[] = [];
    const t = time / 1000;
    this.items = this.items.filter((p) => {
      const s = p.sprite;
      if (p.kind === 'gem') s.setY(p.y + Math.sin(t * 2.4 + p.phase) * 6).setAlpha(0.85 + Math.sin(t * 6) * 0.15);
      else s.scaleX = s.scaleY * Math.cos(t * 4 + p.phase); // coin spin
      for (const q of probes) {
        if (Math.hypot(q.x - p.x, q.y - s.y) < q.r) { hits.push(p); this.collected.add(p.id); return false; }
      }
      return true;
    });
    return hits;
  }

  static valueOf(kind: PickupKind): number { return kind === 'bronze' || kind === 'silver' || kind === 'gold' ? COIN_VALUES[kind] : 0; }

  destroyAll(): void { for (const p of this.items) p.sprite.destroy(); this.items = []; for (const h of this.hazards) h.sprites.forEach((s) => s.destroy()); this.hazards = []; }
}
