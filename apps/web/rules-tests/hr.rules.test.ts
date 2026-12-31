/**
 * Firestore rules tests for Hill Ride's online races and racing teams (the HILL RIDE block,
 * firebase/pvp/hr.rules), run against the shared gopinath-apps rules with the block spliced in.
 * Run with `npm run test:rules` from the repo root (starts the Firestore emulator, demo project).
 */
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import {
  collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, setLogLevel, Timestamp, updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { join as pjoin } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eloDelta, racePoints, weekIndex, dayIndex, insertBest3, sum } from '../src/game/pvp/rating';
import { raceScore } from '../src/game/pvp/ghost';
import { WORLDS } from '../../../shared/configs/worlds';
import { nameKey, BLOCKED } from '../src/game/pvp/names';

let env: RulesTestEnvironment;
const RULES = pjoin(__dirname, '..', '..', '..', 'firebase', 'pvp', 'firestore.rules');
const TRACK = 'w-green-hills';
const past = (s: number) => Timestamp.fromMillis(Date.now() - s * 1000);

beforeAll(async () => {
  setLogLevel('silent');
  env = await initializeTestEnvironment({
    projectId: 'demo-hill-ride',
    firestore: { rules: readFileSync(RULES, 'utf8'), host: '127.0.0.1', port: 8477 },
  });
});
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore;
const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore;
const admin = (fn: (db: Firestore) => Promise<unknown>) => env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore() as unknown as Firestore) as Promise<void>);

function ghost(over: Record<string, unknown> = {}) {
  return { fmt: 1, ver: 1, name: 'SwiftYak42', r: 1000, world: 'green-hills', veh: 'starter-jeep', score: 640, d: 640, t: 60000, n: 600, data: 'R' + 'A'.repeat(200), at: serverTimestamp(), ...over };
}
const seedGhost = (uid: string, over: Record<string, unknown> = {}) => admin((db) => setDoc(doc(db, 'hr_ghosts', TRACK, 'g', uid), { ...ghost(over), at: past(3600), ...over }));
const rating = (over: Record<string, unknown> = {}) => ({ r: 1000, games: 0, wins: 0, day: dayIndex(), dayN: 0, last: null, name: 'BraveOtter11', at: past(3600), ...over });
const seedRating = (uid: string, over: Record<string, unknown> = {}) => admin((db) => setDoc(doc(db, 'hr_ratings', uid), rating(over)));

/** A rated race as the client sends it (receipt + rating, plus team points when given). */
function race(db: Firestore, uid: string, o: {
  opp: string; ver?: number; myR?: number; oppR?: number; gS?: number; games?: number; myD: number; myT: number;
  over?: Record<string, unknown>; ratingOver?: Record<string, unknown>; skipRating?: boolean; skipReceipt?: boolean;
  team?: { tid: string; member: { wk: number; b: number[]; s: number }; week: { s: number } | null; name: string; weekOver?: Record<string, unknown>; skipWeek?: boolean; skipMember?: boolean };
}) {
  const ver = o.ver ?? 1, myR = o.myR ?? 1000, oppR = o.oppR ?? 1000, gS = o.gS ?? 640, games = o.games ?? 0;
  const myS = raceScore(o.myD, o.myT), won = myS > gS, dr = eloDelta(myR, oppR, won), pts = racePoints(won, myR, oppR, myS, gS);
  const rid = `${uid}~${TRACK}~${o.opp}~${ver}`, wk = weekIndex();
  const b = writeBatch(db);
  if (!o.skipReceipt) b.set(doc(db, 'hr_races', rid), { uid, n: games + 1, track: TRACK, opp: o.opp, ver, myR, oppR, myD: o.myD, myT: o.myT, myS, gS, won, dr, pts, wk, at: serverTimestamp(), ...o.over });
  if (!o.skipRating) b.update(doc(db, 'hr_ratings', uid), { r: Math.min(3000, Math.max(100, myR + dr)), games: games + 1, wins: won ? 1 : 0, day: dayIndex(), dayN: 1, last: rid, at: serverTimestamp(), ...o.ratingOver });
  if (o.team) {
    const t = o.team, same = t.member.wk === wk, nb = insertBest3(same ? t.member.b : [], pts), s = sum(nb), prev = same ? t.member.s : 0;
    if (!t.skipMember) b.update(doc(db, 'hr_teams', t.tid, 'm', uid), { wk, b: nb, s, last: rid });
    const wref = doc(db, 'hr_tweek', String(wk), 't', t.tid);
    if (!t.skipWeek) {
      if (t.week) b.update(wref, { s: t.week.s + s - prev, lu: uid, lr: rid, at: serverTimestamp(), ...t.weekOver });
      else b.set(wref, { name: t.name, s: s - prev, lu: uid, lr: rid, at: serverTimestamp(), ...t.weekOver });
    }
  }
  return { commit: () => b.commit(), rid, pts, dr, won };
}

