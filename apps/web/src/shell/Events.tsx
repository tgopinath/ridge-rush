import { useMemo, useState, useSyncExternalStore } from 'react';
import { WORLDS, WORLD_BY_ID } from '@shared/configs/worlds';
import {
  dailyChallenge, weeklyEvent, decodeTrack, encodeTrack, trackLink, eventStore, streakAlive, RULES, SHAPE_KEYS, SHAPE_LABELS, type EventRun, type Shape,
} from '../game/events';
import { audio } from '../game/audio';
import { WorldArt } from './Worlds';
import { fmt } from './store';

const useEvents = () => useSyncExternalStore(eventStore.subscribe, eventStore.get);
const daysLeft = (endsAt: number) => Math.max(1, Math.ceil((endsAt - Date.now()) / 86400000));

function sharedTrackFromUrl(): EventRun | null {
  try { const c = new URLSearchParams(location.search).get('track'); return c ? decodeTrack(c) : null; } catch { return null; }
}

export function Events({ onPlay, notify }: { onPlay: (ev: EventRun) => void; notify: (m: string) => void }) {
  const s = useEvents();
  const daily = useMemo(() => dailyChallenge(), []);
  const weekly = useMemo(() => weeklyEvent(), []);
  const shared = useMemo(sharedTrackFromUrl, []);
  const [builder, setBuilder] = useState(false);
  const dBest = s.best[daily.id] ?? 0, wBest = s.best[weekly.id] ?? 0;
  const medals = weekly.goals.filter((g) => wBest >= g).length;
  const streak = streakAlive(s);
  const go = (ev: EventRun) => { audio.click(); onPlay(ev); };

  return (
    <>
      {shared && (
        <section className="pcard event-card">
          <WorldArt w={WORLD_BY_ID[shared.worldId]} />
          <div className="grow">
            <span className="label">Shared track</span>
            <b>{shared.title.replace('Custom track ', '')}</b>
            <span className="muted small">{WORLD_BY_ID[shared.worldId].name} · your best {fmt(s.best[shared.id] ?? 0)} m</span>
          </div>
          <button className="btn primary" onClick={() => go(shared)}>Drive</button>
        </section>
      )}
      <section className="pcard event-card">
        <WorldArt w={WORLD_BY_ID[daily.worldId]} />
        <div className="grow">
          <span className="label">Daily challenge{streak ? ` · 🔥 ${streak}` : ''}</span>
          <b>Reach {fmt(daily.goals[0])} m</b>
          <span className="muted small">{WORLD_BY_ID[daily.worldId].name} · {RULES[daily.rule].label} · {dBest >= daily.goals[0] ? '✅ Done' : `best ${fmt(dBest)} m`}</span>
        </div>
        <button className="btn primary" onClick={() => go(daily)}>Go</button>
      </section>
      <section className="pcard event-card">
        <WorldArt w={WORLD_BY_ID[weekly.worldId]} />
        <div className="grow">
          <span className="label">Weekly event · {daysLeft(weekly.endsAt)} day{daysLeft(weekly.endsAt) === 1 ? '' : 's'} left</span>
          <b>{weekly.title}</b>
          <span className="muted small">{RULES[weekly.rule].label} · {['🥉', '🥈', '🥇'].map((m, i) => (i < medals ? m : '▫️')).join(' ')} {fmt(weekly.goals[0])} / {fmt(weekly.goals[1])} / {fmt(weekly.goals[2])} m</span>
        </div>
        <button className="btn primary" onClick={() => go(weekly)}>Go</button>
      </section>
      <section className="pcard event-card" role="button" tabIndex={0} onClick={() => setBuilder(true)} onKeyDown={(e) => e.key === 'Enter' && setBuilder(true)}>
        <div className="grow">
          <span className="label">Track builder</span>
          <b>Make your own course</b>
          <span className="muted small">Shape the hills, jumps and craters, then share the code with friends.</span>
        </div>
        <span className="btn">Build</span>
      </section>
      <p className="muted small">Same course for everyone, worked out on your phone, so it works offline. Event runs don’t earn coins or change your world bests.</p>
      {builder && <TrackBuilder onClose={() => setBuilder(false)} onPlay={go} notify={notify} />}
    </>
  );
}

function TrackBuilder({ onClose, onPlay, notify }: { onClose: () => void; onPlay: (ev: EventRun) => void; notify: (m: string) => void }) {
  const [worldId, setWorld] = useState(WORLDS[0].id);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 999999));
  const [shape, setShape] = useState<Shape>({ ...WORLDS[0].shape });
  const [paste, setPaste] = useState('');
  const code = encodeTrack(worldId, seed, shape);
  const ev = decodeTrack(code)!;

  const load = () => {
    const t = decodeTrack(paste);
    if (!t) return notify('That code doesn’t look right. It should look like 1.48213.574310');
    setWorld(t.worldId); setSeed(t.seed); setShape(t.shape); setPaste('');
  };
  const share = async () => {
    const text = `Try my Hill Ride track ${code}: ${trackLink(code)}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); notify('Track link copied'); }
    } catch { /* dismissed */ }
  };

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="Track builder" onClick={onClose}>
      <div className="sheet pcard" onClick={(e) => e.stopPropagation()}>
        <h2>Track builder</h2>
        <label className="field">World look and physics
          <select value={worldId} onChange={(e) => setWorld(e.target.value)}>{WORLDS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        </label>
        {SHAPE_KEYS.map((k) => (
          <label key={k} className="field slider">{SHAPE_LABELS[k]} <span className="muted small">×{shape[k].toFixed(1)}</span>
            <input type="range" min={0} max={1.8} step={0.2} value={shape[k]} onChange={(e) => setShape({ ...shape, [k]: +e.target.value })} />
          </label>
        ))}
        <div className="row">
          <span className="muted small grow">Code <b>{code}</b></span>
          <button className="btn" onClick={() => setSeed(Math.floor(Math.random() * 999999))}>New hills</button>
        </div>
        <div className="row">
          <input className="grow" placeholder="Paste a friend’s code" value={paste} onChange={(e) => setPaste(e.target.value)} aria-label="Track code" />
          <button className="btn" onClick={load} disabled={!paste.trim()}>Load</button>
        </div>
        <div className="row">
          <button className="btn" onClick={share}>Share</button>
          <button className="btn primary grow" onClick={() => { onClose(); onPlay(ev); }}>Drive it</button>
        </div>
        <button className="btn ghost wide" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
