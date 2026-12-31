import { describe, expect, it, vi } from 'vitest';
import type { LivePlayer, Slot } from '../pvp/live';

vi.mock('../bus', () => ({ bus: { emit: vi.fn() } }));
const { beats, decodePose, encodePose, hasWon, parseRoom, poseBetween, roomCode, standings } = await import('../pvp/live');

const P = (s: Slot, off = false): LivePlayer => ({ s, uid: s, name: s, veh: 'starter-jeep', pw: 100, off });
describe('live races', () => {
  it('room codes read back from text and links', () => {
    for (let i = 0; i < 200; i++) { const c = roomCode(); expect(parseRoom(c)).toBe(c); expect(parseRoom(` https://x.app/?room=${c.toLowerCase()} `)).toBe(c); }
    for (const bad of ['', 'ABC', 'ABCD1', 'ABCDEF2', 'O0I1L']) expect(parseRoom(bad), bad).toBeNull();
  });
  it('poses survive the wire, and rubbish is dropped', () => {
    expect(decodePose(encodePose({ t: 1234, x: 300.4, y: -20, a: 0.5, in: 1 }))).toEqual({ t: 1234, x: 300, y: -20, a: 0.5, in: 1 });
    for (const bad of [null, 5, '', '1 2 3', 'a b c d e', '1 9999999 0 0 0', '1 2 3 NaN 0']) expect(decodePose(bad)).toBeNull();
    expect(encodePose({ t: 899999, x: 29999, y: -9999, a: -123.456, in: 7 }).length).toBeLessThan(60);
  });
  it('glides between poses and holds the ends', () => {
    const b = [{ t: 100, x: 0, y: 0, a: 0, in: 0 }, { t: 200, x: 10, y: 20, a: 1, in: 1 }];
    expect(poseBetween(b, 150)).toMatchObject({ x: 5, y: 10, a: 0.5 }); expect(poseBetween(b, 0)?.x).toBe(0); expect(poseBetween(b, 999)?.x).toBe(10); expect(poseBetween([], 1)).toBeNull();
  });
  it('the farther run wins, then the faster one', () => { expect(beats({ d: 500, t: 9 }, { d: 499, t: 1 })).toBe(true); expect(beats({ d: 1000, t: 50 }, { d: 1000, t: 60 })).toBe(true); expect(beats({ d: 10, t: 1 }, { d: 11, t: 1 })).toBe(false); });
  it('nobody wins early unless they reach the flag', () => {
    const players = [P('s0'), P('s1')];
    expect(hasWon('s0', { players, win: null, fin: { s0: { d: 500, t: 1 } } })).toBe(false);
    expect(hasWon('s0', { players, win: null, fin: { s0: { d: 1000, t: 1 } } })).toBe(true);
    expect(hasWon('s0', { players: [P('s0'), P('s1', true)], win: null, fin: { s0: { d: 5, t: 1 } } })).toBe(true);
    expect(hasWon('s0', { players, win: 's1', fin: { s0: { d: 1000, t: 1 } } })).toBe(false);
  });
  it('orders the winner, finishers and drivers', () => {
    const o = standings({ players: [P('s0'), P('s1'), P('s2')], win: 's2', fin: { s0: { d: 300, t: 1 }, s2: { d: 1000, t: 9 } } }, () => 700);
    expect(o.map((x) => x.p.s)).toEqual(['s2', 's1', 's0']);
  });
});
