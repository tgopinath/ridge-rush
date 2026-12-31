import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useProfile } from './store';
import { audio } from '../game/audio';
import { WORLDS, WORLD_BY_ID } from '@shared/configs/worlds';
import { VEHICLE_BY_ID } from '@shared/configs/vehicles';
import { formatScore, RACE_M } from '../game/pvp/ghost';
import { canRate, tier } from '../game/pvp/rating';
import { findOpponent, levelFor } from '../game/pvp/match';
import { nickname } from '../game/pvp/names';
import { alreadyRaced, ensureRating, loadGhost, myGhost, myUid, queryGhosts, type GhostMeta, type Rating } from '../game/pvp/net';
import { challengeCode, challengeLink, friendly, parseChallenge, pendingChallenge, pvpStore, type RaceSetup } from '../game/pvp/race';
import { Teams } from './Teams';
import { WorldArt } from './Worlds';

type Seg = 'race' | 'team';

/** Online races against real players' ghosts, and racing teams. */
export function RaceTab({ onRace, notify }: { onRace: (r: RaceSetup) => void; notify: (m: string) => void }) {
  const [seg, setSeg] = useState<Seg>('race');
  const pick = (s: Seg) => { audio.click(); setSeg(s); };
  return (
    <div className="race-tab">
      <div className="seg tabs" role="tablist" aria-label="Race or team">
        <button role="tab" aria-selected={seg === 'race'} onClick={() => pick('race')}>Race</button>
        <button role="tab" aria-selected={seg === 'team'} onClick={() => pick('team')}>Team</button>
      </div>
      {seg === 'race' ? <RaceSetupView onRace={onRace} notify={notify} /> : <Teams notify={notify} />}
    </div>
  );
}

interface Rival { meta: GhostMeta; ghost: RaceSetup['ghost']; rated: boolean; challenge: boolean; why: string | null }

