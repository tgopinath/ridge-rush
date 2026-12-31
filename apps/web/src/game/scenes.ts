import Phaser from 'phaser';
import { buildTextures, buildHillStrip, buildCloud, HQ, TEX_SCALE } from './textures';
import { Terrain } from './terrain';
import { Pickups } from './pickups';
import { Vehicle } from './vehicle';
import { controls } from './input';
import { bus, hud } from './bus';
import { profile, upgradesOf, customOf, beginRun, bankRun, countRaceWin } from './profile';
import { MILESTONE_STEP, milestoneCoins } from '@shared/configs/progression';
import { audio } from './audio';
import { loadSettings, QUALITY } from './settings';
import { GREEN_HILLS, WORLD_BY_ID } from '@shared/configs/worlds';
import { VEHICLE_BY_ID, VEHICLES } from '@shared/configs/vehicles';
import { applyUpgrades, ZERO_LEVELS } from '@shared/configs/upgrades';
import { defaultCustom } from './profile';
import { NITRO, PX_PER_METRE, PHYSICS_STEP_MS, MAX_STEPS_PER_FRAME, PICKUP_RADIUS, TERRAIN, FLIP_COIN_BONUS } from '@shared/constants/game';
import type { GameOverReason, WorldDef } from '@shared/types/game';
import { eventStore, eventWorld, recordEvent, RULES, type EventRun, type EventResult } from './events';
import { runEnded } from './leaderboard';
import { Condition, DAMAGE, hazardHit, landing, PART_FAIL, PARTS, type Part, wheelLossKills } from './damage';
import { GhostRecorder, INPUT, poseAt, gap, RACE_M } from './pvp/ghost';
import { t } from '../i18n';
import { DELAY_MS, finishRace, live, metresOf, rivalPose, sendPose, serverNow, setMyMetres, SLOT_COLOR, standings, type LivePlayer } from './pvp/live';
import { afterWorldRun, raceHud, raceResult, settleRace, type RaceSetup } from './pvp/race';
import { vehicleTexture, wheelTexture } from './vehicleArt';

export interface RunConfig { vehicleId: string; worldId: string; lineup?: boolean; event?: EventRun; race?: RaceSetup; live?: { world: string; go: number } }

const TEX_SCALE_MARK = TEX_SCALE * 1.6;
export const QUALITY_NOW = QUALITY[loadSettings().quality];
export const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const DPR = Math.min(window.devicePixelRatio || 1, QUALITY_NOW.dprCap);

// ------------------------------------------------------------------ Boot
export class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create(): void {
    buildTextures(this);
    buildCloud(this);
    this.scene.launch('bg');
    bus.emit('ready');
  }
}

// ------------------------------------------------------------------ Parallax background
export class BackgroundScene extends Phaser.Scene {
  private sky!: Phaser.GameObjects.Graphics;
  private haze!: Phaser.GameObjects.Graphics;
  private far!: Phaser.GameObjects.TileSprite;
  private near!: Phaser.GameObjects.TileSprite;
  private clouds: { img: Phaser.GameObjects.Image; depth: number; x: number; y: number }[] = [];
  private sun!: Phaser.GameObjects.Image;
  private birds: { img: Phaser.GameObjects.Image; x: number; y: number; v: number; phase: number }[] = [];
  private nextFlock = 4000;
  private world: WorldDef = GREEN_HILLS;
  private stars!: Phaser.GameObjects.Graphics;
  private snow?: Phaser.GameObjects.Particles.ParticleEmitter;
  private rain?: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() { super('bg'); }

  /** Re-skin the sky and hills for a world (called from the menu and at race start). */
  setWorld(world: WorldDef): void {
    if (world === this.world && this.far) return;
    this.world = world;
    const p = world.palette;
    buildHillStrip(this, 'hills-far', p.farHills, 1024, 300, 1.3 + world.seed % 3, world.id === 'snow' ? 1.4 : 0.6);
    buildHillStrip(this, 'hills-near', p.nearHills, 1024, 260, 4.1 + world.seed % 2, world.id === 'desert' ? 0.4 : 1);
    this.far?.setTexture('hills-far');
    this.near?.setTexture('hills-near');
    this.sun?.setTexture(world.id === 'moon' || world.id === 'storm' ? 'earth' : 'sun').setAlpha(world.sky === 'sun' || world.id === 'moon' ? 1 : 0.75).setTint(world.sky === 'moon-night' ? 0xb9c8ff : 0xffffff);
    this.clouds.forEach((c) => c.img.setVisible(world.sky !== 'moon-night').setTint(world.id === 'snow' ? 0xffffff : 0xffe9c9));
    this.birds.forEach((b) => b.img.destroy()); this.birds = [];
    this.snow?.stop(); this.rain?.stop();
    if (world.snowfall) { this.snow?.setParticleTint(world.flakeTint ?? 0xffffff); this.snow?.start(); }
    if (world.rain) this.rain?.start();
    if (this.sky) this.layout();
  }

  create(): void {
    this.sky = this.add.graphics();
    this.stars = this.add.graphics();
    const p = this.world.palette;
    buildHillStrip(this, 'hills-far', p.farHills, 1024, 300, 1.3, 0.6);
    buildHillStrip(this, 'hills-near', p.nearHills, 1024, 260, 4.1, 1);
    this.sun = this.add.image(0, 0, 'sun');
    for (let i = 0; i < QUALITY_NOW.clouds; i++) {
      const img = this.add.image(0, 0, 'cloud').setAlpha(0.55);
      this.clouds.push({ img, depth: 0.03 + Math.random() * 0.06, x: Math.random() * 2400, y: 0.06 + Math.random() * 0.3 });
    }
    this.far = this.add.tileSprite(0, 0, 10, 10, 'hills-far').setOrigin(0, 1).setTileScale(1 / HQ);
    this.haze = this.add.graphics();
    this.near = this.add.tileSprite(0, 0, 10, 10, 'hills-near').setOrigin(0, 1).setTileScale(1 / HQ);
    this.snow = this.add.particles(0, 0, 'flake', {
      x: { min: 0, max: 2400 }, y: -10, lifespan: 7000, speedY: { min: 40, max: 110 }, speedX: { min: -40, max: 10 },
      scale: { min: 0.5, max: 1.6 }, alpha: { min: 0.5, max: 0.95 }, frequency: 60 / QUALITY_NOW.particles, emitting: false,
    }).setDepth(10);
    this.rain = this.add.particles(0, 0, 'speedline', {
      x: { min: 0, max: 2800 }, y: -30, lifespan: 1300, speedY: { min: 1300, max: 1700 }, speedX: -260, rotate: 99,
      scaleX: { min: 0.3, max: 0.6 }, scaleY: 0.5, alpha: { min: 0.25, max: 0.55 }, tint: 0xdff0ff, frequency: 9 / QUALITY_NOW.particles, emitting: false,
    }).setDepth(10);
    const w0 = this.world; this.world = null as unknown as WorldDef; this.setWorld(w0);
    this.scale.on('resize', this.layout, this);
  }

