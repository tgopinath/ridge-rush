import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { audio } from '../game/audio';
import { createTeam, joinTeam, MAX_MEMBERS, myTeamId, openTeams, removeMember, setOpen, teamByCode, teamView, weekBoard, TeamError, type BoardRow, type Team, type TeamView } from '../game/pvp/net';
import { CODE_RE, nameProblem, normaliseCode, teamName, tidyName } from '../game/pvp/names';
import { weekIndex, weekStart } from '../game/pvp/rating';
import { friendly, pvpStore } from '../game/pvp/race';

const err = (e: unknown) => (e instanceof TeamError ? e.message : friendly(e));
const weekLabel = (wk: number) => {
  const d = new Date(`${weekStart(wk)}T00:00:00Z`);
  return `Week of ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })}`;
};

/** Racing teams: up to 20 drivers; the team's week = each member's best 3 race results. No chat. */
export function Teams({ notify }: { notify: (m: string) => void }) {
  const { nick } = useSyncExternalStore(pvpStore.subscribe, pvpStore.get);
  const [status, setStatus] = useState<'loading' | 'ready' | 'offline'>('loading');
  const [view, setView] = useState<TeamView | null>(null);
  const [board, setBoard] = useState<BoardRow[]>([]);
  const [open, setOpenList] = useState<Team[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const tid = await myTeamId();
      const [v, b, o] = await Promise.all([tid ? teamView(tid) : Promise.resolve(null), weekBoard(), tid ? Promise.resolve([]) : openTeams()]);
      setView(v); setBoard(b); setOpenList(o); setStatus('ready');
    } catch { setStatus('offline'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const act = async (fn: () => Promise<unknown>, done?: string) => {
    audio.click();
    setBusy(true); setMsg(null);
    try { await fn(); if (done) notify(done); await load(); }
    catch (e) { setMsg(err(e)); }
    finally { setBusy(false); }
  };

  if (status === 'loading') return <p className="muted lb-empty">Loading teams…</p>;
  if (status === 'offline') return (
    <div className="pcard lb-off">
      <b>You’re offline</b>
      <p className="muted small">Teams live online. Try again when you’re connected.</p>
      <button className="btn" onClick={() => { setStatus('loading'); void load(); }}>Try again</button>
    </div>
  );

  return (
    <div className="teams">
      {msg && <p className="pcard team-msg" role="alert">{msg}</p>}
      {view ? <TeamPage view={view} nick={nick} busy={busy} act={act} notify={notify} /> : <NoTeam nick={nick} open={open} busy={busy} act={act} />}
      <WeekBoard rows={board} mine={view?.team.id ?? null} />
    </div>
  );
}

type Act = (fn: () => Promise<unknown>, done?: string) => Promise<void>;

function TeamPage({ view, nick, busy, act, notify }: { view: TeamView; nick: string; busy: boolean; act: Act; notify: (m: string) => void }) {
  const { team, members, code, week, weekScore, me } = view;
  const owner = team.owner === me;
  const [confirm, setConfirm] = useState<string | null>(null);
  const shareCode = async () => {
    if (!code) return;
    const text = `Join my Hill Ride racing team "${team.name}" with the code ${code}`;
    try { if (navigator.share) await navigator.share({ title: 'Hill Ride team', text }); else { await navigator.clipboard.writeText(text); notify('Join code copied'); } } catch { /* cancelled */ }
  };
  const ask = (id: string, fn: () => Promise<unknown>, done: string) => {
    if (confirm !== id) { audio.click(); setConfirm(id); return; }
    setConfirm(null); void act(fn, done);
  };
  return (
    <section className="pcard team-page" aria-label={`Team ${team.name}`}>
      <div className="team-head">
        <span className="team-badge" aria-hidden>{team.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
        <div className="grow">
          <b className="team-name">{team.name}</b>
          <span className="muted small">{team.count} / {MAX_MEMBERS} drivers · {team.open ? 'open to anyone' : 'join by code'}</span>
        </div>
        <div className="team-score" aria-label={`This week ${weekScore} points`}><b>{weekScore.toLocaleString()}</b><small>this week</small></div>
      </div>
      {code && (
        <div className="team-code">
          <span className="label">Join code</span>
          <b className="code">{code}</b>
          <button className="btn" onClick={() => void shareCode()}>Share</button>
        </div>
      )}
      {owner && (
        <label className="team-toggle">
          <span className="switch"><input type="checkbox" checked={team.open} disabled={busy} onChange={(e) => void act(() => setOpen(team.id, e.target.checked))} /><span /></span>
          Anyone can join (without the code)
        </label>
      )}
      <p className="muted small">{weekLabel(week)}: each driver’s best 3 rated races count.</p>
      <ol className="member-list">
        {members.map((m, i) => {
          const pts = m.wk === week ? m.b : [];
          return (
            <li key={m.uid} className={`member ${m.uid === me ? 'mine' : ''}`}>
              <span className="lb-pos">{i + 1}</span>
              <div className="grow">
                <span className="member-name">{m.name}{m.uid === team.owner ? ' ★' : ''}{m.uid === me ? ' (you)' : ''}</span>
                <span className="member-runs" aria-label={`Best races: ${pts.join(', ') || 'none yet'}`}>{[0, 1, 2].map((k) => <i key={k} className={pts[k] !== undefined ? 'on' : ''}>{pts[k] ?? '–'}</i>)}</span>
              </div>
              <b className="member-sum">{(m.wk === week ? m.s : 0).toLocaleString()}</b>
              {owner && m.uid !== me && (
                <button className={`btn mini ${confirm === m.uid ? 'danger' : ''}`} disabled={busy} onClick={() => ask(m.uid, () => removeMember(team.id, m.uid, nick), `${m.name} removed`)} aria-label={`Remove ${m.name}`}>
                  {confirm === m.uid ? 'Sure?' : 'Remove'}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <button className={`btn wide ${confirm === 'leave' ? 'danger' : ''}`} disabled={busy} onClick={() => ask('leave', () => removeMember(team.id, null, nick), 'You left the team')}>
        {confirm === 'leave' ? 'Tap again to leave (your points this week go too)' : 'Leave team'}
      </button>
    </section>
  );
}

function NoTeam({ nick, open, busy, act }: { nick: string; open: Team[]; busy: boolean; act: Act }) {
  const [name, setName] = useState(() => teamName());
  const [isOpen, setIsOpen] = useState(true);
  const [code, setCode] = useState('');
  const problem = nameProblem(name);
  const joinCode = async () => {
    const c = normaliseCode(code);
    if (!CODE_RE.test(c)) throw new TeamError('Join codes are 6 letters and numbers.');
    const t = await teamByCode(c);
    if (!t) throw new TeamError('No team has that code.');
    await joinTeam(t.id, nick, c);
  };
  return (
    <>
      <section className="pcard team-join">
        <b>Join a team</b>
        <form className="code-row" onSubmit={(e) => { e.preventDefault(); void act(joinCode, 'Welcome to the team!'); }}>
          <input value={code} onChange={(e) => setCode(normaliseCode(e.target.value))} placeholder="Join code" aria-label="Team join code" autoComplete="off" spellCheck={false} maxLength={6} className="code-input" />
          <button className="btn primary" disabled={busy || code.length < 6}>Join</button>
        </form>
        {open.length > 0 && <span className="label">Open teams</span>}
        <ul className="open-teams">
          {open.map((t) => (
            <li key={t.id}>
              <span className="team-badge small" aria-hidden>{t.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
              <div className="grow"><b>{t.name}</b><span className="muted small">{t.count} / {MAX_MEMBERS} drivers</span></div>
              <button className="btn" disabled={busy} onClick={() => void act(() => joinTeam(t.id, nick), `You joined ${t.name}`)}>Join</button>
            </li>
          ))}
        </ul>
      </section>
      <section className="pcard team-create">
        <b>Start a team</b>
        <div className="code-row">
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} aria-label="Team name" maxLength={20} autoComplete="off" />
          <button className="btn" type="button" onClick={() => { audio.click(); setName(teamName()); }} aria-label="Suggest a team name">Suggest</button>
        </div>
        {problem && name.trim() && <p className="muted small" role="status">{problem}</p>}
        <label className="team-toggle">
          <span className="switch"><input type="checkbox" checked={isOpen} onChange={(e) => setIsOpen(e.target.checked)} /><span /></span>
          Anyone can join (otherwise by code)
        </label>
        <button className="btn primary wide" disabled={busy || !!problem} onClick={() => void act(() => createTeam(tidyName(name), isOpen, nick), 'Team created!')}>Create team</button>
      </section>
    </>
  );
}

function WeekBoard({ rows, mine }: { rows: BoardRow[]; mine: string | null }) {
  return (
    <section className="pcard week-board" aria-label="Weekly team board">
      <b>Team board</b>
      <span className="muted small">{weekLabel(weekIndex())} · resets Monday 00:00 UTC</span>
      {rows.length ? (
        <div className="lb-list">
          {rows.map((r) => (
            <div key={r.tid} className={`lb-row ${r.tid === mine ? 'mine' : ''} ${r.rank <= 3 ? `top${r.rank}` : ''}`}>
              <span className="lb-pos">{r.rank}</span>
              <span className="lb-av" aria-hidden>{r.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</span>
              <span className="lb-n">{r.name}{r.tid === mine ? ' (yours)' : ''}</span>
              <span className="lb-v">{r.s.toLocaleString()}<small>pts</small></span>
            </div>
          ))}
        </div>
      ) : <p className="muted small">No team has raced this week yet.</p>}
    </section>
  );
}