function RaceSetupView({ onRace, notify }: { onRace: (r: RaceSetup) => void; notify: (m: string) => void }) {
  const p = useProfile();
  const { nick } = useSyncExternalStore(pvpStore.subscribe, pvpStore.get);
  const owned = WORLDS.filter((w) => p.ownedWorlds.includes(w.id));
  const [world, setWorld] = useState(() => (p.ownedWorlds.includes(p.selectedWorld) ? p.selectedWorld : owned[0]?.id ?? 'green-hills'));
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline'>('loading');
  const [uid, setUid] = useState('');
  const [rating, setRating] = useState<Rating | null>(null);
  const [own, setOwn] = useState<GhostMeta | null>(null);
  const [rival, setRival] = useState<Rival | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const seen = useRef<string[]>([]);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [u, r] = await Promise.all([myUid(), ensureRating(pvpStore.get().nick)]);
      setUid(u); setRating(r); setStatus('ready');
      const c = pendingChallenge.take();
      if (c) void openChallenge(c.world, c.uid);
    } catch { setStatus('offline'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (status === 'ready') myGhost(world).then(setOwn, () => setOwn(null)); }, [world, status]);

  const rateOk = (rt: Rating | null) => canRate(rt, rt && rt.games > 0 ? rt.at : null);

  async function findRival(): Promise<void> {
    audio.click();
    setBusy(true); setNote(null);
    try {
      const level = levelFor(own, p.best[world] ?? 0);
      const pick = await findOpponent((lo, hi) => queryGhosts(world, lo, hi), { uid, rating: rating?.r ?? 1000, level }, Math.random, seen.current.slice(-3));
      if (!pick) { setRival(null); setNote(`No ghosts on ${WORLD_BY_ID[world].name} yet. Make a global top 50 there and yours will be the first.`); return; }
      seen.current.push(pick.uid);
      const g = await loadGhost(world, pick.uid);
      if (!g) { setNote('That ghost just drove off. Try again.'); return; }
      const raced = await alreadyRaced(world, pick.uid, g.meta.ver);
      const ok = rateOk(rating);
      setRival({ meta: g.meta, ghost: g.ghost, rated: !raced && ok.ok, challenge: false, why: raced ? 'You’ve raced this ghost already: friendly race.' : ok.ok ? null : ok.why });
    } catch (e) { setNote(friendly(e)); }
    finally { setBusy(false); }
  }

  async function openChallenge(w: string, who: string): Promise<void> {
    setBusy(true); setNote(null);
    try {
      if (!WORLD_BY_ID[w]) throw new Error('That challenge code isn’t for a Hill Ride course.');
      const g = await loadGhost(w, who);
      if (!g) { setNote('That challenge has no ghost (yet). Ask your friend to share it again.'); return; }
      setWorld(w);
      setRival({ meta: g.meta, ghost: g.ghost, rated: false, challenge: true, why: 'Friendly challenge: no rating change.' });
    } catch (e) { setNote(friendly(e)); }
    finally { setBusy(false); }
  }

  function start(): void {
    if (!rival) return;
    audio.click();
    onRace({ world, opp: rival.meta, ghost: rival.ghost, rated: rival.rated, challenge: rival.challenge });
  }

  async function share(): Promise<void> {
    const link = challengeLink(world, uid);
    const text = `Race my ghost on ${WORLD_BY_ID[world].name} in Hill Ride! First to ${RACE_M.toLocaleString()} m. Code: ${challengeCode(world, uid)}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Hill Ride challenge', text, url: link });
      else { await navigator.clipboard.writeText(`${text} ${link}`); notify('Challenge link copied'); }
    } catch { /* cancelled */ }
  }

  function newName(): void {
    audio.click();
    const n = nickname();
    pvpStore.setNick(n);
    if (status === 'ready') ensureRating(n).then(setRating, () => undefined);
  }

  if (status === 'loading') return <p className="muted lb-empty">Connecting…</p>;
  if (status === 'offline') return (
    <div className="pcard lb-off">
      <b>You’re offline</b>
      <p className="muted small">Races are against other drivers’ ghosts, so they need the internet. Everything else works offline.</p>
      <button className="btn" onClick={() => void load()}>Try again</button>
    </div>
  );

  const ok = rateOk(rating);
  return (
    <div className="race-setup">
      <section className="pcard race-me">
        <div className="race-me-row">
          <span className="avatar" aria-hidden>👻</span>
          <div className="grow">
            <span className="label">Your race name</span>
            <b className="race-nick">{nick}</b>
          </div>
          <button className="btn small-btn" onClick={newName} aria-label="Pick a new random race name">New name</button>
        </div>
        <div className="race-stats">
          <div><span>Rating</span><b>{rating?.r ?? 1000}</b><small>{tier(rating?.r ?? 1000)}</small></div>
          <div><span>Won</span><b>{rating?.wins ?? 0}</b><small>of {rating?.games ?? 0}</small></div>
          <div><span>Your ghost</span><b>{own ? formatScore(own.score) : '—'}</b><small>{WORLD_BY_ID[world].name}</small></div>
        </div>
        {!ok.ok && <p className="muted small race-note">{ok.why}</p>}
      </section>

      <section className="pcard race-pick">
        <span className="label">Course · first to {RACE_M.toLocaleString()} m</span>
        <div className="race-worlds" role="radiogroup" aria-label="Course">
          {owned.map((w) => (
            <button key={w.id} role="radio" aria-checked={w.id === world} className={`race-world ${w.id === world ? 'on' : ''}`} onClick={() => { audio.click(); setWorld(w.id); setRival(null); setNote(null); }}>
              <WorldArt w={w} /><span>{w.name}</span>
            </button>
          ))}
        </div>
        {!rival && <button className="btn primary wide" disabled={busy} onClick={() => void findRival()}>{busy ? 'Looking…' : 'Find a rival'}</button>}
        {note && <p className="muted small race-note" role="status">{note}</p>}
        {rival && (
          <div className="rival" aria-live="polite">
            <div className="rival-head">
              <span className="rival-av" aria-hidden>{rival.meta.name.slice(0, 1).toUpperCase()}</span>
              <div className="grow">
                <b className="rival-name">{rival.meta.name}</b>
                <span className="muted small">{tier(rival.meta.r)} · rating {rival.meta.r} · {VEHICLE_BY_ID[rival.meta.veh]?.name ?? 'Jeep'}</span>
              </div>
              <span className={`pill ${rival.rated ? 'rated' : ''}`}>{rival.rated ? 'Rated' : 'Friendly'}</span>
            </div>
            <p className="rival-best">Their run: <b>{formatScore(rival.meta.score)}</b>{rival.meta.score < RACE_M ? ' (their run ended there)' : ' to the flag'}</p>
            {rival.why && <p className="muted small">{rival.why}</p>}
            <div className="row">
              {!rival.challenge && <button className="btn" disabled={busy} onClick={() => void findRival()}>Another rival</button>}
              <button className="btn primary race-go" onClick={start}>Race!</button>
            </div>
          </div>
        )}
      </section>

      <section className="pcard race-friend">
        <b>Challenge a friend</b>
        {own
          ? <p className="muted small">Send a link to your ghost on {WORLD_BY_ID[world].name}. Friendly races don’t change ratings.</p>
          : <p className="muted small">Make a global top 50 on {WORLD_BY_ID[world].name} first: that run becomes your ghost.</p>}
        {own && <button className="btn wide" onClick={() => void share()}>Share my ghost</button>}
        <form className="code-row" onSubmit={(e) => { e.preventDefault(); const c = parseChallenge(code); if (c) void openChallenge(c.world, c.uid); else setNote('That doesn’t look like a challenge code.'); }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste a challenge code or link" aria-label="Challenge code" autoComplete="off" spellCheck={false} />
          <button className="btn" disabled={!code.trim() || busy}>Open</button>
        </form>
      </section>
      <p className="muted small race-foot">Races don’t earn coins. A rated race moves your rating and adds race points to your team’s week.</p>
    </div>
  );
}
