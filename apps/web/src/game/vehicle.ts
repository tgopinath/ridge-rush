import Phaser from 'phaser';
import type { Customization } from '@shared/types/game';
import type { EffectiveStats } from '@shared/configs/upgrades';
import { TEX_SCALE, HQ } from './textures';
import { Driver } from './driver';
import { vehicleTexture, wheelTexture, driverTextures } from './vehicleArt';

export interface DriveInput { gas: boolean; brake: boolean; nitro: boolean; /** engine output 0..1, 0 = dead */ power: number; nitroAvailable: boolean }

const GROUP = -7; // negative collision group: parts of a vehicle never collide with each other
const HOVER_HEIGHT = 34;
/** Reference wheel (the starter jeep's): torque stats are defined relative to its inertia, so a
 *  vehicle's push doesn't depend on wheel size (adding spin to a small, light wheel would otherwise
 *  give it almost no drive force, and a giant wheel far too much). */
const REF_INERTIA = 0.0022 * Math.pow(23, 4);

/**
 * Physics vehicle built from a VehicleDef: a compound chassis (body + low ballast + cab block +
 * head sensor) and, for wheeled vehicles, two wheels on pairs of damped springs. Wheels are driven
 * by changing angular velocity, split rear/front by the 4WD share; grip is Matter friction.
 * The hover car has no wheels: two thruster pads push off the ground with a damped spring force.
 */
export class Vehicle {
  readonly chassis: MatterJS.BodyType;
  readonly chassisPart: MatterJS.BodyType;
  readonly head: MatterJS.BodyType;
  readonly wheels: MatterJS.BodyType[] = [];
  readonly driver: Driver;
  private springs: MatterJS.ConstraintType[] = [];
  private bodySprite: Phaser.GameObjects.Image;
  private wheelSprites: Phaser.GameObjects.Image[] = [];
  private fx: Phaser.GameObjects.Graphics; // struts, tracks, ski, hover glow
  private belt?: Phaser.GameObjects.Graphics;
  private shadow: Phaser.GameObjects.Image;
  private contactShadows: Phaser.GameObjects.Image[] = [];

  /** 1 when a wheel / pad touches the ground this step (set by the scene). */
  contacts = [0, 0];
  boosting = false;
  /** ground lookup for hover pads */
  heightAt: (x: number) => number = () => 1e9;
  slopeAt: (x: number) => number = () => 0;
  private headOff = { x: 0, y: 0, vx: 0, vy: 0 };
  private lastVel = { x: 0, y: 0 };
  private hoverSpin = 0;
  private lostWheel = -1;

