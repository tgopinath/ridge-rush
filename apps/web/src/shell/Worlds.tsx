import { useProfile, fmt } from './store';
import { WORLDS_BY_DIFFICULTY } from '@shared/configs/worlds';
import { VEHICLE_BY_ID } from '@shared/configs/vehicles';
import { t } from '../i18n';
import { plant } from './plants';
import type { Tab } from './App';
import { buyWorld, selectVehicle, selectWorld, strongestOwned, vehiclePower } from '../game/profile';
import { audio } from '../game/audio';
import type { WorldDef } from '@shared/types/game';
import { Bolt, Coin, Flag, Gravity, Grip, Lock, Trophy } from './icons';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const MASTERY = 3000; // metres for a full progress bar

/** Small landscape painting of a world, built from the same palette the game uses. */
export function WorldArt({ w }: { w: WorldDef }) {
  const p = w.palette, id = `g-${w.id}`;
  return (
    <svg className="world-art" viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={hex(p.skyTop)} /><stop offset="1" stopColor={hex(p.skyBottom)} /></linearGradient></defs>
      <rect width="160" height="90" fill={`url(#${id})`} />
      {w.stars && Array.from({ length: 24 }, (_, i) => <circle key={i} cx={(i * 47) % 160} cy={(i * 23) % 50} r={i % 5 ? 0.5 : 0.9} fill="#fff" />)}
      {w.sky === 'moon-night' ? <circle cx="124" cy="20" r="9" fill="#2f6fd6" /> : <circle cx="124" cy="20" r="9" fill="#fff1a8" opacity={w.sky === 'pale-sun' ? 0.7 : 1} />}
      <path d="M0 52 C25 36 45 44 70 40 S115 30 160 42 V90 H0Z" fill={hex(p.farHills)} />
      <path d="M0 62 C30 50 55 58 85 52 S130 46 160 56 V90 H0Z" fill={hex(p.nearHills)} />
      <path d="M0 72 C30 62 60 70 90 64 S135 60 160 66 V90 H0Z" fill={hex(p.dirt)} />
      <path d="M0 72 C30 62 60 70 90 64 S135 60 160 66" fill="none" stroke={hex(p.grass)} strokeWidth="4" />
      <path d="M0 84 C40 78 80 84 120 80 S150 78 160 80 V90 H0Z" fill={hex(p.dirtDark)} />
      <g dangerouslySetInnerHTML={{ __html: plant(w, 34, 70, 0.62) + plant(w, 74, 68, 0.42) + plant(w, 142, 66, 0.55) }} />
      {w.rain && Array.from({ length: 26 }, (_, i) => <path key={`r${i}`} d={`M${(i * 37) % 164} ${(i * 19) % 80}l-3 9`} stroke="#e6f2ff" strokeOpacity=".6" strokeWidth=".8" />)}
      {w.snowfall && Array.from({ length: 18 }, (_, i) => <circle key={`s${i}`} cx={(i * 31) % 160} cy={(i * 17) % 80} r="0.9" fill={hex(w.flakeTint ?? 0xffffff)} />)}
    </svg>
  );
}

/** What driving there feels like, as meters instead of words. */
export function WorldFacts({ w }: { w: WorldDef }) {
  const Dots = ({ n }: { n: number }) => <span className="dots5">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i < n ? 'on' : ''} />)}</span>;
  const grip = Math.max(1, Math.round(w.groundFriction * 5)), pull = Math.max(1, Math.round((w.gravity / 1.35) * 5));
  return (
    <div className="facts">
      <span title="Grip" role="img" aria-label={`Grip ${grip} of 5`}><Grip /><Dots n={grip} /></span>
      <span title="Gravity" role="img" aria-label={`Gravity ${pull} of 5`}><Gravity /><Dots n={pull} /></span>
      <span title="Coins" aria-label={`Coins times ${w.coinMultiplier}`}><Coin /><b>×{w.coinMultiplier}</b></span>
    </div>
  );
}

/** Five peaks, green to red: how hard the world is. */
export function Difficulty({ w }: { w: WorldDef }) {
  const n = Math.ceil(w.difficulty / 2);
  return (
    <span className={`peaks d${n}`} role="img" title={`${w.difficulty}/10`} aria-label={`Difficulty ${w.difficulty} of 10`}>
      {[1, 2, 3, 4, 5].map((i) => <svg key={i} viewBox="0 0 16 14" className={i <= n ? 'on' : ''}><path d="M1 13 8 1l7 12z" /></svg>)}
    </span>
  );
}

/** The vehicle's power against what the world asks for. */
export function PowerMeter({ have, need }: { have: number; need: number }) {
  const ok = have >= need;
  return (
    <div className={`pmeter ${ok ? 'ok' : 'low'}`} role="img" aria-label={`Power ${have}, needs ${need}`}>
      <Bolt /><b>{fmt(have)}</b>
      <div className="bar"><i style={{ width: `${need ? Math.min(100, (have / need) * 100) : 100}%` }} /></div>
      {ok ? <span className="tick">✓</span> : <Lock />}<b>{fmt(need)}</b>
    </div>
  );
}

export function Worlds({ onPlay, go, notify }: { onPlay: () => void; go: (t: Tab) => void; notify: (m: string) => void }) {
  const p = useProfile();
  const mine = vehiclePower(p.selectedVehicle), strong = strongestOwned(), top = vehiclePower(strong);
  return (
    <div className="worlds">
      {WORLDS_BY_DIFFICULTY.map((w) => {
        const owned = p.ownedWorlds.includes(w.id), on = p.selectedWorld === w.id;
        const best = p.best[w.id] ?? 0;
        // if another owned vehicle is strong enough, the button drives that one
        const swap = mine < w.minPower && top >= w.minPower;
        const ride = () => { if (swap) selectVehicle(strong); selectWorld(w.id); onPlay(); };
        return (
          <article key={w.id} className={`pcard world ${on ? 'on' : ''} ${owned ? '' : 'locked'}`}>
            <WorldArt w={w} />
            <Difficulty w={w} />
            {!owned && <span className="lock-badge"><Lock /></span>}
            <div className="world-body">
              <h2>{t(w.name)}</h2>
              <WorldFacts w={w} />
              <PowerMeter have={swap ? top : mine} need={w.minPower} />
              {owned && <div className="goal"><Trophy /><b>{fmt(best)} m</b><div className="bar"><i style={{ width: `${Math.min(100, (best / MASTERY) * 100)}%` }} /></div><Flag /><b>{fmt(MASTERY)} m</b></div>}
              {!owned ? (
                <button className="btn wide" disabled={p.coins < w.price} onClick={async () => { const r = await buyWorld(w.id); if (r.ok) { audio.jingle('record'); notify(t('{x} unlocked!', { x: t(w.name) })); } else notify(r.reason); }}>
                  <Coin /> {p.coins < w.price ? t('Need {n} more', { n: w.price - p.coins }) : t('Unlock for {n}', { n: w.price })}
                </button>
              ) : mine >= w.minPower || swap ? (
                <button className="btn primary wide" onClick={ride}>{t('Play')}{swap ? ` · ${VEHICLE_BY_ID[strong].name}` : ''}</button>
              ) : (
                <button className="btn wide need" onClick={() => go('garage')}><Bolt /> {t('Power up')}</button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
