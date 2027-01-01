import { useState } from 'react';
import { useProfile, fmt, useViewportHeight, useSession } from './store';
import { levelFromXp } from '@shared/configs/progression';
import { RideScene } from './RideScene';
import { VehicleView } from './VehicleView';
import { VEHICLE_BY_ID, VEHICLES } from '@shared/configs/vehicles';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { customOf, rename, vehiclePower } from '../game/profile';
import { Difficulty, PowerMeter, WorldArt, WorldFacts } from './Worlds';
import { useRank } from './store';
import { t } from '../i18n';
import { Bolt, Coin, Flag, Pen, Trophy } from './icons';
import type { Tab } from './App';
import { Events } from './Events';
import type { EventRun } from '../game/events';

/** The next round distance to aim for. */
const nextGoal = (best: number) => { const step = best < 1000 ? 250 : 500; return (Math.floor(best / step) + 1) * step; };

export function Home({ onPlay, go, openAccount, notify }: { onPlay: (ev?: EventRun) => void; go: (t: Tab) => void; openAccount: () => void; notify: (m: string) => void }) {
  const p = useProfile();
  const s = useSession();
  const lv = levelFromXp(p.xp);
  const v = VEHICLE_BY_ID[p.selectedVehicle];
  const w = WORLD_BY_ID[p.selectedWorld];
  const [editing, setEditing] = useState(false);
  const vh = useViewportHeight();
  const best = p.best[w.id] ?? 0, goal = nextGoal(best);
  const power = vehiclePower(v.id), weak = power < w.minPower;
  const rank = useRank(`hill-${w.id}`);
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
          <button className={`save-chip ${s.mode}`} onClick={openAccount} aria-label={s.mode === 'cloud' ? 'Saved to your account. Open account' : s.mode === 'connecting' ? 'Syncing. Open account' : 'Saved on this device. Open account'}>
            {s.mode === 'cloud' ? '☁️ ✓' : s.mode === 'connecting' ? '☁️ …' : '💾 ✓'}
          </button>
        </div>
        <div className="xp-row" aria-label={`Level ${lv.level}, ${lv.into} of ${lv.need} XP`}>
          <span className="level-badge">{lv.level}</span>
          <div className="bar"><i style={{ width: `${(lv.into / lv.need) * 100}%` }} /></div>
          <span className="muted small">{fmt(p.totalDistance)} m</span>
        </div>
        <div className="featured">
          <RideScene w={w}><VehicleView v={v} c={customOf(v.id)} width={Math.min(300, Math.max(150, vh * 0.36))} /></RideScene>
          <div className="featured-name">{v.name}</div>
        </div>
        {weak ? <>
          <PowerMeter have={power} need={w.minPower} />
          <button className="btn play" onClick={() => go('garage')}><Bolt />{t('Power up')}</button>
        </> : <button className="btn play" onClick={() => onPlay()} aria-label="Start the ride"><svg viewBox="0 0 24 24" aria-hidden><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor" /></svg>{t('Ride')}</button>}
        <div className="goal" aria-label={`Best ${fmt(best)} metres, next goal ${fmt(goal)} metres`}>
          <Trophy /><b>{fmt(best)} m</b>
          <div className="bar"><i style={{ width: `${Math.min(100, (best / goal) * 100)}%` }} /></div>
          <Flag /><b>{fmt(goal)} m</b>
          {rank && <button className="rank-chip" onClick={() => go('ranks')} aria-label={`Global rank ${rank}`}>🌍 #{fmt(rank)}</button>}
        </div>
      </section>
      <section className="pcard world-mini" onClick={() => go('worlds')} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && go('worlds')} aria-label={`World: ${w.name}. Change world`}>
        <WorldArt w={w} />
        <div className="world-mini-text">
          <b>{t(w.name)}</b> <Difficulty w={w} />
          <WorldFacts w={w} />
        </div>
      </section>
      {next && (
        <section className="pcard next-unlock" onClick={() => go('garage')} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && go('garage')} aria-label={`Next vehicle: ${next.name}`}>
          <VehicleView v={next} c={customOf(next.id)} width={120} animate={false} />
          <div className="grow">
            <b>{next.name}</b>
            <div className="bar"><i style={{ width: `${Math.min(100, (p.coins / next.price) * 100)}%` }} /></div>
            <span className="muted"><Coin /> {fmt(Math.min(p.coins, next.price))} / {fmt(next.price)}</span>
          </div>
        </section>
      )}
      <Events onPlay={(ev) => onPlay(ev)} notify={notify} />
    </div>
  );
}
