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
  // Canvas 2D so the faces get real gradients: a bevelled rim, a domed face, an embossed twin peaks and a specular glint.
  const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
  const coin = (key: string, outer: number, inner: number, shine: number) => {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const S = 64 * HQ, t = scene.textures.createCanvas(key, S, S)!, c = t.getContext();
    c.scale(HQ, HQ);
    const rim = c.createLinearGradient(6, 4, 58, 60);
    rim.addColorStop(0, hex(shine)); rim.addColorStop(0.35, hex(inner)); rim.addColorStop(1, hex(outer));
    c.fillStyle = rim; c.beginPath();
    for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 2, r = 28 + 2.4 * Math.cos(a * 10); c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); }
    c.closePath(); c.fill();
    c.lineWidth = 1.5; c.strokeStyle = 'rgba(0,0,0,0.28)'; c.stroke();
    const face = c.createRadialGradient(25, 22, 2, 32, 32, 24);
    face.addColorStop(0, hex(shine)); face.addColorStop(0.45, hex(inner)); face.addColorStop(1, hex(outer));
    c.fillStyle = face; c.beginPath(); c.arc(32, 32, 23, 0, Math.PI * 2); c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(0,0,0,0.18)'; c.stroke();
    // embossed twin peaks: dark offset below, light face on top
    const starPath = (ox: number, oy: number) => {
      c.beginPath();
      for (const [x, y] of [[-14, 9], [-5, -7], [0, 0], [5, -11], [14, 9]]) c.lineTo(32 + ox + x, 32 + oy + y);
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

  // ---------- Gem: a square-cut emerald ----------
  g.clear(); g.scaleCanvas(HQ, HQ);
  const oct = (d: number) => [[18, 4], [46, 4], [60, 18], [60, 46], [46, 60], [18, 60], [4, 46], [4, 18]].map(([x, y]) => ({ x: 32 + (x - 32) * d, y: 32 + (y - 32) * d }));
  g.fillStyle(0x0a3f44, 1); g.fillPoints(oct(1.06), true);
  g.fillStyle(0x12866f, 1); g.fillPoints(oct(0.96), true);
  g.fillStyle(0x2fc79a, 1); g.fillPoints([oct(0.96)[7], oct(0.96)[0], oct(0.96)[1], oct(0.55)[1], oct(0.55)[0], oct(0.55)[7]], true);
  g.fillStyle(0x5fe3bb, 1); g.fillPoints(oct(0.55), true);
  g.fillStyle(0xffffff, 0.85); g.fillTriangle(20, 24, 32, 18, 24, 34);
  g.generateTexture('gem', 64 * HQ, 64 * HQ);

  // ---------- Road hazards and their warning signs ----------
  g.clear(); g.scaleCanvas(HQ, HQ);
  const stone = (pts: number[][], base: number, lit: number) => { g.fillStyle(0x2a1a14, 1); g.fillPoints(pts.map(([x, y]) => ({ x: x + (x < 42 ? -2 : 2), y: y - 2 })), true); g.fillStyle(base, 1); g.fillPoints(pts.map(([x, y]) => ({ x, y })), true); g.fillStyle(lit, 1); g.fillPoints(pts.slice(0, 3).map(([x, y]) => ({ x, y })), true); };
  stone([[6, 44], [12, 28], [26, 24], [36, 32], [38, 44]], 0x9c8877, 0xc7b39f);
  stone([[48, 44], [50, 30], [62, 26], [76, 34], [80, 44]], 0x8a7768, 0xb7a390);
  stone([[24, 44], [28, 18], [44, 8], [58, 18], [62, 44]], 0xb09a86, 0xdcc9b4);
  g.generateTexture('rockfall', 86 * HQ, 46 * HQ);
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x15100f, 1); g.fillPoints([[0, 2], [10, 0], [66, 0], [76, 2], [66, 13], [48, 18], [26, 17], [9, 12]].map(([x, y]) => ({ x, y })), true);
  g.fillStyle(0x4d8f9c, 1); g.fillPoints([[14, 7], [62, 7], [50, 14], [26, 14]].map(([x, y]) => ({ x, y })), true);
  g.fillStyle(0xbfe6e6, 1); g.fillRect(24, 8, 18, 2);
  g.generateTexture('pothole', 76 * HQ, 20 * HQ);
  for (const kind of ['rock', 'pothole'] as const) {
    g.clear(); g.scaleCanvas(HQ, HQ);
    g.fillStyle(0x2a1a14, 1); g.fillRect(36, 60, 8, 72);
    for (let i = 0; i < 4; i++) { g.fillStyle(i % 2 ? 0x2a1a14 : 0xfff6e0, 1); g.fillRect(37.5, 66 + i * 16, 5, 16); }
    const tri = (d: number, c: number) => { g.fillStyle(c, 1); g.fillTriangle(40, 2 + d * 2, 2 + d * 1.75, 68 - d, 78 - d * 1.75, 68 - d); };
    tri(0, 0x2a1a14); tri(2, 0xd8412f); tri(8, 0xfff6e0);
    g.fillStyle(0x2a1a14, 1);
    if (kind === 'rock') { g.fillPoints([[26, 60], [54, 34], [54, 60]].map(([x, y]) => ({ x, y })), true); g.fillCircle(35, 40, 4); g.fillCircle(29, 49, 3.4); g.fillCircle(42, 33, 2.8); }
    else { g.fillRect(24, 54, 32, 5); g.fillCircle(33, 54, 7); g.fillCircle(47, 54, 7); }
    g.generateTexture(`warn-${kind}`, 80 * HQ, 134 * HQ);
  }

  // ---------- Particles ----------
  g.clear(); g.fillStyle(0xffffff, 1); g.fillCircle(16, 16, 16); g.generateTexture('puff', 32, 32);
  // soft, lumpy smoke: overlapping fading blobs
  if (!scene.textures.exists('smoke')) {
    const t = scene.textures.createCanvas('smoke', 96, 96)!, c = t.getContext();
    for (const [x, y, r] of [[48, 50, 40], [30, 42, 24], [64, 38, 26], [58, 64, 24], [34, 62, 22]]) {
      const f = c.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, 'rgba(255,255,255,0.55)'); f.addColorStop(0.55, 'rgba(255,255,255,0.26)'); f.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = f; c.fillRect(0, 0, 96, 96);
    }
    t.refresh();
  }
  g.clear(); g.fillStyle(0xffffff, 1); g.fillCircle(8, 8, 8); g.generateTexture('dot', 16, 16);
  g.clear();
  g.fillStyle(0xffffff, 1);
  g.fillPoints([{ x: 12, y: 0 }, { x: 15, y: 9 }, { x: 24, y: 12 }, { x: 15, y: 15 }, { x: 12, y: 24 }, { x: 9, y: 15 }, { x: 0, y: 12 }, { x: 9, y: 9 }], true);
  g.generateTexture('sparkle', 24, 24);

  // ---------- Decorations ----------
  // silver oak: tall trunk, stacked flat canopies
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x4a2c20, 1); g.fillRect(56, 40, 8, 120);
  for (const [x, y, w, h] of [[60, 104, 78, 26], [52, 80, 88, 28], [66, 54, 74, 28], [58, 30, 50, 26]]) { g.fillStyle(0x174f45, 1); g.fillEllipse(x, y + 4, w, h); g.fillStyle(0x2f8064, 1); g.fillEllipse(x + 4, y - 1, w * 0.86, h * 0.68); }
  g.generateTexture('tree', 120 * HQ, 160 * HQ);
  // areca palm
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x8a6a4e, 1); g.fillRect(37, 42, 6, 118); g.fillStyle(0x5e4433, 1); for (let i = 0; i < 9; i++) g.fillRect(37, 52 + i * 12, 6, 2);
  for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI, ex = 40 + Math.cos(a) * 38, ey = 40 + Math.sin(a) * 24 + 14; g.fillStyle(i % 2 ? 0x2f8064 : 0x174f45, 1); g.fillTriangle(38, 36, 42, 44, ex, ey); g.fillTriangle(40, 38, (40 + ex) / 2, Math.min(ey, 40) - 12, ex, ey); }
  g.fillStyle(0xf6a51c, 1); g.fillCircle(36, 48, 4); g.fillCircle(44, 49, 4);
  g.generateTexture('pine', 80 * HQ, 160 * HQ);
  // clipped tea bushes in rows
  g.clear(); g.scaleCanvas(HQ, HQ);
  for (const [x, y, w] of [[2, 12, 40], [40, 8, 42], [18, 24, 48]]) { g.fillStyle(0x174f45, 1); g.fillRoundedRect(x, y, w, 26, 10); g.fillStyle(0x3f9a6b, 1); g.fillRoundedRect(x + 2, y, w - 4, 10, 5); }
  g.generateTexture('bush', 84 * HQ, 50 * HQ);
  // rock: faceted
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x6d5a4e, 1); g.fillPoints([{ x: 2, y: 40 }, { x: 12, y: 12 }, { x: 30, y: 2 }, { x: 50, y: 14 }, { x: 58, y: 40 }], true);
  g.fillStyle(0xa89380, 1); g.fillPoints([{ x: 2, y: 40 }, { x: 12, y: 12 }, { x: 30, y: 2 }, { x: 24, y: 40 }], true);
  g.generateTexture('rock', 60 * HQ, 40 * HQ);
  // marigolds
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.lineStyle(3, 0x174f45, 1); g.lineBetween(8, 32, 8, 14); g.lineBetween(19, 32, 19, 8); g.lineBetween(29, 32, 29, 15);
  for (const [x, y, c] of [[8, 12, 0xf6a51c], [19, 7, 0xe8622a], [29, 13, 0xf6a51c]]) { g.fillStyle(c, 1); for (let i = 0; i < 7; i++) g.fillCircle(x + Math.cos(i * 0.9) * 4, y + Math.sin(i * 0.9) * 4, 2.8); g.fillStyle(0xffd772, 1); g.fillCircle(x, y, 2.4); }
  g.generateTexture('flowers', 36 * HQ, 32 * HQ);
  // milestone: white stone with a painted yellow cap
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x2a1a14, 1); g.fillRoundedRect(0, 0, 56, 74, { tl: 26, tr: 26, bl: 2, br: 2 });
  g.fillStyle(0xfff6e0, 1); g.fillRoundedRect(3, 3, 50, 71, { tl: 23, tr: 23, bl: 0, br: 0 });
  g.fillStyle(0xf6b81c, 1); g.fillRoundedRect(3, 3, 50, 22, { tl: 23, tr: 23, bl: 0, br: 0 });
  g.fillStyle(0x000000, 0.12); g.fillRect(45, 25, 8, 49);
  g.generateTexture('milestone', 56 * HQ, 74 * HQ);
  // painted safety board on two posts
  g.clear(); g.scaleCanvas(HQ, HQ);
  g.fillStyle(0x2a1a14, 1); g.fillRect(24, 60, 8, 84); g.fillRect(128, 60, 8, 84); g.fillRoundedRect(0, 0, 160, 66, 6);
  g.fillStyle(0xf6b81c, 1); g.fillRoundedRect(3, 3, 154, 60, 4);
  g.lineStyle(2, 0x2a1a14, 1); g.strokeRoundedRect(8, 8, 144, 50, 3);
  g.generateTexture('slogan', 160 * HQ, 144 * HQ);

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
  // poster sun: a flat disc with rings
  if (scene.textures.exists('sun')) scene.textures.remove('sun');
  {
    const S = 256 * HQ, t = scene.textures.createCanvas('sun', S, S)!, c = t.getContext();
    c.scale(HQ, HQ);
    for (const [r, a] of [[124, 0.13], [98, 0.18], [74, 0.26]]) { c.fillStyle = `rgba(255,236,190,${a})`; c.beginPath(); c.arc(128, 128, r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#ffefc4'; c.beginPath(); c.arc(128, 128, 52, 0, Math.PI * 2); c.fill();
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
  // ---- decor for the newer worlds ----
  const deco = (key: string, w: number, h: number, draw: () => void) => { g.clear(); g.scaleCanvas(HQ, HQ); draw(); g.generateTexture(key, w * HQ, h * HQ); };
  const P = (...n: number[]) => { const o: { x: number; y: number }[] = []; for (let i = 0; i < n.length; i += 2) o.push({ x: n[i], y: n[i + 1] }); return o; };
  deco('coco', 130, 170, () => {
    g.lineStyle(9, 0x9a6a3e, 1); g.strokePoints(P(56, 170, 60, 120, 68, 78, 78, 44)); g.lineStyle(2, 0x6b4527, 1); for (let i = 0; i < 9; i++) g.lineBetween(54 + i * 2.6, 158 - i * 13, 64 + i * 2.6, 156 - i * 13);
    for (const [x, y, c] of [[8, 58, 0x1f7a4a], [22, 22, 0x2f9a5c], [70, 4, 0x3aa968], [118, 20, 0x2f9a5c], [126, 60, 0x1f7a4a]] as const) { g.fillStyle(c, 1); g.fillPoints(P(78, 40, (78 + x) / 2 - 2, (40 + y) / 2 - 15, x, y, (78 + x) / 2 + 4, (40 + y) / 2 + 3), true); }
    g.fillStyle(0x7a4a26, 1); g.fillCircle(72, 48, 6); g.fillCircle(84, 50, 6);
  });
  deco('hut', 120, 96, () => { g.fillStyle(0x8a5a34, 1); g.fillRect(18, 44, 6, 52); g.fillRect(96, 44, 6, 52); g.fillRect(18, 66, 84, 8); g.fillStyle(0xd9a65a, 1); g.fillPoints(P(4, 48, 60, 6, 116, 48), true); g.fillStyle(0xb8823e, 1); g.fillPoints(P(4, 48, 60, 36, 116, 48, 110, 54, 10, 54), true); g.fillStyle(0xd8412f, 1); g.fillCircle(46, 60, 6); g.fillStyle(0xf6b81c, 1); g.fillCircle(62, 60, 6); });
  deco('mushroom', 70, 66, () => { g.fillStyle(0xf3e3c6, 1); g.fillRoundedRect(28, 30, 14, 36, 5); g.fillStyle(0xc93a5a, 1); g.slice(35, 34, 30, Math.PI, 0, false); g.fillPath(); g.fillStyle(0xffe9ef, 1); g.fillCircle(24, 22, 5); g.fillCircle(40, 14, 6); g.fillCircle(54, 26, 4); });
  deco('hoodoo', 90, 170, () => { for (const [y, w, c] of [[140, 62, 0xb5502f], [112, 50, 0xd06c40], [84, 56, 0xb5502f], [56, 40, 0xe08a55], [22, 64, 0xc05a36]] as const) { g.fillStyle(c, 1); g.fillRoundedRect(45 - w / 2, y, w, 34, 9); g.fillStyle(0xffd0a0, 0.22); g.fillRoundedRect(45 - w / 2 + 5, y + 4, w * 0.3, 24, 6); } });
  deco('dead-tree', 130, 170, () => { g.lineStyle(11, 0x2b2030, 1); g.strokePoints(P(62, 170, 60, 110, 66, 70)); g.lineStyle(6, 0x2b2030, 1); g.strokePoints(P(61, 112, 34, 84, 26, 48)); g.strokePoints(P(64, 86, 96, 60, 108, 26)); g.strokePoints(P(66, 72, 60, 38, 68, 8)); g.lineStyle(3, 0x2b2030, 1); g.strokePoints(P(34, 84, 8, 72)); g.strokePoints(P(96, 60, 124, 56)); g.strokePoints(P(62, 40, 44, 18)); });
  deco('lantern', 54, 120, () => { g.fillStyle(0x1a1420, 1); g.fillRect(12, 0, 5, 120); g.fillRect(12, 4, 28, 4); g.fillStyle(0xffb43a, 0.22); g.fillCircle(38, 28, 16); g.fillStyle(0xffb43a, 1); g.fillRoundedRect(30, 18, 16, 20, 5); g.fillStyle(0xfff0b0, 1); g.fillCircle(38, 28, 4); g.fillStyle(0x1a1420, 1); g.fillRect(29, 14, 18, 5); g.fillRect(29, 37, 18, 4); });
  deco('lava-rock', 90, 64, () => { g.fillStyle(0x2a1e22, 1); g.fillPoints(P(2, 64, 12, 26, 34, 6, 58, 12, 82, 34, 88, 64), true); g.lineStyle(4, 0xff5a1f, 1); g.strokePoints(P(26, 14, 34, 32, 26, 46, 36, 64)); g.strokePoints(P(34, 32, 56, 38, 66, 60)); g.lineStyle(1.6, 0xffd06a, 1); g.strokePoints(P(26, 14, 34, 32, 26, 46, 36, 64)); });
  deco('crystal', 96, 110, () => { for (const [x, w, h, c, l] of [[14, 22, 60, 0x4a7fe0, 0x9fc8ff], [62, 24, 72, 0x9a5ae0, 0xd9b0ff], [34, 30, 104, 0x35c4e0, 0xb8f6ff]] as const) { g.fillStyle(c, 1); g.fillPoints(P(x, 110, x, 110 - h * 0.72, x + w / 2, 110 - h, x + w, 110 - h * 0.72, x + w, 110), true); g.fillStyle(l, 0.75); g.fillPoints(P(x, 110, x, 110 - h * 0.72, x + w / 2, 110 - h, x + w * 0.42, 110), true); } });
  deco('dome', 150, 84, () => { g.fillStyle(0xdfe6ee, 1); g.slice(75, 78, 62, Math.PI, 0, false); g.fillPath(); g.lineStyle(3, 0x8d99a8, 1); for (const r of [22, 44]) g.strokeEllipse(75, 78, r * 2, 122); g.fillStyle(0x2f6fd6, 0.8); g.fillRoundedRect(62, 52, 26, 26, 6); g.fillStyle(0x6b7684, 1); g.fillRect(6, 76, 138, 8); });
  deco('neon-post', 80, 170, () => { g.fillStyle(0x161937, 1); g.fillRect(36, 40, 8, 130); g.fillRoundedRect(8, 6, 64, 62, 8); g.lineStyle(9, 0xff3fb0, 0.25); g.strokeRoundedRect(12, 10, 56, 54, 7); g.lineStyle(3, 0xff8ad4, 1); g.strokeRoundedRect(12, 10, 56, 54, 7); g.lineStyle(9, 0x2de0ff, 0.25); g.strokePoints(P(26, 46, 40, 24, 54, 46)); g.lineStyle(3.5, 0x9af4ff, 1); g.strokePoints(P(26, 46, 40, 24, 54, 46)); });
  deco('prayer-flags', 150, 130, () => { g.fillStyle(0x5b4636, 1); g.fillRect(8, 0, 5, 130); g.fillRect(137, 14, 5, 116); g.lineStyle(2, 0x2a1a14, 1); const c = [0x2f6fd6, 0xffffff, 0xd8412f, 0x2f9a5c, 0xf6b81c]; let py = 6; for (let i = 0; i <= 9; i++) { const x = 12 + i * 14, y = 6 + i * 1.3 + Math.sin((i / 9) * Math.PI) * 26; if (i) g.lineBetween(x - 14, py, x, y); if (i && i < 9) { g.fillStyle(c[i % 5], 1); g.fillRect(x - 5, y, 11, 15); } py = y; } });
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
  const far = key === 'hills-far';
  const pts: Phaser.Types.Math.Vector2Like[] = [{ x: 0, y: height }];
  const steps = 512;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // far range: sharp peaks from whole-period triangle waves; near range: rounded tea slopes. Both tile seamlessly.
    const tri = (n: number, o: number) => 1 - Math.abs((((t * n + o) % 1) + 1) % 1 * 2 - 1);
    const y = far
      ? height * 0.92 - height * (0.5 * tri(3, seed * 0.31) + 0.22 * tri(7, seed * 0.57) * roughness + 0.09 * tri(17, seed * 0.13)) - height * 0.04
      : height * 0.45 + Math.sin(t * Math.PI * 2 * 2 + seed) * height * 0.18 + Math.sin(t * Math.PI * 2 * 5 + seed * 2) * height * 0.06 * roughness;
    pts.push({ x: t * width, y });
  }
  pts.push({ x: width, y: height });
  g.fillPoints(pts, true);
  // 4 transparent rows below the strip: the tile sprite only shows rows 0..height, and when the
  // GPU's bilinear filter wraps the top edge it now picks up transparent texels, not a seam line
  g.generateTexture(key, width * HQ, (height + 4) * HQ);
  g.destroy();
  // flat print shading: far peaks get a shadow side, near slopes get rows of terraces
  const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  const ctx = tex.getContext();
  const line = pts.slice(1, -1) as { x: number; y: number }[];
  ctx.save();
  ctx.scale(HQ, HQ);
  ctx.globalCompositeOperation = 'source-atop';
  if (far) {
    ctx.fillStyle = 'rgba(20,20,50,0.16)';
    // one filled shape per downhill run, so overlapping slices don't leave streaks
    for (let i = 0; i < line.length - 1; ) {
      if (line[i + 1].y <= line[i].y) { i++; continue; }
      let j = i; while (j < line.length - 1 && line[j + 1].y > line[j].y) j++;
      if (j - i > 4) { ctx.beginPath(); line.slice(i, j + 1).forEach((q) => ctx.lineTo(q.x, q.y - 1)); ctx.lineTo(line[j].x, height); ctx.lineTo(line[i].x - 30, height); ctx.fill(); }
      i = j;
    }
  } else {
    for (let r = 1; r < 9; r++) {
      ctx.strokeStyle = r % 2 ? 'rgba(255,240,200,0.13)' : 'rgba(10,25,40,0.16)'; ctx.lineWidth = 7;
      ctx.beginPath(); line.forEach((q, i) => { const y = q.y + r * 17 + Math.sin((q.x / width) * Math.PI * 2 * 3 + r) * 3; if (i) ctx.lineTo(q.x, y); else ctx.moveTo(q.x, y); }); ctx.stroke();
    }
  }
  ctx.restore();
  tex.refresh();
}

export function buildCloud(scene: Phaser.Scene): void {
  // Drawn at 3x so clouds stay soft-edged when scaled up on large or high-DPI screens.
  // Long flat strips of mist, like a screen print.
  const k = 3, W = 180 * k, H = 90 * k;
  if (scene.textures.exists('cloud')) scene.textures.remove('cloud');
  const t = scene.textures.createCanvas('cloud', W, H)!, c = t.getContext();
  c.scale(k, k);
  c.fillStyle = '#ffffff';
  for (const [x, y, w, h] of [[34, 22, 96, 14], [0, 40, 150, 14], [52, 58, 128, 14]]) { c.beginPath(); c.roundRect(x, y, w, h, 7); c.fill(); }
  c.fillRect(48, 34, 60, 8); c.fillRect(70, 52, 60, 8);
  t.refresh();
}
