import Phaser from 'phaser';
import { TEX_SCALE, HQ } from './textures';

export type Mood = 'calm' | 'grit' | 'wow' | 'happy' | 'dizzy';

export interface DriverPose {
  /** chassis centre, angle and local→world transform */
  at: (lx: number, ly: number) => { x: number; y: number };
  angle: number;
  throttle: boolean;
  brake: boolean;
  boosting: boolean;
  airTime: number;
  speed: number; // px/step
  uphill: boolean;
  crashed: boolean;
  /** head spring offset from the vehicle (reacts to acceleration) */
  headOff: { x: number; y: number };
}

/**
 * The driver is a small rig of sprites (torso, head, arm, steering wheel) animated in code:
 * lean with throttle/brake, breathing, idle glances, arms up in the air, squash on landing,
 * a facial expression per situation, dizzy stars on a crash and a cheer for a new record.
 */
export class Driver {
  private torso: Phaser.GameObjects.Image;
  private head: Phaser.GameObjects.Image;
  private arm: Phaser.GameObjects.Image;
  private wheel: Phaser.GameObjects.Image;
  private stars: Phaser.GameObjects.Image[];
  private t = 0;
  private lean = 0;
  private squash = 0;
  private armLift = 0;
  private reactMood: Mood | null = null;
  private reactUntil = 0;
  private cheering = false;
  private idleTime = 0;
  private glance = 0;
  private mood: Mood = 'calm';

  /** thrown out of the seat: tumbles on its own until it lands on the road */
  private thrown: { x: number; y: number; vx: number; vy: number; rot: number; spin: number; ground: (x: number) => number; g: number } | null = null;

  private sc: number;
  private seat: { x: number; y: number };
  private suffix: string;

  /** behind = seen through a closed cab's glass (drawn under the body sprite). */
  constructor(scene: Phaser.Scene, opts: { suffix: string; scale: number; seat: { x: number; y: number }; behind: boolean; handlebars: boolean }) {
    this.sc = opts.scale; this.seat = opts.seat; this.suffix = opts.suffix;
    const d = opts.behind ? 4.4 : 5.05;
    const ts = TEX_SCALE * this.sc;
    this.torso = scene.add.image(0, 0, `driver-body-${this.suffix}`).setScale(ts).setDepth(opts.behind ? 4.3 : 4.5);
    this.wheel = scene.add.image(0, 0, 'steering').setScale(ts).setDepth(d).setVisible(!opts.handlebars);
    this.arm = scene.add.image(0, 0, `driver-arm-${this.suffix}`).setScale(ts).setOrigin(0.05, 0.5).setDepth(d + 0.05);
    this.head = scene.add.image(0, 0, `head-calm-${this.suffix}`).setScale(ts).setDepth(d + 0.1);
    this.stars = [0, 1, 2].map(() => scene.add.image(0, 0, 'star').setScale(0.55 / HQ).setDepth(5.2).setVisible(false));
  }

  /** Short expression change (pickup, flip…) */
  react(mood: Mood, seconds: number): void { this.reactMood = mood; this.reactUntil = this.t + seconds; }

  land(force: number): void { this.squash = Math.min(1, Math.max(this.squash, force)); }

  eject(vx: number, vy: number, gravity: number, ground: (x: number) => number): void {
    this.thrown = { x: this.torso.x, y: this.torso.y - 6, vx: vx * 60 + 90, vy: Math.min(vy, 0) * 40 - 330, rot: this.torso.rotation, spin: 7, ground, g: gravity * 900 };
    this.wheel.setVisible(false);
    [this.torso, this.arm, this.head].forEach((s, i) => s.setDepth(6 + i * 0.05));
  }

  private tumble(dt: number): void {
    const b = this.thrown!, sc = this.sc, TS = TEX_SCALE * sc;
    b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.spin * dt;
    const floor = b.ground(b.x) - 12 * sc;
    if (b.y > floor) { b.y = floor; b.vy *= -0.3; b.vx *= 0.7; b.spin *= 0.6; if (Math.abs(b.vy) < 40) { b.vy = 0; b.vx *= Math.max(0, 1 - dt * 6); b.spin = 0; b.rot += Phaser.Math.Angle.Wrap(-Math.PI / 2 - b.rot) * Math.min(1, dt * 8); } }
    const c = Math.cos(b.rot), s = Math.sin(b.rot);
    this.torso.setPosition(b.x, b.y).setRotation(b.rot).setScale(TS);
    this.head.setPosition(b.x + 20 * sc * s, b.y - 20 * sc * c).setRotation(b.rot);
    this.arm.setPosition(b.x + 6 * sc * s, b.y - 6 * sc * c).setRotation(b.rot + 2.2).setScale(TS);
    this.stars.forEach((st, i) => {
      const a = this.t * 4 + (i * Math.PI * 2) / 3;
      st.setVisible(true).setPosition(this.head.x + Math.cos(a) * 18, this.head.y - 16 + Math.sin(a) * 6).setRotation(this.t * 5).setDepth(6.2);
    });
  }