  /** surfaceGrip: the world's ground friction. Matter combines frictions with min(), so tyre grip is
   *  applied here as traction × surface instead, which keeps grippier tyres better on every surface. */
  constructor(private scene: Phaser.Scene, x: number, y: number, readonly stats: EffectiveStats, custom: Customization, surfaceGrip = 1) {
    const m = scene.matter, s = stats;
    const { chassisWidth: w, chassisHeight: h, suspensionLength: sl } = s;
    const filter = { group: GROUP, category: 0x0002, mask: 0xffffffff };
    const ds = s.driverScale ?? 1;

    this.chassisPart = m.bodies.rectangle(x, y, w, h, { chamfer: { radius: Math.min(10, h / 2 - 1) }, density: s.chassisDensity, label: 'chassis', collisionFilter: filter });
    const ballast = m.bodies.rectangle(x, y + h / 2 - 3, w * 0.55, 6, { density: s.ballastDensity, label: 'ballast', collisionFilter: filter });
    const cab = m.bodies.rectangle(x + s.cab.x, y + s.cab.y, s.cab.w, s.cab.h, { chamfer: { radius: Math.min(8, s.cab.h / 2 - 1) }, density: 0.0004, label: 'cab', collisionFilter: filter });
    this.head = m.bodies.circle(x + s.seat.x + 6 * ds, y + s.seat.y - 46 * ds, 12 * ds, { isSensor: true, density: 0.0001, label: 'head', collisionFilter: filter });
    this.chassis = m.body.create({ parts: [this.chassisPart, ballast, cab, this.head], collisionFilter: filter, friction: 0.6, restitution: 0.05, label: 'vehicle', frictionAir: s.hover ? 0.008 : 0.01 });
    m.world.add(this.chassis);

    if (!s.hover) {
      const cx = this.chassis.position.x, cy = this.chassis.position.y; // compound centroid
      for (let i = 0; i < 2; i++) {
        const wx = s.wheelX[i], r = s.wheelRadius[i];
        const wheel = m.add.circle(x + wx, y + sl, r, {
          density: s.wheelDensity, friction: s.traction * surfaceGrip * (i === 1 ? s.frontGrip : 1), frictionStatic: i === 1 && s.frontGrip < 0.5 ? 0.2 : 1.6,
          frictionAir: 0.004, restitution: 0.08, label: 'wheel', collisionFilter: filter,
        });
        this.wheels.push(wheel);
        // vertical spring + diagonal spring = a soft triangle that keeps the wheel under its arch
        const inward = (wx < 0 ? 1 : -1) * Math.min(36, Math.abs(wx) * 0.75);
        const a = { x: x + wx - cx, y: y - cy };
        const b = { x: x + wx + inward - cx, y: y - 6 - cy };
        this.springs.push(m.add.constraint(this.chassis, wheel, sl, s.suspensionStiffness, { pointA: a, damping: s.suspensionDamping }));
        this.springs.push(m.add.constraint(this.chassis, wheel, Math.hypot(inward, sl + 6), s.suspensionStiffness * 1.4, { pointA: b, damping: s.suspensionDamping }));
      }
    }

    // --- visuals ---
    const suffix = driverTextures(scene, custom.helmet, custom.jacket);
    this.driver = new Driver(scene, { suffix, scale: ds, seat: s.seat, behind: !!s.closedCab, handlebars: !!s.handlebars });
    const tex = vehicleTexture(scene, s, custom);
    this.bodySprite = scene.add.image(x, y, tex.key).setOrigin(tex.originX, tex.originY).setScale(TEX_SCALE).setDepth(5);
    this.fx = scene.add.graphics().setDepth(4.9);
    // ground shadow: follows the vehicle along the terrain, shrinks and fades as it gets air
    this.shadow = scene.add.image(x, y, 'shadow').setDepth(2.55).setAlpha(0);
    if (!s.hover) this.contactShadows = s.wheelX.map(() => scene.add.image(x, y, 'shadow').setDepth(2.56).setAlpha(0));
    if (s.tracks) this.belt = scene.add.graphics().setDepth(5.4);
    const wkey = wheelTexture(scene, custom.rim, custom.tyre);
    this.wheels.forEach((_, i) => {
      const hidden = s.hideWheels || (s.ski && i === 1);
      this.wheelSprites.push(scene.add.image(x, y, wkey).setScale(s.wheelRadius[i] / (48 * HQ)).setDepth(5.5).setVisible(!hidden));
    });
  }

  get grounded(): boolean { return this.contacts[0] > 0 || this.contacts[1] > 0; }
  get angle(): number { return this.chassis.angle; }
  get x(): number { return this.chassisPart.position.x; }
  get y(): number { return this.chassisPart.position.y; }
  get speed(): number { return this.chassis.velocity.x; }

  /** 0..1 engine load used for revs. */
  get wheelSpin(): number {
    if (this.stats.hover) return Math.min(1, this.hoverSpin);
    const s = this.stats.maxWheelSpin;
    return Math.min(1, (Math.abs(this.wheels[0].angularVelocity) + Math.abs(this.wheels[1].angularVelocity)) / (2 * s));
  }

