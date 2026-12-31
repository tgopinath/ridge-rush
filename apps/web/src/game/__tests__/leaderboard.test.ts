import { describe, expect, it } from 'vitest';
import { BOARDS, MAX_METRES, backfillPosts, eventDate, postsForRun, worldBoard } from '../leaderboard';
import { customRun, dailyChallenge, decodeSliderTrack, weeklyEvent } from '../events';
import { blankTrack } from '../customTrack';
import { WORLDS, WORLDS_BY_DIFFICULTY } from '@shared/configs/worlds';

const DAY = Date.UTC(2026, 11, 30, 10); // Wed 30 Dec 2026

describe('global leaderboard posts', () => {
  it('has a board per world plus the daily and weekly events, named like boards.json', () => {
    expect(BOARDS.map((b) => b.id)).toEqual([...WORLDS_BY_DIFFICULTY.map((w) => `hill-${w.id}`), 'hill-daily', 'hill-weekly']);
    for (const w of WORLDS) expect(worldBoard(w.id)).toBe(`hill-${w.id}`);
    expect(worldBoard('pluto')).toBeNull();
  });

  it('a normal run posts its whole metres to that world, today, this week and all time', () => {
    expect(postsForRun({ worldId: 'desert' }, 812.9)).toEqual([{ board: 'hill-desert', value: 812 }]);
  });

  it('posts nothing for an empty run, an absurd distance or the dev showroom', () => {
    expect(postsForRun({ worldId: 'desert' }, 0.6)).toEqual([]);
    expect(postsForRun({ worldId: 'desert' }, MAX_METRES + 1)).toEqual([]);
    expect(postsForRun({ worldId: 'desert' }, Number.NaN)).toEqual([]);
    expect(postsForRun({ worldId: 'green-hills', lineup: true }, 300)).toEqual([]);
  });

  it('the daily challenge posts to hill-daily, pinned to its own (UTC) day', () => {
    const ev = dailyChallenge(DAY);
    expect(eventDate(ev)).toBe('2026-12-30');
    expect(postsForRun({ worldId: ev.worldId, event: ev }, 640)).toEqual([{ board: 'hill-daily', value: 640, opts: { date: '2026-12-30' } }]);
  });

  it('the weekly event posts to hill-weekly, pinned to its Monday', () => {
    const ev = weeklyEvent(DAY);
    expect(eventDate(ev)).toBe('2026-12-28');
    expect(postsForRun({ worldId: ev.worldId, event: ev }, 1500)).toEqual([{ board: 'hill-weekly', value: 1500, opts: { date: '2026-12-28' } }]);
  });

  it('custom tracks, shared slider tracks and editor test drives never post', () => {
    const drawn = customRun(blankTrack());
    expect(postsForRun({ worldId: drawn.worldId, event: drawn }, 900)).toEqual([]);
    const slider = decodeSliderTrack('1.48213.574310')!;
    expect(postsForRun({ worldId: slider.worldId, event: slider }, 900)).toEqual([]);
    const test = { ...dailyChallenge(DAY), test: true };
    expect(postsForRun({ worldId: test.worldId, event: test }, 900)).toEqual([]);
  });

  it('backfill posts old world bests to all time only, skipping unknown worlds and junk', () => {
    expect(backfillPosts({ 'green-hills': 1200.4, moon: 0, pluto: 500, snow: 3e9 })).toEqual([{ board: 'hill-green-hills', value: 1200, opts: { periods: ['all'] } }]);
  });
});
