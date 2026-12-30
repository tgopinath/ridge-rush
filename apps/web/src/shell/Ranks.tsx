import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useProfile, fmt } from './store';
import { audio } from '../game/audio';
import { dailyChallenge, eventStore, weeklyEvent } from '../game/events';
import { account, BOARDS, BOARD_BY_ID, deviceBest, eventDate, onPosted, PERIOD_LABEL, top, type Account, type Period, type TopEntry, type TopResult } from '../game/leaderboard';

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
  const b = BOARD_BY_ID[board];
  const per: Period = b.periods.includes(period) ? period : b.periods[b.periods.length - 1];
  const date = b.kind === 'daily' ? eventDate(daily) ?? undefined : b.kind === 'weekly' ? eventDate(weekly) ?? undefined : undefined;

  const load = useCallback(async () => {
    const my = ++seq.current;
    setStatus('loading');
    const [r, a] = await Promise.all([top(board, per, date), account()]);
    if (my !== seq.current) return;
    setWho(a); setRes(r); setStatus(r.online ? 'ready' : 'offline');
  }, [board, per, date]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => onPosted((id) => { if (id === board) void load(); }), [board, load]);
  useEffect(() => { const on = () => void load(); window.addEventListener('online', on); return () => window.removeEventListener('online', on); }, [load]);

  /** Best this device knows about: the SDK's copy, else the game's own bests. */
  const localBest = (): number | null => {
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
      <span className="lb-pos">{r.rank}</span>
      {r.photo ? <img className="lb-av" src={r.photo} alt="" referrerPolicy="no-referrer" width={34} height={34} /> : <span className="lb-av" aria-hidden>{(r.name.replace(/^Player /, '')[0] ?? '?').toUpperCase()}</span>}
      <span className="lb-n">{r.name}{r.mine ? ' (you)' : ''}</span>
      <span className="lb-v">{fmt(r.value)}<small>m</small></span>
    </div>
  );

  let list: ReactNode;
  if (status === 'loading') list = <p className="muted lb-empty">Loading…</p>;
  else if (status === 'offline' || !res) {
    const best = localBest();
    list = (
      <div className="pcard lb-off">
        <b>You’re offline</b>
        <p className="muted small">{best != null ? <>Your best on this device{per === 'all' ? '' : ` ${PERIOD_LABEL[per].toLowerCase()}`}: <b>{fmt(best)} m</b>. </> : null}Your runs are kept here and post to the global board when you’re back online.</p>
        <button className="btn" onClick={() => void load()}>Try again</button>
      </div>
    );
  } else if (!res.entries.length) list = <p className="muted lb-empty">No runs {per === 'all' ? 'yet' : PERIOD_LABEL[per].toLowerCase()}. Be the first!</p>;
  else {
    const mine = res.entries.some((e) => e.mine);
    list = (
      <div className="lb-list">
        {res.entries.map(row)}
        {!mine && res.me && <><p className="muted lb-gap" aria-hidden>⋯</p>{row({ rank: res.me.rank, uid: 'me', name: who?.player?.name || 'You', photo: null, value: res.me.value, mine: true })}</>}
      </div>
    );
  }

  return (
    <div className="ranks">
      <section className="pcard lb-head">
        <b>Global ranks</b>
        <p className="muted small">
          {who?.embedded
            ? <>Your bests post to your Baniantree account{who.player?.name ? <> as <b>{who.player.name}</b></> : null} and show on games.baniantreee.com.{who.player?.guest !== false ? ' Sign in there with Google to show your name.' : ''}</>
            : <>Your bests post to the global board as a guest from this browser. Play on <a href="https://games.baniantreee.com/games/hill-ride" target="_blank" rel="noopener">games.baniantreee.com</a> and sign in to show your name.</>}
        </p>
      </section>
      <div className="chips-row lb-boards" role="tablist" aria-label="Board">
        {BOARDS.map((x) => <button key={x.id} role="tab" aria-selected={x.id === board} className={`chip ${x.id === board ? 'on' : ''}`} onClick={() => pick(x.id)}>{x.label}</button>)}
      </div>
      {b.periods.length > 1 && (
        <div className="seg tabs lb-seg" role="tablist" aria-label="Period" style={{ gridTemplateColumns: `repeat(${b.periods.length}, 1fr)` }}>
          {b.periods.map((x) => <button key={x} role="tab" aria-selected={per === x} onClick={() => pickPeriod(x)}>{PERIOD_LABEL[x]}</button>)}
        </div>
      )}
      <p className="muted small lb-sub">{b.sub}{per === 'day' ? (b.kind === 'daily' ? ' New course at midnight UTC.' : ' Resets at midnight your time.') : ''}</p>
      {list}
    </div>
  );
}