// ---------------------------------------------------------------- ghosts
describe('ghost courses', () => {
  it('every world in the game has a course, and made-up ones are refused', async () => {
    for (const w of WORLDS) await assertSucceeds(setDoc(doc(as('alice'), 'hr_ghosts', `w-${w.id}`, 'g', 'alice'), ghost({ world: w.id })));
    await assertFails(setDoc(doc(as('alice'), 'hr_ghosts', 'w-pluto', 'g', 'alice'), ghost({ world: 'pluto' })));
  });
});

describe('ghosts', () => {
  it('the owner can upload a valid ghost and anyone can read it', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), 'hr_ghosts', TRACK, 'g', 'alice'), ghost()));
    await assertSucceeds(getDoc(doc(anon(), 'hr_ghosts', TRACK, 'g', 'alice')));
    await assertSucceeds(getDocs(query(collection(anon(), 'hr_ghosts', TRACK, 'g'), where('score', '>=', 100), where('score', '<=', 900))));
  });
  it('nobody else (or signed out) can write a player\'s ghost', async () => {
    await assertFails(setDoc(doc(as('mallory'), 'hr_ghosts', TRACK, 'g', 'alice'), ghost()));
    await assertFails(setDoc(doc(anon(), 'hr_ghosts', TRACK, 'g', 'alice'), ghost()));
    await seedGhost('alice');
    await assertFails(deleteDoc(doc(as('mallory'), 'hr_ghosts', TRACK, 'g', 'alice')));
    await assertSucceeds(deleteDoc(doc(as('alice'), 'hr_ghosts', TRACK, 'g', 'alice')));
  });
  it('caps the ghost size: 40,000 characters and 6,000 samples', async () => {
    const db = as('alice'), ref = doc(db, 'hr_ghosts', TRACK, 'g', 'alice');
    await assertFails(setDoc(ref, ghost({ data: 'R' + 'A'.repeat(40000) })));
    await assertFails(setDoc(ref, ghost({ n: 6001 })));
    await assertFails(setDoc(ref, ghost({ n: 5 })));
    await assertSucceeds(setDoc(ref, ghost({ data: 'R' + 'A'.repeat(39999) })));
  });
  it('rejects impossible or inconsistent runs', async () => {
    const ref = doc(as('alice'), 'hr_ghosts', TRACK, 'g', 'alice');
    await assertFails(setDoc(ref, ghost({ d: 1000, t: 1000, score: raceScore(1000, 1000) })));  // 1 km/s
    await assertFails(setDoc(ref, ghost({ score: 900 })));                                       // score doesn't match d/t
    await assertFails(setDoc(ref, ghost({ d: 1001, score: 1001 })));
    await assertSucceeds(setDoc(ref, ghost({ d: 1000, t: 70000, score: raceScore(1000, 70000) })));
  });
  it('rejects a ghost on the wrong course, an unknown course or with extra fields', async () => {
    const db = as('alice');
    await assertFails(setDoc(doc(db, 'hr_ghosts', 'w-desert', 'g', 'alice'), ghost()));
    await assertFails(setDoc(doc(db, 'hr_ghosts', 'w-pluto', 'g', 'alice'), ghost({ world: 'pluto' })));
    await assertFails(setDoc(doc(db, 'hr_ghosts', TRACK, 'g', 'alice'), ghost({ country: 'IN' })));
    await assertFails(setDoc(doc(db, 'hr_ghosts', TRACK, 'g', 'alice'), ghost({ fmt: 2 })));
  });
  it('the rating on a ghost must be the owner\'s real rating', async () => {
    await seedRating('alice', { r: 1180 });
    const ref = doc(as('alice'), 'hr_ghosts', TRACK, 'g', 'alice');
    await assertFails(setDoc(ref, ghost({ r: 2500 })));
    await assertFails(setDoc(ref, ghost({ r: 1000 })));
    await assertSucceeds(setDoc(ref, ghost({ r: 1180 })));
  });
  it('a replacement bumps the version, at most once a minute', async () => {
    const db = as('alice'), ref = doc(db, 'hr_ghosts', TRACK, 'g', 'alice');
    await assertSucceeds(setDoc(ref, ghost()));
    await assertFails(setDoc(ref, ghost({ ver: 2, score: 700, d: 700 })));          // too soon
    await admin((a) => updateDoc(doc(a, 'hr_ghosts', TRACK, 'g', 'alice'), { at: past(120) }));
    await assertFails(setDoc(ref, ghost({ ver: 1, score: 700, d: 700 })));          // same version
    await assertFails(setDoc(ref, ghost({ ver: 3, score: 700, d: 700 })));          // skipped one
    await assertSucceeds(setDoc(ref, ghost({ ver: 2, score: 700, d: 700 })));
  });
  it('nicknames must be clean and in the allowed shape', async () => {
    const ref = doc(as('alice'), 'hr_ghosts', TRACK, 'g', 'alice');
    for (const name of ['Sh1t Racer', 'xxFUCKxx', 'Nude Yak', 'ab', 'Name!', 'A'.repeat(21), '  spaced', '1234']) await assertFails(setDoc(ref, ghost({ name })));
    await assertSucceeds(setDoc(ref, ghost({ name: 'Peacock Pass 7' })));
  });
});

