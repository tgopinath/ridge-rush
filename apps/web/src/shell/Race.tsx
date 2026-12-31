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
import { available, live } from '../game/pvp/live';
import { strongestOwned, vehiclePower } from '../game/profile';
import { t } from '../i18n';
import { LivePanel } from './Live';
import { Teams } from './Teams';
import { WorldArt } from './Worlds';

type Seg = 'live' | 'race' | 'team';

/** Online races against real players' ghosts, and racing teams. */
export function RaceTab({ onRace, notify }: { onRace: (r: RaceSetup) => void; notify: (m: string) => void }) {
  // live races show up once the server offers them; until then the tab is about ghosts
  const [hasLive, setHasLive] = useState(liveSeen);
  const touched = useRef(false), challenged = useRef(!!pendingChallenge.peek());
  const [seg, setSeg] = useState<Seg>(liveSeen && !pendingChallenge.peek() ? 'live' : 'race');
  useEffect(() => { let on = true; void available().then((ok) => { if (!on) return; if (ok && !liveSeen && !touched.current && !challenged.current) setSeg('live'); liveSeen = ok; setHasLive(ok); if (!ok) setSeg((s) => (s === 'live' ? 'race' : s)); }); return () => { on = false; }; }, []);
  const pick = (s: Seg) => { touched.current = true; audio.click(); setSeg(s); };
  return (
    <div className="race-tab">
      <div className="seg tabs" role="tablist" aria-label="Race or team" style={{ gridTemplateColumns: `repeat(${hasLive ? 3 : 2}, 1fr)` }}>
        {hasLive && <button role="tab" aria-selected={seg === 'live'} onClick={() => pick('live')}>🌍 {t('Live race')}</button>}
        <button role="tab" aria-selected={seg === 'race'} onClick={() => pick('race')}>👻 {t('Race a ghost')}</button>
        <button role="tab" aria-selected={seg === 'team'} onClick={() => pick('team')}>🛡️ {t('Team')}</button>
      </div>
      {seg === 'live' ? <LiveView notify={notify} /> : seg === 'race' ? <RaceSetupView onRace={onRace} notify={notify} /> : <Teams notify={notify} />}
    </div>
  );
}

let liveSeen = false;

/** Roads you own and have the power for (the Green Hills always count). */
const roads = (p: { ownedWorlds: string[] }) => WORLDS.filter((w) => w.id === 'green-hills' || (p.ownedWorlds.includes(w.id) && w.minPower <= vehiclePower(strongestOwned())));

function Roads({ list, world, pick }: { list: typeof WORLDS; world: string; pick: (id: string) => void }) {
  return (
    <div className="race-worlds" role="radiogroup" aria-label={t('Worlds')}>
      {list.map((w) => <button key={w.id} role="radio" aria-checked={w.id === world} className={`race-world ${w.id === world ? 'on' : ''}`} onClick={() => { audio.click(); pick(w.id); }}><WorldArt w={w} /><span>{t(w.name)}</span></button>)}
    </div>
  );
}

function LiveView({ notify }: { notify: (m: string) => void }) {
  const p = useProfile(), list = roads(p);
  const { phase } = useSyncExternalStore(live.subscribe, live.get);
  const [world, setWorld] = useState(() => (list.some((w) => w.id === p.selectedWorld) ? p.selectedWorld : 'green-hills'));
  return (
    <div className="race-setup">
      <LivePanel world={world} notify={notify} />
      {phase !== 'lobby' && phase !== 'race' && <section className="pcard race-pick"><Roads list={list} world={world} pick={setWorld} /></section>}
    </div>
  );
}

interface Rival { meta: GhostMeta; ghost: RaceSetup['ghost']; rated: boolean; challenge: boolean; why: string | null }

function RaceSetupView({ onRace, notify }: { onRace: (r: RaceSetup) => void; notify: (m: string) => void }) {
  const p = useProfile();
  const { nick } = useSyncExternalStore(pvpStore.subscribe, pvpStore.get);
  const owned = roads(p);
  const [world, setWorld] = useState(() => (owned.some((w) => w.id === p.selectedWorld) ? p.selectedWorld : owned[0]?.id ?? 'green-hills'));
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

  if (status === 'loading') return <p className="muted lb-empty">{t('Loading…')}</p>;
  if (status === 'offline') return (
    <div className="pcard lb-off">
      <b>📡 {t('You’re offline')}</b>
      <button className="btn" onClick={() => void load()}>{t('Try again')}</button>
    </div>
  );

  const ok = rateOk(rating);
  return (
    <div className="race-setup">
      <section className="pcard race-me">
        <div className="race-me-row">
          <span className="avatar" aria-hidden>👻</span>
          <div className="grow">
            <b className="race-nick">{nick}</b>
          </div>
          <button className="btn small-btn" onClick={newName} aria-label={t('New name')}>🎲</button>
        </div>
        <div className="race-stats">
          <div><span>{t('Rating')}</span><b>{rating?.r ?? 1000}</b><small>{tier(rating?.r ?? 1000)}</small></div>
          <div><span>{t('Won')}</span><b>{rating?.wins ?? 0}</b><small>/ {rating?.games ?? 0}</small></div>
          <div><span>👻</span><b>{own ? formatScore(own.score) : '—'}</b><small>{t(WORLD_BY_ID[world].name)}</small></div>
        </div>
        {!ok.ok && <p className="muted small race-note">{ok.why}</p>}
      </section>

      <section className="pcard race-pick">
        <Roads list={owned} world={world} pick={(id) => { setWorld(id); setRival(null); setNote(null); }} />
        {!rival && <button className="btn primary wide" disabled={busy} onClick={() => void findRival()}>{busy ? t('Finding a rival…') : t('Find a rival')}</button>}
        {note && <p className="muted small race-note" role="status">{note}</p>}
        {rival && (
          <div className="rival" aria-live="polite">
            <div className="rival-head">
              <span className="rival-av" aria-hidden>{rival.meta.name.slice(0, 1).toUpperCase()}</span>
              <div className="grow">
                <b className="rival-name">{rival.meta.name}</b>
                <span className="muted small">{tier(rival.meta.r)} · rating {rival.meta.r} · {VEHICLE_BY_ID[rival.meta.veh]?.name ?? 'Jeep'}</span>
              </div>
              <span className={`pill ${rival.rated ? 'rated' : ''}`} title={rival.why ?? ''} aria-label={rival.rated ? 'Rated' : 'Friendly'}>{rival.rated ? '🏆' : '🤝'}</span>
            </div>
            <p className="rival-best">{rival.meta.score < RACE_M ? '💥' : '🏁'} <b>{formatScore(rival.meta.score)}</b></p>
            <div className="row">
              {!rival.challenge && <button className="btn" disabled={busy} onClick={() => void findRival()}>{t('New rival')}</button>}
              <button className="btn primary race-go" onClick={start}>{t('Start race')}</button>
            </div>
          </div>
        )}
      </section>

      <section className="pcard race-friend">
        {own && <button className="btn wide" onClick={() => void share()}>👻 📤</button>}
        <form className="code-row" onSubmit={(e) => { e.preventDefault(); const c = parseChallenge(code); if (c) void openChallenge(c.world, c.uid); else setNote('That doesn’t look like a challenge code.'); }}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="👻 …" aria-label="Challenge code" autoComplete="off" spellCheck={false} />
          <button className="btn" disabled={!code.trim() || busy}>{t('Join')}</button>
        </form>
      </section>
    </div>
  );
}
