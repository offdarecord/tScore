import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  columnScore,
  currentDay,
  firstPageOf,
  liveColumns,
  nextSpot,
  pageIndex,
  Rotation,
  rowsThatFit,
  stepClass,
  type ClassLike,
  type PageLike,
  type RiderLike,
  type Spot,
} from './liveLogic';

const pagesOf = (spec: Record<string, number>): PageLike[] =>
  Object.entries(spec).flatMap(([name, count]) =>
    Array.from({ length: count }, (_, i) => ({ cls: { name }, page: i + 1 })),
  );

const trials = pagesOf({ 'Trial 1': 1, 'Trial 2': 1, 'Trial 3': 1, 'Trial 4': 2, 'Trial 5': 1 });

describe('the page shown', () => {
  it('starts on the first page', () => {
    expect(pageIndex(trials, null)).toBe(0);
  });

  it('stays on the same class when the pages are worked out again', () => {
    const spot: Spot = { cls: 'Trial 4', page: 2 };
    expect(pageIndex(trials, spot)).toBe(4);
    // Trial 1 has no riders any more, and Trial 4 now fits on one page.
    const after = pagesOf({ 'Trial 2': 1, 'Trial 3': 1, 'Trial 4': 1, 'Trial 5': 1 });
    expect(after[pageIndex(after, spot)]?.cls.name).toBe('Trial 4');
  });

  it('goes back to the start if the class has gone', () => {
    expect(pageIndex(trials, { cls: 'Juniors', page: 1 })).toBe(0);
  });
});

describe('rotation order', () => {
  it('goes through every page of a class, then the next class, and wraps round', () => {
    let spot: Spot | null = { cls: 'Trial 3', page: 1 };
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      spot = nextSpot(trials, spot);
      seen.push(`${spot?.cls} ${spot?.page}`);
    }
    expect(seen).toEqual([
      'Trial 4 1',
      'Trial 4 2',
      'Trial 5 1',
      'Trial 1 1',
      'Trial 2 1',
      'Trial 3 1',
    ]);
  });

  it('a tab shows page 1 of its class', () => {
    expect(firstPageOf(trials, 'Trial 4')).toEqual({ cls: 'Trial 4', page: 1 });
    expect(firstPageOf(trials, 'Juniors')).toBeNull();
  });

  it('← / → move a whole class, wrapping round', () => {
    expect(stepClass(trials, { cls: 'Trial 4', page: 2 }, 1)).toEqual({ cls: 'Trial 5', page: 1 });
    expect(stepClass(trials, { cls: 'Trial 4', page: 2 }, -1)).toEqual({
      cls: 'Trial 3',
      page: 1,
    });
    expect(stepClass(trials, { cls: 'Trial 5', page: 1 }, 1)).toEqual({ cls: 'Trial 1', page: 1 });
    expect(stepClass(trials, null, -1)).toEqual({ cls: 'Trial 5', page: 1 });
  });
});

describe('jump and restart the timer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** The screen in miniature: a spot, a rotation, and a tab click. */
  function screen() {
    let spot: Spot | null = null;
    const rotation = new Rotation(12_000, () => (spot = nextSpot(trials, spot)));
    rotation.restart();
    return {
      shown: () => trials[pageIndex(trials, spot)]?.cls.name,
      click(cls: string) {
        spot = firstPageOf(trials, cls);
        rotation.restart();
      },
      rotation,
    };
  }

  it('shows the clicked class at once, for a full 12 s, then the class after it', () => {
    const s = screen();
    vi.advanceTimersByTime(8_000);
    expect(s.shown()).toBe('Trial 1');
    s.click('Trial 3');
    expect(s.shown()).toBe('Trial 3');
    // The old timer would have fired 4 s after the click: it doesn't.
    vi.advanceTimersByTime(11_999);
    expect(s.shown()).toBe('Trial 3');
    vi.advanceTimersByTime(1);
    expect(s.shown()).toBe('Trial 4');
    s.rotation.stop();
  });

  it('never stops rotating, however many clicks', () => {
    const s = screen();
    for (let i = 0; i < 20; i++) {
      s.click(i % 2 ? 'Trial 2' : 'Trial 5');
      vi.advanceTimersByTime(500);
    }
    expect(s.shown()).toBe('Trial 2');
    vi.advanceTimersByTime(12_000);
    expect(s.shown()).toBe('Trial 3');
    vi.advanceTimersByTime(12_000);
    expect(s.shown()).toBe('Trial 4');
    s.rotation.stop();
  });
});