// ---------------------------------------------------------------- ratings and races
describe('ratings', () => {
  it('a player starts at 1000, only for themself', async () => {
    const r = { ...rating(), at: serverTimestamp() };
    await assertFails(setDoc(doc(as('alice'), 'hr_ratings', 'alice'), { ...r, r: 1500 }));
    await assertFails(setDoc(doc(as('mallory'), 'hr_ratings', 'alice'), r));
    await assertSucceeds(setDoc(doc(as('alice'), 'hr_ratings', 'alice'), r));
    await assertSucceeds(getDoc(doc(anon(), 'hr_ratings', 'alice')));
  });
  it('a rating can\'t be edited directly, only the nickname', async () => {
    await seedRating('alice');
    const ref = doc(as('alice'), 'hr_ratings', 'alice');
    await assertFails(updateDoc(ref, { r: 2900 }));
    await assertFails(updateDoc(ref, { r: 1016, games: 1, wins: 1, dayN: 1, last: 'made-up', at: serverTimestamp() }));
    await assertFails(updateDoc(ref, { name: 'Dick Racer' }));
    await assertSucceeds(updateDoc(ref, { name: 'Golden Owl 12' }));
    await assertFails(updateDoc(doc(as('mallory'), 'hr_ratings', 'alice'), { name: 'Golden Owl 12' }));
  });
});

