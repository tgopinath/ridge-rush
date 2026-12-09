import Phaser from 'phaser';

/**
 * All Phase 1–2 artwork is drawn here in code — original shapes, no third-party assets.
 * Textures are drawn at 2x and displayed at 0.5 scale so they stay sharp when the camera zooms.
 */
/** Textures are drawn at 2 × HQ texels per display px and shown at 1 / (2 × HQ). */
export const HQ = 2;
export const TEX_SCALE = 0.5 / HQ;

export function buildTextures(scene: Phaser.Scene): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);

  // ---------- Jeep body (≈ 150x84 at display scale) ----------
  const W = 300, H = 168;
  g.clear();
  // soft contact shadow baked under the body
  g.fillStyle(0x000000, 0.12); g.fillEllipse(150, 150, 270, 18);
  // roll cage (back)
  g.lineStyle(10, 0x23242a, 1);
  g.beginPath(); g.moveTo(108, 94); g.lineTo(122, 20); g.lineTo(196, 20); g.lineTo(214, 94); g.strokePath();
  g.lineStyle(4, 0x5b5e68, 1);
  g.beginPath(); g.moveTo(111, 90); g.lineTo(124, 24); g.lineTo(194, 24); g.strokePath();
  g.lineStyle(7, 0x23242a, 1); g.lineBetween(160, 20, 166, 94);
  // seat back
  g.fillStyle(0x3b2a20, 1); g.fillRoundedRect(112, 58, 22, 40, 8);
  g.fillStyle(0x57402f, 1); g.fillRoundedRect(115, 62, 8, 30, 4);
  // windscreen
  g.fillStyle(0xbfe7ff, 0.75); g.fillTriangle(214, 94, 196, 26, 234, 94);
  g.fillStyle(0xffffff, 0.55); g.fillTriangle(204, 46, 200, 34, 214, 70);
  g.lineStyle(6, 0x23242a, 1); g.lineBetween(196, 22, 236, 96);
  // main body with three tone shading (light top, base, dark belly)
  g.fillStyle(0xb8261f, 1); g.fillRoundedRect(14, 88, 272, 58, { tl: 22, tr: 30, bl: 14, br: 16 });
  g.fillStyle(0xd8342c, 1); g.fillRoundedRect(14, 88, 272, 40, { tl: 22, tr: 30, bl: 0, br: 0 });
  g.fillStyle(0xf0574a, 1); g.fillRoundedRect(22, 92, 256, 10, 5);
  // bonnet with scoop
  g.fillStyle(0xe8483d, 1); g.fillRoundedRect(194, 78, 94, 26, { tl: 8, tr: 22, bl: 0, br: 0 });
  g.fillStyle(0xff7466, 1); g.fillRoundedRect(200, 81, 76, 6, 3);
  g.fillStyle(0x23242a, 1); g.fillRoundedRect(226, 72, 34, 9, 3);
  // racing stripe
  g.fillStyle(0xffffff, 0.92); g.fillRect(150, 106, 132, 7);
  g.fillStyle(0xffc61a, 1); g.fillRect(150, 113, 132, 3);
  // door, handle, rivets
  g.lineStyle(3, 0x8f1d18, 1); g.strokeRoundedRect(112, 100, 66, 32, 6);
  g.fillStyle(0x23242a, 1); g.fillRoundedRect(160, 106, 14, 5, 2);
  g.fillStyle(0x8f1d18, 1); for (let i = 0; i < 9; i++) g.fillCircle(30 + i * 28, 138, 2.2);
  // belly trim
  g.fillStyle(0x6e1612, 1); g.fillRoundedRect(14, 132, 272, 14, { tl: 0, tr: 0, bl: 14, br: 16 });
  // wheel arches with fender flares
  for (const ax of [56, 244]) {
    g.fillStyle(0x23242a, 1); g.slice(ax, 152, 54, Math.PI, 0, false); g.fillPath();
    g.fillStyle(0x15161a, 1); g.slice(ax, 152, 46, Math.PI, 0, false); g.fillPath();
  }
  // bull bar + bumper
  g.fillStyle(0x3a3d44, 1); g.fillRoundedRect(272, 118, 24, 22, 6);
  g.lineStyle(5, 0x8a909a, 1); g.beginPath(); g.moveTo(286, 96); g.lineTo(296, 104); g.lineTo(296, 134); g.strokePath();
  g.fillStyle(0x3a3d44, 1); g.fillRoundedRect(4, 124, 22, 18, 5);
  // headlight + beam glow, tail light
  g.fillStyle(0xfff3a0, 0.25); g.fillCircle(280, 100, 16);
  g.fillStyle(0xfff3a0, 1); g.fillCircle(280, 100, 9);
  g.fillStyle(0xffffff, 0.95); g.fillCircle(282, 98, 4);
  g.fillStyle(0xff3b1f, 1); g.fillRoundedRect(10, 96, 9, 20, 3);
  g.fillStyle(0xffb38a, 1); g.fillRect(12, 99, 3, 6);
  // spare wheel
  g.fillStyle(0x1b1c20, 1); g.fillCircle(16, 80, 21);
  g.fillStyle(0x2c2d33, 1); g.fillCircle(16, 80, 15);
  g.fillStyle(0x9aa0a8, 1); g.fillCircle(16, 80, 8);
  // exhaust pipe
  g.fillStyle(0x6a7078, 1); g.fillRoundedRect(0, 134, 24, 8, 3);
  g.fillStyle(0x2a2a30, 1); g.fillEllipse(2, 138, 5, 8);
  // mud splatter
  g.fillStyle(0x6e4122, 0.55);
  for (const [mx, my, mr] of [[30, 140, 5], [42, 134, 3], [96, 142, 4], [220, 140, 5], [268, 136, 3], [200, 143, 3]]) g.fillCircle(mx, my, mr);
  // number plate sticker
  g.fillStyle(0xffffff, 1); g.fillRoundedRect(40, 104, 40, 18, 4);
  g.fillStyle(0x23242a, 1); g.fillRect(46, 110, 6, 6); g.fillRect(56, 110, 6, 6); g.fillRect(66, 110, 8, 6);
  g.generateTexture('jeep-body', W, H);

  // ---------- Wheel (tyre + rim, spokes make rotation readable) ----------
  const R = 48;
  g.clear();
  g.fillStyle(0x17171b, 1); g.fillCircle(R, R, R);
  g.fillStyle(0x2c2c32, 1);
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    g.fillPoints([
      { x: R + Math.cos(a0 - 0.09) * (R - 1), y: R + Math.sin(a0 - 0.09) * (R - 1) },
      { x: R + Math.cos(a0 + 0.09) * (R - 1), y: R + Math.sin(a0 + 0.09) * (R - 1) },
      { x: R + Math.cos(a0 + 0.07) * (R - 10), y: R + Math.sin(a0 + 0.07) * (R - 10) },
      { x: R + Math.cos(a0 - 0.07) * (R - 10), y: R + Math.sin(a0 - 0.07) * (R - 10) },
    ], true);
  }
  g.fillStyle(0x1e1e22, 1); g.fillCircle(R, R, R - 11);
  g.lineStyle(2, 0x34343b, 1); g.strokeCircle(R, R, R - 16);
  g.fillStyle(0xc5ccd4, 1); g.fillCircle(R, R, 23);
  g.fillStyle(0x8c949e, 1); g.fillCircle(R, R, 19);
  g.fillStyle(0xdfe4ea, 1);
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * Math.PI * 2;
    g.fillTriangle(
      R + Math.cos(a0 - 0.25) * 7, R + Math.sin(a0 - 0.25) * 7,
      R + Math.cos(a0 + 0.25) * 7, R + Math.sin(a0 + 0.25) * 7,
      R + Math.cos(a0) * 20, R + Math.sin(a0) * 20,
    );
  }
  g.fillStyle(0xffffff, 0.35); g.slice(R, R, 22, Math.PI * 1.1, Math.PI * 1.6, false); g.fillPath();
  g.fillStyle(0xf0f2f5, 1); g.fillCircle(R, R, 7);
  g.fillStyle(0xd8342c, 1); g.fillCircle(R, R, 3.5);
  g.generateTexture('wheel', R * 2, R * 2);

  // ---------- Driver torso ----------
  g.clear();
  g.fillStyle(0x24539e, 1); g.fillRoundedRect(8, 8, 44, 58, 16);
  g.fillStyle(0x2f6fd6, 1); g.fillRoundedRect(8, 8, 38, 50, 16);
  g.fillStyle(0x5d93ec, 1); g.fillRoundedRect(14, 12, 10, 34, 5);
  g.fillStyle(0xffc61a, 1); g.fillRect(8, 40, 44, 6); // jacket stripe
  g.fillStyle(0xf2f2f2, 1); g.fillTriangle(34, 8, 46, 8, 40, 20); // collar
  g.generateTexture('driver-body', 60, 70);

  // ---------- Driver arm (shoulder at left-centre, hand at right) ----------
  g.clear();
  g.fillStyle(0x24539e, 1); g.fillRoundedRect(0, 4, 40, 16, 8);
  g.fillStyle(0x2f6fd6, 1); g.fillRoundedRect(0, 4, 36, 11, 6);
  g.fillStyle(0xffffff, 1); g.fillRoundedRect(34, 3, 8, 18, 3); // cuff
  g.fillStyle(0xf2c39b, 1); g.fillCircle(48, 12, 9); // hand
  g.fillStyle(0xd9a37a, 1); g.fillCircle(51, 15, 4);
  g.generateTexture('driver-arm', 58, 24);

  // ---------- Steering wheel ----------
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.lineStyle(6, 0x23242a, 1); g.strokeEllipse(12, 20, 12, 34);
  g.lineStyle(5, 0x3a3d44, 1); g.lineBetween(12, 20, 2, 36);
  g.generateTexture('steering', (24) * HQ, (44) * HQ);

  // ---------- Driver heads: one texture per expression ----------
  const head = (key: string, face: (gg: Phaser.GameObjects.Graphics) => void) => {
    g.clear();
    g.fillStyle(0xf2c39b, 1); g.fillCircle(34, 38, 23); // face
    g.fillStyle(0xe6ad84, 1); g.fillCircle(20, 46, 7); // cheek shade
    g.fillStyle(0xf28c7a, 0.5); g.fillCircle(46, 48, 5); // blush
    g.fillStyle(0xffb21c, 1); g.slice(34, 36, 27, Math.PI * 0.95, Math.PI * 2.05, false); g.fillPath(); // helmet
    g.fillStyle(0xffd35a, 1); g.slice(30, 30, 18, Math.PI * 1.15, Math.PI * 1.55, false); g.fillPath(); // helmet shine
    g.fillStyle(0xd8342c, 1); g.fillRect(7, 31, 54, 6); // helmet band
    g.fillStyle(0xffffff, 1); g.fillCircle(16, 26, 4); // sticker
    g.fillStyle(0xf2c39b, 1); g.fillCircle(12, 40, 5); // ear
    face(g);
    g.generateTexture(key, 68, 66);
  };
  const goggles = (gg: Phaser.GameObjects.Graphics, eyes: 'open' | 'wide' | 'x' | 'happy' | 'squint') => {
    gg.fillStyle(0x23242a, 1); gg.fillRoundedRect(32, 33, 30, 13, 6);
    gg.fillStyle(0xcfefff, 1); gg.fillRoundedRect(35, 35, 11, 9, 4); gg.fillRoundedRect(48, 35, 11, 9, 4);
    gg.fillStyle(0x1d2a3a, 1);
    if (eyes === 'open') { gg.fillCircle(42, 40, 2.4); gg.fillCircle(55, 40, 2.4); }
    if (eyes === 'wide') { gg.fillCircle(41, 39, 3.4); gg.fillCircle(54, 39, 3.4); gg.fillStyle(0xffffff, 1); gg.fillCircle(42, 38, 1.2); gg.fillCircle(55, 38, 1.2); }
    if (eyes === 'squint') { gg.fillRect(37, 39, 8, 2.5); gg.fillRect(50, 39, 8, 2.5); }
    if (eyes === 'happy') { gg.lineStyle(2.2, 0x1d2a3a, 1); gg.beginPath(); gg.arc(41, 42, 3, Math.PI * 1.1, Math.PI * 1.9); gg.strokePath(); gg.beginPath(); gg.arc(54, 42, 3, Math.PI * 1.1, Math.PI * 1.9); gg.strokePath(); }
    if (eyes === 'x') { gg.lineStyle(2, 0x1d2a3a, 1); gg.lineBetween(38, 37, 44, 43); gg.lineBetween(44, 37, 38, 43); gg.lineBetween(51, 37, 57, 43); gg.lineBetween(57, 37, 51, 43); }
    gg.fillStyle(0xffffff, 0.7); gg.fillRect(37, 36, 3, 2);
  };
  head('head-calm', (gg) => { goggles(gg, 'open'); gg.fillStyle(0x7a3b20, 1); gg.fillRoundedRect(42, 52, 12, 4, 2); });
  head('head-grit', (gg) => { goggles(gg, 'squint'); gg.fillStyle(0x7a3b20, 1); gg.fillRoundedRect(39, 50, 18, 8, 3); gg.fillStyle(0xffffff, 1); gg.fillRect(41, 52, 14, 4); gg.lineStyle(1, 0x7a3b20, 1); gg.lineBetween(45, 52, 45, 56); gg.lineBetween(50, 52, 50, 56); });
  head('head-wow', (gg) => { goggles(gg, 'wide'); gg.fillStyle(0x7a3b20, 1); gg.fillEllipse(48, 54, 9, 11); gg.fillStyle(0xd9566b, 1); gg.fillEllipse(48, 57, 5, 4); });
  head('head-happy', (gg) => { goggles(gg, 'happy'); gg.fillStyle(0x7a3b20, 1); gg.slice(48, 50, 8, 0, Math.PI, false); gg.fillPath(); gg.fillStyle(0xffffff, 1); gg.fillRect(42, 50, 12, 2); });
  head('head-dizzy', (gg) => { goggles(gg, 'x'); gg.lineStyle(2.5, 0x7a3b20, 1); gg.beginPath(); gg.moveTo(40, 55); gg.lineTo(44, 52); gg.lineTo(48, 55); gg.lineTo(52, 52); gg.lineTo(56, 55); gg.strokePath(); });

  // dizzy star
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0xffe14d, 1);
  const star: Phaser.Types.Math.Vector2Like[] = [];
  for (let i = 0; i < 10; i++) { const r0 = i % 2 ? 5 : 12; const a0 = -Math.PI / 2 + (i * Math.PI) / 5; star.push({ x: 12 + Math.cos(a0) * r0, y: 12 + Math.sin(a0) * r0 }); }
  g.fillPoints(star, true);
  g.generateTexture('star', (24) * HQ, (24) * HQ);

  // ---------- Coins ----------
  // Canvas 2D so the faces get real gradients: a bevelled rim, a domed face, an embossed star and a specular glint.
  const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
  const coin = (key: string, outer: number, inner: number, shine: number) => {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const S = 64 * HQ, t = scene.textures.createCanvas(key, S, S)!, c = t.getContext();
    c.scale(HQ, HQ);
    const rim = c.createLinearGradient(6, 4, 58, 60);
    rim.addColorStop(0, hex(shine)); rim.addColorStop(0.35, hex(inner)); rim.addColorStop(1, hex(outer));
    c.fillStyle = rim; c.beginPath(); c.arc(32, 32, 30, 0, Math.PI * 2); c.fill();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(0,0,0,0.28)'; c.stroke();
    const face = c.createRadialGradient(25, 22, 2, 32, 32, 24);
    face.addColorStop(0, hex(shine)); face.addColorStop(0.45, hex(inner)); face.addColorStop(1, hex(outer));
    c.fillStyle = face; c.beginPath(); c.arc(32, 32, 23, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.18)'; c.stroke();
    // embossed star: dark offset below, light face on top
    const starPath = (ox: number, oy: number) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 13, a = -Math.PI / 2 + (i * Math.PI) / 5; c.lineTo(32 + ox + Math.cos(a) * r, 33 + oy + Math.sin(a) * r); }
      c.closePath();
    };
    c.fillStyle = 'rgba(0,0,0,0.22)'; starPath(0.8, 1.2); c.fill();
    c.fillStyle = hex(outer); starPath(0, 0); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; starPath(-0.6, -0.8); c.globalCompositeOperation = 'source-atop'; c.fill(); c.globalCompositeOperation = 'source-over';
    // glint
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(22, 17, 7, 3.6, -0.6, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath(); c.arc(44, 44, 1.6, 0, Math.PI * 2); c.fill();
    t.refresh();
  };
  coin('coin-bronze', 0xa0582a, 0xd98a4b, 0xffd1a8);
  coin('coin-silver', 0x8e98a6, 0xd6dde6, 0xffffff);
  coin('coin-gold', 0xc98a0a, 0xffd23a, 0xfff6c2);

  // ---------- Gem ----------
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x7a2fd6, 1);
  g.fillPoints([{ x: 32, y: 60 }, { x: 4, y: 24 }, { x: 16, y: 6 }, { x: 48, y: 6 }, { x: 60, y: 24 }], true);
  g.fillStyle(0xb46bff, 1);
  g.fillPoints([{ x: 32, y: 60 }, { x: 18, y: 24 }, { x: 46, y: 24 }], true);
  g.fillStyle(0xe2c4ff, 1);
  g.fillPoints([{ x: 16, y: 6 }, { x: 26, y: 24 }, { x: 4, y: 24 }], true);
  g.fillStyle(0xffffff, 0.85); g.fillTriangle(30, 10, 40, 10, 34, 20);
  g.generateTexture('gem', (64) * HQ, (64) * HQ);

  // ---------- Fuel can ----------
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0xb51f1a, 1); g.fillRoundedRect(8, 14, 52, 62, 9);
  g.fillStyle(0xe2362e, 1); g.fillRoundedRect(12, 18, 44, 54, 7);
  g.fillStyle(0x2a2a30, 1); g.fillRoundedRect(36, 4, 18, 14, 4); // spout
  g.fillStyle(0xb51f1a, 1); g.fillRoundedRect(14, 6, 18, 10, 4); // handle
  g.fillStyle(0xffffff, 1);
  g.fillRect(24, 30, 6, 30); g.fillRect(24, 30, 20, 6); g.fillRect(24, 42, 15, 6); // "F"
  g.generateTexture('fuel', (68) * HQ, (80) * HQ);

  // ---------- Particles ----------
  g.clear(); g.fillStyle(0xffffff, 1); g.fillCircle(16, 16, 16); g.generateTexture('puff', 32, 32);
  g.clear(); g.fillStyle(0xffffff, 1); g.fillCircle(8, 8, 8); g.generateTexture('dot', 16, 16);
  g.clear();
  g.fillStyle(0xffffff, 1);
  g.fillPoints([{ x: 12, y: 0 }, { x: 15, y: 9 }, { x: 24, y: 12 }, { x: 15, y: 15 }, { x: 12, y: 24 }, { x: 9, y: 15 }, { x: 0, y: 12 }, { x: 9, y: 9 }], true);
  g.generateTexture('sparkle', 24, 24);

  // ---------- Decorations ----------
  // round tree
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x6b4423, 1); g.fillRoundedRect(52, 90, 16, 70, 5);
  g.fillStyle(0x2f7d32, 1); g.fillCircle(60, 70, 46); g.fillCircle(30, 92, 30); g.fillCircle(90, 92, 30);
  g.fillStyle(0x45a046, 1); g.fillCircle(52, 58, 30); g.fillCircle(80, 78, 22);
  g.fillStyle(0x6cc35b, 0.7); g.fillCircle(46, 50, 14);
  g.generateTexture('tree', (120) * HQ, (160) * HQ);
  // pine tree
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x5a3a1e, 1); g.fillRect(34, 130, 12, 30);
  g.fillStyle(0x1f6b3a, 1);
  g.fillTriangle(40, 0, 6, 70, 74, 70);
  g.fillTriangle(40, 34, 0, 112, 80, 112);
  g.fillTriangle(40, 70, -4, 140, 84, 140);
  g.fillStyle(0x2f8a4c, 1); g.fillTriangle(40, 6, 22, 60, 44, 60);
  g.generateTexture('pine', (80) * HQ, (160) * HQ);
  // bush
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x3d8f2f, 1); g.fillCircle(20, 30, 18); g.fillCircle(42, 24, 22); g.fillCircle(64, 32, 16);
  g.fillStyle(0x5fb446, 1); g.fillCircle(38, 18, 10);
  g.generateTexture('bush', (84) * HQ, (50) * HQ);
  // rock
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x7d7f86, 1); g.fillPoints([{ x: 4, y: 36 }, { x: 10, y: 14 }, { x: 28, y: 4 }, { x: 48, y: 10 }, { x: 56, y: 36 }], true);
  g.fillStyle(0xa3a6ad, 1); g.fillPoints([{ x: 12, y: 18 }, { x: 28, y: 8 }, { x: 40, y: 14 }, { x: 24, y: 22 }], true);
  g.generateTexture('rock', (60) * HQ, (40) * HQ);
  // flowers
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.lineStyle(3, 0x3f8f2a, 1); g.lineBetween(10, 30, 10, 12); g.lineBetween(26, 30, 26, 8);
  g.fillStyle(0xffe14d, 1); g.fillCircle(10, 10, 6);
  g.fillStyle(0xff5f8a, 1); g.fillCircle(26, 6, 6);
  g.fillStyle(0xffffff, 1); g.fillCircle(10, 10, 2); g.fillCircle(26, 6, 2);
  g.generateTexture('flowers', (36) * HQ, (32) * HQ);
  // distance sign post
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x7a4e2a, 1); g.fillRect(36, 30, 8, 70);
  g.fillStyle(0xf4e2b8, 1); g.fillRoundedRect(0, 0, 80, 36, 6);
  g.lineStyle(4, 0x7a4e2a, 1); g.strokeRoundedRect(0, 0, 80, 36, 6);
  g.generateTexture('sign', (80) * HQ, (100) * HQ);

  // skid mark decal
  g.clear(); g.fillStyle(0x2a1a10, 1); g.fillRoundedRect(0, 0, 28, 7, 3); g.generateTexture('skid', 28, 7);
  // grass tuft
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x3f8f2a, 1);
  g.fillTriangle(0, 22, 6, 0, 10, 22); g.fillTriangle(8, 22, 16, 2, 20, 22); g.fillTriangle(16, 22, 26, 6, 26, 22);
  g.fillStyle(0x6cc35b, 1); g.fillTriangle(5, 22, 11, 4, 13, 22);
  g.generateTexture('tuft', (28) * HQ, (22) * HQ);
  // bird (two frames: wings up / wings down)
  // drawn at 2x (shown at half scale) with curved wings so they stay crisp on high-DPI screens
  for (const [key, tip, mid] of [['bird-up', 3, 17], ['bird-down', 17, 8]] as const) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const t = scene.textures.createCanvas(key, 36, 24)!, c = t.getContext();
    c.strokeStyle = '#2b3440'; c.lineWidth = 4.5; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(3, tip); c.quadraticCurveTo(10, mid - 4, 18, mid); c.quadraticCurveTo(26, mid - 4, 33, tip); c.stroke();
    t.refresh();
  }
  // sun with a smooth radial glow (Canvas 2D gradient, no banding rings)
  if (scene.textures.exists('sun')) scene.textures.remove('sun');
  {
    const S = 256 * HQ, t = scene.textures.createCanvas('sun', S, S)!, c = t.getContext();
    c.scale(HQ, HQ);
    const glow = c.createRadialGradient(128, 128, 40, 128, 128, 128);
    glow.addColorStop(0, 'rgba(255,246,200,0.75)'); glow.addColorStop(0.25, 'rgba(255,240,190,0.32)');
    glow.addColorStop(0.6, 'rgba(255,236,180,0.1)'); glow.addColorStop(1, 'rgba(255,236,180,0)');
    c.fillStyle = glow; c.fillRect(0, 0, 256, 256);
    const disc = c.createRadialGradient(116, 116, 4, 128, 128, 46);
    disc.addColorStop(0, '#ffffff'); disc.addColorStop(0.45, '#fffbe0'); disc.addColorStop(1, '#ffe98a');
    c.fillStyle = disc; c.beginPath(); c.arc(128, 128, 46, 0, Math.PI * 2); c.fill();
    t.refresh();
  }
  // speed line
  g.clear(); g.fillStyle(0xffffff, 1); g.fillRoundedRect(0, 0, 90, 4, 2); g.generateTexture('speedline', 90, 4);
  // ring flash for gems
  g.clear(); g.lineStyle(6, 0xffffff, 1); g.strokeCircle(40, 40, 34); g.generateTexture('ring', 80, 80);

  // ---------- World decorations ----------
  // cactus
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x3f8a3a, 1); g.fillRoundedRect(44, 20, 30, 140, 15);
  g.fillRoundedRect(10, 60, 20, 50, 10); g.fillRoundedRect(10, 96, 40, 18, 9);
  g.fillRoundedRect(88, 40, 20, 54, 10); g.fillRoundedRect(68, 80, 40, 18, 9);
  g.fillStyle(0x5fae4f, 1); g.fillRoundedRect(50, 24, 8, 130, 4);
  g.fillStyle(0xff6fa8, 1); g.fillCircle(59, 20, 7);
  g.generateTexture('cactus', (120) * HQ, (160) * HQ);
  // desert scrub
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.lineStyle(3, 0x8a6a3a, 1);
  for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; g.lineBetween(42, 48, 42 + Math.cos(a) * 38, 48 + Math.sin(a) * 34); }
  g.fillStyle(0x9aa055, 1); for (let i = 0; i < 9; i++) { const a = Math.PI + (i / 8) * Math.PI; g.fillCircle(42 + Math.cos(a) * 36, 48 + Math.sin(a) * 32, 5); }
  g.generateTexture('desert-bush', (84) * HQ, (50) * HQ);
  // bones
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0xf3ead6, 1); g.fillRoundedRect(10, 22, 50, 7, 3); g.fillCircle(10, 21, 5); g.fillCircle(10, 30, 5); g.fillCircle(60, 21, 5); g.fillCircle(60, 30, 5);
  g.fillCircle(78, 20, 12); g.fillStyle(0x6b5a40, 1); g.fillCircle(74, 18, 3); g.fillCircle(83, 18, 3);
  g.generateTexture('bones', (92) * HQ, (34) * HQ);
  // snowy pine
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x5a3a1e, 1); g.fillRect(34, 130, 12, 30);
  g.fillStyle(0x24634a, 1); g.fillTriangle(40, 0, 6, 70, 74, 70); g.fillTriangle(40, 34, 0, 112, 80, 112); g.fillTriangle(40, 70, -4, 140, 84, 140);
  g.fillStyle(0xffffff, 1); g.fillTriangle(40, 0, 24, 30, 56, 30); g.fillTriangle(40, 38, 16, 76, 64, 76); g.fillTriangle(40, 74, 10, 112, 70, 112);
  g.fillStyle(0xe6f0fa, 1); g.fillEllipse(40, 142, 80, 10);
  g.generateTexture('snow-pine', (80) * HQ, (160) * HQ);
  // snowman
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0xffffff, 1); g.fillCircle(40, 96, 30); g.fillCircle(40, 50, 22);
  g.fillStyle(0xdde8f3, 1); g.fillCircle(48, 104, 16);
  g.fillStyle(0x23242a, 1); g.fillCircle(33, 46, 3); g.fillCircle(47, 46, 3); g.fillRect(24, 18, 32, 10); g.fillRect(30, 0, 20, 20);
  g.fillStyle(0xf07a1a, 1); g.fillTriangle(40, 52, 40, 58, 58, 55);
  g.fillStyle(0xd8342c, 1); g.fillRect(20, 68, 40, 8);
  g.generateTexture('snowman', (80) * HQ, (126) * HQ);
  // icy rock
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x8fa6bd, 1); g.fillPoints([{ x: 4, y: 40 }, { x: 12, y: 14 }, { x: 30, y: 4 }, { x: 52, y: 12 }, { x: 60, y: 40 }], true);
  g.fillStyle(0xffffff, 1); g.fillPoints([{ x: 12, y: 16 }, { x: 30, y: 4 }, { x: 52, y: 12 }, { x: 40, y: 18 }, { x: 22, y: 20 }], true);
  g.generateTexture('ice-rock', (64) * HQ, (44) * HQ);
  // snowy bush
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x2f6f50, 1); g.fillCircle(20, 30, 18); g.fillCircle(42, 24, 22); g.fillCircle(64, 32, 16);
  g.fillStyle(0xffffff, 1); g.fillEllipse(24, 16, 26, 10); g.fillEllipse(44, 8, 30, 10); g.fillEllipse(64, 20, 22, 8);
  g.generateTexture('snow-bush', (84) * HQ, (50) * HQ);
  // moon rock
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x6c6f7a, 1); g.fillPoints([{ x: 2, y: 40 }, { x: 8, y: 18 }, { x: 24, y: 6 }, { x: 46, y: 8 }, { x: 62, y: 26 }, { x: 64, y: 40 }], true);
  g.fillStyle(0x8d909b, 1); g.fillPoints([{ x: 10, y: 20 }, { x: 24, y: 8 }, { x: 44, y: 10 }, { x: 30, y: 22 }], true);
  g.fillStyle(0x4e515b, 1); g.fillCircle(42, 28, 5); g.fillCircle(20, 32, 3);
  g.generateTexture('moon-rock', (66) * HQ, (42) * HQ);
  // flag
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0xd9dbe2, 1); g.fillRect(6, 0, 5, 150);
  g.fillStyle(0xffffff, 1); g.fillRect(11, 6, 70, 44);
  g.fillStyle(0xd8342c, 1); for (let i = 0; i < 4; i++) g.fillRect(11, 6 + i * 12, 70, 6);
  g.fillStyle(0x2f6fd6, 1); g.fillRect(11, 6, 28, 24);
  g.generateTexture('flag', (84) * HQ, (150) * HQ);
  // antenna / lander leg
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.lineStyle(4, 0xb7b9c2, 1); g.lineBetween(40, 150, 40, 40); g.lineBetween(40, 150, 14, 150); g.lineBetween(40, 150, 66, 150);
  g.fillStyle(0xd9dbe2, 1); g.slice(40, 40, 32, Math.PI * 0.85, Math.PI * 2.15, false); g.fillPath();
  g.fillStyle(0xff3b1f, 1); g.fillCircle(40, 18, 5);
  g.generateTexture('antenna', (80) * HQ, (152) * HQ);
  // sky bodies
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x2f6fd6, 1); g.fillCircle(64, 64, 56);
  g.fillStyle(0x4caf3a, 1); g.fillEllipse(44, 50, 40, 26); g.fillEllipse(84, 86, 34, 22); g.fillEllipse(78, 38, 18, 12);
  g.fillStyle(0xffffff, 0.8); g.fillEllipse(60, 24, 50, 10); g.fillEllipse(48, 100, 40, 8);
  g.fillStyle(0x000000, 0.35); g.slice(64, 64, 56, -Math.PI / 2, Math.PI / 2, false); g.fillPath();
  g.generateTexture('earth', (128) * HQ, (128) * HQ);
  g.clear(); g.fillStyle(0xffffff, 1); g.fillCircle(3, 3, 3); g.generateTexture('flake', 6, 6);

  // soft ground shadow (Canvas 2D radial gradient, squashed into an ellipse when used)
  if (!scene.textures.exists('shadow')) {
    const t = scene.textures.createCanvas('shadow', 128, 128)!;
    const c = t.getContext();
    const gr = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
    t.refresh();
  }

  // ---------- Background layers (tileable horizontally) ----------
  g.destroy();
}

