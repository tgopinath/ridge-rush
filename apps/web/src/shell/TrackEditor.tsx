import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { WORLDS, WORLD_BY_ID } from '@shared/configs/worlds';
import {
  BUMP, COIN_ROW, ITEM_INFO, LIMITS, RAMP, blankTrack, heightFn, normalizeTrack, sampleGenerated, standardFuelSpots, trackEnd, validateTrack,
  type CustomTrack, type ItemKind, type TrackItem,
} from '../game/customTrack';
import { encodeCustomTrack } from '../game/trackCode';
import { customRun, decodeTrack, trackLink, SHAPE_KEYS, SHAPE_LABELS, type EventRun, type Shape } from '../game/events';
import { editorSession, newTrackId, trackStore } from '../game/trackStore';
import { audio } from '../game/audio';

type Tool = 'ground' | ItemKind;
type Sel = { type: 'point' | 'item'; i: number } | null;
interface View { x: number; ym: number; s: number }
interface Hist { track: CustomTrack; past: CustomTrack[]; future: CustomTrack[] }

const TOOLS: Tool[] = ['ground', 'bronze', 'silver', 'gold', 'gem', 'fuel', 'ramp', 'bump', 'checkpoint', 'finish'];
const TOOL_LABEL: Record<Tool, string> = { ground: 'Ground', bronze: 'Bronze', silver: 'Silver', gold: 'Gold', gem: 'Gem', fuel: 'Fuel', ramp: 'Ramp', bump: 'Bump', checkpoint: 'Checkpoint', finish: 'Finish' };
const COIN_COLOR = { bronze: '#e08a4a', silver: '#e8eef5', gold: '#ffd23a' } as const;
const HIT = 24; // px: finger-sized grab radius
const MAX_HISTORY = 120;
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Item icon height above the ground, metres. */
const ITEM_LIFT: Record<ItemKind, number> = { bronze: 1.7, silver: 1.7, gold: 1.7, gem: 3.3, fuel: 1.3, ramp: 0, bump: 0, checkpoint: 4.6, finish: 6.6 };

/** Slider (old-style) track → editable copy: 1 km of sampled ground, standard fuel cans and a finish. */
export function sliderToTrack(ev: EventRun): CustomTrack {
  const len = 1000;
  return normalizeTrack({
    name: `Copy of ${ev.code ?? 'track'}`.slice(0, LIMITS.maxName), worldId: ev.worldId, smooth: 1,
    points: sampleGenerated({ seed: ev.seed, shape: ev.shape }, len, 10),
    items: [...standardFuelSpots(len).map((x) => ({ kind: 'fuel' as const, x: Math.round(x) })), { kind: 'finish', x: len }],
  });
}

const useTracks = () => useSyncExternalStore(trackStore.subscribe, trackStore.get);