describe('rated races', () => {
  beforeEach(async () => { await seedGhost('bob', { r: 1000, score: 640, d: 640 }); await seedRating('alice'); await seedRating('bob'); });

  it('a win: receipt + Elo rating change commit together', async () => {
    const r = race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000 });
    expect(r.won).toBe(true); expect(r.dr).toBe(16); expect(r.pts).toBe(100);
    await assertSucceeds(r.commit());
    const after = (await getDoc(doc(as('alice'), 'hr_ratings', 'alice'))).data();
    expect(after?.r).toBe(1016); expect(after?.games).toBe(1); expect(after?.wins).toBe(1);
  });
  it('a loss lowers the rating and earns up to 49 points for getting close', async () => {
    const r = race(as('alice'), 'alice', { opp: 'bob', myD: 320, myT: 40000 });
    expect(r.won).toBe(false); expect(r.dr).toBe(-16); expect(r.pts).toBe(24);
    await assertSucceeds(r.commit());
  });
  it('against a stronger rival a win is worth more (rating and points)', async () => {
    await seedGhost('bob', { r: 1400, score: 640, d: 640 });
    const r = race(as('alice'), 'alice', { opp: 'bob', oppR: 1400, myD: 700, myT: 65000 });
    expect(r.dr).toBe(29); expect(r.pts).toBe(150);
    await assertSucceeds(r.commit());
  });
  it('the receipt and the rating change can\'t go alone', async () => {
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, skipRating: true }).commit());
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, skipReceipt: true }).commit());
  });
  it('rejects a forged result: claimed win, bigger rating jump, more points, wrong ratings', async () => {
    const db = as('alice');
    await assertFails(race(db, 'alice', { opp: 'bob', myD: 300, myT: 40000, over: { won: true } }).commit());
    await assertFails(race(db, 'alice', { opp: 'bob', myD: 700, myT: 65000, over: { dr: 32 }, ratingOver: { r: 1032 } }).commit());
    await assertFails(race(db, 'alice', { opp: 'bob', myD: 700, myT: 65000, over: { pts: 200 } }).commit());
    await assertFails(race(db, 'alice', { opp: 'bob', myD: 700, myT: 65000, ratingOver: { r: 1200 } }).commit());
    await assertFails(race(db, 'alice', { opp: 'bob', myD: 700, myT: 65000, ratingOver: { wins: 5 } }).commit());
    await assertFails(race(db, 'alice', { opp: 'bob', myD: 700, myT: 65000, oppR: 1800 }).commit());   // ghost says 1000
    await assertFails(race(db, 'alice', { opp: 'bob', myD: 700, myT: 65000, gS: 100 }).commit());     // ghost scored 640
    await assertFails(race(db, 'alice', { opp: 'bob', myD: 700, myT: 65000, myR: 1500 }).commit());   // own rating is 1000
  });
  it('rejects an impossible run and a mismatched score', async () => {
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 1000, myT: 5000 }).commit());     // 200 m/s
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, over: { myS: 7000 } }).commit());
  });
  it('one rated race per ghost version, never against yourself', async () => {
    await assertSucceeds(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000 }).commit());
    await admin((db) => updateDoc(doc(db, 'hr_ratings', 'alice'), { at: past(60) }));
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, myR: 1016, games: 1 }).commit());
    await seedGhost('alice', { r: 1016 });
    await assertFails(race(as('alice'), 'alice', { opp: 'alice', myR: 1016, games: 1, myD: 700, myT: 65000 }).commit());
  });
  it('a new version of the rival\'s ghost can be raced again', async () => {
    await assertSucceeds(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000 }).commit());
    await admin((db) => Promise.all([updateDoc(doc(db, 'hr_ratings', 'alice'), { at: past(60) }), updateDoc(doc(db, 'hr_ghosts', TRACK, 'g', 'bob'), { ver: 2 })]));
    await assertSucceeds(race(as('alice'), 'alice', { opp: 'bob', ver: 2, myR: 1016, games: 1, myD: 700, myT: 65000, ratingOver: { wins: 2, dayN: 2 } }).commit());
  });
  it('rated races are at least 20 s apart and at most 40 a day', async () => {
    await admin((db) => updateDoc(doc(db, 'hr_ratings', 'alice'), { at: Timestamp.now() }));
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000 }).commit());
    await admin((db) => updateDoc(doc(db, 'hr_ratings', 'alice'), { at: past(60), dayN: 40 }));
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, ratingOver: { dayN: 41 } }).commit());
    await admin((db) => updateDoc(doc(db, 'hr_ratings', 'alice'), { day: dayIndex() - 1 }));
    await assertSucceeds(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000 }).commit());   // new day: count restarts
  });
  it('someone else can\'t race in your name; receipts are final', async () => {
    await assertFails(race(as('mallory'), 'alice', { opp: 'bob', myD: 700, myT: 65000 }).commit());
    const r = race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000 });
    await assertSucceeds(r.commit());
    await assertFails(updateDoc(doc(as('alice'), 'hr_races', r.rid), { won: false }));
    await assertFails(deleteDoc(doc(as('alice'), 'hr_races', r.rid)));
    await assertSucceeds(getDoc(doc(anon(), 'hr_races', r.rid)));
  });
});