/** Draws one tileable silhouette strip of hills for parallax. */
export function buildHillStrip(scene: Phaser.Scene, key: string, color: number, width: number, height: number, seed: number, roughness: number): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.scaleCanvas(HQ, HQ);
  g.fillStyle(color, 1);
  const pts: Phaser.Types.Math.Vector2Like[] = [{ x: 0, y: height }];
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // sum of whole-period sines → seamless when tiled
    const y = height * 0.45
      + Math.sin(t * Math.PI * 2 * 2 + seed) * height * 0.16
      + Math.sin(t * Math.PI * 2 * 5 + seed * 2) * height * 0.07 * roughness
      + Math.sin(t * Math.PI * 2 * 11 + seed * 3) * height * 0.025 * roughness
      + Math.sin(t * Math.PI * 2 * 23 + seed * 5) * height * 0.008 * roughness;
    pts.push({ x: t * width, y });
  }
  pts.push({ x: width, y: height });
  g.fillPoints(pts, true);
  // 4 transparent rows below the strip: the tile sprite only shows rows 0..height, and when the
  // GPU's bilinear filter wraps the top edge it now picks up transparent texels, not a seam line
  g.generateTexture(key, width * HQ, (height + 4) * HQ);
  g.destroy();
  // depth: sunlit crests, darker valleys, and soft horizontal light bands (Canvas 2D)
  const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  const ctx = tex.getContext();
  const W = width * HQ, H = height * HQ;
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  const v = ctx.createLinearGradient(0, H * 0.2, 0, H);
  v.addColorStop(0, 'rgba(255,255,255,0.22)'); v.addColorStop(0.35, 'rgba(255,255,255,0.04)'); v.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 6; i++) {
    const x = ((i * 0.173 + seed * 0.07) % 1) * W, r = W * (0.08 + (i % 3) * 0.03);
    const b = ctx.createRadialGradient(x, H * 0.55, 0, x, H * 0.55, r);
    b.addColorStop(0, 'rgba(255,255,255,0.07)'); b.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = b; ctx.fillRect(x - r, 0, r * 2, H);
  }
  ctx.restore();
  tex.refresh();
}

