/* ---------- Tracks saved on this device ----------
   A small list in localStorage. The editor saves as you go, so a test drive (which tears
   the menu down) can come straight back to the same track. */
import { normalizeTrack, type CustomTrack } from './customTrack';

export interface SavedTrack { id: string; updatedAt: number; track: CustomTrack }
interface Data { tracks: SavedTrack[] }

const KEY = 'hill-ride-tracks';
export const MAX_SAVED = 40;

function read(): Data {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '') as Data;
    if (d && Array.isArray(d.tracks)) return { tracks: d.tracks.filter((t) => t && t.id && t.track && Array.isArray(t.track.points)) };
  } catch { /* fresh */ }
  return { tracks: [] };
}

let cache = read();
const listeners = new Set<() => void>();
function write(d: Data): void {
  cache = d;
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage full or private mode: keep it in memory */ }
  listeners.forEach((f) => f());
}

export const newTrackId = () => `t${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

export const trackStore = {
  get: () => cache,
  subscribe: (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  find: (id: string) => cache.tracks.find((t) => t.id === id) ?? null,
  /** Saves (or updates) a track; newest first. Oldest ones fall off past MAX_SAVED. */
  save(id: string, track: CustomTrack, now = Date.now()): void {
    const rest = cache.tracks.filter((t) => t.id !== id);
    write({ tracks: [{ id, updatedAt: now, track: normalizeTrack(track) }, ...rest].slice(0, MAX_SAVED) });
  },
  remove(id: string): void { write({ tracks: cache.tracks.filter((t) => t.id !== id) }); },
};

/** Set before a test drive; read once when the menu comes back so the editor reopens. */
export const editorSession = {
  openId: null as string | null,
  reopen: false,
  /** undo/redo stacks kept in memory across a test drive (same page session only) */
  history: null as null | { id: string; past: CustomTrack[]; future: CustomTrack[] },
};
