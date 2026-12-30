import { useState } from 'react';
import { useProfile, fmt, useViewportHeight, useSession } from './store';
import { levelFromXp } from '@shared/configs/progression';
import { VehicleView } from './VehicleView';
import { VEHICLE_BY_ID, VEHICLES } from '@shared/configs/vehicles';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { customOf, rename } from '../game/profile';
import { WorldArt } from './Worlds';
import { Coin, Pen } from './icons';
import type { Tab } from './App';
import { Events } from './Events';
import type { EventRun } from '../game/events';

export function Home({ onPlay, go, openAccount, notify }: { onPlay: (ev?: EventRun) => void; go: (t: Tab) => void; openAccount: () => void; notify: (m: string) => void }) {
  const p = useProfile();
  const s = useSession();
  const lv = levelFromXp(p.xp);
  const v = VEHICLE_BY_ID[p.selectedVehicle];
  const w = WORLD_BY_ID[p.selectedWorld];
  const [editing, setEditing] = useState(false);
  const vh = useViewportHeight();
  const next = VEHICLES.filter((x) => !p.ownedVehicles.includes(x.id)).sort((a, b) => a.price - b.price)[0];

  return (
    <div className="home">
      <section className="pcard hero">
        <div className="profile-row">
          <span className="avatar" aria-hidden>{p.name.slice(0, 1).toUpperCase()}</span>
          {editing ? (
            <form onSubmit={(e) => { e.preventDefault(); rename(String(new FormData(e.currentTarget).get('n') ?? '')); setEditing(false); }}>
              <input name="n" defaultValue={p.name} maxLength={16} autoFocus aria-label="Driver name" onBlur={(e) => { rename(e.currentTarget.value); setEditing(false); }} />
            </form>
          ) : (
            <button className="linkish" onClick={() => setEditing(true)} aria-label="Edit driver name">{p.name} <Pen /></button>
          )}
          <button className={`save-chip ${s.mode}`} onClick={openAccount}>
            {s.mode === 'cloud' ? (s.account?.guest ? 'Guest · cloud save' : 'Cloud save') : s.mode === 'connecting' ? 'Connecting…' : s.cloudAvailable ? 'Saved on this device · Sign in' : 'Saved on this device'}
          </button>
        </div>
        <div className="xp-row" aria-label={`Level ${lv.level}, ${lv.into} of ${lv.need} XP`}>
          <span className="level-badge">{lv.level}</span>
          <div className="bar"><i style={{ width: `${(lv.into / lv.need) * 100}%` }} /></div>
          <span className="muted small">{p.runs} runs · {fmt(p.totalDistance)} m</span>
        </div>
        <div className="featured stage">
          <VehicleView v={v} c={customOf(v.id)} width={Math.min(300, Math.max(170, vh * 0.42))} />
          <div className="featured-name">{v.name}</div>
        </div>
        <button className="btn play" onClick={() => onPlay()}>Start the ride</button>
      </section>
      <section className="pcard world-mini" onClick={() => go('worlds')} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && go('worlds')} aria-label={`World: ${w.name}. Change world`}>
        <WorldArt w={w} />
        <div className="world-mini-text">
          <span className="label">World</span>
          <b>{w.name}</b>
          <span className="muted">Best {fmt(p.best[w.id] ?? 0)} m · {w.physicsNote}</span>
        </div>
      </section>
      <Events onPlay={(ev) => onPlay(ev)} notify={notify} />
      {next && (
        <section className="pcard next-unlock" onClick={() => go('garage')} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && go('garage')} aria-label={`Next vehicle: ${next.name}`}>
          <VehicleView v={next} c={customOf(next.id)} width={120} animate={false} />
          <div className="grow">
            <span className="label">Next vehicle</span>
            <b>{next.name}</b>
            <div className="bar"><i style={{ width: `${Math.min(100, (p.coins / next.price) * 100)}%` }} /></div>
            <span className="muted"><Coin /> {fmt(Math.min(p.coins, next.price))} / {fmt(next.price)}</span>
          </div>
        </section>
      )}
    </div>
  );
}
