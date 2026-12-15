import { describe, expect, it } from 'vitest';
import { blankReferenceFor } from './blank-reference.js';
import {
  readCard,
  REGIONAL_16,
  readerProfile,
  type ReaderProfile,
  type RowReading,
} from './reader.js';
import { rowHoles, settledByHoles, withHolesChecked } from './row-holes.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';
import { cardProfile } from '@tscore/core';

// Synthetic cards only (invented scores, drawn in code). On a real VIC 16 card at the desk a clean
// hole a little to the left of the printed 0 was read as no mark at all, and the desk offered to
// score the section as missed.

const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 2, 0, 2];
/** A real VIC 16 hole is about 0.28 column widths across its radius. */
const REAL_HOLE = 0.28;

function read(card: SyntheticCard, profile: ReaderProfile = REGIONAL_16) {
  const r = readCard(syntheticCard(card, profile), profile, blankReferenceFor(profile));
  if (!r.ok) throw new Error(`no card: ${r.reason}`);
  return r.card.rows;
}

describe('a hole anywhere in the row', () => {
  it('is never read as no mark when it sits beside its number', () => {
    // A real card's bold 0, a ring of print as wide as the cell. A hole to one side of it leaves
    // some of that print showing as paper, which counts against the hole.
    const drawn = blankReferenceFor(REGIONAL_16);
    const bold = {
      ...drawn,
      levels: drawn.levels.map((level, i) => {
        const p = drawn.points[i % drawn.points.length];
        return p && Math.hypot(p.du, p.dv) > 0.07 ? 0.05 : level;
      }),
    };
    const picture = syntheticCard({
      punches: scores.map((s) => [s]),
      holeRadius: REAL_HOLE,
      holeOffsetOf: (section) => (section === 12 ? { du: 0, dv: -0.26 } : undefined),
    });
    const r = readCard(picture, REGIONAL_16, bold);
    if (!r.ok) throw new Error(r.reason);
    // Its cell hardly changed, so on its own it would be no mark, and offered as missed.
    expect(Math.max(...(r.card.rows[11]?.darkness ?? []))).toBeLessThan(0.2);
    // The hole itself is whole, and plainly the 0's: that's its score (#445).
    expect(r.card.rows[11]).toMatchObject({ value: 0, threshold: { source: 'hole' } });
    expect(r.card.rows[11]?.flag).toBeUndefined();
  });

  it('leaves a section with no hole as no mark, and clear rows as read', () => {
    const rows = read({
      punches: scores.map((s, i) => (i === 4 ? [] : [s])),
      holeRadius: REAL_HOLE,
    });
    expect(rows[4]?.flag).toBe('NO_PUNCH');
    expect(rows.map((r) => r.value)).toEqual(scores.map((s, i) => (i === 4 ? null : s)));
  });

  it('is not looked for on pen-marked cards', () => {
    const pen = cardProfile('cbr-v1');
    if (!pen) throw new Error('no pen-marked card type');
    const profile = readerProfile(pen);
    const black = () => 0;
    const found = rowHoles(black, profile, profile.pitch, { paper: 240, mat: 5 }, 0.2);
    expect(found.every((row) => row.length === 0)).toBe(true);
  });
});

