import { useMemo, useState, useSyncExternalStore } from 'react';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { dailyChallenge, weeklyEvent, decodeTrack, eventStore, streakAlive, RULES, type EventRun, type Rule } from '../game/events';
import { editorSession, trackStore } from '../game/trackStore';
import type { CustomTrack } from '../game/customTrack';
import { TrackEditor, sliderToTrack } from './TrackEditor';
import { t } from '../i18n';
import { audio } from '../game/audio';
import { WorldArt } from './Worlds';
import { fmt } from './store';
import { Crack, Draw, Flag, Gravity } from './icons';

/** The event's special rule as a picture (nothing for standard rules). */
const RuleIcon = ({ rule }: { rule: Rule }) => rule === 'normal' ? null : (
  <span className={`rule ${rule}`} role="img" title={RULES[rule].label} aria-label={RULES[rule].label}>{rule === 'fragile' ? <Crack /> : <Gravity />}<b>{rule === 'fragile' ? '×2' : rule === 'heavy' ? '+' : '−'}</b></span>
);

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
          <span className="label">{t('Today')}{streak ? ` · 🔥 ${streak}` : ''}</span>
          <div className="goal"><RuleIcon rule={daily.rule} /><div className="bar"><i style={{ width: `${Math.min(100, (dBest / daily.goals[0]) * 100)}%` }} /></div><Flag /><b>{dBest >= daily.goals[0] ? '✅' : `${fmt(daily.goals[0])} m`}</b></div>
        </div>
        <button className="btn primary" onClick={() => go(daily)}>{t('Go')}</button>
      </section>
      <section className="pcard event-card">
        <WorldArt w={WORLD_BY_ID[weekly.worldId]} />
        <div className="grow">
          <span className="label">{t('Weekly event')} · ⏳ {daysLeft(weekly.endsAt)}d</span>
          <div className="medals"><RuleIcon rule={weekly.rule} />{['🥉', '🥈', '🥇'].map((m, i) => <span key={m} className={i < medals ? 'won' : ''}><i>{m}</i>{fmt(weekly.goals[i])}</span>)}</div>
        </div>
        <button className="btn primary" onClick={() => go(weekly)}>{t('Go')}</button>
      </section>
      <section className="pcard event-card" role="button" tabIndex={0} onClick={() => setEditor({})} onKeyDown={(e) => e.key === 'Enter' && setEditor({})}>
        <Draw />
        <div className="grow">
          <b>{t('Draw a track')}</b>{saved ? <span className="muted small">{saved}</span> : null}
        </div>
        <span className="btn">{saved ? t('Edit') : t('Create')}</span>
      </section>
      {editor && <TrackEditor initial={editor} onClose={() => setEditor(null)} onPlay={onPlay} notify={notify} />}
    </>
  );
}
