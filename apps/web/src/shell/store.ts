import { useSyncExternalStore, useEffect, useState } from 'react';
import { profile, sessionStore, type Profile, type Session } from '../game/profile';
import type Phaser from 'phaser';
import type { Customization, VehicleDef } from '@shared/types/game';
import { vehiclePreview, type Preview } from '../game/vehicleArt';

export const useProfile = (): Profile => useSyncExternalStore(profile.subscribe, profile.get);
export const useSession = (): Session => useSyncExternalStore(sessionStore.subscribe, sessionStore.get);

/** The Phaser scene used to draw menu previews (set once the game has booted). */
let artScene: Phaser.Scene | null = null;
export const setArtScene = (s: Phaser.Scene) => { artScene = s; };
export const preview = (v: VehicleDef, c: Customization): Preview | null => (artScene ? vehiclePreview(artScene, v, c) : null);

export const fmt = (n: number) => Math.floor(n).toLocaleString();

/** Viewport height, for sizing vehicle art on short (landscape phone) screens. */
export function useViewportHeight(): number {
  const [h, setH] = useState(window.innerHeight);
  useEffect(() => { const on = () => setH(window.innerHeight); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return h;
}
