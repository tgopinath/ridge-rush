/** Realtime Database rules tests for live races (firebase/pvp/live.block.json). `npm run test:rules`. */
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { get, limitToLast, orderByChild, query, ref, remove, serverTimestamp, set, type Database } from 'firebase/database';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-hill-ride', database: { host: '127.0.0.1', port: 9478, rules: readFileSync(join(__dirname, '..', '..', '..', 'firebase', 'pvp', 'live.rules.json'), 'utf8') } }); });
afterAll(async () => { await env?.cleanup(); });
beforeEach(async () => { await env.clearDatabase(); });
const as = (u: string) => env.authenticatedContext(u).database() as unknown as Database;
const anon = () => env.unauthenticatedContext().database() as unknown as Database;
const seed = (path: string, v: unknown) => env.withSecurityRulesDisabled(async (c) => { await set(ref(c.database() as unknown as Database, `hillRide/${path}`), v); });
const r = (u: string, p: string) => ref(as(u), `hillRide/${p}`);
const pl = (uid: string, o = {}) => ({ uid, name: 'SwiftYak42', veh: 'king', pw: 500, ...o });
const room = (o = {}) => ({ host: 'a', w: 'moon', made: serverTimestamp(), auto: false, p: { s0: pl('a') }, ...o });
const CODE = 'ABC23', R = `rooms/${CODE}`;
/** A race that started `ago` ms ago with a, b and optionally c. */
const running = (ago = 60000, o = {}) => seed(R, { host: 'a', w: 'moon', made: Date.now() - ago - 9000, auto: false, p: { s0: pl('a'), s1: pl('b') }, go: Date.now() - ago, ...o });