  private layout(): void {
    const { width: w, height: h } = this.scale;
    const p = this.world.palette;
    this.sky.clear();
    this.sky.fillGradientStyle(p.skyTop, p.skyTop, p.skyBottom, p.skyBottom, 1);
    this.sky.fillRect(0, 0, w, h);
    const s = h / 720;
    this.far.setSize(w / (s * 1.1), 300).setScale(s * 1.1);
    this.near.setSize(w / (s * 1.25), 260).setScale(s * 1.25);
    const art = Math.min(s, w / 620); // tall phones: keep the sun and mist in proportion to the width
    this.clouds.forEach((c) => c.img.setScale((art * (0.7 + c.depth * 6)) / 3));
    this.sun.setPosition(w * 0.78, h * 0.2);
    // aerial haze between the far and near hills: distant land fades into the sky colour
    this.haze.clear();
    this.haze.fillGradientStyle(p.skyBottom, p.skyBottom, p.skyBottom, p.skyBottom, 0, 0, 0.55, 0.55);
    this.haze.fillRect(0, h * 0.45, w, h * 0.4);
    this.stars.clear();
    if (this.world.stars) {
      for (let i = 0; i < 140; i++) { this.stars.fillStyle(0xffffff, 0.3 + ((i * 37) % 70) / 100); this.stars.fillCircle((i * 977) % w, ((i * 613) % (h * 0.75)), i % 9 === 0 ? 1.8 * s : 0.9 * s); }
    }
  }

  update(): void {
    const game = this.scene.get('game') as GameScene;
    const racing = this.scene.isActive('game') || this.scene.isPaused('game');
    const cam = racing ? game.cameras.main : null;
    const { width: w, height: h } = this.scale;
    const s = h / 720;
    // behind the menus the landscape drifts slowly by itself
    const cx = cam ? cam.midPoint.x : this.time.now * 0.06, cy = cam ? cam.midPoint.y : TERRAIN.baseY - 120;
    const lift = Phaser.Math.Clamp((TERRAIN.baseY - cy) * 0.12 * s, -h * 0.15, h * 0.35);
    this.far.tilePositionX = cx * 0.12 * HQ;
    this.far.y = h * 0.86 + lift * 0.5;
    this.haze.y = lift * 0.5;
    this.near.tilePositionX = cx * 0.28 * HQ;
    this.near.y = h * 1.0 + lift;
    const span = w + 400 * s;
    this.clouds.forEach((c) => {
      const x = ((c.x - cx * c.depth - this.time.now * 0.004 * c.depth * 10) % span + span) % span - 200 * s;
      c.img.setPosition(x, h * c.y + lift * 0.2);
    });
    // the sun's glow breathes a little ("lighting")
    this.sun.setY(h * 0.2 + lift * 0.1).setScale((Math.min(s, w / 620) / HQ) * (this.world.sky === 'moon-night' ? 0.7 : 0.9) * (1 + Math.sin(this.time.now / 900) * 0.028));
    // a small flock crosses the sky now and then
    if (this.time.now > this.nextFlock && this.world.birds) {
      this.nextFlock = this.time.now + 14000 + Math.random() * 16000;
      const y0 = h * (0.12 + Math.random() * 0.2), n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        this.birds.push({ img: this.add.image(0, 0, 'bird-up').setScale(s * 0.55), x: -40 * s - i * 26 * s, y: y0 + ((i % 2) * 2 - 1) * i * 8 * s, v: (60 + Math.random() * 10) * s, phase: Math.random() * 6 });
      }
    }
    const dt = this.game.loop.delta / 1000;
    this.birds = this.birds.filter((b) => {
      b.x += b.v * dt;
      b.img.setPosition(b.x, b.y + Math.sin(this.time.now / 400 + b.phase) * 4 * s + lift * 0.15);
      b.img.setTexture(Math.sin(this.time.now / 90 + b.phase) > 0 ? 'bird-up' : 'bird-down');
      if (b.x > w + 60 * s) { b.img.destroy(); return false; }
      return true;
    });
  }
}

// ------------------------------------------------------------------ Gameplay
export class GameScene extends Phaser.Scene {
  private world: WorldDef = GREEN_HILLS;
  private cfg: RunConfig = { vehicleId: 'starter-jeep', worldId: 'green-hills' };
  private lineup: Vehicle[] = [];
  private upsideDown = 0;
  private terrain!: Terrain;
  private pickups!: Pickups;
  private jeep!: Vehicle;
  private acc = 0;
  private startX = 300;

  // run state
  private cond!: Condition;
  private broken: Part | null = null;
  private warned = new Set<string>();
  private airSteps = 0;
  private flashText = 0;
  private nitro = NITRO.startAmount;
  private coins = 0;
  private gems = 0;
  private maxX = 0;
  private best = 0;
  private flips = 0;
  private airTime = 0;
  private totalAir = 0;
  private airSpin = 0;
  private lastAngle = 0;
  private over = false;
  private crashed = false;
  private camPos = { x: 0, y: 0 };
  /** how far this frame sits between the last two physics steps (0..1) */
  private blend = 1;
  private puffSize = 1;
  private wasGas = false;
  private zoomNow = 1;

  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  private flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparkle!: Phaser.GameObjects.Particles.ParticleEmitter;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private flameAngle = 180;
  private dustTimer = 0;
  private crashSmoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  private speedLines!: Phaser.GameObjects.Particles.ParticleEmitter;
  private ring!: Phaser.GameObjects.Particles.ParticleEmitter;
  private skids: Phaser.GameObjects.Image[] = [];
  private skidTimer = 0;
  private skidLevel = 0;
  private wasBoosting = false;
  private jumped = false;
  private lastScrape = 0;
  private q = QUALITY_NOW;
  private lastMilestone = 0;
  private smokeTimer = 0;
  // custom tracks: checkpoints (px, in order), finish line (px), last checkpoint passed, run clock
  private checkpoints: number[] = [];
  private nextCheckpoint = 0;
  private respawnX: number | null = null;
  private finishX: number | null = null;
  private runTime = 0;
  private stats!: ReturnType<typeof applyUpgrades>;
  private markers: Phaser.GameObjects.GameObject[] = [];
  // online races: this run's recording, the rival's ghost drawn on the road, and the race clock (physics steps)
  private rec: GhostRecorder | null = null;
  private raceSteps = 0;
  private startY = 0;
  private ghostArt: { body: Phaser.GameObjects.Image; wheels: { img: Phaser.GameObjects.Image; x: number; y: number; r: number }[]; tag: Phaser.GameObjects.Text } | null = null;

  // live races: the other players' vehicles
  private rivals: { p: LivePlayer; art: NonNullable<GameScene['ghostArt']> }[] = [];

  constructor() { super('game'); }

  init(data: RunConfig): void {
    if (data?.vehicleId) this.cfg = data;
  }

