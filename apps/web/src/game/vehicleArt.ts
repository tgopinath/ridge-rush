import Phaser from 'phaser';
import type { Customization, VehicleDef } from '@shared/types/game';
import { find } from '@shared/configs/cosmetics';
import { HQ } from './textures';

/**
 * Original vehicle artwork, drawn in code. Each vehicle is drawn in its own local coordinates
 * (display px, chassis centre = 0,0) so the art lines up with the physics geometry, then baked
 * into a texture at 2x. Paint, skin and sticker are baked in, so each combination is one texture.
 */
const K = 2 * HQ; // texture pixels per display px
const PAD_X = 50, TOP = 120, BOTTOM = 80;

/**
 * Polishes a baked vehicle texture with Canvas 2D (things Phaser's graphics can't do):
 * a soft dark rim that separates the vehicle from the scenery, top-down light and shade,
 * and a faint warm light from the front where the sun sits.
 */
function finishBody(scene: Phaser.Scene, key: string, oy: number, v: VehicleDef): void {
  const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  const canvas = tex.getSourceImage() as HTMLCanvasElement;
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext('2d')!;
  // rim: a dark silhouette offset around the art, drawn underneath it
  const sil = document.createElement('canvas'); sil.width = W; sil.height = H;
  const sc = sil.getContext('2d')!;
  sc.drawImage(canvas, 0, 0);
  sc.globalCompositeOperation = 'source-in';
  sc.fillStyle = 'rgba(16, 18, 24, 0.55)'; sc.fillRect(0, 0, W, H);
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const oc = out.getContext('2d')!;
  const d = 0.9 * K;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; oc.drawImage(sil, Math.cos(a) * d, Math.sin(a) * d); }
  oc.drawImage(canvas, 0, 0);
  // light & shade, only where there is paint (source-atop)
  oc.globalCompositeOperation = 'source-atop';
  const top = oy - 70 * K, bottom = oy + (v.suspensionLength + 6) * K;
  const gv = oc.createLinearGradient(0, top, 0, bottom);
  gv.addColorStop(0, 'rgba(255,255,255,0.20)'); gv.addColorStop(0.42, 'rgba(255,255,255,0)');
  gv.addColorStop(0.66, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(0,0,0,0.30)');
  oc.fillStyle = gv; oc.fillRect(0, 0, W, H);
  const gh = oc.createLinearGradient(0, 0, W, 0);
  gh.addColorStop(0, 'rgba(0,0,0,0.10)'); gh.addColorStop(0.55, 'rgba(0,0,0,0)'); gh.addColorStop(1, 'rgba(255,236,190,0.12)');
  oc.fillStyle = gh; oc.fillRect(0, 0, W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(out, 0, 0);
  tex.refresh();
}

/** Round shading on a wheel: rim edge darker, hub brighter. Rotation-invariant, so it can spin. */
function finishWheel(scene: Phaser.Scene, key: string): void {
  const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  const canvas = tex.getSourceImage() as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const R = canvas.width / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const g = ctx.createRadialGradient(R, R, R * 0.05, R, R, R);
  g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(0.42, 'rgba(255,255,255,0.04)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.12)'); g.addColorStop(0.75, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, R * 2, R * 2);
  ctx.restore();
  tex.refresh();
}

export function shade(c: number, f: number): number {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const m = (v: number) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  return (m(r) << 16) | (m(g) << 8) | m(b);
}

type Pt = [number, number];
class Pen {
  constructor(public g: Phaser.GameObjects.Graphics, private ox: number, private oy: number) {}
  X = (x: number) => this.ox + x * K;
  Y = (y: number) => this.oy + y * K;
  rect(x: number, y: number, w: number, h: number, c: number, r = 0, a = 1) {
    this.g.fillStyle(c, a);
    if (r > 0) this.g.fillRoundedRect(this.X(x), this.Y(y), w * K, h * K, Math.min(r * K, (w * K) / 2, (h * K) / 2));
    else this.g.fillRect(this.X(x), this.Y(y), w * K, h * K);
  }
  poly(pts: Pt[], c: number, a = 1) { this.g.fillStyle(c, a); this.g.fillPoints(pts.map(([x, y]) => ({ x: this.X(x), y: this.Y(y) })), true); }
  circle(x: number, y: number, r: number, c: number, a = 1) { this.g.fillStyle(c, a); this.g.fillCircle(this.X(x), this.Y(y), r * K); }
  line(x1: number, y1: number, x2: number, y2: number, w: number, c: number, a = 1) { this.g.lineStyle(w * K, c, a); this.g.lineBetween(this.X(x1), this.Y(y1), this.X(x2), this.Y(y2)); }
  path(pts: Pt[], w: number, c: number) { this.g.lineStyle(w * K, c, 1); this.g.strokePoints(pts.map(([x, y]) => ({ x: this.X(x), y: this.Y(y) })), false); }
  arch(x: number, y: number, r: number) {
    this.g.fillStyle(0x23242a, 1); this.g.slice(this.X(x), this.Y(y), (r + 4) * K, Math.PI, 0, false); this.g.fillPath();
    this.g.fillStyle(0x121317, 1); this.g.slice(this.X(x), this.Y(y), r * K, Math.PI, 0, false); this.g.fillPath();
  }
  glass(pts: Pt[], a = 0.4) {
    this.poly(pts, 0xbfe7ff, a);
    const [p0, p1] = pts;
    this.line(p0[0] + 3, p0[1] - 2, p1[0] + 1, p1[1] + 6, 2, 0xffffff, 0.5);
  }
  light(x: number, y: number, r = 4) { this.circle(x, y, r * 1.8, 0xfff3a0, 0.25); this.circle(x, y, r, 0xfff3a0); this.circle(x + 1, y - 1, r * 0.45, 0xffffff); }
  tail(x: number, y: number, h = 9) { this.rect(x, y, 4, h, 0xff3b1f, 1.5); }
}

interface Paint { base: number; light: number; dark: number; trim: number }
interface Drawn { body: { x: number; y: number; w: number; h: number }; decal: { x: number; y: number; s: number } }

const DARK = 0x23242a, GREY = 0x6a7078, STEEL = 0x8a909a;

/** One drawer per vehicle family. Front of the vehicle faces +x. */
const DRAW: Record<VehicleDef['art'], (p: Pen, c: Paint, v: VehicleDef) => Drawn> = {
  // starter: a painted three-wheeler, open sides, canvas roof
  jeep(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength, INK = 0x2a1a14, GOLD = 0xf6b81c, CREAM = 0xfff1d0;
    // canvas back and roof
    p.poly([[-60, -14], [-62, -56], [-52, -70], [-24, -72], [-26, -14]], INK);
    p.poly([[-56, -16], [-58, -55], [-50, -66], [-28, -68], [-30, -16]], GOLD);
    p.rect(-50, -56, 16, 16, INK, 3); p.rect(-47, -53, 10, 10, 0x6fa9ad, 2);
    p.rect(-38, -34, 12, 24, 0x7a2f2a, 4); // seat back
    p.line(-26, -68, -26, -14, 3, INK); p.line(24, -68, 44, -16, 4, INK);
    p.glass([[27, -64], [22, -64], [41, -16], [46, -16]], 0.5);
    p.poly([[-54, -66], [-46, -74], [22, -74], [34, -68], [30, -62], [-54, -62]], INK);
    p.poly([[-48, -68], [-43, -72], [20, -72], [28, -68]], GOLD);
    for (let i = 0; i < 9; i++) p.poly([[-50 + i * 9, -62], [-41 + i * 9, -62], [-45.5 + i * 9, -56]], i % 2 ? CREAM : 0xd8412f); // fringe
    // body: high tail, low step, nose curving down to the front wheel
    p.poly([[-68, -16], [-22, -16], [-14, 2], [18, 2], [28, -18], [48, -18], [62, -8], [68, 8], [66, 16], [-68, 16]], INK);
    p.poly([[-65, -13], [-24, -13], [-16, 5], [20, 5], [30, -15], [47, -15], [59, -6], [65, 8], [63, 13], [-65, 13]], c.base);
    p.poly([[-65, 5], [64, 5], [63, 13], [-65, 13]], c.dark);
    p.rect(-62, -11, 38, 3, c.light, 1.5); p.line(32, -13, 46, -13, 2.5, c.light);
    p.rect(-64, 4, 128, 2.5, GOLD);
    for (let i = 0; i < 4; i++) { p.circle(-56 + i * 9, -2, 3.2, CREAM); p.circle(-56 + i * 9, -2, 1.5, 0xd8412f); } // painted flowers
    p.arch(rx, sl - 2, v.wheelRadius[0] + 3); p.arch(fx, sl - 2, v.wheelRadius[1] + 3);
    p.light(62, -6, 4.5); p.tail(-70, -8);
    p.path([[34, -20], [28, -28], [24, -28]], 3, INK); // handlebar
    p.circle(47, -24, 4, 0xc9cfd6); p.line(46, -20, 46, -16, 2, INK); // mirror
    p.rect(-78, 10, 12, 4, GREY, 1.5);
    return { body: { x: -65, y: -13, w: 44, h: 18 }, decal: { x: 44, y: -4, s: 0.7 } };
  },
  monster(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.rect(-68, 4, 136, 10, DARK, 3); // frame
    p.line(rx, 8, rx, sl - 6, 5, STEEL); p.line(fx, 8, fx, sl - 6, 5, STEEL);
    p.rect(-75, -16, 150, 22, c.dark, 7); p.rect(-75, -16, 150, 14, c.base, 7);
    p.rect(-70, -14, 140, 4, c.light, 2);
    // cab frame around a window hole
    p.rect(-14, -58, 52, 8, c.base, 6); p.rect(-14, -58, 8, 44, c.base, 3); p.rect(32, -54, 7, 40, c.base, 3);
    p.glass([[-6, -50], [32, -50], [32, -18], [-6, -18]], 0.35);
    p.rect(-10, -64, 40, 5, DARK, 2); for (let i = 0; i < 4; i++) p.circle(-4 + i * 10, -66, 3, 0xfff3a0);
    p.rect(-30, -56, 5, 42, GREY, 2); p.rect(-38, -50, 5, 36, GREY, 2);
    p.light(72, -8); p.tail(-78, -12);
    return { body: { x: -75, y: -16, w: 150, h: 22 }, decal: { x: -40, y: -6, s: 1 } };
  },
  sports(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.poly([[-75, -4], [-60, -14], [-22, -17], [22, -17], [48, -14], [75, -6], [75, 8], [-75, 8]], c.base);
    p.poly([[-75, 0], [75, 0], [75, 8], [-75, 8]], c.dark);
    p.line(-60, -12, 46, -12, 2.5, c.light);
    p.glass([[22, -17], [12, -34], [16, -34], [28, -17]], 0.6);
    p.rect(-26, -22, 10, 8, 0x3b2a20, 3);
    p.rect(-80, -24, 20, 4, DARK, 2); p.line(-70, -22, -66, -14, 3, DARK);
    p.arch(rx, sl - 2, v.wheelRadius[0] + 2); p.arch(fx, sl - 2, v.wheelRadius[1] + 2);
    p.light(70, -4, 3.5); p.tail(-76, -10, 7);
    return { body: { x: -75, y: -17, w: 150, h: 25 }, decal: { x: 0, y: -4, s: 0.9 } };
  },
  bike(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.line(rx, sl - 2, -4, 4, 5, DARK); // swingarm
    p.line(fx, sl - 2, 22, -18, 4, STEEL); // fork
    p.rect(-12, -4, 24, 14, GREY, 4); p.rect(-8, 0, 16, 6, 0x4a4f57, 2); // engine
    p.poly([[-8, -14], [22, -20], [28, -8], [-4, -4]], c.base); p.poly([[-4, -13], [18, -17], [20, -13], [-2, -10]], c.light);
    p.rect(-34, -16, 30, 7, DARK, 3);
    p.poly([[-40, -14], [-30, -18], [-16, -12], [-36, -8]], c.base); // rear fender
    p.path([[16, -26], [24, -26], [30, -30]], 3, DARK);
    p.rect(-38, 2, 16, 4, GREY, 2);
    p.light(30, -16, 3);
    return { body: { x: -8, y: -20, w: 36, h: 16 }, decal: { x: 9, y: -12, s: 0.6 } };
  },
  tractor(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.rect(-58, 0, 116, 14, DARK, 4);
    p.rect(-10, -18, 68, 28, c.base, 6); p.rect(-6, -16, 60, 5, c.light, 2);
    for (let i = 0; i < 4; i++) p.rect(46, -12 + i * 5, 10, 2, DARK);
    p.line(-46, -4, -46, -58, 3.5, DARK); p.line(-4, -4, -4, -58, 3.5, DARK);
    p.rect(-52, -62, 54, 6, c.base, 3);
    p.rect(-38, -26, 10, 24, 0x3b2a20, 3);
    p.rect(28, -48, 5, 32, GREY, 2); p.rect(26, -50, 9, 4, DARK, 1);
    p.g.fillStyle(c.base, 1); p.g.slice(p.X(rx), p.Y(sl - 2), (v.wheelRadius[0] + 6) * K, Math.PI, 0, false); p.g.fillPath();
    p.g.fillStyle(0x121317, 1); p.g.slice(p.X(rx), p.Y(sl - 2), (v.wheelRadius[0] + 2) * K, Math.PI, 0, false); p.g.fillPath();
    p.arch(fx, sl - 2, v.wheelRadius[1] + 2);
    p.light(58, -12, 3.5);
    return { body: { x: -10, y: -18, w: 68, h: 28 }, decal: { x: 20, y: -4, s: 0.8 } };
  },
  bus(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    // body built around window holes so the driver shows through the windscreen
    p.rect(-110, -24, 220, 40, c.base, 8);
    p.rect(-110, -62, 220, 10, c.base, 8);
    for (let i = 0; i <= 7; i++) p.rect(-110 + i * 28, -56, 8, 34, c.base);
    p.rect(86, -56, 24, 34, c.base);
    for (let i = 0; i < 7; i++) p.glass([[-102 + i * 28, -54], [-82 + i * 28, -54], [-82 + i * 28, -24], [-102 + i * 28, -24]], 0.35);
    p.glass([[86, -54], [104, -54], [108, -24], [86, -24]], 0.3);
    p.rect(-110, -18, 220, 6, DARK);
    p.rect(-110, 8, 220, 8, c.trim, 4);
    p.rect(-20, -68, 60, 8, DARK, 3);
    p.arch(rx, sl - 2, v.wheelRadius[0] + 3); p.arch(fx, sl - 2, v.wheelRadius[1] + 3);
    p.light(106, 0); p.tail(-113, -10, 12);
    return { body: { x: -110, y: -24, w: 220, h: 40 }, decal: { x: 20, y: -3, s: 1.2 } };
  },
  tank(p, c) {
    p.poly([[-75, -12], [-62, -24], [60, -24], [80, -8], [70, 4], [-70, 4]], c.base);
    p.poly([[-70, -6], [74, -6], [70, 4], [-70, 4]], c.dark);
    p.rect(-38, -46, 60, 24, c.base, 9); p.rect(-34, -44, 52, 5, c.light, 2);
    p.rect(20, -40, 64, 7, DARK, 2); p.rect(80, -42, 8, 11, DARK, 2);
    p.rect(-18, -50, 22, 5, DARK, 2);
    p.line(-30, -46, -40, -80, 1.5, DARK); p.circle(-40, -80, 2, 0xd8342c);
    p.rect(-78, -18, 8, 10, 0x3a3d44, 2);
    return { body: { x: -70, y: -24, w: 150, h: 28 }, decal: { x: -8, y: -36, s: 0.8 } };
  },
  buggy(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.line(rx, sl - 2, -30, 0, 4, STEEL); p.line(fx, sl - 2, 30, 0, 4, STEEL);
    p.poly([[-58, -8], [50, -8], [62, 4], [-58, 6]], c.base);
    p.poly([[36, -8], [62, -2], [60, 4], [36, 4]], c.light);
    p.path([[-50, -4], [-30, -42], [14, -42], [36, -6]], 4, DARK);
    p.line(-30, -42, -52, -18, 3, DARK); p.line(-6, -42, -2, -8, 3, DARK);
    p.rect(-22, -32, 10, 24, 0x3b2a20, 3);
    p.rect(-66, -18, 18, 14, GREY, 3); p.circle(-62, -20, 4, DARK);
    p.light(56, -4, 3.5);
    return { body: { x: -58, y: -8, w: 120, h: 14 }, decal: { x: 0, y: -2, s: 0.7 } };
  },
  pickup(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.rect(-80, -18, 92, 34, c.base, 5); p.rect(-80, -18, 92, 5, c.light, 2); p.rect(-80, -22, 6, 8, c.dark, 2);
    p.rect(10, -60, 46, 8, c.base, 6); p.rect(10, -58, 7, 50, c.base); p.rect(48, -56, 8, 40, c.base);
    p.glass([[17, -52], [48, -52], [52, -22], [17, -22]], 0.35);
    p.rect(10, -22, 46, 38, c.base, 4);
    p.rect(54, -22, 28, 38, c.base, 6); p.rect(56, -20, 22, 4, c.light, 2);
    p.rect(-80, 10, 162, 6, c.trim, 3);
    p.rect(80, 4, 6, 10, 0x3a3d44, 2);
    p.arch(rx, sl - 2, v.wheelRadius[0] + 3); p.arch(fx, sl - 2, v.wheelRadius[1] + 3);
    p.light(78, -12); p.tail(-83, -14);
    return { body: { x: -80, y: -18, w: 92, h: 34 }, decal: { x: 32, y: -4, s: 0.8 } };
  },
  snowmobile(p, c) {
    p.rect(-58, 0, 56, 14, DARK, 5);
    p.poly([[-56, -6], [-40, -16], [10, -16], [40, -24], [56, -10], [56, 4], [-56, 6]], c.base);
    p.poly([[-50, -2], [54, -2], [56, 4], [-56, 6]], c.dark);
    p.line(-36, -12, 38, -20, 2, c.light);
    p.glass([[30, -22], [40, -40], [46, -38], [40, -20]], 0.6);
    p.rect(-44, -22, 38, 8, DARK, 3);
    p.path([[22, -24], [28, -30], [34, -30]], 3, DARK);
    p.light(52, -10, 3.5);
    return { body: { x: -56, y: -16, w: 112, h: 22 }, decal: { x: 10, y: -8, s: 0.7 } };
  },
  rally(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.rect(-70, -16, 140, 28, c.base, 9); p.rect(-66, -14, 132, 4, c.light, 2);
    p.rect(-46, -60, 64, 8, c.base, 6);
    p.poly([[-46, -60], [-40, -60], [-60, -16], [-68, -16]], c.base);
    p.poly([[12, -60], [20, -60], [44, -16], [34, -16]], c.base);
    p.rect(-14, -56, 6, 40, c.base);
    p.glass([[-42, -52], [-14, -52], [-14, -16], [-58, -16]], 0.35);
    p.glass([[-8, -52], [14, -52], [34, -16], [-8, -16]], 0.35);
    p.rect(-52, -66, 30, 6, DARK, 2);
    p.rect(-70, 6, 140, 6, c.trim, 3);
    p.arch(rx, sl - 2, v.wheelRadius[0] + 3); p.arch(fx, sl - 2, v.wheelRadius[1] + 3);
    p.light(66, -6); p.light(58, -6, 3); p.tail(-73, -12);
    p.rect(rx - 4, 6, 4, 14, DARK, 1); p.rect(fx + 6, 6, 4, 12, DARK, 1);
    return { body: { x: -70, y: -16, w: 140, h: 28 }, decal: { x: 4, y: -2, s: 0.9 } };
  },
  firetruck(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.rect(-100, -30, 130, 46, c.base, 6);
    for (let i = 0; i < 4; i++) p.rect(-94 + i * 31, -24, 26, 22, c.dark, 3);
    p.rect(-94, -40, 120, 5, STEEL, 2); p.rect(-94, -48, 120, 5, STEEL, 2);
    for (let i = 0; i < 13; i++) p.rect(-92 + i * 9.5, -46, 2.5, 9, STEEL);
    p.rect(32, -64, 64, 8, c.base, 6); p.rect(32, -60, 8, 76, c.base); p.rect(88, -60, 10, 44, c.base);
    p.glass([[40, -56], [88, -56], [92, -26], [40, -26]], 0.35);
    p.rect(32, -26, 66, 42, c.base, 5);
    p.rect(44, -70, 30, 6, DARK, 2); p.circle(50, -70, 4, 0xff3b1f); p.circle(68, -70, 4, 0x3fa7ff);
    p.rect(-100, 10, 198, 6, 0xeeeeee, 2);
    p.arch(rx, sl - 2, v.wheelRadius[0] + 3); p.arch(fx, sl - 2, v.wheelRadius[1] + 3);
    p.light(94, -6); p.tail(-103, -24, 12);
    return { body: { x: -100, y: -30, w: 130, h: 40 }, decal: { x: 62, y: -6, s: 0.9 } };
  },
  military(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.poly([[-75, -20], [-62, -24], [40, -24], [76, -8], [76, 14], [-75, 14]], c.base);
    p.poly([[-75, 4], [76, 4], [76, 14], [-75, 14]], c.dark);
    p.rect(-30, -62, 70, 8, c.base, 4); p.rect(-30, -60, 9, 40, c.base); p.rect(34, -60, 8, 38, c.base);
    p.glass([[-21, -54], [34, -54], [40, -30], [-21, -30]], 0.35);
    p.rect(-30, -32, 72, 10, c.base);
    for (let i = 0; i < 5; i++) p.rect(60, -6 + i * 3.5, 14, 1.8, DARK);
    p.rect(-74, -40, 14, 20, 0x56602e, 3); p.line(-34, -62, -40, -96, 1.5, DARK);
    p.arch(rx, sl - 2, v.wheelRadius[0] + 3); p.arch(fx, sl - 2, v.wheelRadius[1] + 3);
    p.light(72, -4, 3.5); p.tail(-78, -14);
    return { body: { x: -75, y: -24, w: 150, h: 38 }, decal: { x: -40, y: -4, s: 0.9 } };
  },
  supercar(p, c, v) {
    const [rx, fx] = v.wheelX, sl = v.suspensionLength;
    p.poly([[-80, -4], [-72, -14], [-30, -18], [60, -16], [80, -9], [80, 6], [-80, 6]], c.base);
    p.poly([[-80, 0], [80, 0], [80, 6], [-80, 6]], c.dark);
    p.line(-66, -12, 70, -10, 2, c.light);
    p.path([[-30, -18], [-2, -38], [32, -36], [56, -16]], 4, c.dark);
    p.glass([[-26, -18], [-2, -34], [30, -32], [52, -17]], 0.35);
    p.rect(-84, -26, 22, 4, DARK, 2); p.line(-74, -24, -70, -14, 3, DARK);
    p.arch(rx, sl - 2, v.wheelRadius[0] + 2); p.arch(fx, sl - 2, v.wheelRadius[1] + 2);
    p.rect(68, -8, 10, 3, 0xfff3a0, 1); p.tail(-81, -10, 6);
    return { body: { x: -80, y: -18, w: 160, h: 24 }, decal: { x: -50, y: -6, s: 0.8 } };
  },
  hover(p, c) {
    p.poly([[-65, -4], [-50, -16], [50, -16], [66, -4], [56, 10], [-56, 10]], c.base);
    p.poly([[-62, 2], [62, 2], [56, 10], [-56, 10]], c.dark);
    p.line(-48, -12, 48, -12, 2, c.light);
    p.path([[-30, -16], [-22, -40], [0, -48], [22, -40], [32, -16]], 3, c.dark);
    p.glass([[-28, -16], [-20, -38], [0, -46], [20, -38], [30, -16]], 0.3);
    p.rect(-56, 8, 22, 10, DARK, 4); p.rect(34, 8, 22, 10, DARK, 4);
    p.rect(-52, 14, 14, 3, 0x4ff0ff, 1); p.rect(38, 14, 14, 3, 0x4ff0ff, 1);
    p.light(62, -6, 3);
    return { body: { x: -60, y: -16, w: 120, h: 26 }, decal: { x: 44, y: -4, s: 0.6 } };
  },
};

function skin(p: Pen, kind: string, b: Drawn['body'], c: Paint): void {
  const { x, y, w, h } = b;
  if (kind === 'stripes') { p.rect(x + 4, y + h * 0.42, w - 8, 3, 0xffffff, 1, 0.95); p.rect(x + 4, y + h * 0.42 + 4, w - 8, 2, 0x23242a, 1, 0.6); }
  if (kind === 'checker') {
    const s = 5;
    for (let i = 0; i * s < w - 4; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2 === 0) p.rect(x + 2 + i * s, y + h - 2 - (j + 1) * s, s, s, 0x23242a, 0, 0.85);
  }
  if (kind === 'camo') {
    const blobs: [number, number, number, number][] = [[0.15, 0.3, 7, 0], [0.35, 0.6, 9, 1], [0.6, 0.35, 8, 0], [0.8, 0.65, 6, 1], [0.5, 0.8, 5, 0], [0.25, 0.75, 5, 1]];
    for (const [fx, fy, r, d] of blobs) p.circle(x + w * fx, y + h * fy, r, d ? shade(c.base, -0.4) : shade(c.base, 0.25), 0.75);
  }
  if (kind === 'galaxy') {
    p.rect(x + 2, y + 2, w - 4, h - 4, 0x2a1450, 3, 0.65);
    for (let i = 0; i < 14; i++) p.circle(x + 4 + ((i * 37) % (w - 8)), y + 3 + ((i * 13) % Math.max(4, h - 6)), i % 4 ? 0.8 : 1.6, 0xffffff, 0.9);
  }
}

function sticker(p: Pen, kind: string, d: Drawn['decal']): void {
  const { x, y, s } = d;
  if (kind === 'number') { p.circle(x, y, 8 * s, 0xffffff); p.line(x - 3 * s, y - 4 * s, x + 3 * s, y - 4 * s, 2 * s, DARK); p.line(x + 3 * s, y - 4 * s, x - 1 * s, y + 5 * s, 2 * s, DARK); }
  if (kind === 'star') {
    const pts: Pt[] = [];
    for (let i = 0; i < 10; i++) { const r = (i % 2 ? 3.4 : 8) * s, a = -Math.PI / 2 + (i * Math.PI) / 5; pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); }
    p.poly(pts, 0xffffff);
  }
  if (kind === 'bolt') p.poly([[x + 2 * s, y - 9 * s], [x - 5 * s, y + 1 * s], [x, y + 1 * s], [x - 2 * s, y + 9 * s], [x + 5 * s, y - 1 * s], [x, y - 1 * s]], 0xffd23a);
  if (kind === 'flame') {
    for (let i = 0; i < 4; i++) {
      const fx = x - 14 * s + i * 7 * s;
      p.poly([[fx, y + 5 * s], [fx + 14 * s, y + 5 * s], [fx + 4 * s, y - (6 + (i % 2) * 3) * s]], i % 2 ? 0xffb21c : 0xff5a1f);
    }
  }
}

