import { describe, expect, it } from 'vitest';
import { checkTune, KEEP_MARGIN, tuneProfile, tuneReport, type TuneCard } from './tune.js';

// The regional and Tasmanian cards' values, punched all but one for a correction.
const reader = { values: [0, 1, 2, 3, 5], inverseCorrections: true };
const shipped = { mark: 0.55, confidence_gap: 0.2 };

/** A clear row: one hole at the score's cell, the others plainly open. */
function clear(score: number): number[] {
  return reader.values.map((v) => (v === score ? 0.95 : 0.04));
}

/** Made-up cards of clear rows, three sections each. */
const plain: TuneCard[] = [
  { darkness: [clear(0), clear(1), clear(5)], truth: [0, 1, 5] },
  { darkness: [clear(2), clear(3), clear(0)], truth: [2, 3, 0] },
];

/**
 * A row punched at 1 with three cells part-dark: a low mark counts those as holes too, so the
 * row reads as all-but-one punched, a 0: wrong.
 */
const shaded: TuneCard = {
  darkness: [[0.02, 0.95, 0.3, 0.3, 0.3], clear(2)],
  truth: [1, 2],
  byPerson: [true, false],
};

describe('checking a pair of thresholds on real cards (#286)', () => {
  it('counts rows read right, left to a person and read wrong', () => {
    const c = checkTune([...plain, shaded], reader, 0.55, 0.2, { range: 0 });
    expect(c).toMatchObject({ rows: 8, right: 7, toPerson: 1, wrong: 0 });
    const low = checkTune([...plain, shaded], reader, 0.2, 0.05, { range: 0 });
    expect(low.wrong).toBe(1);
  });

  it('counts the rows a person decided apart, as they are what test the reader', () => {
    const c = checkTune([shaded], reader, 0.7, 0.2, { range: 0 });
    expect(c).toMatchObject({ rows: 2, personRows: 1, personRight: 1, personWrong: 0 });
    const low = checkTune([shaded], reader, 0.2, 0.05, { range: 0 });
    expect(low).toMatchObject({ personRows: 1, personRight: 0, personWrong: 1 });
  });

  it('counts a score read where a person must decide as wrong (truth file, #515)', () => {
    // Two holes in the row: the truth file says "M", so only sending it to a person is right.
    const twoHoles: TuneCard = { darkness: [[0.95, 0.04, 0.95, 0.04, 0.04]], truth: [null] };
    expect(checkTune([twoHoles], reader, 0.55, 0.2, { range: 0 })).toMatchObject({
      rows: 1,
      toPerson: 1,
      wrong: 0,
    });
    // A row the reader reads as a score, where the truth file says a person must decide.
    const read: TuneCard = { darkness: [clear(2)], truth: [null] };
    expect(checkTune([read], reader, 0.55, 0.2, { range: 0 })).toMatchObject({ wrong: 1 });
  });

  it('only reads the sections the rider rode', () => {
    const c = checkTune(
      [{ darkness: [clear(1), clear(2), clear(3)], truth: [1, 2] }],
      reader,
      0.55,
      0.2,
    );
    expect(c.rows).toBe(2);
  });
});

describe('choosing thresholds (#286)', () => {
  it('keeps the thresholds as shipped when they read as well with room to spare', () => {
    const r = tuneProfile(plain, reader, shipped);
    expect(r.kept).toBe(true);
    expect(r.chosen).toMatchObject({ mark: 0.55, gap: 0.2, wrong: 0 });
    expect(r.markMargin).toBeGreaterThanOrEqual(KEEP_MARGIN);
    expect(r.current.right).toBe(r.bestRight);
  });

  it('never chooses a pair that reads a row wrong', () => {
    const r = tuneProfile([...plain, shaded], reader, shipped, { range: 0 });
    expect(r.chosen?.wrong).toBe(0);
    // As shipped the shaded row goes to a person; a higher mark reads it right, so wins.
    expect(r.current).toMatchObject({ toPerson: 1, wrong: 0 });
    expect(r.kept).toBe(false);
    expect(r.chosen?.right).toBe(r.current.right + 1);
    expect(r.chosen?.mark).toBeGreaterThan(0.55);
  });

  it('moves away from shipped thresholds that read a row wrong', () => {
    const r = tuneProfile(
      [...plain, shaded],
      reader,
      { mark: 0.2, confidence_gap: 0.05 },
      {
        range: 0,
      },
    );
    expect(r.current.wrong).toBe(1);
    expect(r.kept).toBe(false);
    expect(r.chosen).not.toBeNull();
    expect(r.chosen?.wrong).toBe(0);
    expect(r.chosen?.right).toBeGreaterThanOrEqual(r.bestRight - 1);
  });
});

describe('the tuning report (#286)', () => {
  it('gives counts and thresholds, and what was left out', () => {
    const r = tuneProfile(plain, reader, shipped);
    const md = tuneReport([{ profile: 'tas-15', result: r }], {
      date: '2026-12-07',
      events: 2,
      photos: 3,
      skipped: { 'photo not found': 1, never: 0 },
    });
    expect(md).toContain('# Card profile tuning from real cards (2026-12-07)');
    expect(md).toContain('3 card photos from 2 events');
    expect(md).toContain('## tas-15');
    expect(md).toContain('2 cards, 6 rows; 0 of the rows were decided by a person');
    expect(md).toContain('| As shipped | 0.55 | 0.20 | 100.0% | 0.0% | 0 |');
    expect(md).toContain('Kept as shipped');
    expect(md).toContain('- photo not found: 1');
    expect(md).not.toContain('never');
  });
});
