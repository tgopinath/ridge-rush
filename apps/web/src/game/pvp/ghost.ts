/* ---------- Ghosts: compact recordings of a run, for races against real players ----------
   Matter.js steps the same way on one machine, but a ghost recorded in Chrome on Android has to
   replay in Safari on an iPhone, and the JS engines may round Math.sin/cos and friends differently,
   so a re-simulation would drift apart within seconds. Ghosts are therefore POSE PLAYBACK: the
   chassis position and angle 10 times a second (plus the pedals, to draw brake lights and nitro),
   interpolated on playback. Nothing is simulated for the ghost, so it can't drift.

   Wire format (version 1), before base64url:
     [fmt=1][hz][varint n][zz x0][zz y0][zz a0][in0]
     then per sample: [zz dx][zz dy][varint zz(da)*8 + inputs]
   x/y are whole pixels relative to the start line (30 px = 1 m), a is the angle in 1/4096 turns,
   inputs are bits (1 gas, 2 brake, 4 nitro). Deltas are zig-zag varints. The bytes are then
   deflated when the browser can (CompressionStream), and the string starts with 'D' (deflated)
   or 'R' (raw), so either side can read both. A 1 km run is ~1–2 KB. */
import { PX_PER_METRE } from '@shared/constants/game';

export const GHOST_FMT = 1;
/** Samples per second, and physics steps (60 Hz) per sample. */
export const GHOST_HZ = 10;
export const STEPS_PER_SAMPLE = 60 / GHOST_HZ;
/** A race is a sprint to this many metres on a world's course. */
export const RACE_M = 1000;
/** Longest run a ghost keeps (10 minutes), and the Firestore rules' cap on the encoded string. */
export const MAX_RACE_MS = 600_000;
export const MAX_SAMPLES = (MAX_RACE_MS / 1000) * GHOST_HZ;
export const MAX_DATA_CHARS = 40_000;
/** Faster than this (m/s, ~216 km/h) is not a real run; the rules use the same limit. */
export const MAX_SPEED_MS = 60;
const ANGLE_UNITS = 4096;

export const INPUT = { gas: 1, brake: 2, nitro: 4 } as const;
export interface Pose { x: number; y: number; a: number; in: number }
export interface Ghost { fmt: number; hz: number; samples: Pose[] }

// ---------------------------------------------------------------- race score
/** One number that orders runs (higher wins): metres until the finish, then the finish time. */
export function raceScore(metres: number, ms: number): number {
  const d = Math.max(0, Math.floor(metres));
  if (d < RACE_M) return d;
  return RACE_M + Math.floor((MAX_RACE_MS - Math.min(Math.max(ms, 0), MAX_RACE_MS)) / 100);
}
export const MAX_SCORE = raceScore(RACE_M, 0);

