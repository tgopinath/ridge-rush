import { useMemo, useState, useSyncExternalStore } from 'react';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { dailyChallenge, weeklyEvent, decodeTrack, eventStore, streakAlive, RULES, type EventRun } from '../game/events';
import { editorSession, trackStore } from '../game/trackStore';
import type { CustomTrack } from '../game/customTrack';
import { TrackEditor, sliderToTrack } from './TrackEditor';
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
  // the editor reopens on its own after a test drive
  const [editor, setEditor] = useState<null | { id?: string; track?: CustomTrack }>(() => {
    if (!editorSession.reopen) return null;
    editorSession.reopen = false;
    return { id: editorSession.openId ?? undefined };
  });
  const saved = useSyncExternalStore(trackStore.subscribe, trackStore.get).tracks.length;
  const dBest = s.best[daily.id] ?? 0, wBest = s.best[weekly.id] ?? 0;
  const medals = weekly.goals.filter((g) => wBest >= g).length;
  const streak = streakAlive(s);
  const go = (ev: EventRun) => { audio.click(); onPlay(ev); };

  return (
    <>
      {shared && (
        <section className="pcard event-card shared">
          <WorldArt w={WORLD_BY_ID[shared.worldId]} />
          <div className="grow">
            <span className="label">Shared track</span>
            <b>{shared.title.replace('Custom track ', '')}</b>
            <span className="muted small">{WORLD_BY_ID[shared.worldId].name} · your best {fmt(s.best[shared.id] ?? 0)} m{s.times?.[shared.id] !== undefined ? ` · fastest ${s.times[shared.id].toFixed(1)} s` : ''}</span>
          </div>
          <div className="event-actions">
            <button className="btn" onClick={() => setEditor({ track: shared.custom ? { ...shared.custom, name: `${shared.custom.name || 'Track'} copy`.slice(0, 24) } : sliderToTrack(shared) })}>Edit a copy</button>
            <button className="btn primary" onClick={() => go(shared)}>Drive</button>
          </div>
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
      <section className="pcard event-card" role="button" tabIndex={0} onClick={() => setEditor({})} onKeyDown={(e) => e.key === 'Enter' && setEditor({})}>
        <div className="grow">
          <span className="label">Track editor{saved ? ` · ${saved} saved` : ''}</span>
          <b>Draw your own course</b>
          <span className="muted small">Shape the ground, place coins, rocks, ramps, checkpoints and a finish, test-drive it, then share the code.</span>
        </div>
        <span className="btn">{saved ? 'Edit' : 'Create'}</span>
      </section>
      <p className="muted small">Same course for everyone, worked out on your phone, so it works offline. Event runs don’t earn coins or change your world bests.</p>
      {editor && <TrackEditor initial={editor} onClose={() => setEditor(null)} onPlay={onPlay} notify={notify} />}
    </>
  );
}
