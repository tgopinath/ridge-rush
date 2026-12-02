import { useEffect, useState } from 'react';
import { useProfile, fmt } from './store';
import { claimDaily, claimMission, refreshLocalMissions } from '../game/profile';
import { DAILY_REWARDS, dailyStatus, dayKey, levelFromXp, levelReward } from '@shared/configs/progression';
import { audio } from '../game/audio';
import { Coin, Gem } from './icons';

function untilMidnightUTC(): string {
  const now = Date.now(), next = Math.ceil((now + 1) / 86400000) * 86400000;
  const m = Math.floor((next - now) / 60000);
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function Missions({ notify }: { notify: (m: string) => void }) {
  const p = useProfile();
  const [busy, setBusy] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { refreshLocalMissions(); const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  const lv = levelFromXp(p.xp);
  const daily = dailyStatus(p.daily, dayKey(Date.now()));
  const today = dayKey(Date.now());
  const missions = p.missions?.day === today ? p.missions : null;

  const run = async (key: string, fn: () => Promise<{ ok: boolean; message?: string; reason?: string }>) => {
    setBusy(key);
    const r = await fn();
    setBusy(null);
    if (r.ok) { audio.jingle('record'); notify(r.message ?? 'Claimed!'); } else notify(r.reason ?? 'Try again');
  };

  return (
    <div className="missions">
      <section className="pcard level-card">
        <div className="level-badge big" aria-label={`Level ${lv.level}`}>{lv.level}</div>
        <div className="grow">
          <b>Level {lv.level}</b>
          <div className="bar big"><i style={{ width: `${(lv.into / lv.need) * 100}%` }} /></div>
          <span className="muted small">{fmt(lv.into)} / {fmt(lv.need)} XP · next level: <Coin /> {fmt(levelReward(lv.level + 1).coins)}{levelReward(lv.level + 1).gems ? <> + <Gem /> {levelReward(lv.level + 1).gems}</> : null}</span>
        </div>
      </section>

      <section className="pcard daily">
        <div className="row-between"><h2>Daily reward</h2><span className="muted small">Streak: {p.daily.streak} day{p.daily.streak === 1 ? '' : 's'}</span></div>
        <ol className="days">
          {DAILY_REWARDS.map((r, i) => {
            const state = daily.canClaim ? (i < daily.index ? 'got' : i === daily.index ? 'today' : '') : (i <= daily.index ? 'got' : '');
            return (
              <li key={i} className={`day ${state}`}>
                <span className="day-n">Day {i + 1}</span>
                <span className="day-r">{r.coins ? <><Coin />{fmt(r.coins)}</> : null}{r.gems ? <><Gem />{r.gems}</> : null}</span>
              </li>
            );
          })}
        </ol>
        <button className="btn primary wide" disabled={!daily.canClaim || busy === 'daily'} onClick={() => run('daily', claimDaily)}>
          {daily.canClaim ? `Claim day ${daily.index + 1}` : `Come back in ${untilMidnightUTC()}`}
        </button>
        <p className="muted small">Miss a day and the streak starts again at day 1. Days change at midnight UTC.</p>
      </section>

      <section className="pcard mission-list">
        <div className="row-between"><h2>Today’s missions</h2><span className="muted small">New in {untilMidnightUTC()}</span></div>
        {!missions && <p className="muted">Loading today’s missions…</p>}
        {missions?.list.map((m, i) => {
          const prog = Math.min(m.target, missions.progress[i] ?? 0), done = prog >= m.target, claimed = missions.claimed[i];
          return (
            <div key={m.id} className={`mission ${claimed ? 'claimed' : done ? 'done' : ''}`}>
              <div className="grow">
                <b>{m.text}</b>
                <div className="bar"><i style={{ width: `${(prog / m.target) * 100}%` }} /></div>
                <span className="muted small">{fmt(prog)} / {fmt(m.target)} · <Coin /> {fmt(m.reward.coins)} · {m.reward.xp} XP</span>
              </div>
              <button className="btn buy" disabled={!done || claimed || busy === m.id} onClick={() => run(m.id, () => claimMission(i))}>
                {claimed ? 'Done ✓' : done ? 'Claim' : 'In progress'}
              </button>
            </div>
          );
        })}
      </section>
    </div>
  );
}