export function TrackEditor({ initial, onClose, onPlay, notify }: {
  initial?: { id?: string; track?: CustomTrack };
  onClose: () => void;
  onPlay: (ev: EventRun) => void;
  notify: (m: string) => void;
}) {
  // ---- which track: the one asked for, else the last one edited, else a fresh one ----
  const [id, setId] = useState(() => initial?.id ?? (initial?.track ? newTrackId() : trackStore.get().tracks[0]?.id ?? newTrackId()));
  const [h, setH] = useState<Hist>(() => {
    const kept = editorSession.history?.id === id && !initial?.track ? editorSession.history : null;
    editorSession.history = null;
    return { track: normalizeTrack(initial?.track ?? trackStore.find(id)?.track ?? blankTrack()), past: kept?.past ?? [], future: kept?.future ?? [] };
  });
  const track = h.track;
  const [tool, setTool] = useState<Tool>('ground');
  const [sel, setSel] = useState<Sel>(null);
  const [sheet, setSheet] = useState<null | 'menu' | 'issues'>(null);
  const deferred = useDeferredValue(track);
  const check = useMemo(() => validateTrack(deferred), [deferred]);
  const world = WORLD_BY_ID[track.worldId] ?? WORLDS[0];

  // ---- history ----
  const commit = useCallback((next: CustomTrack, before?: CustomTrack) => {
    setH((cur) => {
      const n = normalizeTrack(next), prev = before ?? cur.track;
      if (JSON.stringify(n) === JSON.stringify(prev)) return { ...cur, track: n };
      return { track: n, past: [...cur.past, prev].slice(-MAX_HISTORY), future: [] };
    });
  }, []);
  const live = useCallback((next: CustomTrack) => setH((cur) => ({ ...cur, track: next })), []);
  const undo = useCallback(() => { setSel(null); setH((c) => (c.past.length ? { track: c.past[c.past.length - 1], past: c.past.slice(0, -1), future: [c.track, ...c.future] } : c)); }, []);
  const redo = useCallback(() => { setSel(null); setH((c) => (c.future.length ? { track: c.future[0], past: [...c.past, c.track], future: c.future.slice(1) } : c)); }, []);

  // ---- save as you go ----
  const saveNow = useCallback(() => trackStore.save(id, track), [id, track]);
  useEffect(() => { const t = setTimeout(saveNow, 350); return () => clearTimeout(t); }, [saveNow]);

  const openTrack = (nid: string, t: CustomTrack) => {
    saveNow();
    setId(nid); setH({ track: normalizeTrack(t), past: [], future: [] }); setSel(null); setSheet(null);
    requestAnimationFrame(() => fit(t));
  };

  // ---- canvas, view and gestures ----
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef<View>({ x: -12, ym: 8, s: 6 });
  const size = useRef({ w: 360, h: 240 });
  const [, setTick] = useState(0);
  const redraw = useCallback(() => setTick((n) => n + 1), []);

  const fit = useCallback((t: CustomTrack = track) => {
    const hf = heightFn(t), end = Math.max(trackEnd(t.points), 60);
    let lo = Infinity, hi = -Infinity;
    for (let x = 0; x <= end; x += 2) { const y = hf(x); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const { w, h: hh } = size.current;
    const s = clamp(Math.min(w / (end + 24), (hh * 0.62) / Math.max(12, hi - lo + 8)), 0.6, 40);
    view.current = { x: -12, ym: (lo + hi) / 2 + 2, s };
    redraw();
  }, [track, redraw]);

  useEffect(() => {
    const el = wrap.current!;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const first = size.current.w === 360 && size.current.h === 240;
      size.current = { w: Math.max(1, r.width), h: Math.max(1, r.height) };
      const c = canvas.current!, dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
      if (first) {
        // start zoomed in enough to grab points, with the opening stretch of ground a bit below the middle
        const v = view.current, hf0 = heightFn(trackRef.current);
        v.s = clamp(r.width / 140, 3, 12);
        let lo = Infinity, hi = -Infinity;
        for (let x = 0; x <= r.width / v.s; x += 2) { const y = hf0(x); lo = Math.min(lo, y); hi = Math.max(hi, y); }
        v.ym = (lo + hi) / 2 + (r.height * 0.12) / v.s;
      }
      redraw();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [redraw]);

  const toScreen = (x: number, y: number) => { const v = view.current; return { x: (x - v.x) * v.s, y: size.current.h / 2 - (y - v.ym) * v.s }; };
  const toWorld = (sx: number, sy: number) => { const v = view.current; return { x: v.x + sx / v.s, y: v.ym + (size.current.h / 2 - sy) / v.s }; };
  const zoomAt = (k: number, sx: number, sy: number) => {
    const before = toWorld(sx, sy), v = view.current;
    v.s = clamp(v.s * k, 0.6, 40);
    v.x = before.x - sx / v.s; v.ym = before.y - (size.current.h / 2 - sy) / v.s;
    redraw();
  };

  const hf = useMemo(() => heightFn(track), [track]);
  const itemPos = (it: TrackItem) => toScreen(it.x + (it.kind in COIN_COLOR ? COIN_ROW.spacing * 2 : 0), hf(it.x) + ITEM_LIFT[it.kind]);

  const hitTest = (sx: number, sy: number): Sel => {
    let best: Sel = null, bd = HIT;
    const tryPoint = () => track.points.forEach((p, i) => { const q = toScreen(p.x, p.y); const d = Math.hypot(q.x - sx, q.y - sy); if (d < bd) { bd = d; best = { type: 'point', i }; } });
    const tryItem = () => track.items.forEach((it, i) => { const q = itemPos(it); const d = Math.hypot(q.x - sx, q.y - sy); if (d < bd) { bd = d; best = { type: 'item', i }; } });
    if (tool === 'ground') { tryPoint(); if (!best) tryItem(); } else { tryItem(); if (!best) tryPoint(); }
    return best;
  };

  type Gesture =
    | { kind: 'pan'; sx: number; sy: number; v: View; moved: boolean }
    | { kind: 'point' | 'item'; i: number; sx: number; sy: number; moved: boolean; before: CustomTrack; grabDx: number }
    | { kind: 'pinch'; d0: number; mid: { x: number; y: number }; v: View; world: { x: number; y: number } };
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture | null>(null);
  const trackRef = useRef(track); trackRef.current = track;
  const local = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  const startPinch = () => {
    const [a, b] = [...ptrs.current.values()];
    const g = gesture.current;
    if (g && (g.kind === 'point' || g.kind === 'item') && g.moved) commit(trackRef.current, g.before);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    gesture.current = { kind: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), mid, v: { ...view.current }, world: toWorld(mid.x, mid.y) };
  };

  const onDown = (e: React.PointerEvent) => {
    try { canvas.current!.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    const p = local(e);
    ptrs.current.set(e.pointerId, p);
    if (ptrs.current.size === 2) { startPinch(); return; }
    if (ptrs.current.size > 2) return;
    const hit = hitTest(p.x, p.y);
    if (hit) {
      const t = trackRef.current;
      const wx = hit.type === 'item' ? t.items[hit.i].x : t.points[hit.i].x;
      gesture.current = { kind: hit.type, i: hit.i, sx: p.x, sy: p.y, moved: false, before: t, grabDx: toWorld(p.x, p.y).x - wx };
    } else gesture.current = { kind: 'pan', sx: p.x, sy: p.y, v: { ...view.current }, moved: false };
  };

  const onMove = (e: React.PointerEvent) => {
    if (!ptrs.current.has(e.pointerId)) return;
    const p = local(e);
    ptrs.current.set(e.pointerId, p);
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch') {
      const [a, b] = [...ptrs.current.values()];
      if (!a || !b) return;
      const d = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const v = view.current;
      v.s = clamp(g.v.s * (d / g.d0), 0.6, 40);
      v.x = g.world.x - mid.x / v.s; v.ym = g.world.y - (size.current.h / 2 - mid.y) / v.s;
      redraw();
      return;
    }
    if (!g.moved && Math.hypot(p.x - g.sx, p.y - g.sy) < 7) return;
    g.moved = true;
    if (g.kind === 'pan') {
      const v = view.current;
      v.x = g.v.x - (p.x - g.sx) / v.s; v.ym = g.v.ym + (p.y - g.sy) / v.s;
      redraw();
      return;
    }
    const t = trackRef.current, w = toWorld(p.x, p.y);
    if (g.kind === 'point') {
      if (g.i === 0) return; // the start line stays put
      const pts = t.points.slice();
      const lo = pts[g.i - 1].x + LIMITS.minGap, hi = g.i < pts.length - 1 ? pts[g.i + 1].x - LIMITS.minGap : LIMITS.maxLength;
      pts[g.i] = { x: clamp(Math.round(w.x - g.grabDx), lo, hi), y: clamp(Math.round(w.y * 2) / 2, LIMITS.minY, LIMITS.maxY) };
      live({ ...t, points: pts });
      setSel({ type: 'point', i: g.i });
    } else {
      const items = t.items.slice();
      items[g.i] = { ...items[g.i], x: clamp(Math.round(w.x - g.grabDx), 1, trackEnd(t.points)) };
      live({ ...t, items });
      setSel({ type: 'item', i: g.i });
    }
  };

  const tapEmpty = (sx: number, sy: number) => {
    const t = trackRef.current, w = toWorld(sx, sy);
    if (sel) { setSel(null); return; }
    if (tool === 'ground') {
      if (w.x <= LIMITS.minGap) return;
      if (t.points.some((p) => Math.abs(p.x - w.x) < LIMITS.minGap)) return;
      if (t.points.length >= LIMITS.maxPoints) { notify(`That’s the most points a track can have (${LIMITS.maxPoints}).`); return; }
      if (w.x > LIMITS.maxLength) { notify(`Tracks can be up to ${LIMITS.maxLength.toLocaleString()} m long.`); return; }
      const pts = [...t.points, { x: Math.round(w.x), y: clamp(Math.round(w.y * 2) / 2, LIMITS.minY, LIMITS.maxY) }].sort((a, b) => a.x - b.x);
      commit({ ...t, points: pts });
      audio.click();
      return;
    }
    const x = Math.round(w.x);
    if (x < 1 || x > trackEnd(t.points)) { notify('Place items on the ground. Add ground points first to make the track longer.'); return; }
    if (t.items.length >= LIMITS.maxItems) { notify(`That’s the most items a track can have (${LIMITS.maxItems}).`); return; }
    const items = ITEM_INFO[tool].unique ? t.items.filter((i) => i.kind !== tool) : t.items.slice();
    commit({ ...t, items: [...items, { kind: tool, x }] });
    audio.click();
  };

  const onUp = (e: React.PointerEvent) => {
    const had = ptrs.current.delete(e.pointerId);
    const g = gesture.current;
    if (!had || !g) return;
    if (g.kind === 'pinch') { if (ptrs.current.size < 2) gesture.current = null; return; }
    gesture.current = null;
    if (e.type === 'pointercancel') { if (g.kind !== 'pan' && g.moved) commit(trackRef.current, g.before); return; }
    if (g.kind === 'pan') { if (!g.moved) tapEmpty(g.sx, g.sy); return; }
    if (g.moved) { commit(trackRef.current, g.before); return; }
    setSel((s) => (s && s.type === g.kind && s.i === g.i ? null : { type: g.kind, i: g.i }));
  };

  const onWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const r = canvas.current!.getBoundingClientRect();
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && !e.ctrlKey) { view.current.x += e.deltaX / view.current.s; redraw(); return; }
    zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [redraw]);
  useEffect(() => { const c = canvas.current!; c.addEventListener('wheel', onWheel, { passive: false }); return () => c.removeEventListener('wheel', onWheel); }, [onWheel]);

  // ---- selection actions ----
  const removeSel = useCallback(() => {
    if (!sel) return;
    const t = trackRef.current;
    if (sel.type === 'point') { if (sel.i === 0) return; commit({ ...t, points: t.points.filter((_, i) => i !== sel.i) }); }
    else commit({ ...t, items: t.items.filter((_, i) => i !== sel.i) });
    setSel(null);
  }, [sel, commit]);

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); removeSel(); }
      else if (e.key === 'Escape') { if (sheet) setSheet(null); else setSel(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, removeSel, sel, sheet]);

  // ---- drawing ----
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const { w, h: H } = size.current, dpr = c.width / w;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const v = view.current, p = world.palette;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, hex(p.skyTop)); sky.addColorStop(1, hex(p.skyBottom));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, H);
    const x0 = v.x, x1 = v.x + w / v.s;
    // grid every 10 m (50 m labelled)
    const stepM = v.s < 0.8 ? 100 : v.s < 2 ? 50 : 10, labelM = v.s < 0.8 ? 200 : v.s < 1.5 ? 100 : 50;
    ctx.font = '600 11px "Barlow Condensed", system-ui, sans-serif'; ctx.textAlign = 'center';
    for (let m = Math.ceil(x0 / stepM) * stepM; m <= x1; m += stepM) {
      const sx = (m - v.x) * v.s;
      ctx.strokeStyle = m % labelM === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); ctx.stroke();
      if (m % labelM === 0 && m >= 0) { ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillText(`${m} m`, sx, 14); }
    }
    // ground
    const end = trackEnd(track.points), lastX = track.points[track.points.length - 1].x;
    const step = Math.max(0.25, 2 / v.s);
    ctx.beginPath();
    const gx0 = Math.max(x0, -40);
    ctx.moveTo((gx0 - v.x) * v.s, H + 10);
    for (let m = gx0; m <= x1 + step; m += step) { const q = toScreen(m, m < 0 ? 0 : hf(m)); ctx.lineTo(q.x, q.y); }
    ctx.lineTo(w + 10, H + 10); ctx.closePath();
    ctx.fillStyle = hex(p.dirt); ctx.fill();
    ctx.strokeStyle = hex(p.grass); ctx.lineWidth = Math.max(3, Math.min(8, v.s * 0.35)); ctx.lineJoin = 'round'; ctx.stroke();
    // beyond the last point: shaded run-out
    const ex = (lastX - v.x) * v.s;
    if (ex < w) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(Math.max(0, ex), 0, w - Math.max(0, ex), H);
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.textAlign = 'left';
      if (ex > -200) ctx.fillText(end > lastX ? 'run-out: tap with Ground to extend' : '', Math.max(6, ex + 6), H - 10);
      ctx.textAlign = 'center';
    }
    // start line
    const st = toScreen(0, 0);
    ctx.strokeStyle = '#ffffff'; ctx.setLineDash([6, 5]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(st.x, st.y); ctx.lineTo(st.x, st.y - 80); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffffff'; ctx.fillText('START', st.x, st.y - 86);
    // issues along the top
    for (const is of check.issues) {
      if (is.x === undefined) continue;
      const sx = (is.x - v.x) * v.s;
      if (sx < -20 || sx > w + 20) continue;
      ctx.strokeStyle = is.level === 'error' ? 'rgba(255,90,79,0.9)' : 'rgba(255,178,26,0.9)';
      ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, 22); ctx.lineTo(sx, H); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = is.level === 'error' ? '#ff5a4f' : '#ffb21a';
      ctx.beginPath(); ctx.moveTo(sx, 20); ctx.lineTo(sx - 9, 36); ctx.lineTo(sx + 9, 36); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#111'; ctx.font = '700 11px system-ui, sans-serif'; ctx.fillText('!', sx, 34); ctx.font = '600 11px "Barlow Condensed", system-ui, sans-serif';
    }
    // items
    track.items.forEach((it, i) => {
      const at = toScreen(it.x, hf(it.x)), q = itemPos(it), on = sel?.type === 'item' && sel.i === i;
      if (q.x < -60 || q.x > w + 60) return;
      if (on) { ctx.fillStyle = 'rgba(62,168,255,0.35)'; ctx.beginPath(); ctx.arc(q.x, q.y, 20, 0, Math.PI * 2); ctx.fill(); }
      drawItem(ctx, it.kind, q.x, q.y, at.y, v.s, (dx) => toScreen(it.x + dx, hf(it.x + dx) + ITEM_LIFT[it.kind]).y);
    });
    // control points
    track.points.forEach((pt, i) => {
      const q = toScreen(pt.x, pt.y);
      if (q.x < -20 || q.x > w + 20) return;
      const on = sel?.type === 'point' && sel.i === i;
      const r = clamp(v.s * 3, 3, tool === 'ground' ? 8 : 5); // small when zoomed far out so neighbours don't merge
      ctx.beginPath(); ctx.arc(q.x, q.y, on ? 11 : r, 0, Math.PI * 2);
      ctx.fillStyle = i === 0 ? '#9aa3ad' : on ? '#ffb21a' : '#ffffff'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(14,18,26,0.85)'; ctx.stroke();
    });
  });

  // ---- actions ----
  const testDrive = () => {
    saveNow();
    editorSession.openId = id;
    editorSession.history = { id, past: h.past, future: h.future };
    audio.click();
    onPlay(customRun(track, { test: true }));
  };
  const close = () => { saveNow(); audio.click(); onClose(); };
  const selLabel = sel ? (sel.type === 'point' ? (sel.i === 0 ? 'Start point (fixed)' : `Point at ${track.points[sel.i]?.x ?? 0} m`) : `${ITEM_INFO[track.items[sel.i]?.kind ?? 'bronze'].label} at ${track.items[sel.i]?.x ?? 0} m`) : '';
  const errors = check.issues.filter((i) => i.level === 'error').length, warns = check.issues.length - errors;

  return createPortal(
    <div className="editor" role="dialog" aria-modal="true" aria-label="Track editor">
      <header className="ed-top">
        <button className="ed-icon" onClick={close} aria-label="Close the editor"><Svg d="M6 6l12 12M18 6 6 18" stroke /></button>
        <button className="ed-icon" onClick={undo} disabled={!h.past.length} aria-label="Undo"><Svg d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 0 12" stroke /></button>
        <button className="ed-icon" onClick={redo} disabled={!h.future.length} aria-label="Redo"><Svg d="m15 7 5 5-5 5m5-5H10a6 6 0 0 0 0 12" stroke /></button>
        <button className={`ed-status ${errors ? 'bad' : warns ? 'warn' : 'ok'}`} onClick={() => setSheet('issues')} aria-label="Track check">
          <b>{errors ? `${errors} problem${errors === 1 ? '' : 's'}` : warns ? `Ready · ${warns} note${warns === 1 ? '' : 's'}` : 'Ready'}</b>
          <span>{track.name || 'Untitled'} · {check.finishX ?? check.length} m</span>
        </button>
        <button className="ed-icon" onClick={() => setSheet('menu')} aria-label="Track menu: theme, share, saved tracks"><Svg d="M4 7h16M4 12h16M4 17h16" stroke /></button>
        <button className="btn primary ed-test" onClick={testDrive} aria-label="Test drive"><Svg d="M8 5v14l11-7z" /> <span>Test</span></button>
      </header>

      <div className="ed-stage" ref={wrap}>
        <canvas ref={canvas} className="ed-canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          aria-label="Track canvas. Tap to add, drag to move, drag empty space to pan, pinch to zoom." />
        <div className="ed-zoom">
          <button className="ed-icon" onClick={() => zoomAt(1.35, size.current.w / 2, size.current.h / 2)} aria-label="Zoom in"><Svg d="M12 5v14M5 12h14" stroke /></button>
          <button className="ed-icon" onClick={() => zoomAt(1 / 1.35, size.current.w / 2, size.current.h / 2)} aria-label="Zoom out"><Svg d="M5 12h14" stroke /></button>
          <button className="ed-icon" onClick={() => fit()} aria-label="Fit the whole track"><Svg d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke /></button>
        </div>
        <p className="ed-hint" aria-live="polite">
          {sel ? selLabel : tool === 'ground' ? 'Tap to add a point · drag points to shape · drag empty space to pan' : `Tap the ground to place: ${ITEM_INFO[tool].label}`}
        </p>
        {sel && (
          <div className="ed-selbar">
            {!(sel.type === 'point' && sel.i === 0) && <button className="btn" onClick={removeSel}>Delete</button>}
            <button className="btn ghost" onClick={() => setSel(null)}>Done</button>
          </div>
        )}
      </div>

      <nav className="ed-palette" aria-label="Tools">
        {TOOLS.map((t) => (
          <button key={t} className={`ed-tool ${tool === t ? 'on' : ''}`} onClick={() => { setTool(t); setSel(null); audio.click(); }} aria-pressed={tool === t}>
            <ToolIcon t={t} /><span>{TOOL_LABEL[t]}</span>
          </button>
        ))}
      </nav>

      {sheet === 'issues' && (
        <Sheet title="Track check" onClose={() => setSheet(null)}>
          <p>Checked for the starting vehicle (Ridge Runner, no upgrades): can it climb every slope, does the fuel last, and is there a finish.</p>
          {check.issues.length === 0 && <p className="ed-ok">All good. The finish can be reached.</p>}
          <ul className="ed-issues">
            {check.issues.map((is, k) => (
              <li key={k} className={is.level}>
                <button onClick={() => { if (is.x !== undefined) { view.current.x = is.x - size.current.w / view.current.s / 2; redraw(); } setSheet(null); }}>
                  <b>{is.level === 'error' ? 'Problem' : 'Note'}</b> {is.msg}
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      {sheet === 'menu' && (
        <EditorMenu track={track} id={id} ok={check.ok} onChange={(t) => commit(t)} onOpen={openTrack} notify={notify} onClose={() => setSheet(null)} />
      )}
    </div>,
    document.getElementById('shell') ?? document.body,
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="sheet-backdrop ed-sheet" onClick={onClose}>
      <div className="sheet pcard" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="row-between"><h2>{title}</h2><button className="btn close" onClick={onClose} aria-label="Close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

function EditorMenu({ track, id, ok, onChange, onOpen, notify, onClose }: {
  track: CustomTrack; id: string; ok: boolean; onChange: (t: CustomTrack) => void; onOpen: (id: string, t: CustomTrack) => void; notify: (m: string) => void; onClose: () => void;
}) {
  const saved = useTracks();
  const code = useMemo(() => encodeCustomTrack(track), [track]);
  const [paste, setPaste] = useState('');
  const [gen, setGen] = useState<{ open: boolean; seed: number; shape: Shape }>(() => ({ open: false, seed: Math.floor(Math.random() * 999999), shape: { ...(WORLD_BY_ID[track.worldId] ?? WORLDS[0]).shape } }));
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const share = async () => {
    const text = `Try my Hill Ride track “${track.name || 'Untitled'}”: ${trackLink(code)}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); notify('Track link copied'); }
    } catch { /* dismissed */ }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(code); notify('Code copied'); } catch { notify('Select the code and copy it'); } };
  const load = () => {
    const ev = decodeTrack(paste);
    if (!ev) return notify('That code doesn’t look right. Codes start with HR2- (or look like 1.48213.574310).');
    onOpen(newTrackId(), ev.custom ?? sliderToTrack(ev));
    notify(ev.custom ? `Loaded “${ev.title}”` : 'Older code turned into an editable 1 km track');
    setPaste('');
  };
  const generate = () => {
    onChange({ ...track, smooth: 1, points: sampleGenerated({ seed: gen.seed, shape: gen.shape }, 600, 10), items: [...standardFuelSpots(600).map((x) => ({ kind: 'fuel' as const, x: Math.round(x) })), { kind: 'finish', x: 600 }] });
    notify('New hills generated. Undo brings back the old ground.');
    onClose();
  };

  return (
    <Sheet title="Track" onClose={onClose}>
      <label className="field">Name
        <input value={track.name} maxLength={LIMITS.maxName} onChange={(e) => onChange({ ...track, name: e.target.value })} aria-label="Track name" />
      </label>
      <div className="field">Theme
        <div className="chips-row" role="radiogroup" aria-label="Theme">
          {WORLDS.map((w) => <button key={w.id} role="radio" aria-checked={track.worldId === w.id} className={`pill ${track.worldId === w.id ? 'on' : ''}`} onClick={() => onChange({ ...track, worldId: w.id })}>{w.name}</button>)}
        </div>
        <span className="muted small">{(WORLD_BY_ID[track.worldId] ?? WORLDS[0]).physicsNote}</span>
      </div>
      <label className="field slider">Smoothing <span className="muted small">{Math.round(track.smooth * 100)}%</span>
        <input type="range" min={0} max={1} step={0.1} value={track.smooth} onChange={(e) => onChange({ ...track, smooth: +e.target.value })} />
      </label>

      <h3>Share</h3>
      {!ok && <p className="small">This track has problems (see the check), so friends may not reach the finish.</p>}
      <textarea className="ed-code" readOnly value={code} rows={2} onFocus={(e) => e.currentTarget.select()} aria-label="Share code" />
      <div className="row"><button className="btn" onClick={copy}>Copy code</button><button className="btn primary" onClick={share}>Share link</button></div>
      <div className="row">
        <input className="grow" placeholder="Paste a code or link" value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="Track code to import" />
        <button className="btn" onClick={load} disabled={!paste.trim()}>Import</button>
      </div>

      <h3>New</h3>
      <div className="row">
        <button className="btn" onClick={() => onOpen(newTrackId(), { ...blankTrack(track.worldId), name: 'New track' })}>Blank track</button>
        <button className="btn" onClick={() => setGen({ ...gen, open: !gen.open })} aria-expanded={gen.open}>Generate hills…</button>
      </div>
      {gen.open && (
        <div className="ed-gen">
          {SHAPE_KEYS.map((k) => (
            <label key={k} className="field slider">{SHAPE_LABELS[k]} <span className="muted small">×{gen.shape[k].toFixed(1)}</span>
              <input type="range" min={0} max={1.8} step={0.2} value={gen.shape[k]} onChange={(e) => setGen({ ...gen, shape: { ...gen.shape, [k]: +e.target.value } })} />
            </label>
          ))}
          <div className="row">
            <button className="btn" onClick={() => setGen({ ...gen, seed: Math.floor(Math.random() * 999999) })}>Shuffle</button>
            <button className="btn primary" onClick={generate}>Replace ground</button>
          </div>
        </div>
      )}

      <h3>Saved on this device</h3>
      <ul className="ed-saved">
        {saved.tracks.map((s) => (
          <li key={s.id} className={s.id === id ? 'on' : ''}>
            <button className="grow ed-open" onClick={() => (s.id === id ? onClose() : onOpen(s.id, s.track))}>
              <b>{s.track.name || 'Untitled'}</b>
              <span className="muted small">{(WORLD_BY_ID[s.track.worldId] ?? WORLDS[0]).name} · {s.track.points[s.track.points.length - 1]?.x ?? 0} m{s.id === id ? ' · editing' : ''}</span>
            </button>
            <button className="btn" onClick={() => onOpen(newTrackId(), { ...s.track, name: `${s.track.name || 'Track'} copy`.slice(0, LIMITS.maxName) })} aria-label={`Duplicate ${s.track.name}`}>Copy</button>
            {s.id !== id && (
              confirmDel === s.id
                ? <button className="btn danger" onClick={() => { trackStore.remove(s.id); setConfirmDel(null); }}>Sure?</button>
                : <button className="btn" onClick={() => setConfirmDel(s.id)} aria-label={`Delete ${s.track.name}`}>Delete</button>
            )}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

// ------------------------------------------------------------------ icons and canvas art

function Svg({ d, stroke }: { d: string; stroke?: boolean }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path d={d} fill={stroke ? 'none' : 'currentColor'} stroke={stroke ? 'currentColor' : 'none'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function ToolIcon({ t }: { t: Tool }) {
  if (t === 'bronze' || t === 'silver' || t === 'gold') return <i className="ed-coin" style={{ background: COIN_COLOR[t] }} aria-hidden />;
  if (t === 'gem') return <i className="ico-gem ed-gem" aria-hidden />;
  const paths: Record<string, string> = {
    ground: 'M3 18c3-6 5-9 8-6s5-5 10-6',
    fuel: 'M6 4h8v16H6zM14 8l3 3v6a1.5 1.5 0 0 0 3 0V9',
    ramp: 'M3 18h13l3-7L3 18',
    bump: 'M3 18c4 0 5-6 9-6s5 6 9 6',
    checkpoint: 'M6 21V4m0 1h11l-3 4 3 4H6',
    finish: 'M6 21V4m0 1h12v8H6M10 5v8m4-8v8M6 9h12',
  };
  return <Svg d={paths[t]} stroke />;
}

function drawItem(ctx: CanvasRenderingContext2D, kind: ItemKind, x: number, y: number, groundSy: number, s: number, coinY: (dx: number) => number): void {
  ctx.lineWidth = 2;
  if (kind === 'bronze' || kind === 'silver' || kind === 'gold') {
    const gap = COIN_ROW.spacing * s, r = Math.max(3, Math.min(8, s * 0.5));
    for (let c = -2; c <= 2; c++) {
      ctx.beginPath(); ctx.arc(x + c * gap, coinY((c + 2) * COIN_ROW.spacing), r, 0, Math.PI * 2);
      ctx.fillStyle = COIN_COLOR[kind]; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
    }
    return;
  }
  if (kind === 'gem') {
    ctx.fillStyle = '#b67cff'; ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x - 9, y - 2); ctx.lineTo(x - 5, y - 8); ctx.lineTo(x + 5, y - 8); ctx.lineTo(x + 9, y - 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
    return;
  }
  if (kind === 'fuel') {
    ctx.fillStyle = '#e8463a'; ctx.fillRect(x - 7, y - 10, 14, 20); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.strokeRect(x - 7, y - 10, 14, 20);
    ctx.fillStyle = '#fff'; ctx.font = '700 9px system-ui, sans-serif'; ctx.fillText('F', x, y + 4);
    return;
  }
  if (kind === 'ramp' || kind === 'bump') {
    // the shape is already in the ground line; mark where it starts
    const w = (kind === 'ramp' ? RAMP.run : BUMP.half) * s;
    ctx.fillStyle = 'rgba(255,178,26,0.95)';
    ctx.beginPath();
    if (kind === 'ramp') { ctx.moveTo(x, groundSy + 12); ctx.lineTo(x + Math.max(10, w), groundSy + 12); ctx.lineTo(x + Math.max(10, w), groundSy + 4); }
    else { ctx.arc(x, groundSy + 12, 6, Math.PI, 0); }
    ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fillStyle = '#ffb21a'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.stroke();
    return;
  }
  // checkpoint / finish: a pole from the ground with a flag on top
  ctx.strokeStyle = '#2a2f38'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, groundSy); ctx.lineTo(x, y - 10); ctx.stroke();
  if (kind === 'checkpoint') {
    ctx.fillStyle = '#3ea8ff'; ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(x + 18, y - 4); ctx.lineTo(x, y + 2); ctx.closePath(); ctx.fill();
  } else {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff'; ctx.fillRect(x + c * 5, y - 10 + r * 5, 5, 5); }
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(x, y - 10, 20, 15);
  }
}
