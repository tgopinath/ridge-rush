import { describe, expect, it } from 'vitest';
import { VEHICLES } from '@shared/configs/vehicles';
import { WORLDS } from '@shared/configs/worlds';
import { COSMETIC_SLOTS, type CosmeticSlot } from '@shared/configs/cosmetics';
import { ZERO_LEVELS, MAX_LEVEL } from '@shared/configs/upgrades';
import { fresh, defaultCustom, buyVehicle, localSave, mergeIntoLocal, deviceId, type Profile } from '../profile';
import { ensureLedger, fitBlob, MAX_BLOB, mergeBlob, parseBlob, recordLocal, toBlob, type Blob } from '../save';
import { backoff, nextDoc } from '../account';

/** A device: its id and its local profile; `play` applies a change the way the game does (books the ledger). */
const device = (id: string, p: Profile = fresh()) => ({
  id, p: ensureLedger(p, id),
  play(fn: (p: Profile) => Profile, now = Date.now()) { this.p = recordLocal(this.p, fn(this.p), id, now); },
  pull(b: Partial<Blob>) { this.p = mergeBlob(this.p, b, id); },
  blob() { return JSON.parse(JSON.stringify(toBlob(this.p))) as Blob; },
});
const coins = (n: number) => (p: Profile) => ({ ...p, coins: p.coins + n });

