import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useProfile, fmt } from './store';
import { audio } from '../game/audio';
import { dailyChallenge, eventStore, weeklyEvent } from '../game/events';
import { topRatings } from '../game/pvp/net';
import { t } from '../i18n';
import { available, topLive } from '../game/pvp/live';
import { knownBoards, account, BOARDS, BOARD_BY_ID, deviceBest, eventDate, onPosted, PERIOD_LABEL, top, type Account, type Period, type TopEntry, type TopResult } from '../game/leaderboard';

/** The best racers by rating, in the same shape as the distance boards. */
async function raceBoard(): Promise<TopResult> {
  const none: TopResult = { online: false, board: RACE_BOARD, period: 'all', entries: [], me: null, local: null, note: null };
  try { const r = await topRatings(); return { ...none, online: true, entries: r.map((e, i) => ({ rank: i + 1, uid: e.uid, name: e.name, photo: null, value: e.r, mine: e.mine })) }; } catch { return none; }
}
const RACE_BOARD = 'race-rating', LIVE_BOARD = 'live-points';
/** Points from live races. */
async function liveBoard(): Promise<TopResult> {
  const none: TopResult = { online: false, board: LIVE_BOARD, period: 'all', entries: [], me: null, local: null, note: null };
  try { const r = await topLive(); return { ...none, online: true, entries: r.map((e, i) => ({ rank: i + 1, uid: e.uid, name: e.name, photo: null, value: e.pts, mine: e.mine })) }; } catch { return none; }
}
const isRace = (b: string) => b === RACE_BOARD || b === LIVE_BOARD;
const MEDAL: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