  create(): void {
    const ev = this.cfg.event;
    const race = this.cfg.race;
    this.world = ev ? eventWorld(ev) : WORLD_BY_ID[this.cfg.live?.world ?? race?.world ?? this.cfg.worldId] ?? GREEN_HILLS;
    (this.scene.get('bg') as BackgroundScene).setWorld(this.world);
    const def = VEHICLE_BY_ID[this.cfg.vehicleId] ?? VEHICLES[0];
    const stats = applyUpgrades(def, upgradesOf(def.id));
    this.stats = stats;
    Object.assign(this, { upsideDown: 0, lineup: [],
      broken: null, warned: new Set<string>(), airSteps: 0, flashText: 0, nitro: NITRO.startAmount, coins: 0, gems: 0, maxX: 0, flips: 0, airTime: 0, totalAir: 0,
      airSpin: 0, over: false, crashed: false, acc: 0,
      skids: [], skidLevel: 0, wasBoosting: false, jumped: false, lastScrape: 0, lastMilestone: 0,
      q: QUALITY[loadSettings().quality],
    });
    this.cond = this.freshCondition();
    this.best = ev ? eventStore.get().best[ev.id] ?? 0 : profile.get().best[this.world.id] ?? 0;
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    this.matter.world.setGravity(0, this.world.gravity);
    if (new URLSearchParams(location.search).has('debug')) this.matter.world.createDebugGraphic();

    this.terrain = new Terrain(this, this.world, !!this.cfg.lineup);
    const custom = ev?.custom;
    const mPx = (m: number) => TERRAIN.flatStart + m * PX_PER_METRE;
    this.checkpoints = custom ? custom.items.filter((i) => i.kind === 'checkpoint').map((i) => mPx(i.x)).sort((a, b) => a - b) : [];
    const fin = custom?.items.find((i) => i.kind === 'finish');
    this.finishX = fin ? mPx(fin.x) : null;
    this.nextCheckpoint = 0; this.respawnX = null; this.runTime = 0;
    this.pickups = new Pickups(this, this.terrain, this.world.seed, custom?.items, 1 + (this.world.difficulty - 1) * 0.15);
    if (!this.cfg.lineup) this.terrain.onChunkBuilt = (i, a, b) => this.pickups.spawnChunk(i, a, b);
    this.terrain.onChunkRemoved = (i) => this.pickups.removeChunk(i);
    this.terrain.update(-1500, 2500);

    const lift = (s: typeof stats) => s.hover ? 60 : s.suspensionLength + Math.max(...s.wheelRadius) - 4;
    const y0 = this.terrain.heightAt(this.startX) - lift(stats);
    this.jeep = new Vehicle(this, this.startX, y0, stats, customOf(def.id), this.world.groundFriction);
    this.jeep.heightAt = (x) => this.terrain.heightAt(x);
    this.jeep.slopeAt = (x) => this.terrain.slopeAt(x);
    if (this.cfg.lineup) {
      // dev showroom: every vehicle side by side on flat ground (?lineup)
      this.terrain.update(-1500, 5200);
      let lx = this.startX + 120;
      VEHICLES.slice(1).forEach((v) => {
        const st = applyUpgrades(v, ZERO_LEVELS);
        lx += v.chassisWidth / 2 + 90;
        const veh = new Vehicle(this, lx, TERRAIN.baseY - lift(st), st, defaultCustom(v.id));
        lx += v.chassisWidth / 2;
        veh.heightAt = (x) => this.terrain.heightAt(x); veh.slopeAt = () => 0;
        this.lineup.push(veh);
      });
    }
    this.lastAngle = this.jeep.angle;
    this.camPos = { x: this.startX + 200, y: y0 - 40 }; this.startY = y0;

    this.createParticles();
    this.listenCollisions();
    this.drawMarkers();
    // record world runs and races (a ghost others can race); events, tracks and the showroom aren't recorded
    this.rec = !this.cfg.lineup && !ev && !this.cfg.live ? new GhostRecorder(this.startX) : null;
    this.raceSteps = 0;
    this.ghostArt = race ? this.makeGhostArt(race.opp.veh, `👻 ${race.opp.name}`) : null;
    const lr = this.cfg.live, ls = live.get();
    this.rivals = lr ? ls.players.filter((p) => p.s !== ls.me).map((p) => ({ p, art: this.makeGhostArt(p.veh, p.name, Phaser.Display.Color.HexStringToColor(SLOT_COLOR[p.s]).color) })) : [];
    Object.assign(raceHud, { count: null, place: 0, of: 0, dots: null, on: !!race || !!lr, name: race?.opp.name ?? '', me: 0, them: 0, gapM: 0, gapS: null, themDone: false, finish: RACE_M });
    if (race || lr) this.drawFinishGate(this.startX + RACE_M * PX_PER_METRE);
    bus.emit('run-start', { test: !!ev?.test, custom: !!custom, race: !!race || !!lr, live: !!lr });
    this.events.once('shutdown', () => {
      this.markers.forEach((m) => m.destroy()); this.markers = []; this.jeep.destroy(); this.lineup.forEach((v) => v.destroy()); this.pickups.destroyAll(); this.terrain.destroyAll();
      if (this.ghostArt) { this.ghostArt.body.destroy(); this.ghostArt.tag.destroy(); this.ghostArt.wheels.forEach((w) => w.img.destroy()); this.ghostArt = null; }
      for (const { art } of this.rivals) { art.body.destroy(); art.tag.destroy(); art.wheels.forEach((w) => w.img.destroy()); }
      this.rivals = [];
      raceHud.on = false;
    });
    this.dust.setParticleTint(this.world.palette.dust);
    if (!this.cfg.lineup && !ev && !race && !lr) beginRun(def.id, this.world.id);
    bus.emit('toast', lr ? `🏁 ${RACE_M.toLocaleString()} m` : race ? `👻 ${race.opp.name} · 🏁 ${RACE_M.toLocaleString()} m` : ev ? `🏁 ${ev.goals.length ? `${ev.goals[0].toLocaleString()} m` : ev.title}` : `🏁 ${Math.max(100, Math.ceil(((profile.get().best[this.world.id] ?? 0) + 1) / 100) * 100).toLocaleString()} m`, 'good');
    audio.playMusic('drive');
  }

  /** Checkpoint flags and the finish gate of a custom track (static, so drawn once). */
  private drawMarkers(): void {
    const font = { fontFamily: '"Overpass", system-ui, sans-serif', fontStyle: '600', stroke: '#0e121a', strokeThickness: 4 };
    for (const x of this.checkpoints) {
      const y = this.terrain.heightAt(x);
      this.markers.push(this.add.image(x, y + 8, 'flag').setOrigin(0.5, 1).setScale(TEX_SCALE_MARK).setDepth(1.5).setTint(0x7fd8ff));
      this.markers.push(this.add.text(x, y - 150, 'CHECKPOINT', { ...font, fontSize: '22px', color: '#bfe9ff' }).setResolution(2).setOrigin(0.5).setDepth(1.5));
    }
    if (this.finishX !== null) {
      const x = this.finishX, y = this.terrain.heightAt(x), g = this.add.graphics().setDepth(1.5);
      const top = y - 230, w = 150, sq = 15;
      g.fillStyle(0x2a2f38, 1); g.fillRect(x - w / 2 - 6, top, 8, y - top + 10); g.fillRect(x + w / 2 - 2, top, 8, y - top + 10);
      for (let r = 0; r < 3; r++) for (let c = 0; c < w / sq; c++) { g.fillStyle((r + c) % 2 ? 0x111111 : 0xffffff, 1); g.fillRect(x - w / 2 + 2 + c * sq, top + r * sq, sq, sq); }
      this.markers.push(g, this.add.text(x, top - 22, 'FINISH', { ...font, fontSize: '28px', color: '#ffffff' }).setResolution(2).setOrigin(0.5).setDepth(1.5));
    }
  }