// ---------------------------------------------------------------- teams
const CODE = 'K7MQ2D';
function createTeam(db: Firestore, uid: string, o: { tid?: string; name?: string; key?: string; open?: boolean; code?: string; skipMember?: boolean; skipPlayer?: boolean; over?: Record<string, unknown> } = {}) {
  const tid = o.tid ?? 'TeamAAAAAAAA01', name = o.name ?? 'Turbo Tigers', key = o.key ?? nameKey(name), code = o.code ?? CODE;
  const b = writeBatch(db);
  b.set(doc(db, 'hr_teamnames', key), { tid });
  b.set(doc(db, 'hr_teamcodes', code), { tid });
  b.set(doc(db, 'hr_teams', tid), { name, key, open: o.open ?? false, owner: uid, count: 1, lj: uid, at: serverTimestamp(), ...o.over });
  b.set(doc(db, 'hr_teams', tid, 'priv', 'code'), { code });
  if (!o.skipMember) b.set(doc(db, 'hr_teams', tid, 'm', uid), { name: 'BraveOtter11', at: serverTimestamp(), wk: 0, b: [], s: 0, last: null });
  if (!o.skipPlayer) b.set(doc(db, 'hr_players', uid), { team: tid, name: 'BraveOtter11', at: serverTimestamp() });
  return b.commit();
}
function join(db: Firestore, uid: string, tid: string, count: number, o: { code?: string; inc?: number; memberUid?: string; skipTeam?: boolean } = {}) {
  const b = writeBatch(db), m = o.memberUid ?? uid;
  if (o.code) b.set(doc(db, 'hr_teams', tid, 'joins', uid), { code: o.code });
  b.set(doc(db, 'hr_teams', tid, 'm', m), { name: 'GoldenOwl12', at: serverTimestamp(), wk: 0, b: [], s: 0, last: null });
  if (!o.skipTeam) b.update(doc(db, 'hr_teams', tid), { count: count + (o.inc ?? 1), lj: uid });
  b.set(doc(db, 'hr_players', uid), { team: tid, name: 'GoldenOwl12', at: serverTimestamp() });
  return b.commit();
}
function leave(db: Firestore, who: string, tid: string, count: number, o: { me?: string; owner?: string; week?: { s: number; minus: number } | null; skipTeam?: boolean } = {}) {
  const b = writeBatch(db), wk = weekIndex();
  b.delete(doc(db, 'hr_teams', tid, 'm', who));
  if (!o.skipTeam) b.update(doc(db, 'hr_teams', tid), { count: count - 1, lj: who, ...(o.owner ? { owner: o.owner } : {}) });
  if (o.week) b.update(doc(db, 'hr_tweek', String(wk), 't', tid), { s: o.week.s - o.week.minus, lu: who, at: serverTimestamp() });
  if ((o.me ?? who) === who) b.set(doc(db, 'hr_players', who), { team: null, name: 'GoldenOwl12', at: serverTimestamp() });
  return b.commit();
}
const TID = 'TeamAAAAAAAA01';

