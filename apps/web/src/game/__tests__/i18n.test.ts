import { describe, expect, it } from 'vitest';
import { LANG_ORDER } from '../../locales';
import { LANGS, parseRows, pickLang } from '../../i18n';
import { WORLDS } from '@shared/configs/worlds';
import { UPGRADES } from '@shared/configs/upgrades';

describe('languages', () => {
  const rows = parseRows();
  it('every phrase has every language and keeps its placeholders', () => {
    for (const r of rows) {
      expect(r.length, r[0]).toBe(LANG_ORDER.length);
      for (const c of r) { expect(c.trim(), r[0]).not.toBe(''); expect((c.match(/\{[nx]\}/g) ?? []).sort(), `${r[0]} → ${c}`).toEqual((r[0].match(/\{[nx]\}/g) ?? []).sort()); }
    }
    expect(new Set(rows.map((r) => r[0])).size).toBe(rows.length);
    expect(LANGS.map((l) => l.id)).toEqual([...LANG_ORDER]);
  });
  it('covers every world and upgrade name', () => {
    const keys = new Set(rows.map((r) => r[0]));
    for (const x of [...WORLDS, ...UPGRADES]) expect(keys.has(x.name), x.name).toBe(true);
  });
  it('every t() phrase in the code has a row', async () => {
    const files = import.meta.glob('../../**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const keys = new Set(rows.map((r) => r[0]));
    for (const [f, src] of Object.entries(files)) if (!f.includes('__tests__')) for (const m of src.matchAll(/\bt\('([^'\n]+)'/g)) expect(keys.has(m[1]), `${f}: ${m[1]}`).toBe(true);
  });
  it('follows the device, then English', () => {
    expect(pickLang(null, ['ta-IN', 'en'])).toBe('ta');
    expect(pickLang(null, ['ko-KR'])).toBe('ko');
    expect(pickLang(null, ['sw-KE'])).toBe('en');
    expect(pickLang('fr', ['ta'])).toBe('fr');
    expect(pickLang('xx', ['in-ID'])).toBe('id');
  });
});