/** Texture key for a vehicle with its paint/skin/sticker, drawing it if needed. Returns key + origin. */
export function vehicleTexture(scene: Phaser.Scene, v: VehicleDef, c: Customization): { key: string; originX: number; originY: number } {
  const halfW = Math.max(Math.abs(v.wheelX[0]) + v.wheelRadius[0], Math.abs(v.wheelX[1]) + v.wheelRadius[1], v.chassisWidth / 2) + PAD_X;
  const W = Math.ceil(halfW * 2 * K), H = (TOP + BOTTOM) * K;
  const ox = W / 2, oy = TOP * K;
  const key = `veh-${v.id}-${c.paint}-${c.skin}-${c.sticker}`;
  if (!scene.textures.exists(key)) {
    const base = find('paint', c.paint).color ?? 0xd8342c;
    const paint: Paint = { base, light: shade(base, 0.3), dark: shade(base, -0.22), trim: shade(base, -0.5) };
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    const pen = new Pen(g, ox, oy);
    const drawn = DRAW[v.art](pen, paint, v);
    skin(pen, c.skin, drawn.body, paint);
    sticker(pen, c.sticker, drawn.decal);
    g.generateTexture(key, W, H);
    g.destroy();
    finishBody(scene, key, oy, v);
  }
  return { key, originX: ox / W, originY: oy / H };
}

