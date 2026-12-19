import { describe, expect, it } from 'vitest';
import type { ClassResults, Entry } from '../generated/results.js';
import { classCountParts, classCounts, classCountsWords } from './counts.js';

/** One rider on a one-day, two-lap class; `laps` says which laps have a card in. */
function rider(
  n: number,
  over: Partial<Entry> = {},
  laps: [boolean, boolean] = [true, true],
): Entry {
  return {
    number: n,
    riders: [{ name: `Rider ${n}` }],
    competition_status: 'competitive',
    status: 'finished',
    position: n,
    total: 10,
    days: [
      {
        day: 1,
        total: 10,
        laps: laps.map((has, i) => ({
          lap: i + 1,
          total: has ? 5 : null,
          sections: has ? [0, 1, 2, 2, 0] : null,
        })),
      },
    ],
    ...over,
  } as Entry;
}

/** A non-competitive rider's published entry: score counts only, no lap scores. */
function withoutScores(e: Entry): Entry {
  const rest = { ...e };
  const counts: Record<string, number> = { '0': 0, '1': 0, '2': 0, '3': 0, '5': 0 };
  for (const d of e.days ?? []) {
    for (const l of d.laps) for (const v of l.sections ?? []) if (v !== null) counts[v]! += 1;
  }
  delete rest.days;
  return { ...rest, counts, total: null };
}

const cls = (entries: Entry[]): ClassResults => ({
  name: 'Trial 2',
  days: [{ day: 1, sections: 5, laps: 2 }],
  entries,
});

describe('class counts under the class heading', () => {
  const final = cls([
    rider(1),
    rider(2),
    rider(3, { competition_status: 'no_award', position: null }),
    withoutScores(rider(4, { competition_status: 'non_competitive', position: null })),
    rider(5, { status: 'dnf', position: null }, [true, false]),
    rider(6, { status: 'dns', position: null }, [false, false]),
  ]);

  it('counts entered, started, DNF, finished and placed riders', () => {
    expect(classCounts(final)).toEqual({
      entered: 6,
      started: 5,
      dnf: 1,
      finished: 4,
      stillRiding: 0,
      placed: 2,
      noAward: 1,
      nonCompetitive: 1,
    });
  });

  it('says why finished riders were not placed', () => {
    expect(classCountsWords(final)).toBe(
      '6 entered · 5 started · 1 did not finish · 4 finished · 2 placed (1 No award, 1 non-competitive)',
    );
  });

  it('adds the riders still out to provisional results, and leaves out riders with no card yet', () => {
    const provisional = cls([
      rider(1),
      rider(2, {}, [true, false]),
      rider(3, { position: null, rank_in_competition_status: null }, [false, false]),
    ]);
    expect(classCountsWords(provisional)).toBe(
      '3 entered · 2 started · 0 did not finish · 1 still riding · 1 finished · 1 placed',
    );
    // Rider 3 hasn't handed in a card, so isn't counted as started.
    expect(classCounts(provisional).started).toBe(2);
  });

  it("tells from a non-competitive rider's score counts whether their cards are all in", () => {
    const nonComp = (n: number, laps: [boolean, boolean]) =>
      withoutScores(rider(n, { competition_status: 'non_competitive', position: null }, laps));
    const provisional = cls([
      nonComp(1, [true, true]),
      nonComp(2, [true, false]),
      nonComp(3, [false, false]),
    ]);
    expect(classCounts(provisional)).toMatchObject({
      started: 2,
      stillRiding: 1,
      finished: 1,
      nonCompetitive: 1,
    });
  });

  it('expects no score for a section not scored for the class', () => {
    const c: ClassResults = {
      ...cls([withoutScores(rider(1, { competition_status: 'non_competitive', position: null }))]),
      days: [{ day: 1, sections: 6, laps: 2, skipped: [{ section: 6, from_lap: 1 }] }],
    };
    expect(classCounts(c)).toMatchObject({ stillRiding: 0, finished: 1 });
  });

  it('uses the results language, with each part keeping its number', () => {
    const t = (key: string, _english: string, v?: Record<string, unknown>) =>
      `${String(v?.count)} [${key}]`;
    const parts = classCountParts(cls([rider(1)]), t);
    expect(parts.map((p) => p.words)).toEqual([
      '1 [core.countEntered]',
      '1 [core.countStarted]',
      '0 [core.countDnf]',
      '1 [core.countFinished]',
      '1 [core.countPlaced]',
    ]);
    expect(parts.map((p) => p.count)).toEqual([1, 1, 0, 1, 1]);
  });
});
