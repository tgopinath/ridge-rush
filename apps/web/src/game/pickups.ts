import Phaser from 'phaser';
import { mulberry32 } from './rng';
import { Terrain } from './terrain';
import { COIN_VALUES, FUEL, PX_PER_METRE, TERRAIN } from '@shared/constants/game';
import type { CoinKind } from '@shared/types/game';
import { TEX_SCALE } from './textures';
import { COIN_ROW, type TrackItem } from './customTrack';

export type PickupKind = CoinKind | 'gem' | 'fuel';

interface Pickup { id: string; kind: PickupKind; x: number; y: number; sprite: Phaser.GameObjects.Image; chunk: number; phase: number }

/** World x of the n-th fuel can. Spacing grows so later cans are harder to reach. */
export function fuelCanX(n: number): number {
  const m = FUEL.firstCanMetres + n * FUEL.canSpacingMetres + (FUEL.canSpacingGrowth * n * (n - 1)) / 2;
  return TERRAIN.flatStart + m * PX_PER_METRE;
}

/**
 * Coins, gems and fuel cans laid out per terrain chunk from the world seed.
 * Collected ids are remembered so a chunk rebuilt after reversing doesn't respawn them.
 */
export class Pickups {
  private items: Pickup[] = [];
  private collected = new Set<string>();

  /** `placed`: hand-placed items of a custom track (metres); replaces the generated coins and cans. */
  constructor(private scene: Phaser.Scene, private terrain: Terrain, private seed: number, private placed?: TrackItem[]) {}

  spawnChunk(index: number, x0: number, x1: number): void {
    if (this.placed) { this.spawnPlaced(index, x0, x1); return; }
    const rnd = mulberry32(this.seed * 31 + index * 104729);
    // fuel cans that fall inside this chunk
    for (let n = 0; n < 500; n++) {
      const fx = fuelCanX(n);
      if (fx >= x1) break;
      if (fx >= x0) this.add(`f${n}`, 'fuel', fx, this.terrain.heightAt(fx) - 40, index);
    }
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
        if (Math.abs(cx - this.nearestFuel(cx)) < 90) continue;
        this.add(`c${index}_${t}_${c}`, kind, cx, this.terrain.heightAt(cx) - lift, index);
      }
    }
    // gems are rare
    if (rnd() < 0.12 && metres > 120) {
      const gx = x0 + 200 + rnd() * (x1 - x0 - 400);
      this.add(`g${index}`, 'gem', gx, this.terrain.heightAt(gx) - 120, index);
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
      } else if (it.kind === 'gem' || it.kind === 'fuel') {
        const x = px(it.x);
        if (x >= x0 && x < x1) this.add(`p${n}`, it.kind, x, this.terrain.heightAt(x) - (it.kind === 'fuel' ? 40 : 100), index);
      }
    });
  }

  private nearestFuel(x: number): number {
    let best = Infinity;
    for (let n = 0; n < 500; n++) { const f = fuelCanX(n); if (Math.abs(f - x) < Math.abs(best - x)) best = f; if (f > x + 2000) break; }
    return best;
  }

  private add(id: string, kind: PickupKind, x: number, y: number, chunk: number): void {
    if (this.collected.has(id)) return;
    const key = kind === 'fuel' ? 'fuel' : kind === 'gem' ? 'gem' : `coin-${kind}`;
    const scale = kind === 'fuel' ? TEX_SCALE * 0.95 : kind === 'gem' ? TEX_SCALE * 0.9 : TEX_SCALE * (kind === 'gold' ? 0.85 : 0.72);
    const sprite = this.scene.add.image(x, y, key).setScale(scale).setDepth(3);
    this.items.push({ id, kind, x, y, sprite, chunk, phase: x * 0.013 });
  }

  removeChunk(index: number): void {
    this.items = this.items.filter((p) => { if (p.chunk !== index) return true; p.sprite.destroy(); return false; });
  }

  /** Animate idle pickups and return everything touched by any of the probe points. */
  update(time: number, probes: { x: number; y: number; r: number }[]): Pickup[] {
    const hits: Pickup[] = [];
    const t = time / 1000;
    this.items = this.items.filter((p) => {
      const s = p.sprite;
      if (p.kind === 'fuel') s.setY(p.y + Math.sin(t * 3 + p.phase) * 4).setRotation(Math.sin(t * 2 + p.phase) * 0.08);
      else if (p.kind === 'gem') s.setY(p.y + Math.sin(t * 2.4 + p.phase) * 6).setAlpha(0.85 + Math.sin(t * 6) * 0.15);
      else s.scaleX = s.scaleY * Math.cos(t * 4 + p.phase); // coin spin
      for (const q of probes) {
        if (Math.hypot(q.x - p.x, q.y - s.y) < q.r) { hits.push(p); this.collected.add(p.id); return false; }
      }
      return true;
    });
    return hits;
  }

  static valueOf(kind: PickupKind): number { return kind === 'bronze' || kind === 'silver' || kind === 'gold' ? COIN_VALUES[kind] : 0; }

  destroyAll(): void { for (const p of this.items) p.sprite.destroy(); this.items = []; }
}
