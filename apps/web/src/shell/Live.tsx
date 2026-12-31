import { useEffect, useState, useSyncExternalStore } from 'react';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { VEHICLE_BY_ID, VEHICLES } from '@shared/configs/vehicles';
import { audio } from '../game/audio';
import { defaultCustom, profile, vehiclePower } from '../game/profile';
import { createRoom, joinRoom, leave, live, parseRoom, pendingJoin, quickMatch, roomLink, SLOTS, SLOT_COLOR, start, type LiveState } from '../game/pvp/live';
import { t } from '../i18n';
import { VehicleView } from './VehicleView';
import { WorldArt } from './Worlds';

const ride = () => { const v = profile.get().selectedVehicle; return { veh: v, pw: vehiclePower(v) }; };
const ERR: Record<NonNullable<LiveState['error']>, string> = { 'not-found': 'Room not found', full: 'Room is full', offline: 'You’re offline', closed: 'Rival left' };

/** Quick match, a room for friends, or a friend's code. The road is chosen in the Race tab. */
export function LivePanel({ world, notify }: { world: string; notify: (m: string) => void }) {
  const s = useSyncExternalStore(live.subscribe, live.get);
  const [code, setCode] = useState('');
  useEffect(() => { const c = pendingJoin.take(); if (c) void joinRoom(c, ride()); }, []);
  const tap = (f: () => void) => () => { audio.click(); f(); };
  if (s.phase === 'lobby' || s.phase === 'race') return <Lobby s={s} notify={notify} />;
  const busy = s.phase === 'busy', typed = parseRoom(code);
  return (
    <section className="pcard live">
      <button className="btn primary wide live-quick" disabled={busy} onClick={tap(() => void quickMatch(world, ride()))}><span aria-hidden>🌍⚡</span> {busy ? t('Finding a rival…') : t('Quick match')}</button>
      <div className="live-friends">
        <button className="btn" disabled={busy} onClick={tap(() => void createRoom(world, ride()))}><span aria-hidden>👥</span> {t('Create room')}</button>
        <form className="code-row" onSubmit={(e) => { e.preventDefault(); if (typed) { audio.click(); void joinRoom(typed, ride()); } }}>
          <input className="code-input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABC23" aria-label={t('Room code')} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          <button className="btn" disabled={!typed || busy}>{t('Join')}</button>
        </form>
      </div>
      {s.error && <p className="race-note live-err" role="alert">⚠️ {t(ERR[s.error])}</p>}
    </section>
  );
}

function Lobby({ s, notify }: { s: LiveState; notify: (m: string) => void }) {
  const w = WORLD_BY_ID[s.world];
  const share = async () => {
    audio.click();
    const url = roomLink(s.code), text = `🏁 Hill Ride · ${t('Room code')}: ${s.code}`;
    try { if (navigator.share) await navigator.share({ title: 'Hill Ride', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); notify('📋 ✓'); } } catch { /* cancelled */ }
  };
  return (
    <section className="pcard live lobby" aria-live="polite">
      <div className="lobby-road">{w && <WorldArt w={w} />}<b>{w ? t(w.name) : ''}</b></div>
      {!s.auto && <button className="lobby-code" onClick={() => void share()} aria-label={`${t('Room code')} ${s.code}`}><b>{s.code}</b><span aria-hidden>📤</span></button>}
      <div className="lobby-slots">
        {SLOTS.map((k) => {
          const p = s.players.find((x) => x.s === k), v = p ? VEHICLE_BY_ID[p.veh] ?? VEHICLES[0] : null;
          return (
            <div key={k} className={`lobby-slot ${p ? 'in' : ''}`} style={p ? { borderColor: SLOT_COLOR[k] } : undefined}>
              {p && v ? <><VehicleView v={v} c={defaultCustom(v.id)} width={78} animate={false} /><b>{k === s.me ? t('You') : p.name}</b><small>⚡ {p.pw}</small></> : <span className="lobby-wait" aria-hidden>…</span>}
            </div>
          );
        })}
      </div>
      {s.players.length < 2 ? <p className="live-wait">{s.auto ? t('Finding a rival…') : t('Waiting for players…')}</p> : (s.auto || !s.host) && <p className="live-wait">{t('Get ready')}…</p>}
      <div className="row">
        <button className="btn" onClick={() => { audio.click(); void leave(); }}>{s.auto ? t('Cancel') : t('Leave')}</button>
        {s.host && !s.auto && <button className="btn primary race-go" disabled={s.players.length < 2} onClick={() => { audio.click(); void start(); }}>{t('Start race')}</button>}
      </div>
    </section>
  );
}