  cheer(): void { this.cheering = true; }

  update(dt: number, pose: DriverPose): void {
    let p = pose;
    this.t += dt;
    const k = Math.min(1, dt * 10);

    // --- expression ---
    let mood: Mood = 'calm';
    if (p.crashed) mood = 'dizzy';
    else if (this.cheering) mood = 'happy';
    else if (this.reactMood && this.t < this.reactUntil) mood = this.reactMood;
    else if (p.airTime > 0.35) mood = 'wow';
    else if (p.boosting || (p.throttle && p.uphill)) mood = 'grit';
    if (mood !== this.mood) { this.mood = mood; this.head.setTexture(`head-${mood}-${this.suffix}`); }

    if (this.thrown) { this.tumble(dt); return; }

    // --- body lean (forward on throttle, back on brake), squash on landing, breathing ---
    const leanTarget = p.crashed ? 0 : p.throttle ? 2.6 : p.brake ? -2.6 : 0;
    this.lean += (leanTarget - this.lean) * k * 0.6;
    this.squash = Math.max(0, this.squash - dt * 3.5);
    const breathe = Math.sin(this.t * 2.4) * 0.6;
    const sq = this.squash * 5;

    // idle glance when parked
    if (Math.abs(p.speed) < 0.2 && !p.crashed) this.idleTime += dt; else this.idleTime = 0;
    const glanceTarget = this.idleTime > 1.5 ? Math.sin(this.t * 0.9) * 0.25 : 0;
    this.glance += (glanceTarget - this.glance) * k * 0.3;

    const ho = p.headOff;
    const sc = this.sc, seat = this.seat, rawAt = p.at;
    p = { ...p, at: (lx: number, ly: number) => rawAt(seat.x + lx * sc, seat.y + ly * sc) };
    const TS = TEX_SCALE * sc;
    const torso = p.at(this.lean * 0.6 + ho.x * 0.3, -26 + sq * 0.6 + ho.y * 0.3 + breathe * 0.3);
    this.torso.setPosition(torso.x, torso.y).setRotation(p.angle + this.lean * 0.03).setScale(TS, TS * (1 - this.squash * 0.1));

    const bob = p.crashed ? Math.sin(this.t * 6) * 1.5 : 0;
    const head = p.at(4 + this.lean + ho.x, -46 + sq + ho.y + breathe * 0.5 + bob);
    const headRot = p.angle + ho.x * 0.05 + this.lean * 0.04 + this.glance + (p.crashed ? Math.sin(this.t * 4) * 0.2 : 0);
    this.head.setPosition(head.x, head.y).setRotation(headRot);

    // --- steering wheel and arm ---
    const sw = p.at(24, -26);
    this.wheel.setPosition(sw.x, sw.y).setRotation(p.angle);
    const shoulder = p.at(6 + this.lean * 0.7 + ho.x * 0.3, -33 + sq * 0.6 + ho.y * 0.3);
    const wave = this.cheering ? Math.sin(this.t * 12) * 0.35 : 0;
    const liftTarget = this.cheering ? 1 : p.crashed ? -0.2 : p.airTime > 0.35 ? 0.8 : 0;
    this.armLift += (liftTarget - this.armLift) * k * 0.5;
    const toWheel = Math.atan2(sw.y - shoulder.y, sw.x - shoulder.x);
    const armAngle = Phaser.Math.Angle.RotateTo(toWheel, p.angle - Math.PI * 0.42, Math.abs(this.armLift) * 1.6) + wave;
    const reach = Phaser.Math.Clamp(Phaser.Math.Distance.Between(shoulder.x, shoulder.y, sw.x, sw.y) / (26 * sc), 0.7, 1.15);
    this.arm.setPosition(shoulder.x, shoulder.y).setRotation(this.armLift > 0.15 ? armAngle : toWheel)
      .setScale(TS * (this.armLift > 0.15 ? 1 : reach), TS);

    // --- dizzy stars orbit the head after a crash ---
    this.stars.forEach((s, i) => {
      s.setVisible(p.crashed);
      if (!p.crashed) return;
      const a = this.t * 4 + (i * Math.PI * 2) / 3;
      s.setPosition(head.x + Math.cos(a) * 18, head.y - 16 + Math.sin(a) * 6).setRotation(this.t * 5).setDepth(Math.sin(a) > 0 ? 5.2 : 4.4);
    });
  }

  destroy(): void { [this.torso, this.head, this.arm, this.wheel, ...this.stars].forEach((o) => o.destroy()); }
}