  /* Physics runs in fixed 60 Hz steps, screens don't: a frame may hold no step, or two. Drawing the raw
     body positions makes the vehicle judder against the smooth camera, so what's drawn is blended
     between the last two steps. */
  private last = { x: 0, y: 0, a: 0, wheels: [] as { x: number; y: number; a: number }[] };
  private hasLast = false;
  /** Where the vehicle is drawn this frame. */
  readonly view = { x: 0, y: 0, a: 0, wheels: [] as { x: number; y: number; a: number }[] };
  /** Call right before each physics step. */
  remember(): void {
    const w = this.last.wheels;
    this.last.x = this.x; this.last.y = this.y; this.last.a = this.angle;
    this.wheels.forEach((b, i) => { const q = (w[i] ??= { x: 0, y: 0, a: 0 }); q.x = b.position.x; q.y = b.position.y; q.a = b.angle; });
    this.hasLast = true;
  }
  /** Blend for this frame: t = 0 is the previous step, 1 the newest. */
  blend(t: number): void {
    const k = this.hasLast ? t : 1, l = this.last, v = this.view, mix = (a: number, b: number) => a + (b - a) * k;
    v.x = mix(l.x, this.x); v.y = mix(l.y, this.y); v.a = mix(l.a, this.angle);
    this.wheels.forEach((b, i) => {
      const q = (v.wheels[i] ??= { x: 0, y: 0, a: 0 }), p = l.wheels[i] ?? { x: b.position.x, y: b.position.y, a: b.angle };
      q.x = mix(p.x, b.position.x); q.y = mix(p.y, b.position.y); q.a = mix(p.a, b.angle);
    });
  }
  private localView(lx: number, ly: number): { x: number; y: number } {
    const a = this.view.a, c = Math.cos(a), s = Math.sin(a);
    return { x: this.view.x + lx * c - ly * s, y: this.view.y + lx * s + ly * c };
  }

  private local(lx: number, ly: number): { x: number; y: number } {
    const a = this.chassis.angle, c = Math.cos(a), s = Math.sin(a);
    return { x: this.x + lx * c - ly * s, y: this.y + lx * s + ly * c };
  }

  /** One fixed physics step worth of driver input. */
  drive(inp: DriveInput, gravity: number): void {
    const m = this.scene.matter, st = this.stats;
    const throttle = inp.gas && inp.power > 0;
    const forward = this.speed;

    if (st.hover) this.driveHover(inp, gravity, throttle);
    else {
      this.wheels.forEach((w, i) => {
        const share = (i === 0 ? 1 : st.frontDrive) * (REF_INERTIA / (st.wheelDensity * Math.pow(st.wheelRadius[i], 4)));
        let av = w.angularVelocity;
        if (throttle && share > 0) av = Math.min(av + st.torque * share * inp.power, st.maxWheelSpin);
        else if (inp.brake) av = forward > 0.6 ? av * 0.8 : Math.max(av - st.torque * 0.7 * Math.max(share, 0.3), -st.maxWheelSpin * 0.45);
        else av *= 0.996;
        m.body.setAngularVelocity(w, av);
      });
    }

    let cav = this.chassis.angularVelocity;
    if (!this.grounded) {
      if (inp.gas) cav -= st.airControl;
      if (inp.brake) cav += st.airControl;
    } else if (throttle && this.chassis.angle > -0.6 && !st.hover) {
      cav -= st.torque * 0.035;
    }
    m.body.setAngularVelocity(this.chassis, Phaser.Math.Clamp(cav, -0.13, 0.13));

    this.boosting = inp.nitro && inp.nitroAvailable && inp.power > 0;
    if (this.boosting) {
      const f = this.chassis.mass * 0.001 * gravity * st.nitroPower;
      const a = this.chassis.angle;
      m.body.applyForce(this.chassis, this.chassis.position, { x: Math.cos(a) * f, y: Math.sin(a) * f });
    }
  }