describe('cloud save merge', () => {
  it('keeps the larger counters and the union of owned things', () => {
    const a = device('A'), b = device('B');
    a.play((p) => ({ ...p, xp: 500, runs: 9, totalDistance: 4000, best: { 'green-hills': 800 }, ownedWorlds: [...p.ownedWorlds, 'desert'], flips: 3 }));
    b.play((p) => ({ ...p, xp: 200, runs: 12, totalDistance: 1000, best: { 'green-hills': 300, desert: 50 }, ownedVehicles: [...p.ownedVehicles, 'monster-truck'], flips: 7 }));
    a.pull(b.blob());
    expect(a.p).toMatchObject({ xp: 500, runs: 12, totalDistance: 4000, flips: 7, best: { 'green-hills': 800, desert: 50 } });
    expect(a.p.ownedWorlds.sort()).toEqual(['desert', 'green-hills']);
    expect(a.p.ownedVehicles.sort()).toEqual(['monster-truck', 'starter-jeep']);
  });

  it('takes the higher level of every upgrade and the union of cosmetics', () => {
    const a = device('A'), b = device('B');
    a.play((p) => ({ ...p, upgrades: { 'starter-jeep': { ...ZERO_LEVELS, engine: 5, tyres: 1 } }, ownedCosmetics: [...p.ownedCosmetics, 'paint:orange'] }));
    b.play((p) => ({ ...p, upgrades: { 'starter-jeep': { ...ZERO_LEVELS, engine: 2, tyres: 4 } } }));
    b.pull(a.blob());
    expect(b.p.upgrades['starter-jeep']).toMatchObject({ engine: 5, tyres: 4 });
    expect(b.p.ownedCosmetics).toContain('paint:orange');
  });

  it('never gives back coins spent on another device (ledger), and adds what both earned', () => {
    const a = device('A'), b = device('B');
    a.play(coins(1000));
    b.pull(a.blob());
    expect(b.p.coins).toBe(1000);
    b.play(coins(-800)); // B buys something
    a.play(coins(50)); // A earns a little meanwhile
    a.pull(b.blob());
    b.pull(a.blob());
    expect(a.p.coins).toBe(250);
    expect(b.p.coins).toBe(250);
    // merging the same blob again changes nothing
    a.pull(b.blob()); a.pull(b.blob());
    expect(a.p.coins).toBe(250);
  });

  it('a spend is not undone when this device pulls its own older copy from the account', () => {
    const a = device('A');
    a.play(coins(900));
    const old = a.blob();
    a.play(coins(-600));
    a.pull(old);
    expect(a.p.coins).toBe(300);
  });

  it('gems use their own ledger', () => {
    const a = device('A'), b = device('B');
    a.play((p) => ({ ...p, gems: p.gems + 30 }));
    b.pull(a.blob()); b.play((p) => ({ ...p, gems: p.gems - 10 }));
    a.pull(b.blob());
    expect(a.p.gems).toBe(20);
  });

  it('reads the older games-site blob (no ledger): keeps the larger balance', () => {
    const a = device('A');
    a.play(coins(300));
    const legacy = { v: 1, coins: 1200, gems: 4, xp: 10, runs: 1, totalDistance: 5, best: {}, vehicles: [], worlds: [], upgrades: {} } as Blob;
    a.pull(legacy);
    expect(a.p).toMatchObject({ coins: 1200, gems: 4 });
    a.pull(legacy);
    expect(a.p.coins).toBe(1200);
    const lower = { ...legacy, coins: 100 };
    a.pull(lower);
    expect(a.p.coins).toBe(1200);
  });

  it('preferences: the later change wins, customisations only one side has are kept', () => {
    const a = device('A'), b = device('B');
    const both = (p: Profile) => ({ ...p, ownedVehicles: ['starter-jeep', 'monster-truck'], upgrades: { ...p.upgrades, 'monster-truck': { ...ZERO_LEVELS } } });
    a.play(both, 1); b.play(both, 1);
    a.play((p) => ({ ...p, name: 'Asha', selectedVehicle: 'monster-truck', custom: { ...p.custom, 'monster-truck': { ...defaultCustom('monster-truck'), paint: 'blue' } } }), 2000);
    b.play((p) => ({ ...p, name: 'Bala', custom: { ...p.custom, 'starter-jeep': { ...defaultCustom('starter-jeep'), paint: 'yellow' } } }), 1000);
    b.pull(a.blob());
    expect(b.p.name).toBe('Asha');
    expect(b.p.selectedVehicle).toBe('monster-truck');
    expect(b.p.custom['monster-truck'].paint).toBe('blue');
    a.pull(b.blob());
    expect(a.p.name).toBe('Asha'); // A's change was later
    expect(a.p.custom['starter-jeep'].paint).toBe(defaultCustom('starter-jeep').paint);
  });

  it('a selection the device does not own is ignored', () => {
    const a = device('A'), b = device('B');
    a.play((p) => ({ ...p, selectedWorld: 'moon' }), 5000); // not owned: invalid
    b.pull(a.blob());
    expect(b.p.selectedWorld).toBe('green-hills');
  });

  it('claimed goal steps and daily streaks never go back', () => {
    const a = device('A'), b = device('B');
    a.play((p) => ({ ...p, goals: { best: 3 }, daily: { lastDay: '2026-12-30', streak: 4 } }));
    b.play((p) => ({ ...p, goals: { best: 1, runs: 2 }, daily: { lastDay: '2026-12-31', streak: 1 } }));
    a.pull(b.blob());
    expect(a.p.goals).toMatchObject({ best: 3, runs: 2 });
    expect(a.p.daily).toEqual({ lastDay: '2026-12-31', streak: 1 });
  });

  it('same-day missions merge progress and claims', () => {
    const a = device('A');
    const b = device('B', { ...fresh(), missions: a.p.missions });
    const n = a.p.missions.list.length;
    a.play((p) => ({ ...p, missions: { ...p.missions, progress: p.missions.progress.map((_, i) => (i === 0 ? 5 : 0)) } }));
    b.play((p) => ({ ...p, missions: { ...p.missions, progress: p.missions.progress.map((_, i) => (i === 1 ? 7 : 0)), claimed: p.missions.claimed.map((_, i) => i === 2) } }));
    a.pull(b.blob());
    expect(a.p.missions.list.length).toBe(n);
    expect(a.p.missions.progress.slice(0, 2)).toEqual([5, 7]);
    expect(a.p.missions.claimed[2]).toBe(true);
  });

  it('ignores ids that no longer exist', () => {
    const a = device('A');
    a.pull({ v: 1, vehicles: ['hovercraft'], worlds: ['atlantis'], cosmetics: ['paint:nope', 'x'], best: { atlantis: 9 }, upgrades: { hovercraft: { engine: 3 } } } as Partial<Blob>);
    expect(a.p.ownedVehicles).toEqual(['starter-jeep']);
    expect(a.p.ownedWorlds).toEqual(['green-hills']);
    expect(a.p.best).toEqual({});
    expect(a.p.upgrades.hovercraft).toBeUndefined();
  });

  it('parseBlob accepts strings and objects, rejects others', () => {
    expect(parseBlob('{"v":1,"coins":3}')).toMatchObject({ coins: 3 });
    expect(parseBlob({ v: 1 })).toEqual({ v: 1 });
    expect(parseBlob('not json')).toBeNull();
    expect(parseBlob({ v: 2 })).toBeNull();
    expect(parseBlob(null)).toBeNull();
  });
});

