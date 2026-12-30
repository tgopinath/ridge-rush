/**
 * Hill Ride audio. Web Audio only, no library.
 *
 * - Engine, skid, wind, birds, nitro, coins, gems, warnings, jingles and both music tracks are
 *   synthesised here (original, licence-free).
 * - Impacts (crash, landings, clank, spring, UI click) are CC0 clips from OpenGameArt
 *   (see ASSET_CREDITS.md). Each clip has a synth fallback, so a browser that can't decode
 *   OGG (older Safari) still hears something.
 */
import { loadSettings, type Settings } from './settings';

const clipUrls = import.meta.glob('@assets/audio/sfx/*.ogg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const CLIPS: Record<string, string> = {};
for (const [path, url] of Object.entries(clipUrls)) CLIPS[path.split('/').pop()!.replace('.ogg', '')] = url;

type Track = 'drive' | 'menu';

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12); // MIDI → Hz

class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private amb!: GainNode;
  private noise!: AudioBuffer;
  private buffers = new Map<string, AudioBuffer>();
  settings: Settings = loadSettings();

  // continuous voices
  private eng?: { o1: OscillatorNode; o2: OscillatorNode; lfo: OscillatorNode; lfoGain: GainNode; filter: BiquadFilterNode; gain: GainNode; intake: GainNode; intakeFilter: BiquadFilterNode };
  private skidV?: { gain: GainNode; filter: BiquadFilterNode };
  private windV?: { gain: GainNode; filter: BiquadFilterNode };
  private nitroV?: { gain: GainNode; filter: BiquadFilterNode };
  private birdTimer = 0;

  // music sequencer
  private track: Track | null = null;
  private pending: Track | null = null;
  private step = 0;
  private nextTime = 0;
  private seqTimer = 0;

  /** Must be called from a user gesture (browsers block audio until then). */
  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      this.ctx = ctx;
      this.master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp).connect(ctx.destination);
      this.music = ctx.createGain(); this.music.connect(this.master);
      this.sfx = ctx.createGain(); this.sfx.connect(this.master);
      this.amb = ctx.createGain(); this.amb.connect(this.master);
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.applySettings(this.settings);
      void this.loadClips();
      this.startLoops();
      if (this.pending) this.playMusic(this.pending);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  applySettings(s: Settings): void {
    this.settings = s;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(s.musicOn ? s.music * 0.55 : 0, t, 0.05);
    this.sfx.gain.setTargetAtTime(s.sfxOn ? s.sfx : 0, t, 0.05);
    this.amb.gain.setTargetAtTime(s.sfxOn ? s.sfx * 0.7 : 0, t, 0.05);
  }

  private async loadClips(): Promise<void> {
    const ctx = this.ctx!;
    await Promise.all(Object.entries(CLIPS).map(async ([name, url]) => {
      try {
        const buf = await (await fetch(url)).arrayBuffer();
        this.buffers.set(name, await ctx.decodeAudioData(buf));
      } catch { /* no OGG support: synth fallback is used */ }
    }));
  }

  /** Pause everything (game paused / tab hidden) without tearing the graph down. */
  suspend(): void { void this.ctx?.suspend(); }
  resume(): void { if (this.ctx?.state === 'suspended') void this.ctx.resume(); }

  // ------------------------------------------------------------------ helpers
  private now(): number { return this.ctx!.currentTime; }

  private clip(name: string, vol = 1, rate = 1): boolean {
    const buf = this.buffers.get(name);
    if (!this.ctx || !buf) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.playbackRate.value = rate;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(g).connect(this.sfx);
    src.start();
    return true;
  }

  private tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; at?: number; slide?: number; out?: AudioNode; attack?: number } = {}): void {
    const ctx = this.ctx!;
    const t = opts.at ?? ctx.currentTime;
    const o = ctx.createOscillator(); o.type = opts.type ?? 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (opts.slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * opts.slide), t + dur);
    const g = ctx.createGain();
    const v = opts.vol ?? 0.3, a = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(opts.out ?? this.sfx);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private burst(dur: number, opts: { freq?: number; q?: number; type?: BiquadFilterType; vol?: number; at?: number; sweepTo?: number; out?: AudioNode } = {}): void {
    const ctx = this.ctx!;
    const t = opts.at ?? ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const f = ctx.createBiquadFilter(); f.type = opts.type ?? 'bandpass'; f.Q.value = opts.q ?? 1;
    f.frequency.setValueAtTime(opts.freq ?? 1000, t);
    if (opts.sweepTo) f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.vol ?? 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(opts.out ?? this.sfx);
    src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }

  private loopNoise(type: BiquadFilterType, freq: number, q: number, out: AudioNode): { gain: GainNode; filter: BiquadFilterNode } {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const gain = ctx.createGain(); gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(out);
    src.start();
    return { gain, filter };
  }

  // ------------------------------------------------------------------ continuous layers
  private startLoops(): void {
    const ctx = this.ctx!;
    // Engine: two detuned oscillators, a "firing" LFO that chops the amplitude, low-pass that opens with revs.
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
    const o2 = ctx.createOscillator(); o2.type = 'square';
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 3;
    const pre = ctx.createGain(); pre.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.type = 'square';
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.22;
    lfo.connect(lfoGain).connect(pre.gain);
    const gain = ctx.createGain(); gain.gain.value = 0;
    o1.connect(pre); o2.connect(pre); pre.connect(filter).connect(gain).connect(this.sfx);
    o1.start(); o2.start(); lfo.start();
    const intake = this.loopNoise('bandpass', 900, 0.7, this.sfx);
    this.eng = { o1, o2, lfo, lfoGain, filter, gain, intake: intake.gain, intakeFilter: intake.filter };

    this.skidV = this.loopNoise('bandpass', 2200, 1.4, this.sfx);
    this.nitroV = this.loopNoise('highpass', 1200, 0.5, this.sfx);
    this.windV = this.loopNoise('lowpass', 420, 0.6, this.amb);
  }

  /** Called every frame while racing. rpm 0..1, throttle 0..1, speed 0..1 of top speed. */
  updateDrive(p: { rpm: number; throttle: number; running: boolean; skid: number; boosting: boolean; speed: number }): void {
    if (!this.ctx || !this.eng) return;
    const t = this.now(), e = this.eng, k = 0.06;
    const f = 34 + p.rpm * 150;
    e.o1.frequency.setTargetAtTime(f, t, k);
    e.o2.frequency.setTargetAtTime(f * 0.5 * 1.006, t, k);
    e.lfo.frequency.setTargetAtTime(f * 0.5, t, k);
    e.filter.frequency.setTargetAtTime(240 + p.rpm * 1700 + p.throttle * 600, t, k);
    e.gain.gain.setTargetAtTime(p.running ? 0.1 + p.throttle * 0.08 + p.rpm * 0.05 : 0, t, p.running ? 0.08 : 0.4);
    e.intake.gain.setTargetAtTime(p.running ? p.throttle * 0.05 * (0.5 + p.rpm) : 0, t, 0.1);
    e.intakeFilter.frequency.setTargetAtTime(600 + p.rpm * 1800, t, 0.1);
    this.skidV!.gain.gain.setTargetAtTime(Math.min(0.22, p.skid * 0.25), t, 0.05);
    this.nitroV!.gain.gain.setTargetAtTime(p.boosting ? 0.12 : 0, t, p.boosting ? 0.03 : 0.15);
    this.nitroV!.filter.frequency.setTargetAtTime(p.boosting ? 900 + p.rpm * 1500 : 1200, t, 0.1);
    this.windV!.gain.gain.setTargetAtTime(0.025 + p.speed * 0.12, t, 0.3);
    this.windV!.filter.frequency.setTargetAtTime(320 + p.speed * 900, t, 0.3);
    // birdsong now and then when cruising slowly
    if (t > this.birdTimer) {
      this.birdTimer = t + 4 + Math.random() * 7;
      if (p.speed < 0.6 && this.settings.sfxOn) this.bird();
    }
  }

  /** Silence the engine and skid (game over, restart). */
  stopDrive(): void { this.updateDrive({ rpm: 0, throttle: 0, running: false, skid: 0, boosting: false, speed: 0 }); }

  private bird(): void {
    const t = this.now() + 0.05;
    const base = 2600 + Math.random() * 1400;
    const n = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) this.tone(base, 0.09, { at: t + i * 0.13, slide: 1.35, vol: 0.05, out: this.amb });
  }

  // ------------------------------------------------------------------ one-shots
  coin(kind: 'bronze' | 'silver' | 'gold'): void {
    if (!this.ctx) return;
    const base = kind === 'gold' ? 84 : kind === 'silver' ? 81 : 76;
    this.tone(NOTE(base), 0.09, { type: 'square', vol: 0.09 });
    this.tone(NOTE(base + 7), 0.22, { type: 'square', vol: 0.09, at: this.now() + 0.06 });
  }

  gem(): void {
    if (!this.ctx) return;
    [88, 91, 95, 100].forEach((n, i) => this.tone(NOTE(n), 0.3, { type: 'triangle', vol: 0.14, at: this.now() + i * 0.06 }));
  }

  checkpoint(): void {
    if (!this.ctx) return;
    const t = this.now();
    for (let i = 0; i < 5; i++) this.tone(260 - i * 25, 0.08, { type: 'sine', vol: 0.18, at: t + i * 0.055, slide: 1.8 });
    this.tone(NOTE(79), 0.25, { type: 'triangle', vol: 0.12, at: t + 0.3 });
    this.tone(NOTE(84), 0.35, { type: 'triangle', vol: 0.12, at: t + 0.38 });
  }

  jump(): void { if (this.ctx) this.burst(0.35, { freq: 500, sweepTo: 1800, q: 0.8, vol: 0.12 }); }

  land(force: number): void {
    if (!this.ctx) return;
    const v = Math.min(1, 0.35 + force * 0.4);
    if (!this.clip(force > 1 ? 'land-hard' : 'land-soft', v)) this.tone(110, 0.2, { slide: 0.4, vol: 0.4 * v });
    if (force > 0.6 && !this.clip('spring', 0.3 * v, 1.1)) this.tone(300, 0.25, { slide: 2, vol: 0.06 });
  }

  clank(): void { if (this.ctx && !this.clip('clank', 0.5, 0.9 + Math.random() * 0.2)) this.burst(0.12, { freq: 3000, q: 6, vol: 0.2 }); }

  crash(): void {
    if (!this.ctx) return;
    if (!this.clip('crash-boom', 0.7)) this.burst(0.6, { type: 'lowpass', freq: 1200, sweepTo: 80, vol: 0.6 });
    if (!this.clip('crash-crunch', 0.6)) this.burst(0.4, { freq: 2500, q: 3, vol: 0.3 });
  }

  nitroStart(): void { if (this.ctx) this.burst(0.4, { type: 'highpass', freq: 600, sweepTo: 4000, vol: 0.18 }); }

  click(): void { if (this.ctx && !this.clip('click', 0.6)) this.tone(1200, 0.05, { type: 'square', vol: 0.05 }); }

  warn(): void { if (this.ctx) { this.tone(NOTE(76), 0.14, { type: 'square', vol: 0.07 }); this.tone(NOTE(72), 0.2, { type: 'square', vol: 0.07, at: this.now() + 0.16 }); } }

  jingle(kind: 'record' | 'over' | 'flip'): void {
    if (!this.ctx) return;
    const t = this.now() + 0.05;
    const seq = kind === 'record' ? [72, 76, 79, 84, 88] : kind === 'flip' ? [79, 84, 88] : [72, 67, 64, 60];
    const gap = kind === 'over' ? 0.18 : 0.1;
    seq.forEach((n, i) => {
      this.tone(NOTE(n), 0.3, { type: 'square', vol: 0.08, at: t + i * gap });
      this.tone(NOTE(n - 12), 0.3, { type: 'triangle', vol: 0.1, at: t + i * gap });
    });
    if (kind === 'record') [72, 76, 79].forEach((n) => this.tone(NOTE(n), 1.0, { type: 'triangle', vol: 0.08, at: t + seq.length * gap }));
  }

  // ------------------------------------------------------------------ music
  /** Two original procedural tracks: an upbeat 'drive' loop and a mellow 'menu' loop. */
  playMusic(track: Track): void {
    this.pending = track;
    if (!this.ctx || this.track === track) return;
    this.track = track;
    this.step = 0;
    this.nextTime = this.now() + 0.1;
    if (!this.seqTimer) this.seqTimer = window.setInterval(() => this.schedule(), 25);
  }

  stopMusic(): void { this.track = null; clearInterval(this.seqTimer); this.seqTimer = 0; }

  private schedule(): void {
    if (!this.ctx || !this.track || this.ctx.state !== 'running') return;
    const drive = this.track === 'drive';
    const bpm = drive ? 128 : 92;
    const sixteenth = 60 / bpm / 4;
    // I – V – vi – IV in C (drive) / vi – IV – I – V (menu), one bar each
    const prog = drive ? [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]] : [[45, 48, 52], [41, 45, 48], [48, 52, 55], [43, 47, 50]];
    const lead = drive
      ? [72, -1, 76, 79, -1, 76, 74, -1, 71, -1, 74, 79, -1, 74, 71, -1, 69, -1, 72, 76, -1, 72, 69, -1, 65, -1, 69, 72, 74, -1, 72, -1]
      : [76, -1, -1, 72, -1, -1, 74, -1, 72, -1, -1, 69, -1, -1, 67, -1];
    while (this.nextTime < this.now() + 0.12) {
      const s = this.step, t = this.nextTime;
      const bar = Math.floor(s / 16) % 4, beat16 = s % 16;
      const chord = prog[bar];
      const out = this.music;
      if (drive) {
        if (beat16 % 4 === 0) this.tone(150, 0.18, { slide: 0.3, vol: 0.5, at: t, out }); // kick
        if (beat16 % 8 === 4) this.burst(0.12, { type: 'highpass', freq: 1500, vol: 0.18, at: t, out }); // snare
        if (beat16 % 2 === 1) this.burst(0.04, { type: 'highpass', freq: 7000, vol: 0.07, at: t, out }); // hat
        if (beat16 % 2 === 0) this.tone(NOTE(chord[0] - 12 + (beat16 % 8 === 6 ? 7 : 0)), sixteenth * 1.8, { type: 'triangle', vol: 0.22, at: t, out }); // bass
        if (beat16 === 2 || beat16 === 6 || beat16 === 10 || beat16 === 14) chord.forEach((n) => this.tone(NOTE(n + 12), sixteenth * 1.5, { type: 'square', vol: 0.025, at: t, out })); // off-beat stabs
        const ln = lead[(s % 64) >> 1];
        if (s % 2 === 0 && ln > 0 && Math.floor(s / 64) % 2 === 1) this.tone(NOTE(ln), sixteenth * 2.4, { type: 'square', vol: 0.045, at: t, out });
      } else {
        if (beat16 === 0) chord.forEach((n) => this.tone(NOTE(n + 12), sixteenth * 14, { type: 'triangle', vol: 0.05, at: t, out, attack: 0.15 }));
        if (beat16 % 4 === 0) this.tone(NOTE(chord[0] - 12), sixteenth * 3.5, { type: 'sine', vol: 0.2, at: t, out });
        if (beat16 % 2 === 0) this.tone(NOTE(chord[(beat16 / 2) % 3] + 24), sixteenth * 1.5, { type: 'sine', vol: 0.03, at: t, out });
        const ln = lead[s % 16];
        if (ln > 0 && bar % 2 === 1) this.tone(NOTE(ln), sixteenth * 3, { type: 'triangle', vol: 0.05, at: t, out });
      }
      this.nextTime += sixteenth;
      this.step++;
    }
  }
}

export const audio = new AudioEngine();