describe('rooms', () => {
  it('a signed-in player opens a room as themselves', async () => {
    await assertSucceeds(set(r('a', R), room()));
    await assertFails(set(ref(anon(), `hillRide/${R}`), room()));
    await assertFails(set(r('b', 'rooms/ABC24'), room()));
    await assertFails(set(r('a', 'rooms/abc'), room()));
    await assertFails(set(r('a', 'rooms/ABC25'), room({ go: Date.now() + 5000 })));
    await assertFails(set(r('a', 'rooms/ABC25'), room({ win: 's0' })));
    await assertFails(set(r('a', 'rooms/ABC25'), room({ junk: 1 })));
    await assertFails(set(r('a', 'rooms/ABC25'), room({ p: { s0: pl('b') } })));
    await assertFails(set(r('a', R), room({ w: 'mars' }))); // not over an existing one
  });
  it('others take free places, as themselves, until the start', async () => {
    await set(r('a', R), room());
    await assertSucceeds(set(r('b', `${R}/p/s1`), pl('b')));
    await assertFails(set(r('c', `${R}/p/s1`), pl('c')));
    await assertFails(set(r('c', `${R}/p/s2`), pl('b')));
    await assertFails(set(r('c', `${R}/p/s4`), pl('c')));
    await assertFails(set(r('c', `${R}/p/s2`), pl('c', { name: '<b>x</b>' })));
    await assertFails(set(r('b', 'rooms/ABC99/p/s1'), pl('b')));
    await assertFails(remove(r('c', `${R}/p/s1`)));
    await assertSucceeds(remove(r('b', `${R}/p/s1`)));
    await set(r('b', `${R}/p/s1`), pl('b')); await set(r('a', `${R}/go`), Date.now() + 4000);
    await assertFails(set(r('c', `${R}/p/s2`), pl('c')));
    await assertFails(remove(r('b', `${R}/p/s1`)));
    await assertSucceeds(set(r('b', `${R}/p/s1/off`), true));
  });
  it('only the host starts, once, with company, soon', async () => {
    await set(r('a', R), room());
    await assertFails(set(r('a', `${R}/go`), Date.now() + 4000));
    await set(r('b', `${R}/p/s1`), pl('b'));
    await assertFails(set(r('b', `${R}/go`), Date.now() + 4000));
    await assertFails(set(r('a', `${R}/go`), Date.now() - 4000));
    await assertFails(set(r('a', `${R}/go`), Date.now() + 60000));
    await assertSucceeds(set(r('a', `${R}/go`), Date.now() + 4000));
    await assertFails(set(r('a', `${R}/go`), Date.now() + 5000));
    await assertFails(remove(r('a', R)));
  });
  it('the host closes a waiting room; anyone tidies one older than an hour', async () => {
    await set(r('a', R), room()); await assertFails(remove(r('b', R))); await assertSucceeds(remove(r('a', R)));
    await running(4_000_000); await assertSucceeds(remove(r('c', R)));
  });
  it('rooms cannot be listed; a code opens one', async () => {
    await set(r('a', R), room());
    await assertSucceeds(get(r('c', R))); await assertFails(get(r('c', 'rooms')));
    await assertFails(get(query(r('c', 'rooms'), orderByChild('made'), limitToLast(5))));
  });
});
describe('open rooms', () => {
  it('only the host lists a room, and it can be taken off once it has started', async () => {
    await set(r('a', R), room()); const e = (by: string) => ({ w: 'moon', at: serverTimestamp(), by });
    await assertFails(set(r('b', `open/${CODE}`), e('b'))); await assertSucceeds(set(r('a', `open/${CODE}`), e('a')));
    await assertSucceeds(set(r('a', `open/${CODE}/at`), serverTimestamp()));
    await assertFails(remove(r('b', `open/${CODE}`)));
    await assertSucceeds(get(query(r('b', 'open'), orderByChild('at'), limitToLast(20)))); await assertFails(get(ref(anon(), 'hillRide/open')));
    await set(r('b', `${R}/p/s1`), pl('b')); await set(r('a', `${R}/go`), Date.now() + 4000);
    await assertSucceeds(remove(r('b', `open/${CODE}`)));
  });
});
describe('racing', () => {
  it('you move only your own vehicle, after the start is set', async () => {
    await set(r('a', R), room()); await assertFails(set(r('a', `${R}/live/s0`), '1 2 3 0 1'));
    await running(); await assertSucceeds(set(r('a', `${R}/live/s0`), '1 2 3 0 1')); await assertFails(set(r('b', `${R}/live/s0`), '1 2 3 0 1')); await assertFails(set(r('c', `${R}/live/s2`), '1')); await assertFails(set(r('a', `${R}/live/s0`), 'x'.repeat(61)));
  });
  it('a finish is yours, once, possible and not from the future', async () => {
    await running(60000);
    await assertFails(set(r('a', `${R}/fin/s1`), { d: 500, t: 40000 }));
    await assertFails(set(r('a', `${R}/fin/s0`), { d: 1001, t: 40000 }));
    await assertFails(set(r('a', `${R}/fin/s0`), { d: 1000, t: 5000 }));
    await assertFails(set(r('a', `${R}/fin/s0`), { d: 1000, t: 90000 }));
    await assertFails(set(r('a', `${R}/fin/s0`), { d: 10.5, t: 40000 }));
    await assertSucceeds(set(r('a', `${R}/fin/s0`), { d: 1000, t: 40000 }));
    await assertFails(set(r('a', `${R}/fin/s0`), { d: 1000, t: 30000 }));
  });
  it('the win goes to the best run only', async () => {
    await running(60000, { fin: { s0: { d: 500, t: 40000 } } });
    await assertFails(set(r('a', `${R}/win`), 's0')); // b is still driving
    await assertFails(set(r('b', `${R}/win`), 's1')); // no finish yet
    await set(r('b', `${R}/fin/s1`), { d: 640, t: 50000 });
    await assertFails(set(r('a', `${R}/win`), 's0')); await assertFails(set(r('a', `${R}/win`), 's1'));
    await assertSucceeds(set(r('b', `${R}/win`), 's1')); await assertFails(set(r('b', `${R}/win`), 's1'));
  });
  it('the flag, or everyone else leaving, wins at once', async () => {
    await running(60000, { fin: { s0: { d: 1000, t: 40000 } } }); await assertSucceeds(set(r('a', `${R}/win`), 's0'));
    await running(60000, { fin: { s0: { d: 5, t: 40000 } }, p: { s0: pl('a'), s1: pl('b', { off: true }) } }); await assertSucceeds(set(r('a', `${R}/win`), 's0'));
  });
  it('only racers name a rematch room, once', async () => { await running(); await assertFails(set(r('c', `${R}/next`), 'ABC44')); await assertSucceeds(set(r('b', `${R}/next`), 'ABC44')); await assertFails(set(r('a', `${R}/next`), 'ABC55')); });
});
describe('points', () => {
  const e = (o = {}) => ({ name: 'SwiftYak42', pts: 25, n: 1, wins: 1, last: CODE, s: 's0', at: serverTimestamp(), ...o });
  const done = { fin: { s0: { d: 1000, t: 40000 }, s1: { d: 640, t: 50000 } }, win: 's0' };
  it('25 for the win, 5 for the race, nothing else', async () => {
    await running(60000, done);
    await assertFails(set(r('a', 'rank/a'), e({ pts: 50 }))); await assertFails(set(r('a', 'rank/a'), e({ wins: 2 }))); await assertFails(set(r('b', 'rank/b'), e({ s: 's1' }))); await assertFails(set(r('b', 'rank/b'), e())); await assertFails(set(r('b', 'rank/a'), e())); await assertFails(set(r('c', 'rank/c'), e()));
    await assertSucceeds(set(r('a', 'rank/a'), e())); await assertSucceeds(set(r('b', 'rank/b'), e({ s: 's1', pts: 5, wins: 0 })));
  });
  it('a race counts once', async () => { await running(60000, done); await set(r('a', 'rank/a'), e()); await assertFails(set(r('a', 'rank/a'), e({ pts: 50, n: 2, wins: 2 }))); await assertFails(remove(r('a', 'rank/a'))); });
  it('not before there is a winner; everyone can read', async () => { await running(60000, { fin: done.fin }); await assertFails(set(r('b', 'rank/b'), e({ s: 's1', pts: 5, wins: 0 }))); await assertSucceeds(get(query(ref(anon(), 'hillRide/rank'), orderByChild('pts'), limitToLast(50)))); });
  it('nothing else in the database opens up', async () => { await assertFails(set(ref(as('a'), 'other/x'), 1)); await assertFails(set(r('a', 'junk'), 1)); });
});
