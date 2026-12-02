import { useProfile, fmt } from './store';
import { WORLDS } from '@shared/configs/worlds';
import { buyWorld, selectWorld } from '../game/profile';
import { audio } from '../game/audio';
import type { WorldDef } from '@shared/types/game';
import { Coin, Lock } from './icons';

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
      {w.id === 'desert' && <path d="M40 66 v-14 m0 6 h-5 v-5 m5 3 h5 v-6" stroke="#3f8a3a" strokeWidth="3" fill="none" strokeLinecap="round" />}
      {w.id === 'green-hills' && <><circle cx="40" cy="56" r="7" fill="#2f7d32" /><rect x="39" y="60" width="2" height="7" fill="#6b4423" /></>}
      {w.id === 'snow' && <path d="M40 66 l6-14 6 14z M42 58 l4-10 4 10z" fill="#24634a" stroke="#fff" strokeWidth="1" />}
      {w.id === 'moon' && <ellipse cx="100" cy="66" rx="12" ry="3" fill={hex(p.dirtDark)} />}
      {w.snowfall && Array.from({ length: 18 }, (_, i) => <circle key={`s${i}`} cx={(i * 31) % 160} cy={(i * 17) % 80} r="0.9" fill="#fff" />)}
    </svg>
  );
}

export function Worlds({ onPlay, notify }: { onPlay: () => void; notify: (m: string) => void }) {
  const p = useProfile();
  return (
    <div className="worlds">
      {WORLDS.map((w) => {
        const owned = p.ownedWorlds.includes(w.id), on = p.selectedWorld === w.id;
        const best = p.best[w.id] ?? 0;
        return (
          <article key={w.id} className={`pcard world ${on ? 'on' : ''} ${owned ? '' : 'locked'}`}>
            <WorldArt w={w} />
            {!owned && <span className="lock-badge"><Lock /></span>}
            <div className="world-body">
              <h2>{w.name}</h2>
              <p className="muted">{w.blurb}</p>
              <div className="tags"><span className="tag">{w.physicsNote}</span><span className="tag">Coins ×{w.coinMultiplier}</span></div>
              {owned && (
                <>
                  <div className="bar"><i style={{ width: `${Math.min(100, (best / MASTERY) * 100)}%` }} /></div>
                  <span className="muted small">Best {fmt(best)} m · {Math.min(100, Math.floor((best / MASTERY) * 100))}% to {fmt(MASTERY)} m</span>
                </>
              )}
              {owned ? (
                <button className="btn primary wide" onClick={() => { selectWorld(w.id); onPlay(); }}>Play {on ? '' : 'here'}</button>
              ) : (
                <button className="btn wide" disabled={p.coins < w.price} onClick={async () => { const r = await buyWorld(w.id); if (r.ok) { audio.jingle('record'); notify(`${w.name} unlocked!`); } else notify(r.reason); }}>
                  {p.coins < w.price ? <>Need <Coin /> {fmt(w.price - p.coins)} more</> : <>Unlock for <Coin /> {fmt(w.price)}</>}
                </button>
              )}
            </div>
          </article>
        );
      })}
      <p className="muted small more-worlds">8 more worlds — Jungle, Volcano, Mars, Arctic, Canyon, Haunted Forest, Tropical Island and Futuristic Planet — are planned for a later update.</p>
    </div>
  );
}
