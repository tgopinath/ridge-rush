import { useSyncExternalStore, useEffect, useState } from 'react';
import { profile, sessionStore, type Profile, type Session } from '../game/profile';
import { myRank } from '../game/leaderboard';
import type Phaser from 'phaser';
import type { Customization, VehicleDef } from '@shared/types/game';
import { vehiclePreview, type Preview } from '../game/vehicleArt';

export const useProfile = (): Profile => useSyncExternalStore(profile.subscribe, profile.get);
export const useSession = (): Session => useSyncExternalStore(sessionStore.subscribe, sessionStore.get);

/** The Phaser scene used to draw menu previews (set once the game has booted). */
let artScene: Phaser.Scene | null = null;
export const setArtScene = (s: Phaser.Scene) => { artScene = s; };
export const preview = (v: VehicleDef, c: Customization): Preview | null => (artScene ? vehiclePreview(artScene, v, c) : null);

/** The player's all-time global rank on a board, or null (offline, unranked, still loading). */
export function useRank(board: string): number | null {
  const [r, setR] = useState<number | null>(null);
  useEffect(() => { let on = true; setR(null); void myRank(board).then((v) => { if (on) setR(v); }); return () => { on = false; }; }, [board]);
  return r;
}

/** Wallet amounts: exact up to 99,999, then 250K, 1.2M. */
export const short = (n: number) => (n < 100000 ? fmt(n) : n < 1e6 ? `${Math.floor(n / 1000)}K` : `${(Math.floor(n / 1e5) / 10).toLocaleString()}M`);
export const fmt = (n: number) => Math.floor(n).toLocaleString();

/** Viewport height, for sizing vehicle art on short (landscape phone) screens. */
export function useViewportHeight(): number {
  const [h, setH] = useState(window.innerHeight);
  useEffect(() => { const on = () => setH(window.innerHeight); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return h;
}