describe('migration of an existing local save', () => {
  it('a save from before ledgers gets one that explains its balance', () => {
    const old = { ...fresh(), coins: 4321, gems: 12 };
    delete old.ledger;
    const p = ensureLedger(old, 'dev1');
    expect(p.ledger).toEqual({ c: { dev1: [4321, 0] }, g: { dev1: [12, 0] } });
    expect(ensureLedger(p, 'dev1')).toBe(p);
  });

  it('first sign-in: the device progress goes into an empty account, and a new device gets it all back', () => {
    const old = device('phone', { ...fresh(), coins: 5000, gems: 9, xp: 1200, runs: 40, ownedWorlds: ['green-hills', 'desert'], best: { 'green-hills': 1500 } });
    const accountBlob = old.blob(); // what the first sync writes
    const tablet = device('tablet');
    tablet.pull(accountBlob);
    expect(tablet.p).toMatchObject({ coins: 5000, gems: 9, xp: 1200, runs: 40, best: { 'green-hills': 1500 } });
    expect(tablet.p.ownedWorlds).toContain('desert');
  });

  it('signing in on a device with its own progress adds both sides (Google account switch)', () => {
    const acct = device('A');
    acct.play(coins(700));
    const here = device('B', { ...fresh(), coins: 300 });
    here.pull(acct.blob());
    expect(here.p.coins).toBe(1000);
  });

  it('the profile store books the ledger for purchases', async () => {
    mergeIntoLocal(() => ensureLedger({ ...fresh(), coins: 100000 }, deviceId));
    const r = await buyVehicle('monster-truck');
    expect(r).toEqual({ ok: true });
    const p = localSave();
    expect(p.coins).toBe(100000 - VEHICLES.find((v) => v.id === 'monster-truck')!.price);
    const [e, s] = p.ledger!.c[deviceId];
    expect(e - s).toBe(p.coins);
  });
});

describe('account document', () => {
  it('a fully played profile fits the 8 KB save limit', () => {
    const all = Object.fromEntries(VEHICLES.map((v) => [v.id, Object.fromEntries(Object.keys(ZERO_LEVELS).map((k) => [k, MAX_LEVEL]))]));
    const p = {
      ...fresh(), coins: 99999999, gems: 999999, xp: 9999999, runs: 99999, totalDistance: 99999999,
      ownedVehicles: VEHICLES.map((v) => v.id), ownedWorlds: WORLDS.map((w) => w.id), best: Object.fromEntries(WORLDS.map((w) => [w.id, 99999])),
      upgrades: all as Profile['upgrades'], custom: Object.fromEntries(VEHICLES.map((v) => [v.id, defaultCustom(v.id)])),
      ownedCosmetics: (Object.keys(COSMETIC_SLOTS) as CosmeticSlot[]).flatMap((s) => COSMETIC_SLOTS[s].map((c) => `${s}:${c.id}`)),
      ledger: { c: Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`device${i}xxxxxx`, [9999999, 9999999]])), g: { device0xxxxxx: [99999, 9999] } },
    } as Profile;
    const json = JSON.stringify(fitBlob(p));
    expect(json.length).toBeLessThanOrEqual(MAX_BLOB);
    // everything that matters survives
    const back = mergeBlob(fresh(), JSON.parse(json), 'x');
    expect(back.ownedVehicles.length).toBe(VEHICLES.length);
    expect(back.upgrades[VEHICLES[3].id].engine).toBe(MAX_LEVEL);
  });

  it('keeps every other game in the shared document and stays inside the BANIANTREE ACCOUNT rules', () => {
    const d = { xp: 40, coins: 7, got: ['a'], seen: ['b'], games: { boost: { best: 3, save: '{}' }, 'hill-ride': { best: 9000, plays: 900 } }, name: 'Old' };
    const blob = toBlob({ ...fresh(), runs: 5, best: { 'green-hills': 120 } });
    const doc = nextDoc(d, blob, null, 123);
    expect(Object.keys(doc).sort()).toEqual(['coins', 'games', 'got', 'name', 'seen', 'xp']);
    const games = doc.games as Record<string, Record<string, unknown>>;
    expect(games.boost).toEqual(d.games.boost);
    expect(games['hill-ride']).toMatchObject({ best: 9000, plays: 900, updatedAt: 123 });
    expect(parseBlob(games['hill-ride'].save)).toMatchObject({ runs: 5 });
    expect(doc.name).toBe('Old');
    expect(nextDoc({}, blob, 'G'.repeat(150), 1).name).toHaveLength(100);
    expect(nextDoc({}, blob, null, 1)).toMatchObject({ xp: 0, coins: 0, got: [], seen: [], name: null });
  });

  it('retries back off from 2 s to at most 5 minutes', () => {
    expect(backoff(1, 0.5)).toBe(2000);
    expect(backoff(3, 0.5)).toBe(8000);
    expect(backoff(30, 0.5)).toBe(300000);
    expect(backoff(30, 1)).toBeLessThanOrEqual(300000 * 1.15);
  });
});