/** Global ranks: the shared Baniantree boards (games.baniantreee.com/leaderboards). */
export function Ranks() {
  const p = useProfile();
  const ev = useSyncExternalStore(eventStore.subscribe, eventStore.get);
  const daily = useMemo(() => dailyChallenge(), []);
  const weekly = useMemo(() => weeklyEvent(), []);
  const [board, setBoard] = useState(() => `hill-${p.selectedWorld}` in BOARD_BY_ID ? `hill-${p.selectedWorld}` : BOARDS[0].id);
  const [period, setPeriod] = useState<Period>('all');
  const [res, setRes] = useState<TopResult | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline'>('loading');
  const [who, setWho] = useState<Account | null>(null);
  const seq = useRef(0);
  const [hasLive, setHasLive] = useState(false);
  const [known, setKnown] = useState(BOARDS);
  useEffect(() => { void available().then(setHasLive); void knownBoards().then(setKnown); }, []);
  const b = BOARD_BY_ID[board] ?? BOARDS[0];
  const per: Period = b.periods.includes(period) ? period : b.periods[b.periods.length - 1];
  const date = b.kind === 'daily' ? eventDate(daily) ?? undefined : b.kind === 'weekly' ? eventDate(weekly) ?? undefined : undefined;

  const load = useCallback(async () => {
    const my = ++seq.current;
    setStatus('loading');
    const [r, a] = await Promise.all([board === RACE_BOARD ? raceBoard() : board === LIVE_BOARD ? liveBoard() : top(board, per, date), account()]);
    if (my !== seq.current) return;
    setWho(a); setRes(r); setStatus(r.online ? 'ready' : 'offline');
  }, [board, per, date]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => onPosted((id) => { if (id === board) void load(); }), [board, load]);
  useEffect(() => { const on = () => void load(); window.addEventListener('online', on); return () => window.removeEventListener('online', on); }, [load]);

  /** Best this device knows about: the SDK's copy, else the game's own bests. */
  const localBest = (): number | null => {
    if (isRace(board)) return null;
    const s = deviceBest(board, per, date);
    if (typeof s === 'number') return s;
    if (b.kind === 'daily') return ev.best[daily.id] || null;
    if (b.kind === 'weekly') return ev.best[weekly.id] || null;
    return per === 'all' && b.worldId ? p.best[b.worldId] || null : null;
  };

  const pick = (id: string) => { audio.click(); setBoard(id); };
  const pickPeriod = (x: Period) => { audio.click(); setPeriod(x); };
  const row = (r: TopEntry) => (
    <div key={`${r.uid}-${r.rank}`} className={`lb-row ${r.mine ? 'mine' : ''} ${r.rank <= 3 ? `top${r.rank}` : ''}`}>
      <span className="lb-pos">{MEDAL[r.rank] ?? r.rank}</span>
      {r.photo ? <img className="lb-av" src={r.photo} alt="" referrerPolicy="no-referrer" width={34} height={34} /> : <span className="lb-av" aria-hidden>{(r.name.replace(/^Player /, '')[0] ?? '?').toUpperCase()}</span>}
      <span className="lb-n">{r.name}{r.mine ? ` (${t('You')})` : ''}</span>
      <span className="lb-v">{fmt(r.value)}{!isRace(board) && <small>m</small>}</span>
    </div>
  );

  let list: ReactNode;
  if (status === 'loading') list = <p className="muted lb-empty">{t('Loading…')}</p>;
  else if (status === 'offline' || !res) {
    const best = localBest();
    list = (
      <div className="pcard lb-off">
        <b>📡 {t('You’re offline')}</b>
        {best != null && <p>{t('BEST')} <b>{fmt(best)} m</b></p>}
        <button className="btn" onClick={() => void load()}>{t('Try again')}</button>
      </div>
    );
  } else if (!res.entries.length) list = <p className="muted lb-empty">{t('No runs yet. Be the first!')}</p>;
  else {
    const mine = res.entries.some((e) => e.mine);
    list = (
      <div className="lb-list">
        {res.entries.map(row)}
        {!mine && res.me && <><p className="muted lb-gap" aria-hidden>⋯</p>{row({ rank: res.me.rank, uid: 'me', name: who?.player?.name || 'You', photo: null, value: res.me.value, mine: true })}</>}
      </div>
    );
  }

  const me = status === 'ready' && res ? res.entries.find((e) => e.mine)?.rank ?? res.me?.rank ?? null : null;
  return (
    <div className="ranks">
      <section className="pcard lb-me">
        <span className="m-ico" aria-hidden>🌍</span>
        <b className="lb-big">{me ? `#${fmt(me)}` : '—'}</b>
        <div className="grow"><b>{who?.player?.name || p.name}</b><span className="muted small">{board === LIVE_BOARD ? t('Live race') : board === RACE_BOARD ? t('Race rating') : t(b.label)}</span></div>
        {!isRace(board) && who && !who.embedded && <a className="btn" href="https://games.baniantreee.com/games/hill-ride" target="_blank" rel="noopener" aria-label="Play on games.baniantreee.com and sign in to show your name">🪪</a>}
      </section>
      <div className="chips-row lb-boards" role="tablist" aria-label="Board">
        <button role="tab" aria-selected={board === RACE_BOARD} className={`chip ${board === RACE_BOARD ? 'on' : ''}`} onClick={() => pick(RACE_BOARD)}>🏆 {t('Race rating')}</button>
        {hasLive && <button role="tab" aria-selected={board === LIVE_BOARD} className={`chip ${board === LIVE_BOARD ? 'on' : ''}`} onClick={() => pick(LIVE_BOARD)}>🌍 {t('Live race')}</button>}
        {known.map((x) => <button key={x.id} role="tab" aria-selected={x.id === board} className={`chip ${x.id === board ? 'on' : ''}`} onClick={() => pick(x.id)}>{t(x.label)}</button>)}
      </div>
      {!isRace(board) && b.periods.length > 1 && (
        <div className="seg tabs lb-seg" role="tablist" aria-label="Period" style={{ gridTemplateColumns: `repeat(${b.periods.length}, 1fr)` }}>
          {b.periods.map((x) => <button key={x} role="tab" aria-selected={per === x} onClick={() => pickPeriod(x)}>{t(PERIOD_LABEL[x])}</button>)}
        </div>
      )}
      {list}
    </div>
  );
}
