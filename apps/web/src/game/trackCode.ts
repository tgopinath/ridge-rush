/* ---------- Share codes for hand-drawn tracks ----------
   Old slider codes look like "1.48213.574310" and still load (see events.ts).
   Drawn tracks use "HR2-" + base64url of a small byte string:
     version(2) world smooth*10 nameLen name… pointCount [dx dy*2]… itemCount [kind dx]… checksum
   Numbers are unsigned LEB128 varints; dy is zigzag-encoded. Points and items are stored as
   deltas from the previous one, so a 1 km track with 100 points is roughly 300 characters. */
import { WORLDS } from '@shared/configs/worlds';
import { ITEM_KINDS, normalizeTrack, type CustomTrack, type TrackItem, type TrackPoint } from './customTrack';

export const CODE_PREFIX = 'HR2-';
const VERSION = 2;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function toB64(bytes: number[]): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const chars = i + 2 < bytes.length ? 4 : i + 1 < bytes.length ? 3 : 2;
    for (let c = 0; c < chars; c++) s += B64[(n >> (18 - 6 * c)) & 63];
  }
  return s;
}

function fromB64(s: string): number[] | null {
  const out: number[] = [];
  for (let i = 0; i < s.length; i += 4) {
    const chunk = s.slice(i, i + 4);
    if (chunk.length === 1) return null;
    let n = 0;
    for (let c = 0; c < 4; c++) {
      const v = c < chunk.length ? B64.indexOf(chunk[c]) : 0;
      if (v < 0) return null;
      n = (n << 6) | v;
    }
    out.push((n >> 16) & 255);
    if (chunk.length > 2) out.push((n >> 8) & 255);
    if (chunk.length > 3) out.push(n & 255);
  }
  return out;
}

const zig = (v: number) => (v >= 0 ? v * 2 : -v * 2 - 1);
const unzig = (v: number) => (v % 2 === 0 ? v / 2 : -(v + 1) / 2);

function putVar(out: number[], v: number): void {
  let n = Math.max(0, Math.floor(v));
  while (n >= 128) { out.push((n % 128) | 128); n = Math.floor(n / 128); }
  out.push(n);
}

function checksum(bytes: number[]): number {
  let h = 7;
  for (const b of bytes) h = (h * 31 + b) % 65521;
  return h & 255;
}

export function encodeCustomTrack(input: CustomTrack): string {
  const t = normalizeTrack(input);
  const out: number[] = [VERSION, Math.max(0, WORLDS.findIndex((w) => w.id === t.worldId)), Math.round(t.smooth * 10)];
  const name = [...new TextEncoder().encode(t.name)].slice(0, 96);
  out.push(name.length, ...name);
  putVar(out, t.points.length - 1);
  for (let i = 1; i < t.points.length; i++) {
    putVar(out, t.points[i].x - t.points[i - 1].x);
    putVar(out, zig(Math.round((t.points[i].y - t.points[i - 1].y) * 2)));
  }
  putVar(out, t.items.length);
  let px = 0;
  for (const it of t.items) { out.push(ITEM_KINDS.indexOf(it.kind)); putVar(out, it.x - px); px = it.x; }
  out.push(checksum(out));
  return CODE_PREFIX + toB64(out);
}

export function decodeCustomTrack(code: string): CustomTrack | null {
  const s = code.trim();
  if (!s.toUpperCase().startsWith(CODE_PREFIX)) return null;
  const bytes = fromB64(s.slice(CODE_PREFIX.length));
  if (!bytes || bytes.length < 6) return null;
  if (checksum(bytes.slice(0, -1)) !== bytes[bytes.length - 1]) return null;
  let i = 0;
  const byte = () => { if (i >= bytes.length - 1) throw new Error('short'); return bytes[i++]; };
  const vr = () => { let n = 0, mul = 1; for (let k = 0; k < 5; k++) { const b = byte(); n += (b & 127) * mul; if (b < 128) return n; mul *= 128; } throw new Error('varint'); };
  try {
    if (byte() !== VERSION) return null;
    const world = WORLDS[byte()];
    if (!world) return null;
    const smooth = Math.min(10, byte()) / 10;
    const nameLen = byte();
    const nameBytes: number[] = [];
    for (let k = 0; k < nameLen; k++) nameBytes.push(byte());
    const name = new TextDecoder().decode(new Uint8Array(nameBytes));
    const pc = vr();
    if (pc > 1000) return null;
    const points: TrackPoint[] = [{ x: 0, y: 0 }];
    for (let k = 0; k < pc; k++) { const p = points[points.length - 1]; points.push({ x: p.x + vr(), y: p.y + unzig(vr()) / 2 }); }
    const ic = vr();
    if (ic > 1000) return null;
    const items: TrackItem[] = [];
    let px = 0;
    for (let k = 0; k < ic; k++) {
      const kind = ITEM_KINDS[byte()];
      px += vr();
      if (!kind) return null;
      items.push({ kind, x: px });
    }
    if (i !== bytes.length - 1) return null;
    return normalizeTrack({ name, worldId: world.id, smooth, points, items });
  } catch {
    return null;
  }
}

/** Accepts a bare code, or a pasted share link / message containing ?track=… */
export function extractCode(text: string): string {
  const s = text.trim();
  const m = /[?&]track=([^&#\s]+)/.exec(s);
  if (m) { try { return decodeURIComponent(m[1]); } catch { return m[1]; } }
  const hr = /HR2-[A-Za-z0-9_-]+/i.exec(s);
  if (hr) return hr[0];
  const old = /\b\d\.\d{1,6}\.\d{6}\b/.exec(s);
  return old ? old[0] : s;
}