describe('rows that fit', () => {
  it('fits whole rows only', () => {
    expect(rowsThatFit({ room: 800, row: 80 })).toBe(10);
    expect(rowsThatFit({ room: 799, row: 80 })).toBe(9);
  });

  it('allows for rounding at fractional scaling', () => {
    expect(rowsThatFit({ room: 799.6, row: 80 })).toBe(10);
  });

  it('never goes below one row, even with no room or nothing measured', () => {
    expect(rowsThatFit({ room: 20, row: 80 })).toBe(1);
    expect(rowsThatFit({ room: 800, row: 0 })).toBe(1);
    expect(rowsThatFit({ room: Number.NaN, row: 80 })).toBe(1);
  });
});

describe('lap columns (#415)', () => {
  /** A rider with these lap totals per day (null: no card in yet). */
  const rider = (...days: (number | null)[][]): RiderLike => ({
    days: days.map((laps, i) => ({
      day: i + 1,
      total: laps.reduce<number>((a, l) => a + (l ?? 0), 0),
      laps: laps.map((total, j) => ({ lap: j + 1, total })),
    })),
  });
  const cls = (laps: number[], entries: RiderLike[]): ClassLike => ({
    days: laps.map((n, i) => ({ day: i + 1, laps: n })),
    entries,
  });
  const names = (c: ClassLike) =>
    liveColumns(c).map(
      (col) => `${col.rule ? '|' : ''}${col.lap === null ? 'D' : 'L'}${col.lap ?? col.day}`,
    );

  it('shows a column for each lap the class rides, one to five', () => {
    for (const laps of [1, 2, 3, 4, 5]) {
      expect(liveColumns(cls([laps], []))).toHaveLength(laps);
    }
    expect(names(cls([4], [rider([3, 1, null, null])]))).toEqual(['L1', 'L2', 'L3', 'L4']);
  });

  it('shows day 1 laps on a multi-day event until a day 2 card is in', () => {
    const c = cls([4, 4], [rider([3, 1, 0, 2], [null, null, null, null])]);
    expect(currentDay(c)).toBe(1);
    expect(names(c)).toEqual(['L1', 'L2', 'L3', 'L4']);
  });

  it("from day 2, shows earlier days as one total each, a line, then the day's laps", () => {
    const day2 = cls([4, 4], [rider([3, 1, 0, 2], [5, null, null, null]), rider([0, 0, 0, 0])]);
    expect(currentDay(day2)).toBe(2);
    expect(names(day2)).toEqual(['D1', '|L1', 'L2', 'L3', 'L4']);
    const day3 = cls([4, 4, 3], [rider([1, 1, 1, 1], [2, 2, 2, 2], [0, null, null])]);
    expect(names(day3)).toEqual(['D1', 'D2', '|L1', 'L2', 'L3']);
  });

  it('gives each column the lap or day total, and blank for a card not in', () => {
    const r = rider([3, 1, 0, 2], [5, null, null, null]);
    const [d1, l1, l2] = liveColumns(cls([4, 4], [r]));
    if (!d1 || !l1 || !l2) throw new Error('columns missing');
    expect(columnScore(r, d1)).toBe(6);
    expect(columnScore(r, l1)).toBe(5);
    expect(columnScore(r, l2)).toBeNull();
    // A rider who missed day 1 shows no day 1 total, not a 0.
    expect(columnScore(rider([null, null, null, null], [1, null, null, null]), d1)).toBeNull();
    // A rider with no laps listed at all (e.g. non-competitive) shows nothing.
    expect(columnScore({}, l1)).toBeNull();
  });
});
