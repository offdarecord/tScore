import { describe, expect, it } from 'vitest';
import { besideShift, blankReferenceFor, drawnBlankReference } from './blank-reference.js';
import { readCard, REGIONAL_16, type CardReading, type ReaderProfile } from './reader.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';

// Synthetic cards only (invented scores, drawn in code). On real VIC 16 cards observers often
// punch a 1 or a 2 hard against the black column: most of the hole then falls outside the cell's
// own disc, and on a test card at the desk three such holes read as no punch at all (#VICFIX).

const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 2, 0, 2];
const values = (c: CardReading) => c.rows.map((r) => r.value);
/** A real VIC 16 hole is about 0.28 column widths across its radius. */
const REAL_HOLE = 0.28;
/** Each 1 and 2 moved this far towards the column: the hole's edge over the column's. */
const AGAINST = 0.32;

function read(card: SyntheticCard, profile: ReaderProfile = REGIONAL_16): CardReading {
  const r = readCard(syntheticCard(card, profile), profile, blankReferenceFor(profile));
  if (!r.ok) throw new Error(`no card: ${r.reason}`);
  return r.card;
}

const against = (section: number) => {
  const s = scores[section - 1];
  return s === 1 ? { du: 0, dv: AGAINST } : s === 2 ? { du: 0, dv: -AGAINST } : undefined;
};

describe('holes punched hard against the VIC column', () => {
  it('looks beside the column only from the cell nearest it on each side', () => {
    expect(REGIONAL_16.besideColumn).toBeGreaterThan(0);
    // Values 0 1 | column | 2 3 5: the 1 looks right, the 2 left, the rest don't move.
    expect(REGIONAL_16.values.map((_, c) => Math.sign(besideShift(REGIONAL_16, c)))).toEqual([
      0, 1, -1, 0, 0,
    ]);
    expect(besideShift({ ...REGIONAL_16, besideColumn: 0 }, 1)).toBe(0);
  });

  it('reads every 1 and 2 punched against the column', () => {
    const card = read({
      punches: scores.map((s) => [s]),
      holeRadius: REAL_HOLE,
      holeOffsetOf: (section) => against(section),
    });
    expect(values(card)).toEqual(scores);
    expect(card.rows.every((r) => !r.flag)).toBe(true);
  });

  it('would miss them without looking beside the column', () => {
    const plain: ReaderProfile = { ...REGIONAL_16, id: 'regional-16-plain', besideColumn: 0 };
    const card = read(
      {
        punches: scores.map((s) => [s]),
        holeRadius: REAL_HOLE,
        holeOffsetOf: (section) => against(section),
      },
      plain,
    );
    const missed = card.rows.filter((r, i) => r.value !== scores[i]);
    expect(missed.length).toBeGreaterThan(0);
  });

  it('never accepts a double punch with one hole against the column: a person decides', () => {
    // 0 and 1, the 1 against the column; 2 and 3, the 2 against the column.
    const punches = scores.map((_, i) => (i % 2 === 0 ? [0, 1] : [2, 3]));
    const card = read({
      punches,
      holeRadius: REAL_HOLE,
      holeOffsetOf: (_s, value) =>
        value === 1 ? { du: 0, dv: AGAINST } : value === 2 ? { du: 0, dv: -AGAINST } : undefined,
    });
    for (const row of card.rows) {
      expect(row.value === null || row.flag !== undefined).toBe(true);
    }
  });

  it('still reads holes in the middle of their cells as before', () => {
    const card = read({ punches: scores.map((s) => [s]), holeRadius: REAL_HOLE });
    expect(values(card)).toEqual(scores);
  });
});

describe('a blank picture with glare over some rows (even_print)', () => {
  it('reads every row of a crisp card against it without part-marks', () => {
    // The blank's print faint in rows 3 to 8, as the shipped picture's glare band leaves it.
    const faint = (section: number) => (section >= 3 && section <= 8 ? 0.4 : 1);
    const glared = drawnBlankReference(REGIONAL_16, { faint });
    const r = readCard(syntheticCard({ punches: scores.map((s) => [s]) }), REGIONAL_16, glared);
    if (!r.ok) throw new Error(r.reason);
    expect(values(r.card)).toEqual(scores);
    expect(r.card.rows.every((row) => !row.flag)).toBe(true);
  });

  it('is what makes the difference: read as printed, the glared rows show part-marks', () => {
    const faint = (section: number) => (section >= 3 && section <= 8 ? 0.4 : 1);
    // The most an unpunched cell in the glared rows reads, with the blank read each way.
    const residue = (profile: ReaderProfile) => {
      const glared = drawnBlankReference(profile, { faint });
      const r = readCard(
        syntheticCard({ punches: scores.map((s) => [s]) }, profile),
        profile,
        glared,
      );
      if (!r.ok) throw new Error(r.reason);
      return Math.max(
        ...r.card.rows.slice(2, 8).flatMap((row) => row.darkness.filter((_, c) => !row.punched[c])),
      );
    };
    const uneven: ReaderProfile = { ...REGIONAL_16, id: 'regional-16-uneven', evenPrint: false };
    expect(residue(uneven)).toBeGreaterThan(residue(REGIONAL_16) + 0.02);
  });
});