/** Wheel texture for a rim + tyre style (drawn once at radius 48, scaled per vehicle). */
export function wheelTexture(scene: Phaser.Scene, rimId: string, tyreId: string): string {
  const key = `wheel-${rimId}-${tyreId}`;
  if (scene.textures.exists(key)) return key;
  const rim = find('rim', rimId).color ?? 0xc5ccd4;
  const R = 48, g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x17171b, 1); g.fillCircle(R, R, R);
  if (tyreId === 'lug') {
    g.fillStyle(0x2c2c32, 1);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.fillPoints([0.09, -0.09].flatMap((d) => [{ x: R + Math.cos(a + d) * (R - 1), y: R + Math.sin(a + d) * (R - 1) }]).concat([-0.07, 0.07].map((d) => ({ x: R + Math.cos(a + d) * (R - 10), y: R + Math.sin(a + d) * (R - 10) }))), true);
    }
  } else {
    g.lineStyle(2, 0x2c2c32, 1); g.strokeCircle(R, R, R - 5);
  }
  g.fillStyle(0x1e1e22, 1); g.fillCircle(R, R, R - 11);
  if (tyreId === 'whitewall') { g.lineStyle(5, 0xf2f2f2, 1); g.strokeCircle(R, R, R - 17); }
  g.fillStyle(rim, 1); g.fillCircle(R, R, 23);
  g.fillStyle(shade(rim, -0.3), 1); g.fillCircle(R, R, 19);
  if (rimId === 'steel') {
    g.fillStyle(shade(rim, 0.25), 1); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.fillCircle(R + Math.cos(a) * 13, R + Math.sin(a) * 13, 3.5); }
  } else if (rimId === 'neon') {
    g.lineStyle(4, rim, 1); g.strokeCircle(R, R, 15); g.fillStyle(0x12313a, 1); g.fillCircle(R, R, 12);
    g.lineStyle(3, rim, 1); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; g.lineBetween(R, R, R + Math.cos(a) * 15, R + Math.sin(a) * 15); }
  } else {
    const spokes = rimId === 'gold' ? 6 : 5;
    g.fillStyle(shade(rim, 0.35), 1);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      g.fillTriangle(R + Math.cos(a - 0.25) * 7, R + Math.sin(a - 0.25) * 7, R + Math.cos(a + 0.25) * 7, R + Math.sin(a + 0.25) * 7, R + Math.cos(a) * 20, R + Math.sin(a) * 20);
    }
  }
  g.fillStyle(0xffffff, 0.3); g.slice(R, R, 22, Math.PI * 1.1, Math.PI * 1.6, false); g.fillPath();
  g.fillStyle(0xf0f2f5, 1); g.fillCircle(R, R, 6);
  g.fillStyle(0xd8342c, 1); g.fillCircle(R, R, 3);
  g.generateTexture(key, R * 2 * HQ, R * 2 * HQ);
  g.destroy();
  finishWheel(scene, key);
  return key;
}

