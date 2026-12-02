/** Player settings (audio + graphics), stored locally. Every storage access is guarded. */
export type Quality = 'low' | 'medium' | 'high';
export interface Settings { music: number; sfx: number; musicOn: boolean; sfxOn: boolean; quality: Quality }

const KEY = 'ridge-rush:settings';
const DEFAULTS: Settings = { music: 0.6, sfx: 0.8, musicOn: true, sfxOn: true, quality: 'high' };

export function loadSettings(): Settings {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...DEFAULTS, ...JSON.parse(raw) }; } catch { /* ignore */ }
  // Phones default to medium for battery and heat.
  return { ...DEFAULTS, quality: matchMedia('(pointer: coarse)').matches ? 'medium' : 'high' };
}

export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

/** What each quality level turns on. */
export const QUALITY = {
  low: { dprCap: 1, particles: 0.35, decor: 0.45, clouds: 3, sway: false, skidMarks: false },
  medium: { dprCap: 1.5, particles: 0.7, decor: 0.75, clouds: 5, sway: true, skidMarks: true },
  high: { dprCap: 2, particles: 1, decor: 1, clouds: 7, sway: true, skidMarks: true },
} as const;
