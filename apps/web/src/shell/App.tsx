import { useEffect, useState } from 'react';
import { useProfile, short } from './store';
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
import { goalReady } from '../game/profile';
import { LANGS, isRtl, lang, setLang, t } from '../i18n';
import { audio } from '../game/audio';
import type { EventRun } from '../game/events';

export type Tab = 'home' | 'garage' | 'worlds' | 'race' | 'missions' | 'ranks';

const TITLE: Record<Tab, string> = { home: 'Home', garage: 'Garage', worlds: 'Worlds', race: 'Race', missions: 'Missions', ranks: 'Ranks' };

export function App({ onPlay, onRace, initialTab = 'home' }: { onPlay: (event?: EventRun) => void; onRace: (r: RaceSetup) => void; initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const p = useProfile();
  const [toast, setToast] = useState<string | null>(null);
  const [account, setAccount] = useState(false);
  const today = dayKey(Date.now());
  const [langs, setLangs] = useState(false);
  const pending = goalReady(p) || dailyStatus(p.daily, today).canClaim || (p.missions?.day === today && p.missions.list.some((m, i) => (p.missions.progress[i] ?? 0) >= m.target && !p.missions.claimed[i]));
  const lv = levelFromXp(p.xp).level;
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 2200); return () => clearTimeout(id); }, [toast]);
  const notify = (msg: string) => setToast(msg);
  const go = (x: Tab) => { audio.click(); setTab(x); };

  return (
    <div className="shell" dir={isRtl ? 'rtl' : undefined}>
      <nav className="rail" aria-label="Main">
        <div className="brand">Hill<br />Ride</div>
        {([['home', 'Home', HomeIcon], ['garage', 'Garage', GarageIcon], ['worlds', 'Worlds', WorldIcon], ['race', 'Race', RaceIcon], ['missions', 'Missions', MissionIcon], ['ranks', 'Ranks', RanksIcon]] as const).map(([id, label, Icon]) => (
          <button key={id} className={`navbtn ${tab === id ? 'on' : ''}`} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
            aria-label={id === 'missions' && pending ? 'Missions, rewards waiting' : label}>
            <Icon /><span>{t(label)}</span>{id === 'missions' && pending && <i className="dot" aria-hidden />}
          </button>
        ))}
      </nav>
      <main className="content">
        <header className="topbar">
          <h1 className="screen-title">{tab === 'home' ? t('Hi, {x}', { x: p.name }) : t(TITLE[tab])}</h1>
          <div className="wallet">
            <button className="chip lang-chip" onClick={() => { audio.click(); setLangs(true); }} aria-label={`${t('Language')}: ${LANGS.find((l) => l.id === lang)?.name}`}>🌐<b>{lang.toUpperCase()}</b></button>
            <button className="chip level-chip" onClick={() => setAccount(true)} aria-label={`Level ${lv}. Open account`}><span className="level-badge">{lv}</span></button>
            <span className="chip" aria-label={`${p.coins} coins`}><Coin />{short(p.coins)}</span>
            <span className="chip" aria-label={`${p.gems} gems`}><Gem />{short(p.gems)}</span>
          </div>
        </header>
        <div className="screen" key={tab}>
          {tab === 'home' && <Home onPlay={onPlay} go={go} openAccount={() => setAccount(true)} notify={notify} />}
          {tab === 'missions' && <Missions notify={notify} />}
          {tab === 'garage' && <Garage notify={notify} />}
          {tab === 'worlds' && <Worlds onPlay={() => onPlay()} go={go} notify={notify} />}
          {tab === 'ranks' && <Ranks />}
          {tab === 'race' && <RaceTab onRace={onRace} notify={notify} />}
        </div>
      </main>
      {account && <Account onClose={() => setAccount(false)} notify={notify} />}
      {langs && (
        <div className="sheet-backdrop" onClick={() => setLangs(false)}>
          <div className="sheet pcard" role="dialog" aria-modal="true" aria-label={t('Language')} onClick={(e) => e.stopPropagation()}>
            <div className="row-between"><h2>🌐 {t('Language')}</h2><button className="btn close" onClick={() => setLangs(false)} aria-label="Close">✕</button></div>
            <div className="langs">{LANGS.map((l) => <button key={l.id} lang={l.id} className={`btn ${l.id === lang ? 'primary' : ''}`} aria-pressed={l.id === lang} onClick={() => (l.id === lang ? setLangs(false) : setLang(l.id))}>{l.name}</button>)}</div>
          </div>
        </div>
      )}
      {toast && <div className="shell-toast" role="status">{toast}</div>}
    </div>
  );
}
