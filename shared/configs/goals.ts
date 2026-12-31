/** Long-term goals: each has several steps, each step pays once. Worked out from the player's save. */
export type GoalId = 'worlds' | 'vehicles' | 'part' | 'upgrades' | 'distance' | 'best' | 'power' | 'runs' | 'flips' | 'races' | 'missions' | 'streak';
export interface GoalDef { id: GoalId; icon: string; text: string; steps: number[] }

export const GOALS: GoalDef[] = [
  { id: 'best', icon: '🏁', text: 'Drive {n} m in one run', steps: [250, 500, 1000, 1500, 2500, 4000, 6000] },
  { id: 'worlds', icon: '⛰️', text: 'Unlock {n} worlds', steps: [2, 4, 6, 9, 12, 16] },
  { id: 'vehicles', icon: '🚗', text: 'Own {n} vehicles', steps: [2, 4, 7, 11, 16, 21, 27] },
  { id: 'power', icon: '⚡', text: 'Reach {n} power', steps: [150, 300, 600, 1000, 1700, 3000] },
  { id: 'part', icon: '🔧', text: 'Upgrade a part to level {n}', steps: [5, 10, 20, 35, 50] },
  { id: 'upgrades', icon: '⚙️', text: 'Buy {n} upgrades', steps: [10, 40, 100, 250, 600, 1200] },
  { id: 'distance', icon: '🛣️', text: 'Drive {n} km in total', steps: [5, 25, 100, 300, 1000] },
  { id: 'runs', icon: '🔁', text: 'Finish {n} runs', steps: [10, 50, 150, 400, 1000] },
  { id: 'flips', icon: '🤸', text: 'Do {n} flips', steps: [5, 25, 100, 400, 1500] },
  { id: 'races', icon: '🏆', text: 'Win {n} races', steps: [1, 5, 15, 40, 100] },
  { id: 'missions', icon: '🎯', text: 'Finish {n} missions', steps: [6, 30, 100, 300, 1000] },
  { id: 'streak', icon: '🔥', text: 'Play {n} days in a row', steps: [3, 7, 14, 30, 100] },
];
export const GOAL_BY_ID = Object.fromEntries(GOALS.map((g) => [g.id, g])) as Record<GoalId, GoalDef>;

const COINS = [500, 2000, 6000, 15000, 40000, 90000, 200000];
const GEMS = [1, 2, 4, 6, 10, 15, 25];
export const goalReward = (step: number): { coins: number; gems: number } => ({ coins: COINS[Math.min(step, COINS.length - 1)], gems: GEMS[Math.min(step, GEMS.length - 1)] });

/** Where a goal stands: `step` is the next unclaimed one (null when every step is claimed). */
export function goalState(g: GoalDef, value: number, claimed: number): { step: number | null; target: number; ready: boolean } {
  if (claimed >= g.steps.length) return { step: null, target: g.steps[g.steps.length - 1], ready: false };
  return { step: claimed, target: g.steps[claimed], ready: value >= g.steps[claimed] };
}