describe('teams: creating', () => {
  it('creates a team with its name, code, first member and pointer in one go', async () => {
    await assertSucceeds(createTeam(as('alice'), 'alice'));
    await assertSucceeds(getDoc(doc(anon(), 'hr_teams', TID)));
  });
  it('team names are unique (after normalising) and must be clean', async () => {
    await assertSucceeds(createTeam(as('alice'), 'alice'));
    await assertFails(createTeam(as('bob'), 'bob', { tid: 'TeamBBBBBBBB02', name: 'TURBO TIGERS', code: 'K7MQ2E' }));
    await assertFails(createTeam(as('bob'), 'bob', { tid: 'TeamBBBBBBBB02', name: 'Turbo T1gers', code: 'K7MQ2E' }));
    await assertFails(createTeam(as('carol'), 'carol', { tid: 'TeamCCCCCCCC03', name: 'Sh1t Squad', code: 'K7MQ2F' }));
    await assertFails(createTeam(as('carol'), 'carol', { tid: 'TeamCCCCCCCC03', name: 'Naked Yaks', code: 'K7MQ2F' }));
    await assertFails(createTeam(as('carol'), 'carol', { tid: 'TeamCCCCCCCC03', name: 'Rocket Owls', key: 'somethingelse', code: 'K7MQ2F' }));
  });
  it('can\'t create a team without joining it, for someone else, or bigger than 1', async () => {
    await assertFails(createTeam(as('alice'), 'alice', { skipMember: true }));
    await assertFails(createTeam(as('alice'), 'alice', { skipPlayer: true }));
    await assertFails(createTeam(as('alice'), 'alice', { over: { owner: 'bob' } }));
    await assertFails(createTeam(as('alice'), 'alice', { over: { count: 5 } }));
  });
});

