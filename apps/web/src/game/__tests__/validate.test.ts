import { describe, expect, it } from 'vitest';
import { blankTrack, heightFn, validateTrack, DEFAULT_VEHICLE, RAMP, BUMP, type CustomTrack, type TrackItem } from '../customTrack';

const flat = (len: number, items: TrackItem[] = []): CustomTrack => ({ name: 't', worldId: 'green-hills', smooth: 0.8, points: [{ x: 0, y: 0 }, { x: len, y: 0 }], items });
const errors = (t: CustomTrack) => validateTrack(t).issues.filter((i) => i.level === 'error').map((i) => i.msg);
const warns = (t: CustomTrack) => validateTrack(t).issues.filter((i) => i.level === 'warn').map((i) => i.msg);

describe('track validation', () => {
  it('accepts the starter track the editor opens with', () => {
    expect(errors(blankTrack())).toEqual([]);
    expect(validateTrack(blankTrack()).ok).toBe(true);
  });

  it('needs a finish, and only one, not right at the start', () => {
    expect(errors(flat(200))).toEqual([expect.stringMatching(/finish flag/)]);
    expect(validateTrack(flat(200)).ok).toBe(false);
    expect(errors(flat(200, [{ kind: 'finish', x: 10 }]))).toEqual([expect.stringMatching(/at least 30 m/)]);
    expect(errors(flat(200, [{ kind: 'finish', x: 100 }, { kind: 'finish', x: 150 }])).some((m) => /Only one finish/.test(m))).toBe(true);
    expect(validateTrack(flat(200, [{ kind: 'finish', x: 150 }])).ok).toBe(true);
  });

  it('flags tracks that are too short', () => {
    expect(errors({ ...flat(30), items: [{ kind: 'finish', x: 40 }] }).some((m) => /too short/.test(m))).toBe(true);
  });

  it('finds walls the default vehicle cannot climb, and where they are', () => {
    // straight lines (no smoothing): 10 m up over 5 m is about 63°
    const wall: CustomTrack = { ...flat(0), smooth: 0, points: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 65, y: 10 }, { x: 160, y: 10 }], items: [{ kind: 'finish', x: 150 }] };
    const v = validateTrack(wall);
    expect(v.ok).toBe(false);
    const issue = v.issues.find((i) => /Too steep/.test(i.msg))!;
    expect(issue.x).toBeGreaterThanOrEqual(59);
    expect(issue.x).toBeLessThanOrEqual(62);
    // a wall isn't also reported as a "long steep climb"
    expect(v.issues.some((i) => /Long steep climb/.test(i.msg))).toBe(false);
    // the same climb spread over 30 m (about 18°) is fine, and so is a short 55° pitch
    expect(errors({ ...wall, points: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 67, y: 10 }, { x: 160, y: 10 }] })).toEqual([]);
    const gentle = { ...wall, points: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 90, y: 10 }, { x: 160, y: 10 }] };
    expect(errors(gentle)).toEqual([]);
    // a wall after the finish doesn't matter
    expect(errors({ ...wall, items: [{ kind: 'finish', x: 50 }] })).toEqual([]);
  });

  it('lets small steps through but warns on long steep climbs', () => {
    // 1 m step at 45°: shorter than steepRise, so not a wall
    const step: CustomTrack = { ...flat(0), smooth: 0, points: [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 51, y: 1 }, { x: 150, y: 1 }], items: [{ kind: 'finish', x: 140 }] };
    expect(errors(step)).toEqual([]);
    // 20 m up at about 48°: climbable but noted
    const long: CustomTrack = { ...flat(0), smooth: 0, points: [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 68, y: 20 }, { x: 150, y: 20 }], items: [{ kind: 'fuel', x: 80 }, { kind: 'finish', x: 140 }] };
    expect(errors(long)).toEqual([]);
    expect(warns(long).some((m) => /Long steep climb/.test(m))).toBe(true);
  });

  it('treats ramps and bumps as part of the ground and keeps them drivable', () => {
    const t = flat(200, [{ kind: 'ramp', x: 50 }, { kind: 'bump', x: 100 }, { kind: 'finish', x: 180 }]);
    const h = heightFn(t);
    expect(h(50 + RAMP.run)).toBeCloseTo(RAMP.height, 5);
    expect(h(100)).toBeCloseTo(BUMP.height, 5);
    expect(h(150)).toBe(0);
    expect(errors(t)).toEqual([]);
    // stacking many bumps on the same spot builds a wall
    const stacked = flat(200, [...Array.from({ length: 8 }, () => ({ kind: 'bump' as const, x: 100 })), { kind: 'finish', x: 180 }]);
    expect(errors(stacked).some((m) => /Too steep/.test(m))).toBe(true);
  });

  it('checks fuel between refills, counting climbs', () => {
    const far = DEFAULT_VEHICLE.tankRange + 60;
    expect(errors(flat(far + 20, [{ kind: 'finish', x: far }])).some((m) => /Fuel runs out between 0 m and/.test(m))).toBe(true);
    // a can halfway fixes it, so does a checkpoint
    expect(errors(flat(far + 20, [{ kind: 'fuel', x: far / 2 }, { kind: 'finish', x: far }]))).toEqual([]);
    expect(errors(flat(far + 20, [{ kind: 'checkpoint', x: far / 2 }, { kind: 'finish', x: far }]))).toEqual([]);
    // the same distance is fine on the flat but not with a big climb in it
    const d = DEFAULT_VEHICLE.tankRange - 40;
    expect(errors(flat(d + 20, [{ kind: 'finish', x: d }]))).toEqual([]);
    const hilly: CustomTrack = { ...flat(0), points: [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: d, y: 50 }, { x: d + 20, y: 50 }], items: [{ kind: 'finish', x: d }] };
    expect(errors(hilly).some((m) => /Fuel runs out/.test(m))).toBe(true);
  });

  it('notes items placed after the finish', () => {
    const t = flat(300, [{ kind: 'finish', x: 100 }, { kind: 'gold', x: 200 }, { kind: 'fuel', x: 250 }]);
    expect(errors(t)).toEqual([]);
    expect(warns(t)).toEqual([expect.stringMatching(/2 items after the finish/)]);
  });

  it('lists errors before notes', () => {
    const t: CustomTrack = { ...flat(0), smooth: 0, points: [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 64, y: 10 }, { x: 200, y: 10 }], items: [{ kind: 'gem', x: 190 }, { kind: 'finish', x: 150 }] };
    const levels = validateTrack(t).issues.map((i) => i.level);
    expect(levels.indexOf('warn')).toBeGreaterThan(levels.lastIndexOf('error'));
  });
});