export function buildCloud(scene: Phaser.Scene): void {
  // Drawn at 3x so clouds stay soft-edged when scaled up on large or high-DPI screens.
  // Canvas 2D: puffy lobes, a sunlit top and a cool shaded underside.
  const k = 3, W = 180 * k, H = 90 * k;
  if (scene.textures.exists('cloud')) scene.textures.remove('cloud');
  const t = scene.textures.createCanvas('cloud', W, H)!, c = t.getContext();
  c.scale(k, k);
  c.fillStyle = '#ffffff';
  const blob = (x: number, y: number, r: number) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
  blob(50, 52, 28); blob(88, 40, 36); blob(128, 50, 28); blob(68, 34, 22); blob(150, 62, 18); blob(28, 64, 16);
  c.beginPath(); c.roundRect(24, 50, 136, 30, 15); c.fill();
  c.globalCompositeOperation = 'source-atop';
  const v = c.createLinearGradient(0, 6, 0, 82);
  v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(0.55, 'rgba(255,255,255,0)');
  v.addColorStop(0.8, 'rgba(176,196,222,0.35)'); v.addColorStop(1, 'rgba(140,165,200,0.55)');
  c.fillStyle = v; c.fillRect(0, 0, 180, 90);
  const hl = c.createRadialGradient(80, 22, 2, 80, 22, 50);
  hl.addColorStop(0, 'rgba(255,252,240,0.9)'); hl.addColorStop(1, 'rgba(255,252,240,0)');
  c.fillStyle = hl; c.fillRect(0, 0, 180, 90);
  c.globalCompositeOperation = 'source-over';
  t.refresh();
}