/** Driver textures for a helmet + jacket combination. Returns the key suffix. */
export function driverTextures(scene: Phaser.Scene, helmetId: string, jacketId: string): string {
  const suffix = `${helmetId}-${jacketId}`;
  if (scene.textures.exists(`driver-body-${suffix}`)) return suffix;
  const h = find('helmet', helmetId), j = find('jacket', jacketId);
  const jc = j.color ?? 0x2f6fd6, jd = j.color2 ?? 0x24539e, hc = h.color ?? 0xffb21c, hb = h.color2 ?? 0xd8342c;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // torso
  g.scaleCanvas(HQ, HQ);
  g.fillStyle(jd, 1); g.fillRoundedRect(8, 8, 44, 58, 16);
  g.fillStyle(jc, 1); g.fillRoundedRect(8, 8, 38, 50, 16);
  g.fillStyle(shade(jc, 0.3), 1); g.fillRoundedRect(14, 12, 10, 34, 5);
  g.fillStyle(0xffc61a, 1); g.fillRect(8, 40, 44, 6);
  g.fillStyle(0xf2f2f2, 1); g.fillTriangle(34, 8, 46, 8, 40, 20);
  g.generateTexture(`driver-body-${suffix}`, 60 * HQ, 70 * HQ);
  // arm
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(jd, 1); g.fillRoundedRect(0, 4, 40, 16, 8);
  g.fillStyle(jc, 1); g.fillRoundedRect(0, 4, 36, 11, 6);
  g.fillStyle(0xffffff, 1); g.fillRoundedRect(34, 3, 8, 18, 3);
  g.fillStyle(0xb97a50, 1); g.fillCircle(48, 12, 9);
  g.fillStyle(0x99603b, 1); g.fillCircle(51, 15, 4);
  g.generateTexture(`driver-arm-${suffix}`, 58 * HQ, 24 * HQ);
  // heads: one per expression
  for (const mood of ['calm', 'grit', 'wow', 'happy', 'dizzy'] as const) {
    g.clear(); g.scaleCanvas(HQ, HQ);
    g.fillStyle(0xb97a50, 1); g.fillCircle(34, 38, 23);
    g.fillStyle(0xa2673f, 1); g.fillCircle(20, 46, 7);
    g.fillStyle(0xf28c7a, 0.5); g.fillCircle(46, 48, 5);
    g.fillStyle(hc, 1); g.slice(34, 36, 27, Math.PI * 0.95, Math.PI * 2.05, false); g.fillPath();
    g.fillStyle(shade(hc, 0.35), 1); g.slice(30, 30, 18, Math.PI * 1.15, Math.PI * 1.55, false); g.fillPath();
    g.fillStyle(hb, 1); g.fillRect(7, 31, 54, 6);
    g.fillStyle(0xffffff, 1); g.fillCircle(16, 26, 4);
    g.fillStyle(0xb97a50, 1); g.fillCircle(12, 40, 5);
    // goggles
    g.fillStyle(0x23242a, 1); g.fillRoundedRect(32, 33, 30, 13, 6);
    g.fillStyle(0xcfefff, 1); g.fillRoundedRect(35, 35, 11, 9, 4); g.fillRoundedRect(48, 35, 11, 9, 4);
    g.fillStyle(0x1d2a3a, 1);
    if (mood === 'calm') { g.fillCircle(42, 40, 2.4); g.fillCircle(55, 40, 2.4); g.fillStyle(0x7a3b20, 1); g.fillRoundedRect(42, 52, 12, 4, 2); }
    if (mood === 'grit') { g.fillRect(37, 39, 8, 2.5); g.fillRect(50, 39, 8, 2.5); g.fillStyle(0x7a3b20, 1); g.fillRoundedRect(39, 50, 18, 8, 3); g.fillStyle(0xffffff, 1); g.fillRect(41, 52, 14, 4); }
    if (mood === 'wow') { g.fillCircle(41, 39, 3.4); g.fillCircle(54, 39, 3.4); g.fillStyle(0x7a3b20, 1); g.fillEllipse(48, 54, 9, 11); g.fillStyle(0xd9566b, 1); g.fillEllipse(48, 57, 5, 4); }
    if (mood === 'happy') {
      g.lineStyle(2.2, 0x1d2a3a, 1); g.beginPath(); g.arc(41, 42, 3, Math.PI * 1.1, Math.PI * 1.9); g.strokePath(); g.beginPath(); g.arc(54, 42, 3, Math.PI * 1.1, Math.PI * 1.9); g.strokePath();
      g.fillStyle(0x7a3b20, 1); g.slice(48, 50, 8, 0, Math.PI, false); g.fillPath(); g.fillStyle(0xffffff, 1); g.fillRect(42, 50, 12, 2);
    }
    if (mood === 'dizzy') {
      g.lineStyle(2, 0x1d2a3a, 1); g.lineBetween(38, 37, 44, 43); g.lineBetween(44, 37, 38, 43); g.lineBetween(51, 37, 57, 43); g.lineBetween(57, 37, 51, 43);
      g.lineStyle(2.5, 0x7a3b20, 1); g.beginPath(); g.moveTo(40, 55); g.lineTo(44, 52); g.lineTo(48, 55); g.lineTo(52, 52); g.lineTo(56, 55); g.strokePath();
    }
    g.fillStyle(0x2a1a14, 1); g.fillTriangle(48, 46, 34, 52, 47, 51); g.fillTriangle(48, 46, 62, 52, 49, 51); // moustache
    g.fillStyle(0xffffff, 0.7); g.fillRect(37, 36, 3, 2);
    g.generateTexture(`head-${mood}-${suffix}`, 68 * HQ, 66 * HQ);
  }
  g.destroy();
  return suffix;
}