  /** Chequered gate across the road (custom-track finishes and the race finish line). */
  private drawFinishGate(x: number): void {
    const font = { fontFamily: '"Overpass", system-ui, sans-serif', fontStyle: '600', stroke: '#0e121a', strokeThickness: 4 };
    const y = this.terrain.heightAt(x), g = this.add.graphics().setDepth(1.5);
    const top = y - 230, w = 150, sq = 15;
    g.fillStyle(0x2a2f38, 1); g.fillRect(x - w / 2 - 6, top, 8, y - top + 10); g.fillRect(x + w / 2 - 2, top, 8, y - top + 10);
    for (let r = 0; r < 3; r++) for (let c = 0; c < w / sq; c++) { g.fillStyle((r + c) % 2 ? 0x111111 : 0xffffff, 1); g.fillRect(x - w / 2 + 2 + c * sq, top + r * sq, sq, sq); }
    this.markers.push(g, this.add.text(x, top - 22, 'FINISH', { ...font, fontSize: '28px', color: '#ffffff' }).setResolution(2).setOrigin(0.5).setDepth(1.5));
  }

  /** The rival's ghost: their vehicle, see-through and tinted, with their nickname above it. */
  private makeGhostArt(veh: string, label: string, color?: number): NonNullable<GameScene['ghostArt']> {
    const def = VEHICLE_BY_ID[veh] ?? VEHICLES[0], c = defaultCustom(def.id), a = color === undefined ? 0.5 : 0.85, tint = color === undefined ? 0xa8ecff : 0xffffff;
    const tex = vehicleTexture(this, def, c);
    const body = this.add.image(0, 0, tex.key).setOrigin(tex.originX, tex.originY).setScale(TEX_SCALE).setDepth(4.2).setAlpha(a).setTint(tint);
    const wkey = wheelTexture(this, c.rim, c.tyre);
    const wheels = def.hover ? [] : def.wheelX.map((x, i) => ({ x, y: def.suspensionLength - 3, r: def.wheelRadius[i], hidden: !!def.hideWheels || (!!def.ski && i === 1) }))
      .filter((w) => !w.hidden).map((w) => ({ ...w, img: this.add.image(0, 0, wkey).setScale(w.r / (48 * HQ)).setDepth(4.25).setAlpha(a).setTint(tint) }));
    const tag = this.add.text(0, 0, label, { fontFamily: '"Overpass", system-ui, sans-serif', fontSize: '22px', fontStyle: '800', color: color === undefined ? '#e8fbff' : `#${color.toString(16).padStart(6, '0')}`, stroke: '#0e3a4a', strokeThickness: 5 }).setResolution(2).setOrigin(0.5, 1).setDepth(8);
    return { body, wheels, tag };
  }

  /** Live race: draw everyone else where they were a moment ago, and work out the places for the HUD. */
  private updateLive(): void {
    const lr = this.cfg.live;
    if (!lr) return;
    const st = live.get(), now = serverNow() - lr.go, me = this.maxX / PX_PER_METRE;
    raceHud.count = now < 0 ? Math.ceil(-now / 1000) : null;
    setMyMetres(me);
    for (const { p, art } of this.rivals) {
      const off = st.players.find((q) => q.s === p.s)?.off && !st.fin[p.s];
      const q = rivalPose(p.s, now - DELAY_MS) ?? { x: 0, y: this.startY, a: 0 };
      const x = q.x + this.startX, cos = Math.cos(q.a), sin = Math.sin(q.a), alpha = off ? 0.25 : Math.abs(x - this.jeep.x) < 150 ? 0.5 : 0.85;
      art.body.setPosition(x, q.y).setRotation(q.a).setAlpha(alpha);
      for (const w of art.wheels) w.img.setPosition(x + w.x * cos - w.y * sin, q.y + w.x * sin + w.y * cos).setRotation(q.x / w.r).setAlpha(alpha);
      art.tag.setPosition(x, q.y - 95).setAlpha(alpha);
    }
    const order = standings(st, metresOf), rest = order.filter((o) => o.p.s !== st.me), lead = rest[0];
    Object.assign(raceHud, {
      me, place: order.findIndex((o) => o.p.s === st.me) + 1, of: order.length, them: lead?.d ?? 0, gapM: me - (lead?.d ?? 0), gapS: null,
      dots: rest.map((o) => ({ s: o.p.s, at: o.d, color: SLOT_COLOR[o.p.s] })),
    });
  }

  /** Move the ghost to where the rival was at this point of their run; publish the gap for the HUD. */
  private updateGhost(): void {
    const race = this.cfg.race, art = this.ghostArt;
    if (!race || !art) return;
    const t = Math.max(0, this.raceSteps - 1 + this.blend) / 60, p = poseAt(race.ghost, t);
    const x = p.x + this.startX, cos = Math.cos(p.a), sin = Math.sin(p.a);
    art.body.setPosition(x, p.y).setRotation(p.a);
    for (const w of art.wheels) w.img.setPosition(x + w.x * cos - w.y * sin, p.y + w.x * sin + w.y * cos).setRotation(p.x / w.r);
    art.tag.setPosition(x, p.y - 95);
    const near = Math.abs(x - this.jeep.x) < 160;
    art.body.setAlpha(near ? 0.32 : 0.5); art.wheels.forEach((w) => w.img.setAlpha(near ? 0.32 : 0.5));
    const me = this.maxX / PX_PER_METRE, g = gap(race.ghost, t, me);
    Object.assign(raceHud, { me, them: p.metres, gapM: g.metres, gapS: g.seconds, themDone: p.done });
  }

  private freshCondition(): Condition {
    const ev = this.cfg.event;
    return new Condition(this.stats.toughness / 100, ev ? RULES[ev.rule].damage : 1);
  }

  /** Wrecked after a checkpoint: a fresh vehicle at the last checkpoint. */
  private respawn(): void {
    if (this.over || this.respawnX === null) return;
    const def = VEHICLE_BY_ID[this.cfg.vehicleId] ?? VEHICLES[0], st = this.stats;
    this.jeep.destroy();
    const x = this.respawnX, lift = st.hover ? 60 : st.suspensionLength + Math.max(...st.wheelRadius) - 4;
    this.jeep = new Vehicle(this, x, this.terrain.heightAt(x) - lift, st, customOf(def.id), this.world.groundFriction);
    this.jeep.heightAt = (q) => this.terrain.heightAt(q);
    this.jeep.slopeAt = (q) => this.terrain.slopeAt(q);
    Object.assign(this, { crashed: false, broken: null, warned: new Set<string>(), airSteps: 0, upsideDown: 0, airTime: 0, airSpin: 0, jumped: false });
    this.lastAngle = this.jeep.angle;
    this.cond = this.freshCondition();
    this.crashSmoke.stop();
    bus.emit('toast', 'Back to the checkpoint', 'good');
  }