  private driveHover(inp: DriveInput, gravity: number, throttle: boolean): void {
    const m = this.scene.matter, st = this.stats, body = this.chassis;
    const half = body.mass / 2;
    let touching = 0;
    for (let i = 0; i < 2; i++) {
      const lx = st.wheelX[i];
      const pad = this.local(lx, st.chassisHeight / 2 + 6);
      const dist = this.heightAt(pad.x) - pad.y;
      this.contacts[i] = dist < HOVER_HEIGHT + 14 ? 1 : 0;
      if (dist > HOVER_HEIGHT * 2.6) continue;
      touching++;
      const vy = body.velocity.y + body.angularVelocity * lx * Math.cos(body.angle);
      const accel = Phaser.Math.Clamp(0.03 * (HOVER_HEIGHT - dist) + 0.25 * vy + 0.277 * gravity * 0.6, 0, 1.6);
      m.body.applyForce(body, pad, { x: 0, y: -(half * accel) / 277 });
    }
    if (touching) {
      const slope = this.slopeAt(this.x);
      // gyro: the hull levels itself to the ground under it while the pads have something to push on
      const err = Phaser.Math.Angle.Wrap(slope - body.angle);
      m.body.setAngularVelocity(body, body.angularVelocity * 0.9 + err * 0.012);
      const power = st.torque / 0.02;
      let thrust = 0;
      if (throttle) thrust = 0.0006 * power * inp.power;
      else if (inp.brake) thrust = this.speed > 0.5 ? -0.0009 : -0.0004 * power;
      const f = body.mass * gravity * thrust;
      m.body.applyForce(body, body.position, { x: Math.cos(slope) * f, y: Math.sin(slope) * f });
      // top speed via air cushion drag
      const cap = st.maxWheelSpin * 22;
      if (Math.abs(body.velocity.x) > cap) m.body.setVelocity(body, { x: Math.sign(body.velocity.x) * cap, y: body.velocity.y });
    }
    this.hoverSpin += ((throttle ? 0.55 : 0.1) + Math.abs(this.speed) / 30 - this.hoverSpin) * 0.1;
  }

