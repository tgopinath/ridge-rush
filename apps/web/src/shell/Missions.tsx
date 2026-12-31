import { useEffect, useState } from 'react';
import { useProfile, fmt } from './store';
import { claimDaily, claimGoal, claimMission, goalsAvailable, goalValue, refreshLocalMissions } from '../game/profile';
import { GOALS, goalReward, goalState } from '@shared/configs/goals';
import { WORLD_BY_ID } from '@shared/configs/worlds';
import { VEHICLE_BY_ID } from '@shared/configs/vehicles';
import { t } from '../i18n';
import { ALL_DONE_GEMS, type Mission, DAILY_REWARDS, dailyStatus, dayKey, levelFromXp, levelReward, type MissionKind } from '@shared/configs/progression';
import { audio } from '../game/audio';
import { Coin, Gem } from './icons';

const MISSION_ICON: Record<MissionKind, string> = { distance: '🛣️', coins: '🪙', flips: '🤸', runs: '🏁', airtime: '🪽', 'world-distance': '⛰️', 'vehicle-distance': '🛞', gems: '💎', 'run-coins': '💰', 'run-flips': '🌀' };

function missionText(m: Mission): string {
  const n = m.target;
  switch (m.kind) {
    case 'distance': return t('Drive {n} m in one run', { n });
    case 'coins': return t('Collect {n} coins', { n });
    case 'gems': return t('Collect {n} gems', { n });
    case 'run-coins': return t('{n} coins in one run', { n });
    case 'flips': return t('Do {n} flips', { n });
    case 'run-flips': return t('{n} flips in one run', { n });
    case 'runs': return t('Finish {n} runs', { n });
    case 'airtime': return t('{n} s in the air', { n });
    case 'world-distance': return t('Reach {n} m in {x}', { n, x: t(WORLD_BY_ID[m.worldId ?? '']?.name ?? '') });
    case 'vehicle-distance': return t('Drive {n} m with {x}', { n, x: VEHICLE_BY_ID[m.vehicleId ?? '']?.name ?? '' });
  }
}

function untilMidnightUTC(): string {
  const now = Date.now(), next = Math.ceil((now + 1) / 86400000) * 86400000;
  const m = Math.floor((next - now) / 60000);
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function Missions({ notify }: { notify: (m: string) => void }) {
  const p = useProfile();
  const [busy, setBusy] = useState<string | null>(null);
  const [, tick] = useState(0);
  useEffect(() => { refreshLocalMissions(); const id = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(id); }, []);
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
          <b>{t('Level {n}', { n: lv.level })}</b>
          <div className="bar big"><i style={{ width: `${(lv.into / lv.need) * 100}%` }} /></div>
          <span className="muted small">{fmt(lv.into)} / {fmt(lv.need)} XP → <Coin /> {fmt(levelReward(lv.level + 1).coins)}{levelReward(lv.level + 1).gems ? <> + <Gem /> {levelReward(lv.level + 1).gems}</> : null}</span>
        </div>
      </section>

      <section className="pcard daily">
        <div className="row-between"><h2>{t('Daily reward')}</h2><span className="muted small">🔥 {p.daily.streak}</span></div>
        <ol className="days">
          {DAILY_REWARDS.map((r, i) => {
            const state = daily.canClaim ? (i < daily.index ? 'got' : i === daily.index ? 'today' : '') : (i <= daily.index ? 'got' : '');
            return (
              <li key={i} className={`day ${state}`}>
                <span className="day-n">{t('Day {n}', { n: i + 1 })}</span>
                <span className="day-r">{r.coins ? <><Coin />{fmt(r.coins)}</> : null}{r.gems ? <><Gem />{r.gems}</> : null}</span>
              </li>
            );
          })}
        </ol>
        <button className="btn primary wide" disabled={!daily.canClaim || busy === 'daily'} onClick={() => run('daily', claimDaily)}>
          {daily.canClaim ? t('Claim') : `⏳ ${untilMidnightUTC()}`}
        </button>
      </section>

      <section className="pcard mission-list">
        <div className="row-between"><h2>{t('Today’s missions')}</h2><span className="muted small">⏳ {untilMidnightUTC()}</span></div>
        {!missions && <p className="muted">{t('Loading…')}</p>}
        {missions?.list.map((m, i) => {
          const prog = Math.min(m.target, missions.progress[i] ?? 0), done = prog >= m.target, claimed = missions.claimed[i];
          return (
            <div key={m.id} className={`mission ${claimed ? 'claimed' : done ? 'done' : ''}`}>
              <span className="m-ico" aria-hidden>{MISSION_ICON[m.kind]}</span>
              <div className="grow">
                <b>{missionText(m)}</b>
                <div className="bar"><i style={{ width: `${(prog / m.target) * 100}%` }} /></div>
                <span className="muted small">{fmt(prog)} / {fmt(m.target)} · <Coin /> {fmt(m.reward.coins)} · {m.reward.xp} XP</span>
              </div>
              <button className="btn buy" disabled={!done || claimed || busy === m.id} onClick={() => run(m.id, () => claimMission(i))}>
                {claimed ? '✓' : done ? t('Claim') : '···'}
              </button>
            </div>
          );
        })}
        {missions && !missions.list.every((_, i) => missions.claimed[i]) && (
          <div className="all-done"><span aria-hidden>🎁</span><b className="grow">{t('All done bonus')}</b><span>{missions.claimed.filter(Boolean).length}/{missions.list.length}</span><b><Gem /> {ALL_DONE_GEMS}</b></div>
        )}
      </section>

      {goalsAvailable() && (
        <section className="pcard goals-card">
          <h2>{t('Goals')}</h2>
          <div className="goals">
            {GOALS.map((g) => ({ g, v: goalValue(p, g.id), st: goalState(g, goalValue(p, g.id), p.goals?.[g.id] ?? 0) }))
              .sort((a, b) => Number(b.st.ready) - Number(a.st.ready) || Number(a.st.step === null) - Number(b.st.step === null))
              .map(({ g, v, st }) => {
                const r = goalReward(st.step ?? 0), claimed = p.goals?.[g.id] ?? 0;
                return (
                  <div key={g.id} className={`gcard ${st.ready ? 'done' : ''} ${st.step === null ? 'claimed' : ''}`}>
                    <span className="m-ico" aria-hidden>{g.icon}</span>
                    <div className="grow">
                      <b>{t(g.text, { n: st.target })}</b>
                      <div className="bar"><i style={{ width: `${Math.min(100, (v / st.target) * 100)}%` }} /></div>
                      <span className="stars" role="img" aria-label={`${claimed} of ${g.steps.length} steps`}>{g.steps.map((_, i) => <i key={i} className={i < claimed ? 'on' : ''}>★</i>)}</span>
                    </div>
                    {st.step === null ? <span className="m-ico">🏅</span> : (
                      <button className="btn buy" disabled={!st.ready || busy === g.id} onClick={() => void run(g.id, async () => claimGoal(g.id))} aria-label={`${t('Claim')}: ${r.coins} coins, ${r.gems} gems`}>
                        <span><Coin />{fmt(r.coins)}</span><span><Gem />{r.gems}</span>
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
}