  private createParticles(): void {
    this.dust = this.add.particles(0, 0, 'puff', {
      lifespan: { min: 400, max: 800 }, speedX: { min: -70, max: -20 }, speedY: { min: -60, max: -15 },
      scale: { start: 0.35, end: 0.9 }, alpha: { start: 0.55, end: 0 }, tint: 0xffffff, emitting: false,
    }).setDepth(6);
    // exhaust: puffs leave the pipe small and dark, then swell, turn, rise and fade behind the vehicle
    this.smoke = this.add.particles(0, 0, 'smoke', {
      lifespan: { min: 900, max: 1500 }, speedX: { min: -90, max: -30 }, speedY: { min: -46, max: -12 }, accelerationY: -26,
      scale: { onEmit: () => 0.12 + Math.random() * 0.06, onUpdate: (_p, _k, t) => 0.15 + 0.85 * Math.sqrt(t) * this.puffSize },
      alpha: { onEmit: () => 0.75, onUpdate: (_p, _k, t) => 0.75 * (1 - t) * Math.min(1, 0.4 + t * 6) },
      rotate: { min: -40, max: 40 }, tint: [0x5d6168, 0x74787f, 0x8d9097], emitting: false,
    }).setDepth(4.4);
    this.flame = this.add.particles(0, 0, 'dot', {
      lifespan: { min: 160, max: 280 }, speed: { min: 220, max: 380 }, angle: { onEmit: () => this.flameAngle + Phaser.Math.Between(-10, 10) },
      scale: { start: 1.3, end: 0.1 }, alpha: { start: 1, end: 0 }, tint: [0xfff1a8, 0xffb21c, 0xff5a1f], blendMode: 'ADD', emitting: false,
    }).setDepth(4.9);
    this.sparkle = this.add.particles(0, 0, 'sparkle', {
      lifespan: 500, speed: { min: 80, max: 220 }, scale: { start: 1, end: 0 }, rotate: { min: 0, max: 360 }, emitting: false,
    }).setDepth(7);
    this.crashSmoke = this.add.particles(0, 0, 'puff', {
      lifespan: 1400, speedX: { min: -20, max: 20 }, speedY: { min: -70, max: -40 }, scale: { start: 0.3, end: 1.4 },
      alpha: { start: 0.5, end: 0 }, tint: [0x3a3a3a, 0x555555], frequency: 90, emitting: false,
    }).setDepth(6);
    this.speedLines = this.add.particles(0, 0, 'speedline', {
      lifespan: 260, speedX: { min: -900, max: -700 }, scaleX: { start: 1, end: 0.3 }, alpha: { start: 0.6, end: 0 }, emitting: false,
    }).setDepth(7);
    this.ring = this.add.particles(0, 0, 'ring', { lifespan: 450, scale: { start: 0.2, end: 1.4 }, alpha: { start: 0.9, end: 0 }, emitting: false }).setDepth(7);
    this.sparks = this.add.particles(0, 0, 'dot', {
      lifespan: 600, speed: { min: 150, max: 420 }, gravityY: 700, scale: { start: 0.6, end: 0 }, tint: [0xfff1a8, 0xffc23a], blendMode: 'ADD', emitting: false,
    }).setDepth(7);
  }

  /** Only the driver's head needs collision events; wheel contact is measured geometrically each step. */
  private listenCollisions(): void {
    this.matter.world.on('collisionstart', (e: Phaser.Physics.Matter.Events.CollisionStartEvent) => {
      for (const pair of e.pairs) {
        const a = pair.bodyA as MatterJS.BodyType, b = pair.bodyB as MatterJS.BodyType;
        const hitHead = (a.label === 'head' && b.label === 'ground') || (b.label === 'head' && a.label === 'ground');
        if (hitHead && !this.crashed && !this.over) this.crash();
        // chassis or roll cage scraping the ground → sparks and a clank
        const scrape = (a.label === 'ground' && (b.label === 'chassis' || b.label === 'cab')) || (b.label === 'ground' && (a.label === 'chassis' || a.label === 'cab'));
        if (scrape && this.time.now - this.lastScrape > 250 && Math.hypot(this.jeep.chassis.velocity.x, this.jeep.chassis.velocity.y) > 2.5) {
          this.lastScrape = this.time.now;
          const sp = (pair as unknown as { collision: { supports: { x: number; y: number }[] } }).collision?.supports?.[0] ?? this.jeep.chassis.position;
          this.sparks.emitParticleAt(sp.x, sp.y, Math.ceil(10 * this.q.particles));
          audio.clank();
        }
      }
    });
  }

  /** Perpendicular gap between each wheel and the surface below it. */
  private measureContacts(): void {
    const j = this.jeep;
    if (j.stats.hover) return; // pads measure themselves
    j.wheels.forEach((w, i) => {
      const r = j.stats.wheelRadius[i];
      const { x, y } = w.position;
      const gap = (this.terrain.heightAt(x) - y) * Math.cos(this.terrain.slopeAt(x)) - r;
      j.contacts[i] = gap < 3 ? 1 : 0;
    });
  }

  update(time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    const j = this.jeep;
    const lr = this.cfg.live, waiting = !!lr && serverNow() < lr.go;
    const alive = !this.over && !this.crashed && !this.broken && !waiting;
    const power = this.broken ? 0 : this.cond.power;

    // ---- fixed-step physics (frame-rate independent) ----
    this.acc += Math.min(deltaMs, PHYSICS_STEP_MS * MAX_STEPS_PER_FRAME);
    let steps = 0;
    while (this.acc >= PHYSICS_STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      j.drive({
        gas: alive && controls.gas, brake: alive && controls.brake, nitro: alive && controls.nitro,
        power, nitroAvailable: this.nitro > 0,
      }, this.world.gravity);
      for (const v of this.lineup) v.drive({ gas: false, brake: false, nitro: false, power: 1, nitroAvailable: false }, this.world.gravity);
      const before = { x: j.chassis.velocity.x, y: j.chassis.velocity.y };
      j.remember(); for (const v of this.lineup) v.remember();
      this.matter.world.step(PHYSICS_STEP_MS);
      this.measureContacts();
      if (!this.over && !waiting) {
        this.raceSteps++;
        this.rec?.step(j.x, j.y, j.angle, alive ? (controls.gas ? INPUT.gas : 0) | (controls.brake ? INPUT.brake : 0) | (controls.nitro && j.boosting ? INPUT.nitro : 0) : 0);
      }
      if (!this.cfg.lineup) {
        if (!j.grounded) this.airSteps++;
        else { if (this.airSteps > 6) this.touchDown(before); this.airSteps = 0; }
        if (!this.over && !this.crashed && !this.broken) this.hitHazards();
      }
      this.acc -= PHYSICS_STEP_MS;
      steps++;
    }

    this.blend = Math.min(1, this.acc / PHYSICS_STEP_MS);
    this.jeep.blend(this.blend); for (const v of this.lineup) v.blend(this.blend);

    if (alive && !this.cfg.lineup) this.runLogic(dt, time);
    this.updateGhost();
    if (lr) { this.updateLive(); if (!waiting && !this.over) sendPose({ t: serverNow() - lr.go, x: j.x - this.startX, y: j.y, a: j.angle, in: alive ? (controls.gas ? 1 : 0) | (controls.brake ? 2 : 0) : 0 }); }
    for (const v of this.lineup) v.render(dt, { throttle: false, brake: false, airTime: 0, crashed: false });
    this.updateEffects(dt, alive);
    j.render(dt, { throttle: alive && controls.gas, brake: alive && controls.brake, airTime: this.airTime, crashed: this.crashed });
    if (this.q.sway) this.terrain.animate(time);
    if (alive) {
      audio.updateDrive({
        rpm: hud.rpm, throttle: controls.gas ? 1 : 0, running: true,
        skid: this.skidLevel, boosting: j.boosting, speed: Math.min(1, Math.abs(j.speed) / 18),
      });
    }
    this.updateCamera(dt);
    const view = this.cameras.main.worldView;
    this.terrain.update(view.x, view.right);
    this.publishHud();
  }