  /** Sync sprites to bodies and animate driver, struts, tracks. Called once per rendered frame. */
  render(dtSec: number, st: { throttle: boolean; brake: boolean; airTime: number; crashed: boolean }): void {
    const s = this.stats, a = this.view.a;
    const at = (lx: number, ly: number) => this.localView(lx, ly);
    const bp = at(0, 0);
    this.bodySprite.setPosition(bp.x, bp.y).setRotation(a);

    // head lags behind the chassis' acceleration on a little spring
    const v = this.chassis.velocity;
    const ax = v.x - this.lastVel.x, ay = v.y - this.lastVel.y;
    this.lastVel = { x: v.x, y: v.y };
    const cos = Math.cos(a), sin = Math.sin(a);
    const lax = ax * cos + ay * sin, lay = -ax * sin + ay * cos;
    const ho = this.headOff, k = Math.min(1, dtSec * 60);
    ho.vx += (-lax * 1.6 - ho.x * 0.22) * k; ho.vy += (-lay * 1.6 - ho.y * 0.22) * k;
    ho.vx *= 0.78; ho.vy *= 0.78;
    ho.x = Phaser.Math.Clamp(ho.x + ho.vx, -7, 7); ho.y = Phaser.Math.Clamp(ho.y + ho.vy, -6, 6);
    this.driver.update(dtSec, { at, angle: a, throttle: st.throttle, brake: st.brake, boosting: this.boosting, airTime: st.airTime, speed: this.speed, uphill: a < -0.18, crashed: st.crashed, headOff: ho });

    this.view.wheels.forEach((w, i) => this.wheelSprites[i].setPosition(w.x, w.y).setRotation(w.a));

    this.updateShadow();

    const g = this.fx; g.clear();
    if (s.hover) {
      // thruster glow, stronger with throttle
      for (const lx of s.wheelX) {
        const p = at(lx, s.chassisHeight / 2 + 12);
        const pulse = 0.5 + Math.random() * 0.3 + (st.throttle ? 0.3 : 0);
        g.fillStyle(0x4ff0ff, 0.18 * pulse); g.fillEllipse(p.x, p.y + 10, 34, 26);
        g.fillStyle(0xb6fbff, 0.5 * pulse); g.fillEllipse(p.x, p.y + 4, 16, 10);
      }
      return;
    }
    // suspension struts
    s.wheelX.forEach((wx, i) => {
      if (i === this.lostWheel) return;
      const top = at(wx, -2);
      const w = this.view.wheels[i];
      g.lineStyle(7, 0x3a3d44, 1); g.lineBetween(top.x, top.y, w.x, w.y);
      g.lineStyle(3, 0xf0b429, 1);
      const n = 6, dx = (w.x - top.x) / n, dy = (w.y - top.y) / n, len = Math.hypot(dx, dy) || 1;
      const px = (-dy / len) * 4, py = (dx / len) * 4;
      g.beginPath(); g.moveTo(top.x, top.y);
      for (let q = 1; q < n; q++) g.lineTo(top.x + dx * q + (q % 2 ? px : -px), top.y + dy * q + (q % 2 ? py : -py));
      g.lineTo(w.x, w.y); g.strokePath();
    });
    // ski under the front wheel
    if (s.ski) {
      const w = this.view.wheels[1], r = s.wheelRadius[1];
      const pt = (lx: number, ly: number) => ({ x: w.x + lx * cos - ly * sin, y: w.y + lx * sin + ly * cos });
      const p1 = pt(-22, r), p2 = pt(18, r), p3 = pt(26, r - 8);
      g.lineStyle(6, 0x23242a, 1); g.beginPath(); g.moveTo(p1.x, p1.y); g.lineTo(p2.x, p2.y); g.lineTo(p3.x, p3.y); g.strokePath();
      g.lineStyle(2, 0xc5ccd4, 1); g.lineBetween(p1.x, p1.y - 2, p2.x, p2.y - 2);
    }
    // tracks: a belt hull around rear wheel and front wheel (tank) or a rear idler (snowmobile)
    if (this.belt) {
      const b = this.belt; b.clear();
      const w0 = this.view.wheels[0], r0 = s.wheelRadius[0] + 4;
      const c2 = s.ski ? at(-56, s.suspensionLength - 4) : this.view.wheels[1];
      const r2 = s.ski ? 10 : s.wheelRadius[1] + 4;
      const [A, B, rA, rB] = s.ski ? [c2, w0, r2, r0] : [w0, c2, r0, r2];
      const pts = beltHull(A, rA, B, rB);
      b.fillStyle(0x2a2b30, 1); b.fillPoints(pts, true);
      b.lineStyle(3, 0x4a4c55, 1); b.strokePoints(pts, true);
      // studs travel with the drive wheel
      const phase = (this.view.wheels[0].a * s.wheelRadius[0]) % 12;
      b.fillStyle(0x6a6d76, 1);
      let acc = 0;
      for (let q = 0; q < pts.length; q++) {
        const p0 = pts[q], p1 = pts[(q + 1) % pts.length];
        const seg = Math.hypot(p1.x - p0.x, p1.y - p0.y);
        for (let d = ((12 - ((acc + phase) % 12)) % 12); d < seg; d += 12) {
          const t = d / seg; b.fillCircle(p0.x + (p1.x - p0.x) * t, p0.y + (p1.y - p0.y) * t, 2);
        }
        acc += seg;
      }
      if (!s.ski) { b.fillStyle(0x55585f, 1); for (let q = 1; q < 4; q++) { const t = q / 4; b.fillCircle(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, 9); } }
    }
  }

