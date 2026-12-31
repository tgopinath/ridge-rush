import { LANG_ORDER, ROWS } from './locales';

export type Lang = (typeof LANG_ORDER)[number];
export const LANGS: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' }, { id: 'ta', name: 'தமிழ்' }, { id: 'hi', name: 'हिन्दी' }, { id: 'es', name: 'Español' }, { id: 'fr', name: 'Français' }, { id: 'de', name: 'Deutsch' },
  { id: 'pt', name: 'Português' }, { id: 'ru', name: 'Русский' }, { id: 'ar', name: 'العربية' }, { id: 'zh', name: '中文' }, { id: 'ja', name: '日本語' }, { id: 'id', name: 'Indonesia' }, { id: 'ko', name: '한국어' },
];
/** Shared with public/lang/lang.js, which translates what isn't in locales.ts yet (teams, the account sheet, the track editor). */
const KEY = 'bt.lang';

/** The saved choice, else the device's language, else English. */
export function pickLang(saved: string | null, device: readonly string[]): Lang {
  const ok = (x: string): x is Lang => (LANG_ORDER as readonly string[]).includes(x);
  if (saved && ok(saved)) return saved;
  for (const d of device) { const s = d.toLowerCase().split('-')[0].replace(/^in$/, 'id'); if (ok(s)) return s; }
  return 'en';
}
function start(): Lang {
  if (typeof navigator === 'undefined' || typeof localStorage === 'undefined') return 'en';
  let saved: string | null = null;
  try { saved = localStorage.getItem(KEY); } catch { /* private mode */ }
  const asked = /[?&]lang=([a-z]{2})/.exec(location.search)?.[1];
  return pickLang(asked ?? saved, navigator.languages ?? [navigator.language]);
}
export const lang: Lang = start();
export const isRtl = lang === 'ar';

export const parseRows = (): string[][] => ROWS.trim().split('\n').map((r) => r.split('|'));
const col = LANG_ORDER.indexOf(lang);
const dict = new Map(col > 0 ? parseRows().map((r) => [r[0], r[col]] as const) : []);

/** Translate an English phrase; {n} and {x} are filled from `v`. Unknown phrases stay English. */
export function t(en: string, v?: { n?: number | string; x?: string }): string {
  let s = dict.get(en) ?? en;
  if (v) s = s.replace('{n}', typeof v.n === 'number' ? v.n.toLocaleString() : v.n ?? '').replace('{x}', v.x ?? '');
  return lang === 'en' && v?.n === 1 ? s.replace(/^((?:.* )?1 \w+)s\b/, '$1') : s;
}

/** Everything on screen is built once per launch, so switching reloads the game (menus only, nothing is lost). */
export function setLang(l: Lang): void {
  try { localStorage.setItem(KEY, l); } catch { /* private mode */ }
  const u = new URL(location.href);
  if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); location.replace(u); } else location.reload();
}
if (typeof document !== 'undefined') document.documentElement.lang = lang;