  private runLogic(dt: number, time: number): void {
    const j = this.jeep;
    const metres = this.maxX / PX_PER_METRE, c = this.cond;
    c.run(dt, { gas: controls.gas, revs: j.wheelSpin, nitro: j.boosting, skid: this.skidLevel, metres });
    if (c.heat > 0.75) this.warnOnce('heat', 'Engine overheating. Ease off!'); else if (c.heat < 0.5) this.warned.delete('heat');
    if (c.engine < DAMAGE.failing) this.warnOnce('engine', 'Engine is failing!');
    if (c.axle < DAMAGE.failing) this.warnOnce('axle', 'Axle is cracking!');
    if (c.tyres < DAMAGE.failing) this.warnOnce('tyres', 'Tyres are shredding!');
    if (c.broken) { this.breakDown(c.broken); return; }

    // nitro
    if (j.boosting) this.nitro = Math.max(0, this.nitro - NITRO.drainPerSec * j.stats.nitroDrainMul * dt);

    // distance, and milestone coins that grow the farther you go
    this.maxX = Math.max(this.maxX, j.x - this.startX);
    this.runTime += dt;
    // custom tracks: checkpoints become the respawn point; the finish ends the run
    while (this.nextCheckpoint < this.checkpoints.length && j.x >= this.checkpoints[this.nextCheckpoint]) {
      this.respawnX = this.checkpoints[this.nextCheckpoint++];
      bus.emit('toast', `Checkpoint ${this.nextCheckpoint}`, 'good');
      audio.checkpoint();
    }
    if (this.finishX !== null && j.x >= this.finishX) {
      this.sparkle.setParticleTint(0xffffff).emitParticleAt(j.x, j.y - 40, Math.ceil(30 * this.q.particles));
      this.finish('finished');
      return;
    }
    if (this.cfg.live) {
      const m = this.maxX / PX_PER_METRE, st = live.get();
      if (m >= RACE_M) { this.sparkle.setParticleTint(0xffffff).emitParticleAt(j.x, j.y - 40, Math.ceil(30 * this.q.particles)); this.finish('finished'); return; }
      // everyone else is out and you've gone past them all: the race is yours
      const rest = st.players.filter((p) => p.s !== st.me);
      if (rest.length && rest.every((p) => (st.fin[p.s] || p.off) && Math.floor(m) > metresOf(p.s))) { this.finish('finished'); return; }
    }
    const race = this.cfg.race;
    if (race) {
      const m = this.maxX / PX_PER_METRE;
      if (m >= RACE_M) { this.sparkle.setParticleTint(0xffffff).emitParticleAt(j.x, j.y - 40, Math.ceil(30 * this.q.particles)); this.finish('finished'); return; }
      // the rival's run ended before the finish and you've gone past it: the race is yours
      if (raceHud.themDone && race.opp.d < RACE_M && Math.floor(m) > race.opp.d) { this.finish('finished'); return; }
    }
    const reached = Math.floor(this.maxX / PX_PER_METRE / MILESTONE_STEP);
    while (this.lastMilestone < reached) {
      this.lastMilestone++;
      const bonus = Math.round(milestoneCoins(this.lastMilestone) * this.world.coinMultiplier);
      this.coins += bonus;
      bus.emit('toast', `${this.lastMilestone * MILESTONE_STEP} m  ·  +${bonus}`, 'bonus');
      audio.coin('silver');
    }

    // air time + flips
    const da = Phaser.Math.Angle.Wrap(j.angle - this.lastAngle);
    this.lastAngle = j.angle;
    if (!j.grounded) {
      this.airTime += dt;
      this.airSpin += da;
      if (this.airTime > 0.3 && !this.jumped && Math.abs(j.speed) > 3) { this.jumped = true; audio.jump(); }
      if (this.airTime > 0.25) this.nitro = Math.min(100, this.nitro + NITRO.airFillPerSec * dt);
      if (Math.abs(this.airSpin) >= Math.PI * 2 * 0.92) {
        this.flips++;
        this.airSpin -= Math.sign(this.airSpin) * Math.PI * 2;
        this.coins += FLIP_COIN_BONUS;
        this.nitro = Math.min(100, this.nitro + NITRO.flipBonus);
        bus.emit('toast', `${t(da < 0 ? 'Back flip!' : 'Front flip!')} +${FLIP_COIN_BONUS}`, 'bonus');
        audio.jingle('flip');
        j.driver.react('happy', 1.2);
      }
    } else {
      if (this.airTime > 0.45) this.land(this.airTime);
      this.airTime = 0;
      this.airSpin = 0;
      this.jumped = false;
    }

    // pickups (probe chassis + both wheels)
    const probes = [
      { x: j.x, y: j.y - 10, r: PICKUP_RADIUS + 10 },
      ...j.wheels.map((w) => ({ x: w.position.x, y: w.position.y, r: PICKUP_RADIUS - 6 })),
    ];
    for (const p of this.pickups.update(time, probes)) this.collect(p.kind, p.sprite);

    // stuck on the roof → driver down (covers vehicles whose cab keeps the head off the ground)
    if (Math.abs(Phaser.Math.Angle.Wrap(j.angle)) > 2.1 && Math.abs(j.speed) < 1.2) { this.upsideDown += dt; if (this.upsideDown > 0.8) this.crash(); }
    else this.upsideDown = 0;
  }

  private warnOnce(key: string, text: string): void {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    bus.emit('toast', text, 'warn');
    audio.warn();
  }

  /** Wheels meet the road after a jump: hard hits crack the axle, brutal ones kill. */
  private touchDown(v: { x: number; y: number }): void {
    if (this.over || this.crashed || this.broken) return;
    const j = this.jeep, slope = this.terrain.slopeAt(j.x);
    const impact = -v.x * Math.sin(slope) + v.y * Math.cos(slope);
    const { axle: raw, fatal } = landing(impact, Phaser.Math.Angle.Wrap(j.angle - slope));
    const axle = raw * j.stats.landingGuard;
    if (axle <= 0) return;
    this.cond.hurt('axle', axle, this.maxX / PX_PER_METRE);
    this.sparks.emitParticleAt(j.x, j.y + j.stats.suspensionLength, Math.ceil(12 * this.q.particles));
    this.floatText(axle > 0.3 ? 'CRACK!' : 'THUD', j.x, j.y - 80, '#ff6a4d');
    if (axle > 0.2) audio.clank();
    if (fatal) this.crash();
  }

  private hitHazards(): void {
    const j = this.jeep;
    const hits = this.pickups.hazardsUnder(j.stats.hover ? [] : j.wheels.map((w, i) => ({ x: w.position.x, y: w.position.y, r: j.stats.wheelRadius[i] })));
    for (const { h, wheel } of hits) {
      const d = hazardHit(j.speed, h.size), m = this.maxX / PX_PER_METRE;
      j.jolt(wheel, Math.min(6, (0.8 + Math.abs(j.speed) * 0.42) * h.size));
      this.dust.emitParticleAt(h.x, this.terrain.heightAt(h.x), 4);
      if (d.tyres <= 0) continue;
      this.cond.hurt('tyres', d.tyres, m); this.cond.hurt('axle', d.axle, m);
      this.sparks.emitParticleAt(h.x, this.terrain.heightAt(h.x) - 6, Math.ceil(8 * this.q.particles));
      audio.clank();
      this.floatText(h.kind === 'rock' ? 'BANG!' : 'BUMP!', h.x, j.y - 80, '#ff6a4d');
      if (!REDUCED_MOTION) this.cameras.main.shake(90, 0.0015);
    }
  }