  /** Soft shadow on the ground under the vehicle (sun is high and slightly to the right). */
  private updateShadow(): void {
    const s = this.stats;
    const x = this.view.x - 14; // sun is up and to the right, so the shadow falls a little behind
    const gy = this.heightAt(x);
    if (gy > 1e8) return;
    const bottom = this.view.y + (s.hover ? s.chassisHeight / 2 : s.suspensionLength + Math.max(...s.wheelRadius) - 6);
    const air = Math.max(0, gy - bottom);
    const f = Phaser.Math.Clamp(1 - air / 280, 0.12, 1);
    const span = s.hover ? s.chassisWidth : Math.abs(s.wheelX[1] - s.wheelX[0]) + s.wheelRadius[0] + s.wheelRadius[1] + 24;
    // lies on the grass just below the surface line (so it isn't drawn over the sky)
    const slope = Math.atan2(this.heightAt(x + 20) - this.heightAt(x - 20), 40);
    this.shadow.setPosition(x - Math.sin(slope) * 9, gy + 9 * Math.cos(slope)).setRotation(slope)
      .setDisplaySize(span * (0.7 + 0.3 * f) * 1.2, 20 * (0.55 + 0.45 * f)).setAlpha(0.6 * f);
    // darker contact spots right under each tyre
    this.contactShadows.forEach((cs, i) => {
      const w = this.view.wheels[i], r = s.wheelRadius[i];
      const wy = this.heightAt(w.x), gap = Math.max(0, wy - (w.y + r));
      const k = Phaser.Math.Clamp(1 - gap / 60, 0, 1);
      cs.setPosition(w.x - 3, wy + 6).setRotation(Math.atan2(this.heightAt(w.x + 10) - this.heightAt(w.x - 10), 20))
        .setDisplaySize(r * 2.3, 9 * (0.6 + 0.4 * k)).setAlpha(0.55 * k);
    });
  }

  exhaust(): { x: number; y: number; angle: number } {
    const p = this.localView(this.stats.exhaust.x, this.stats.exhaust.y);
    return { ...p, angle: this.view.a };
  }

  /** A wheel breaks off and bounces away (tracked vehicles just sag). */
  loseWheel(i: number): void {
    if (this.stats.hover || this.stats.tracks || this.lostWheel >= 0) { this.loosen(); return; }
    this.lostWheel = i;
    const mine = this.springs.splice(i * 2, 2);
    for (const c of mine) this.scene.matter.world.removeConstraint(c);
    const v = this.chassis.velocity;
    this.scene.matter.body.setVelocity(this.wheels[i], { x: v.x * 1.1 + (i ? 2 : -2), y: Math.min(v.y, 0) - 5 });
  }

  /** Jolt from a rock or pothole under one wheel. */
  jolt(i: number, up: number): void {
    const w = this.wheels[i]; if (!w) return;
    this.scene.matter.body.setVelocity(w, { x: w.velocity.x * 0.86, y: w.velocity.y - up });
  }

  loosen(): void { for (const s of this.springs) s.stiffness *= 0.6; }

  destroy(): void {
    const w = this.scene.matter.world;
    if (w) {
      for (const s of this.springs) w.removeConstraint(s);
      w.remove(this.chassis);
      for (const b of this.wheels) w.remove(b);
    }
    [this.bodySprite, this.fx, ...this.wheelSprites].forEach((o) => o.destroy());
    this.belt?.destroy();
    this.shadow.destroy();
    this.contactShadows.forEach((c) => c.destroy());
    this.driver.destroy();
  }
}

/** Outline of a belt around two circles (external tangents + arcs), as a polygon. */
function beltHull(a: { x: number; y: number }, ra: number, b: { x: number; y: number }, rb: number): Phaser.Types.Math.Vector2Like[] {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(1, Math.hypot(dx, dy));
  const th = Math.atan2(dy, dx), ph = Math.acos(Phaser.Math.Clamp((ra - rb) / d, -1, 1));
  const pts: Phaser.Types.Math.Vector2Like[] = [];
  const N = 14;
  for (let i = 0; i <= N; i++) { const t = th + ph + ((Math.PI * 2 - 2 * ph) * i) / N; pts.push({ x: a.x + Math.cos(t) * ra, y: a.y + Math.sin(t) * ra }); }
  for (let i = 0; i <= N; i++) { const t = th - ph + (2 * ph * i) / N; pts.push({ x: b.x + Math.cos(t) * rb, y: b.y + Math.sin(t) * rb }); }
  return pts;
}