/** Human summary of a score: "1:23.4" for a finish, "640 m" otherwise. */
export function formatScore(score: number): string {
  if (score < RACE_M) return `${score} m`;
  const ms = MAX_RACE_MS - (score - RACE_M) * 100;
  const s = ms / 1000, m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, '0')}`;
}

// ---------------------------------------------------------------- recording
/** Records one sample every STEPS_PER_SAMPLE physics steps. x is relative to the start line. */
export class GhostRecorder {
  readonly samples: Pose[] = [];
  private steps = 0;
  constructor(private startX: number) {}
  /** Call once per fixed physics step. Returns false once the recording is full. */
  step(x: number, y: number, a: number, inputs: number): boolean {
    if (this.samples.length >= MAX_SAMPLES) return false;
    if (this.steps++ % STEPS_PER_SAMPLE === 0) this.samples.push({ x: x - this.startX, y, a, in: inputs & 7 });
    return true;
  }
  ghost(): Ghost { return { fmt: GHOST_FMT, hz: GHOST_HZ, samples: this.samples.slice() }; }
}

/** Metres reached (capped at the finish) and the time it took (ms), from the samples. */
export function summarize(g: Ghost): { d: number; t: number } {
  const finishX = RACE_M * PX_PER_METRE;
  let maxX = 0;
  for (let i = 0; i < g.samples.length; i++) {
    const s = g.samples[i];
    if (s.x >= finishX) {
      const p = i > 0 ? g.samples[i - 1] : s;
      const f = s.x === p.x ? 0 : (finishX - p.x) / (s.x - p.x);
      return { d: RACE_M, t: Math.max(100, Math.round(((i - 1 + f) * 1000) / g.hz)) };
    }
    maxX = Math.max(maxX, s.x);
  }
  return { d: Math.min(RACE_M - 1, Math.floor(maxX / PX_PER_METRE)), t: Math.max(100, Math.round(((g.samples.length - 1) * 1000) / g.hz)) };
}

/** Drop everything after the ghost crosses the finish (a race only needs the sprint). */
export function trimToFinish(g: Ghost): Ghost {
  const finishX = RACE_M * PX_PER_METRE;
  const i = g.samples.findIndex((s) => s.x >= finishX);
  return i < 0 ? g : { ...g, samples: g.samples.slice(0, i + 1) };
}

// ---------------------------------------------------------------- playback
/** Where the ghost is t seconds after the start: interpolated pose, metres so far and whether it has stopped. */
export function poseAt(g: Ghost, tSec: number): Pose & { done: boolean; metres: number } {
  const n = g.samples.length;
  if (!n) return { x: 0, y: 0, a: 0, in: 0, done: true, metres: 0 };
  const f = Math.max(0, tSec * g.hz);
  const i = Math.floor(f);
  if (i >= n - 1) {
    const s = g.samples[n - 1];
    return { ...s, done: true, metres: maxMetres(g, n - 1) };
  }
  const a = g.samples[i], b = g.samples[i + 1], k = f - i;
  const x = a.x + (b.x - a.x) * k;
  return { x, y: a.y + (b.y - a.y) * k, a: a.a + (b.a - a.a) * k, in: k < 0.5 ? a.in : b.in, done: false, metres: Math.max(maxMetres(g, i), x / PX_PER_METRE) };
}

const maxCache = new WeakMap<Ghost, Float64Array>();
function maxMetres(g: Ghost, i: number): number {
  let m = maxCache.get(g);
  if (!m) {
    m = new Float64Array(g.samples.length);
    let best = 0;
    g.samples.forEach((s, j) => { best = Math.max(best, s.x / PX_PER_METRE); m![j] = best; });
    maxCache.set(g, m);
  }
  return m[Math.min(i, m.length - 1)] ?? 0;
}

/** Seconds the ghost took to first reach `metres`, or null if it never did. */
export function timeToReach(g: Ghost, metres: number): number | null {
  const x = metres * PX_PER_METRE;
  for (let i = 0; i < g.samples.length; i++) {
    const s = g.samples[i];
    if (s.x >= x) {
      if (i === 0) return 0;
      const p = g.samples[i - 1];
      const f = s.x === p.x ? 0 : (x - p.x) / (s.x - p.x);
      return (i - 1 + f) / g.hz;
    }
  }
  return null;
}

/** Live gap for the HUD: metres ahead (+) or behind (−), and seconds ahead (+) or behind (−) at the player's spot. */
export function gap(g: Ghost, tSec: number, myMetres: number): { metres: number; seconds: number | null } {
  const p = poseAt(g, tSec);
  const t = timeToReach(g, myMetres);
  return { metres: myMetres - p.metres, seconds: t === null ? null : t - tSec };
}

// ---------------------------------------------------------------- encoding
const zz = (n: number) => (n >= 0 ? n * 2 : -n * 2 - 1);
const unzz = (n: number) => (n % 2 === 0 ? n / 2 : -(n + 1) / 2);
const quantA = (a: number) => Math.round((a / (Math.PI * 2)) * ANGLE_UNITS);

class Writer {
  bytes: number[] = [];
  u(n: number): void { // unsigned LEB128, safe up to 2^53
    let v = Math.floor(n);
    while (v >= 0x80) { this.bytes.push((v % 0x80) | 0x80); v = Math.floor(v / 0x80); }
    this.bytes.push(v);
  }
  s(n: number): void { this.u(zz(Math.round(n))); }
}
class Reader {
  i = 0;
  constructor(private b: Uint8Array) {}
  u(): number {
    let v = 0, mul = 1;
    for (;;) {
      if (this.i >= this.b.length) throw new Error('ghost: truncated');
      const c = this.b[this.i++];
      v += (c & 0x7f) * mul;
      if (c < 0x80) return v;
      mul *= 0x80;
      if (mul > 2 ** 49) throw new Error('ghost: bad varint');
    }
  }
  s(): number { return unzz(this.u()); }
  byte(): number { if (this.i >= this.b.length) throw new Error('ghost: truncated'); return this.b[this.i++]; }
}

/** Samples -> bytes (no compression). */
export function packGhost(g: Ghost): Uint8Array {
  const w = new Writer();
  const s = g.samples.slice(0, MAX_SAMPLES);
  w.bytes.push(GHOST_FMT, g.hz);
  w.u(s.length);
  let px = 0, py = 0, pa = 0;
  s.forEach((p, i) => {
    const x = Math.round(p.x), y = Math.round(p.y), a = quantA(p.a);
    if (i === 0) { w.s(x); w.s(y); w.s(a); w.bytes.push(p.in & 7); }
    else { w.s(x - px); w.s(y - py); w.u(zz(a - pa) * 8 + (p.in & 7)); }
    px = x; py = y; pa = a;
  });
  return Uint8Array.from(w.bytes);
}

/** Bytes -> samples. Throws on anything malformed. */
export function unpackGhost(b: Uint8Array): Ghost {
  const r = new Reader(b);
  const fmt = r.byte();
  if (fmt !== GHOST_FMT) throw new Error(`ghost: unknown format ${fmt}`);
  const hz = r.byte();
  if (hz !== GHOST_HZ) throw new Error('ghost: bad rate');
  const n = r.u();
  if (n > MAX_SAMPLES) throw new Error('ghost: too long');
  const samples: Pose[] = [];
  let x = 0, y = 0, a = 0;
  for (let i = 0; i < n; i++) {
    let inp: number;
    if (i === 0) { x = r.s(); y = r.s(); a = r.s(); inp = r.byte() & 7; }
    else { x += r.s(); y += r.s(); const v = r.u(); inp = v % 8; a += unzz(Math.floor(v / 8)); }
    samples.push({ x, y, a: (a / ANGLE_UNITS) * Math.PI * 2, in: inp });
  }
  if (r.i !== b.length) throw new Error('ghost: trailing bytes');
  return { fmt, hz, samples };
}

const b64url = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s: string) => {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new Error('ghost: bad characters');
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function pipe(b: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([b as BlobPart]).stream().pipeThrough(stream as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
const canDeflate = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

/** Ghost -> short string for Firestore ('D' + deflated or 'R' + raw, base64url). */
export async function encodeGhost(g: Ghost, opts: { deflate?: boolean } = {}): Promise<string> {
  const raw = packGhost(g);
  if (opts.deflate !== false && canDeflate()) {
    try {
      const z = await pipe(raw, new CompressionStream('deflate-raw'));
      if (z.length < raw.length) return 'D' + b64url(z);
    } catch { /* fall back to raw */ }
  }
  return 'R' + b64url(raw);
}

/** String -> ghost. Rejects anything malformed or too big. */
export async function decodeGhost(s: string): Promise<Ghost> {
  if (typeof s !== 'string' || s.length < 2 || s.length > MAX_DATA_CHARS) throw new Error('ghost: bad size');
  const body = unb64url(s.slice(1));
  if (s[0] === 'R') return unpackGhost(body);
  if (s[0] === 'D') {
    if (!canDeflate()) throw new Error('ghost: this browser cannot inflate');
    return unpackGhost(await pipe(body, new DecompressionStream('deflate-raw')));
  }
  throw new Error('ghost: unknown encoding');
}