  /** A part gave way: no drive, the vehicle rolls to a stop and the run is over. */
  private breakDown(part: Part): void {
    if (this.over || this.crashed || this.broken) return;
    this.broken = part;
    const j = this.jeep;
    if (part === 'engine') { this.sparks.emitParticleAt(j.x + 40, j.y - 10, 24); } else j.loseWheel(part === 'axle' ? 1 : 0);
    if (!REDUCED_MOTION) this.cameras.main.shake(200, 0.008);
    audio.crash();
    audio.stopDrive();
    this.crashSmoke.start();
    bus.emit('toast', `${t(PART_FAIL[part])}!`, 'warn');
    if (wheelLossKills(part, j.speed)) {
      j.jolt(part === 'axle' ? 1 : 0, 7);
      this.time.delayedCall(420, () => { if (!this.over) this.crash(); });
      return;
    }
    this.time.delayedCall(2300, () => { if (this.broken && !this.crashed) this.endRun('breakdown'); });
  }

  private endRun(reason: GameOverReason): void {
    if (this.respawnX !== null) this.respawn(); else this.finish(reason);
  }

  private floatText(label: string, x: number, y: number, color: string): void {
    if (this.time.now - this.flashText < 160) return;
    this.flashText = this.time.now;
    const t = this.add.text(x, y, label, { fontFamily: '"Shrikhand", system-ui, sans-serif', fontSize: '26px', color, stroke: '#2a1a14', strokeThickness: 6 }).setResolution(2).setOrigin(0.5).setDepth(8);
    this.tweens.add({ targets: t, y: y - 60, alpha: 0, duration: 750, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  private land(air: number): void {
    this.totalAir += air;
    const vy = Math.abs(this.jeep.chassis.velocity.y);
    audio.land(air * 0.8 + vy * 0.05);
    this.jeep.driver.land(Math.min(1, air * 0.7));
    for (const w of this.jeep.wheels) this.dust.emitParticleAt(w.position.x, w.position.y + 18, Math.min(14, 4 + Math.floor(air * 6)));
    if (air > 1.5) {
      const bonus = Math.round(air * 10) * 2;
      this.coins += bonus;
      bus.emit('toast', `${t('Air time {n}s', { n: air.toFixed(1) })}  +${bonus}`, 'bonus');
    }
    if (air > 0.9 && !REDUCED_MOTION) this.cameras.main.shake(120, 0.002);
  }

  private collect(kind: string, sprite: Phaser.GameObjects.Image): void {
    const { x, y } = sprite;
    let label = '';
    let color = '#ffffff';
    if (kind === 'gem') {
      this.gems += 1; label = '+1 GEM'; color = '#c99bff';
      audio.gem();
      this.ring.emitParticleAt(x, y, 1);
      this.sparkle.setParticleTint(0xd2a8ff);
    } else {
      const v = Math.round(Pickups.valueOf(kind as never) * this.world.coinMultiplier);
      audio.coin(kind as 'bronze' | 'silver' | 'gold');
      this.coins += v; label = `+${v}`; color = kind === 'gold' ? '#ffd23a' : kind === 'silver' ? '#e8eef5' : '#f0a46a';
      this.nitro = Math.min(100, this.nitro + NITRO.coinFill);
      this.sparkle.setParticleTint(kind === 'gold' ? 0xffe066 : kind === 'silver' ? 0xffffff : 0xffc08a);
    }
    this.sparkle.emitParticleAt(x, y, Math.ceil((kind === 'gem' ? 14 : 5) * this.q.particles));
    if (kind !== 'bronze') this.jeep.driver.react('happy', 0.6);
    // the pickup flies up and fades instead of just vanishing
    this.tweens.add({ targets: sprite, y: y - 60, alpha: 0, scale: sprite.scaleY * 1.4, duration: 380, ease: 'Cubic.easeOut', onComplete: () => sprite.destroy() });
    const t = this.add.text(x, y - 20, label, { fontFamily: '"Overpass", system-ui, sans-serif', fontSize: kind.length > 4 ? '26px' : '24px', color, fontStyle: '600', stroke: '#0e121a', strokeThickness: 4 }).setOrigin(0.5).setDepth(8);
    this.tweens.add({ targets: t, y: y - 90, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  private updateEffects(dt: number, alive: boolean): void {
    const j = this.jeep;
    // tyre dust from the rear wheel when it's digging in
    this.dustTimer -= dt;
    const rear = j.wheels[0];
    if (!rear) { this.updateExhaust(dt, alive); return; }
    if (j.contacts[0] > 0 && j.wheelSpin > 0.25 && Math.abs(j.speed) > 1.2 && this.dustTimer <= 0) {
      this.dust.emitParticleAt(rear.position.x - 10, rear.position.y + j.stats.wheelRadius[0] - 4, 1);
      this.dustTimer = 0.05 / Math.min(1.5, j.wheelSpin + 0.3);
    }
    // skidding: rear tyre speed differs from ground speed (wheelspin or locked brakes)
    const tyre = rear.angularVelocity * j.stats.wheelRadius[0];
    const slip = j.contacts[0] > 0 ? Math.abs(tyre - j.speed) : 0;
    const locked = j.contacts[0] > 0 && alive && controls.brake && Math.abs(j.speed) > 3;
    this.skidLevel += (Math.min(1, Math.max(0, (slip - 2.5) / 6) + (locked ? 0.6 : 0)) - this.skidLevel) * Math.min(1, dt * 12);
    this.skidTimer -= dt;
    if (this.q.skidMarks && this.skidLevel > 0.35 && this.skidTimer <= 0) {
      this.skidTimer = 0.03;
      const x = rear.position.x, y = this.terrain.heightAt(x);
      const mark = this.skids.length > 120 ? this.skids.shift()! : this.add.image(0, 0, 'skid').setDepth(2.5);
      mark.setPosition(x, y + 1).setRotation(this.terrain.slopeAt(x)).setAlpha(0.45 * this.skidLevel).setScale(0.6, 0.5);
      this.skids.push(mark);
      if (Math.random() < 0.4) this.dust.emitParticleAt(x, y, 1);
    }
    this.updateExhaust(dt, alive);
  }

  private updateExhaust(dt: number, alive: boolean): void {
    const j = this.jeep;
    const ex = j.exhaust();
    // exhaust smoke while throttling
    this.smokeTimer -= dt;
    if (alive && this.smokeTimer <= 0 && !j.stats.hover) {
      // idling putters; stamping on the gas (engine still slow) coughs out the thickest cloud; nitro pours it out
      const load = controls.gas ? 1 - 0.55 * j.wheelSpin : 0;
      this.puffSize = j.boosting ? 1.25 : controls.gas ? 0.65 + 0.5 * load : 0.45;
      this.smoke.emitParticleAt(ex.x, ex.y, j.boosting || (controls.gas && !this.wasGas) ? Math.ceil(4 * this.q.particles) : 1);
      this.smokeTimer = (j.boosting ? 0.03 : controls.gas ? 0.05 : 0.22) / Math.max(0.5, this.q.particles);
    }
    this.wasGas = alive && controls.gas;
    // nitro flames out of the exhaust
    if (j.boosting) {
      this.flameAngle = Phaser.Math.RadToDeg(ex.angle) + 180;
      this.flame.emitParticleAt(ex.x, ex.y, Math.max(1, Math.round(3 * this.q.particles)));
      if (Math.random() < 0.5 * this.q.particles) {
        const view = this.cameras.main.worldView;
        this.speedLines.emitParticleAt(view.right, view.y + Math.random() * view.height, 1);
      }
      if (!this.wasBoosting) audio.nitroStart();
    }
    this.wasBoosting = j.boosting;
    // a hot or failing engine smokes before it gives up
    if (alive && (this.cond.heat > 0.75 || this.cond.engine < DAMAGE.failing) && Math.random() < 0.25) this.smoke.emitParticleAt(j.x + 48 * Math.cos(j.angle), j.y - 12, 1);
    if (this.crashed || this.broken) this.crashSmoke.setPosition(j.x + 40 * Math.cos(j.angle), j.y + 40 * Math.sin(j.angle));
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    const { width: w, height: h } = this.scale;
    // tall portrait phones frame the vehicle a little closer so it doesn't read as a speck in a big sky
    const base = Phaser.Math.Clamp(h > w * 1.2 ? Math.min(w / 875, h / 620) : Math.min(w / 1050, h / 620), 0.35 * DPR, 1.7 * DPR);
    const speedOut = Math.min(0.2, Math.abs(this.jeep.speed) / 22 * 0.2);
    const target = base * (1 - speedOut);
    this.zoomNow += (target - this.zoomNow) * Math.min(1, dt * 1.5);
    cam.setZoom(this.zoomNow);
    const look = Phaser.Math.Clamp(this.jeep.speed * 10, -120, 260) + (w * 0.14) / this.zoomNow;
    const tx = this.jeep.view.x + look, ty = this.jeep.view.y - 40 / (this.zoomNow / DPR);
    const k = 1 - Math.pow(0.0015, dt);
    this.camPos.x += (tx - this.camPos.x) * k;
    this.camPos.y += (ty - this.camPos.y) * k;
    cam.centerOn(this.camPos.x, this.camPos.y);
  }

  private crash(): void {
    this.crashed = true;
    this.jeep.loosen();
    const hp = this.jeep.head.position, st = this.jeep.stats, cv = this.jeep.chassis.velocity;
    if (!st.closedCab) this.jeep.driver.eject(cv.x, cv.y, this.world.gravity, (x) => this.terrain.heightAt(x));
    this.sparks.emitParticleAt(hp.x, hp.y, 26);
    if (!REDUCED_MOTION) this.cameras.main.shake(260, 0.012);
    audio.crash();
    audio.stopDrive();
    this.crashSmoke.start();
    bus.emit('crash');
    this.time.delayedCall(1700, () => this.endRun('driver-down'));
  }

  private finish(reason: GameOverReason): void {
    if (this.over) return;
    this.over = true;
    const distance = Math.floor(this.maxX / PX_PER_METRE);
    if (this.cfg.live) {
      void finishRace(this.maxX / PX_PER_METRE, serverNow() - this.cfg.live.go);
      audio.stopDrive(); audio.playMusic('menu');
      bus.emit('live-over');
      return;
    }
    const race = this.cfg.race;
    if (race) {
      // races bank nothing and post to no board: the result is the race
      const r = raceResult(race, this.maxX / PX_PER_METRE, (this.raceSteps * 1000) / 60, reason === 'finished' && this.maxX / PX_PER_METRE < RACE_M);
      const ghost = this.rec?.ghost();
      audio.stopDrive();
      audio.jingle(r.won ? 'record' : 'over');
      audio.playMusic('menu');
      if (r.won) this.jeep.driver.cheer();
      if (r.won) countRaceWin();
      bus.emit('race-over', r);
      if (ghost) void settleRace(r, ghost, this.jeep.stats.id).then((s) => bus.emit('race-settled', s));
      return;
    }
    const summary = { worldId: this.world.id, vehicleId: this.jeep.stats.id, distance, coins: this.coins, gems: this.gems, flips: this.flips, airTime: Math.round(this.totalAir * 10) / 10 };
    const ev = this.cfg.event;
    const prevBest = ev ? eventStore.get().best[ev.id] ?? 0 : profile.get().best[this.world.id] ?? 0;
    const best = Math.max(prevBest, distance), newRecord = distance > prevBest;
    this.best = best;
    // event runs keep their own bests and bank nothing; normal runs bank in the background
    // (server-validated when signed in) and the HUD updates when it answers
    const time = reason === 'finished' ? Math.round(this.runTime * 10) / 10 : undefined;
    if (ev) {
      const res: EventResult = ev.test
        ? { best: distance, newBest: false, reached: 0, firstClear: false, streak: 0, time }
        : recordEvent(ev, distance, Date.now(), time);
      setTimeout(() => bus.emit('event-result', ev, res), 0);
    }
    else void bankRun(summary).then((res) => bus.emit('banked', res));
    // a top-50 world run becomes the player's ghost for online races
    if (!ev && !this.cfg.lineup && this.rec) void afterWorldRun(this.world.id, this.jeep.stats.id, this.rec.ghost(), distance);
    // global leaderboards: world runs, the daily challenge and the weekly event (never custom tracks or test drives)
    runEnded({ worldId: this.world.id, event: ev, lineup: this.cfg.lineup }, distance);
    audio.stopDrive();
    audio.jingle(newRecord || reason === 'finished' ? 'record' : 'over');
    audio.playMusic('menu');
    if (newRecord || reason === 'finished') this.jeep.driver.cheer();
    bus.emit('gameover', { reason, failure: reason !== 'finished' && this.broken ? PART_FAIL[this.broken] : undefined, worldId: this.world.id, vehicleId: this.jeep.stats.id, distance, coins: this.coins, gems: this.gems, flips: this.flips, airTime: this.totalAir, best: this.best, newRecord: newRecord && !ev?.test, time });
  }

  private publishHud(): void {
    const j = this.jeep;
    for (const p of PARTS) hud[p] = this.cond[p];
    hud.heat = this.cond.heat;
    hud.slowDown = !this.over && !this.crashed && !this.broken && j.speed > DAMAGE.safeHazardSpeed && this.pickups.nextHazard(j.x) < 420;
    hud.coins = this.coins;
    hud.gems = this.gems;
    hud.distance = Math.floor(this.maxX / PX_PER_METRE);
    hud.best = this.best;
    // engine revs: wheel spin plus a free-rev when the throttle is open in the air or slipping
    const freeRev = controls.gas && !this.over && !this.broken ? (j.grounded ? 0.12 : 0.35) : 0;
    const target = Math.min(1, 0.1 + j.wheelSpin * 0.8 + freeRev);
    hud.rpm += (target - hud.rpm) * 0.2;
    hud.boost = this.nitro / 100;
    hud.boosting = j.boosting;
    hud.speedKmh = Math.round(Math.abs(j.speed) * 60 / PX_PER_METRE * 3.6);
  }
}
