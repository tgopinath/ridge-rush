import { useEffect, useState } from 'react';
import { useProfile, fmt } from './store';
import { Home } from './Home';
import { Garage } from './Garage';
import { Worlds } from './Worlds';
import { Missions } from './Missions';
import { Account } from './Account';
import { Ranks } from './Ranks';
import { RaceTab } from './Race';
import type { RaceSetup } from '../game/pvp/race';
import { dailyStatus, dayKey, levelFromXp } from '@shared/configs/progression';
import { Coin, Gem, HomeIcon, GarageIcon, WorldIcon, MissionIcon, RanksIcon, RaceIcon } from './icons';
import { audio } from '../game/audio';
import type { EventRun } from '../game/events';

export type Tab = 'home' | 'garage' | 'worlds' | 'race' | 'missions' | 'ranks';

export function App({ onPlay, onRace, initialTab = 'home' }: { onPlay: (event?: EventRun) => void; onRace: (r: RaceSetup) => void; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const p = useProfile();
  const [toast, setToast] = useState<string | null>(null);
  const [account, setAccount] = useState(false);
  const today = dayKey(Date.now());
  const pending = dailyStatus(p.daily, today).canClaim || (p.missions?.day === today && p.missions.list.some((m, i) => (p.missions.progress[i] ?? 0) >= m.target && !p.missions.claimed[i]));
  const lv = levelFromXp(p.xp).level;
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2200); return () => clearTimeout(t); }, [toast]);
  const notify = (msg: string) => setToast(msg);
  const go = (t: Tab) => { audio.click(); setTab(t); };

  return (
    <div className="shell">
      <nav className="rail" aria-label="Main">
        <div className="brand">Hill<br />Ride</div>
        {([['home', 'Home', HomeIcon], ['garage', 'Garage', GarageIcon], ['worlds', 'Worlds', WorldIcon], ['race', 'Race', RaceIcon], ['missions', 'Missions', MissionIcon], ['ranks', 'Ranks', RanksIcon]] as const).map(([id, label, Icon]) => (
          <button key={id} className={`navbtn ${tab === id ? 'on' : ''}`} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
            aria-label={id === 'missions' && pending ? 'Missions, rewards waiting' : label}>
            <Icon /><span>{label}</span>{id === 'missions' && pending && <i className="dot" aria-hidden />}
          </button>
        ))}
      </nav>
      <main className="content">
        <header className="topbar">
          <h1 className="screen-title">{tab === 'home' ? `Hi, ${p.name}` : tab === 'garage' ? 'Garage' : tab === 'worlds' ? 'Worlds' : tab === 'ranks' ? 'Ranks' : tab === 'race' ? 'Race' : 'Missions'}</h1>
          <div className="wallet">
            <button className="chip level-chip" onClick={() => setAccount(true)} aria-label={`Level ${lv}. Open account`}><span className="level-badge">{lv}</span>Account</button>
            <span className="chip" aria-label={`${p.coins} coins`}><Coin />{fmt(p.coins)}</span>
            <span className="chip" aria-label={`${p.gems} gems`}><Gem />{fmt(p.gems)}</span>
          </div>
        </header>
        <div className="screen" key={tab}>
          {tab === 'home' && <Home onPlay={onPlay} go={go} openAccount={() => setAccount(true)} notify={notify} />}
          {tab === 'missions' && <Missions notify={notify} />}
          {tab === 'garage' && <Garage notify={notify} />}
          {tab === 'worlds' && <Worlds onPlay={() => onPlay()} notify={notify} />}
          {tab === 'ranks' && <Ranks />}
          {tab === 'race' && <RaceTab onRace={onRace} notify={notify} />}
        </div>
      </main>
      {account && <Account onClose={() => setAccount(false)} notify={notify} />}
      {toast && <div className="shell-toast" role="status">{toast}</div>}
    </div>
  );
}
