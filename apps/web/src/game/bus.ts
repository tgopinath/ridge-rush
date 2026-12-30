import Phaser from 'phaser';
import type { HudState, RunResult } from '@shared/types/game';

/** Bridge between the Phaser simulation and the DOM interface. */
export const bus = new Phaser.Events.EventEmitter();

export const hud: HudState = {
  engine: 1, axle: 1, tyres: 1, heat: 0, coins: 0, gems: 0, distance: 0, best: 0, rpm: 0, boost: 0, boosting: false, speedKmh: 0, slowDown: false,
};

export type BusEvents = {
  toast: (text: string, tone?: 'good' | 'warn' | 'bonus') => void;
  gameover: (r: RunResult) => void;
  crash: () => void;
  banked: (r: import('./profile').BankResult) => void;
};