describe('teams: joining and leaving', () => {
  beforeEach(async () => { await createTeam(as('alice'), 'alice', { open: false }); });

  it('a closed team needs the right join code', async () => {
    await assertFails(join(as('bob'), 'bob', TID, 1));
    await assertFails(join(as('bob'), 'bob', TID, 1, { code: 'WRONG2' }));
    await assertSucceeds(join(as('bob'), 'bob', TID, 1, { code: CODE }));
  });
  it('an open team takes anyone, one at a time and only themselves', async () => {
    await admin((db) => updateDoc(doc(db, 'hr_teams', TID), { open: true }));
    await assertFails(join(as('bob'), 'bob', TID, 1, { inc: 2 }));
    await assertFails(join(as('bob'), 'bob', TID, 1, { skipTeam: true }));
    await assertFails(join(as('bob'), 'bob', TID, 1, { memberUid: 'carol' }));
    await assertSucceeds(join(as('bob'), 'bob', TID, 1));
  });
  it('a team holds at most 20 drivers', async () => {
    await admin((db) => updateDoc(doc(db, 'hr_teams', TID), { open: true, count: 20 }));
    await assertFails(join(as('bob'), 'bob', TID, 20));
  });
  it('one team at a time', async () => {
    await createTeam(as('bob'), 'bob', { tid: 'TeamBBBBBBBB02', name: 'Ghat Gears', code: 'K7MQ2E', open: true });
    await admin((db) => updateDoc(doc(db, 'hr_teams', TID), { open: true }));
    await assertFails(join(as('bob'), 'bob', TID, 1));
  });
  it('the join code is for members only; codes can\'t be listed; join attempts can\'t be read', async () => {
    await join(as('bob'), 'bob', TID, 1, { code: CODE });
    await assertSucceeds(getDoc(doc(as('bob'), 'hr_teams', TID, 'priv', 'code')));
    await assertFails(getDoc(doc(as('mallory'), 'hr_teams', TID, 'priv', 'code')));
    await assertFails(getDocs(collection(as('mallory'), 'hr_teamcodes')));
    await assertSucceeds(getDoc(doc(as('mallory'), 'hr_teamcodes', CODE)));
    await assertFails(getDoc(doc(as('bob'), 'hr_teams', TID, 'joins', 'bob')));
  });
  it('leaving: yourself, with the count going down', async () => {
    await join(as('bob'), 'bob', TID, 1, { code: CODE });
    await assertFails(leave(as('bob'), 'bob', TID, 2, { skipTeam: true }));
    await assertFails(leave(as('carol'), 'bob', TID, 2, { me: 'carol' }));
    await assertSucceeds(leave(as('bob'), 'bob', TID, 2));
    expect((await getDoc(doc(anon(), 'hr_teams', TID))).data()?.count).toBe(1);
  });
  it('only the owner can remove someone else', async () => {
    await join(as('bob'), 'bob', TID, 1, { code: CODE });
    await join(as('carol'), 'carol', TID, 2, { code: CODE });
    await assertFails(leave(as('carol'), 'bob', TID, 3, { me: 'carol' }));
    await assertSucceeds(leave(as('alice'), 'bob', TID, 3, { me: 'alice' }));
  });
  it('an owner who leaves hands the team to a member', async () => {
    await join(as('bob'), 'bob', TID, 1, { code: CODE });
    await assertFails(leave(as('alice'), 'alice', TID, 2));                         // nobody in charge
    await assertFails(leave(as('alice'), 'alice', TID, 2, { owner: 'mallory' }));   // not a member
    await assertSucceeds(leave(as('alice'), 'alice', TID, 2, { owner: 'bob' }));
  });
  it('only the owner opens or closes the team; nobody edits the name or count', async () => {
    await join(as('bob'), 'bob', TID, 1, { code: CODE });
    await assertFails(updateDoc(doc(as('bob'), 'hr_teams', TID), { open: true }));
    await assertSucceeds(updateDoc(doc(as('alice'), 'hr_teams', TID), { open: true }));
    await assertFails(updateDoc(doc(as('alice'), 'hr_teams', TID), { name: 'Rocket Owls' }));
    await assertFails(updateDoc(doc(as('alice'), 'hr_teams', TID), { count: 7 }));
    await assertFails(deleteDoc(doc(as('alice'), 'hr_teams', TID)));
  });
});