describe('withHolesChecked', () => {
  const offsets = REGIONAL_16.cellOffsets;
  const row = (over: Partial<RowReading>): RowReading => ({
    section: 1,
    darkness: [0, 0, 0, 0, 0],
    punched: [false, false, false, false, false],
    value: null,
    inverse: false,
    margin: 1,
    ...over,
  });
  const at = (cell: number) => ({ across: offsets[cell] ?? 0 });
  const one = row({ value: 1, punched: [false, true, false, false, false] });

  it('sends an empty row with a hole in it to a person as unclear', () => {
    const [r] = withHolesChecked([row({ flag: 'NO_PUNCH' })], [[at(0)]], offsets);
    expect(r).toMatchObject({ value: null, flag: 'LOW_CONF' });
  });

  it('sends a row with a second hole the reading lost to a person, never keeping the score', () => {
    const [r] = withHolesChecked([one], [[at(0), at(1)]], offsets);
    expect(r).toMatchObject({ value: null, flag: 'LOW_CONF' });
  });

  it('does the same for a probable score', () => {
    const probable = row({ ...one, flag: 'PROBABLE', edge: 'left' });
    const [r] = withHolesChecked([probable], [[at(3)]], offsets);
    expect(r).toMatchObject({ value: null, flag: 'LOW_CONF' });
    expect(r?.edge).toBeUndefined();
  });

  it('leaves a row alone when its only hole is the score read, or none was found', () => {
    expect(withHolesChecked([one], [[at(1)]], offsets)).toEqual([one]);
    expect(withHolesChecked([one], [[]], offsets)).toEqual([one]);
  });

  it('keeps the reason of a row already sent to a person', () => {
    const multi = row({ flag: 'MULTI_PUNCH' });
    expect(withHolesChecked([multi], [[at(0)]], offsets)).toEqual([multi]);
  });
});

describe('settledByHoles (#445)', () => {
  const offsets = REGIONAL_16.cellOffsets;
  const between = ((offsets[0] ?? 0) + (offsets[1] ?? 0)) / 2;
  const unsure: RowReading = {
    section: 1,
    darkness: [0.3, 0, 0, 0, 0],
    punched: [false, false, false, false, false],
    value: null,
    inverse: false,
    flag: 'LOW_CONF',
    margin: 0.2,
    threshold: { source: 'row', value: 0.4 },
  };
  const hole = (cell: number, area = 0.28) => ({ across: offsets[cell] ?? 0, area });
  /** The row as settled, on a card with five more rows of ordinary holes. */
  const settle = (row: RowReading, holes: Parameters<typeof settledByHoles>[1][number]) => {
    const others = [1, 2, 3, 4, 0].map((c) => [hole(c)]);
    const rows = [row, ...others.map(() => ({ ...unsure, flag: 'NO_PUNCH' as const }))];
    return settledByHoles(rows, [holes, ...others], REGIONAL_16)[0];
  };

  it('scores one whole hole plainly at one number', () => {
    const r = settle(unsure, [hole(3)]);
    expect(r).toMatchObject({ value: REGIONAL_16.values[3], threshold: { source: 'hole' } });
    expect(r?.flag).toBeUndefined();
  });

  it('scores a probable row the same way', () => {
    const r = settle({ ...unsure, flag: 'PROBABLE', value: 0 }, [hole(0)]);
    expect(r).toMatchObject({ value: REGIONAL_16.values[0] });
    expect(r?.flag).toBeUndefined();
  });

  it.each([
    ['no hole', [], unsure],
    ['two holes', [hole(0), hole(3)], unsure],
    ['a hole and part of another', [hole(0), { ...hole(3, 0.1), partial: true }], unsure],
    ['only part of a hole', [{ ...hole(0, 0.1), partial: true }], unsure],
    ['a torn, smaller hole', [hole(0, 0.18)], unsure],
    ['two holes run together', [hole(0, 0.5)], unsure],
    ['a hole between two numbers', [{ across: between, area: 0.28 }], unsure],
    [
      'another number read as punched',
      [hole(0)],
      { ...unsure, punched: [false, true, false, false, false] },
    ],
    ['several marks', [hole(0)], { ...unsure, flag: 'MULTI_PUNCH' }],
    ['a damaged edge', [hole(0)], { ...unsure, flag: 'EDGE_DAMAGED' }],
    [
      'a half-moon over the edge',
      [hole(0)],
      { ...unsure, value: 0, flag: 'PROBABLE', edge: 'left' },
    ],
  ] as [string, Parameters<typeof settle>[1], RowReading][])(
    'leaves the row to a person: %s',
    (_why, holes, row) => {
      expect(settle(row, holes)).toEqual(row);
    },
  );

  it('settles nothing on a card with too few holes to know their size', () => {
    expect(settledByHoles([unsure], [[hole(0)]], REGIONAL_16)).toEqual([unsure]);
  });
});