export interface Preview {
  src: string; wheel: string; w: number; h: number; ox: number; oy: number;
  wheels: { x: number; y: number; r: number; hidden: boolean }[]; hover: boolean;
}
const previewCache = new Map<string, Preview>();

/**
 * Static picture of a vehicle (body + driver) for the React menus, plus its wheel image and
 * wheel positions so the menu can spin the real wheels with CSS. All sizes in display px.
 */
export function vehiclePreview(scene: Phaser.Scene, v: VehicleDef, c: Customization): Preview {
  const key = `${v.id}|${Object.values(c).join('|')}`;
  const hit = previewCache.get(key);
  if (hit) return hit;
  const tex = vehicleTexture(scene, v, c);
  const suffix = driverTextures(scene, c.helmet, c.jacket);
  const wheelKey = wheelTexture(scene, c.rim, c.tyre);
  const bodyImg = scene.textures.get(tex.key).getSourceImage() as HTMLCanvasElement;
  const W = bodyImg.width, H = bodyImg.height, ox = W * tex.originX, oy = H * tex.originY;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  const s = v.driverScale ?? 1;
  const drawPart = (k: string, lx: number, ly: number) => {
    const img = scene.textures.get(k).getSourceImage() as HTMLCanvasElement;
    const w = img.width * s, h = img.height * s;
    ctx.drawImage(img, ox + (v.seat.x + lx * s) * K - w / 2, oy + (v.seat.y + ly * s) * K - h / 2, w, h);
  };
  const driver = () => { drawPart(`driver-body-${suffix}`, 0, -26); drawPart(`head-happy-${suffix}`, 4, -46); };
  if (v.closedCab) { driver(); ctx.drawImage(bodyImg, 0, 0); }
  else { drawPart(`driver-body-${suffix}`, 0, -26); ctx.drawImage(bodyImg, 0, 0); drawPart(`head-happy-${suffix}`, 4, -46); }
  const wheelCanvas = scene.textures.get(wheelKey).getSourceImage() as HTMLCanvasElement;
  const p: Preview = {
    src: cv.toDataURL(), wheel: wheelCanvas.toDataURL(), w: W / K, h: H / K, ox: ox / K, oy: oy / K, hover: !!v.hover,
    wheels: v.wheelX.map((x, i) => ({ x, y: v.suspensionLength - 3, r: v.wheelRadius[i], hidden: !!v.hideWheels || (!!v.ski && i === 1) })),
  };
  previewCache.set(key, p);
  return p;
}