describe('teams: weekly race points', () => {
  const wk = weekIndex();
  beforeEach(async () => {
    await createTeam(as('alice'), 'alice', { open: true });
    await seedGhost('bob'); await seedRating('alice'); await seedRating('bob');
  });

  it('a race in a team adds the member\'s best three to this week\'s team board', async () => {
    const team = { tid: TID, member: { wk: 0, b: [], s: 0 }, week: null, name: 'Turbo Tigers' };
    await assertSucceeds(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, team }).commit());
    const w = (await getDoc(doc(anon(), 'hr_tweek', String(wk), 't', TID))).data();
    expect(w?.s).toBe(100); expect(w?.name).toBe('Turbo Tigers');
    expect((await getDocs(query(collection(anon(), 'hr_tweek', String(wk), 't')))).size).toBe(1);
  });
  it('rejects forged team points and points without a race', async () => {
    const team = { tid: TID, member: { wk: 0, b: [], s: 0 }, week: null, name: 'Turbo Tigers' };
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, team: { ...team, weekOver: { s: 900 } } }).commit());
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, team: { ...team, skipWeek: true } }).commit());
    await assertFails(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, team: { ...team, skipMember: true } }).commit());
    await assertFails(updateDoc(doc(as('alice'), 'hr_teams', TID, 'm', 'alice'), { wk, b: [200], s: 200, last: 'nothing' }));
    await assertFails(setDoc(doc(as('alice'), 'hr_tweek', String(wk), 't', TID), { name: 'Turbo Tigers', s: 500, lu: 'alice', lr: 'x', at: serverTimestamp() }));
    await assertFails(setDoc(doc(as('alice'), 'hr_tweek', String(wk + 1), 't', TID), { name: 'Turbo Tigers', s: 0, lu: 'alice', lr: 'x', at: serverTimestamp() }));
  });
  it('keeps only the best three per member', async () => {
    await admin(async (db) => {
      await updateDoc(doc(db, 'hr_teams', TID, 'm', 'alice'), { wk, b: [150, 120, 110], s: 380 });
      await setDoc(doc(db, 'hr_tweek', String(wk), 't', TID), { name: 'Turbo Tigers', s: 380, lu: 'alice', lr: 'old', at: past(100) });
    });
    const team = { tid: TID, member: { wk, b: [150, 120, 110], s: 380 }, week: { s: 380 }, name: 'Turbo Tigers' };
    await assertSucceeds(race(as('alice'), 'alice', { opp: 'bob', myD: 700, myT: 65000, team }).commit()); // 100 doesn't beat 110
    expect((await getDoc(doc(anon(), 'hr_tweek', String(wk), 't', TID))).data()?.s).toBe(380);
  });
  it('when a member leaves, their points leave too', async () => {
    await join(as('bob'), 'bob', TID, 1);
    await admin(async (db) => {
      await updateDoc(doc(db, 'hr_teams', TID, 'm', 'bob'), { wk, b: [120], s: 120 });
      await setDoc(doc(db, 'hr_tweek', String(wk), 't', TID), { name: 'Turbo Tigers', s: 220, lu: 'bob', lr: 'old', at: past(100) });
    });
    await assertFails(leave(as('bob'), 'bob', TID, 2));                                  // points not removed
    await assertFails(leave(as('bob'), 'bob', TID, 2, { week: { s: 220, minus: 20 } }));   // wrong amount
    await assertSucceeds(leave(as('bob'), 'bob', TID, 2, { week: { s: 220, minus: 120 } }));
    expect((await getDoc(doc(anon(), 'hr_tweek', String(wk), 't', TID))).data()?.s).toBe(100);
  });
});

describe('the rules file', () => {
  it('the rules block list is the game\'s block list', () => {
    const rules = readFileSync(RULES, 'utf8');
    const m = /hrClean\(k\) \{\s*return !k\.matches\('\.\*\(([^)]*)\)\.\*'\);/.exec(rules);
    expect(m?.[1].split('|')).toEqual(BLOCKED);
  });
  it('the merged file keeps the other apps\' blocks and the shared catch-all', () => {
    const rules = readFileSync(RULES, 'utf8');
    expect(rules).toContain('// ── HILL RIDE (begin)');
    expect(rules.match(/\(begin\)/g)!.length).toBeGreaterThan(1);
    expect(rules.indexOf('// ── HILL RIDE (end)')).toBeLessThan(rules.indexOf('match /{document=**}'));
  });
  it('other apps\' rules still work next to ours', async () => {
    const other = readFileSync(RULES, 'utf8').includes('match /bt_players/'); // merged from the real shared rules, not the stand-in
    if (other) await assertSucceeds(setDoc(doc(as('alice'), 'bt_players', 'alice'), { xp: 1, coins: 0, got: [], seen: [], games: {}, name: null, updatedAt: serverTimestamp() }));
    else await assertSucceeds(setDoc(doc(as('alice'), 'other_things', 'x'), { owner: 'alice' }));
    await assertFails(setDoc(doc(as('alice'), 'not_a_collection', 'x'), { a: 1 }));
  });
});
