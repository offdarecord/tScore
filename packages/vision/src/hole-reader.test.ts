import { cardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { blankReferenceFor } from './blank-reference.js';
import { readCardFromCorners, syntheticCorners } from './corners.js';
import { punchedNumbers, readByHoles, type CardHoles, type Patch } from './hole-reader.js';
import { readCard, readerProfile, REGIONAL_16, type RowReading } from './reader.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';

// Drawn cards and invented scores only (#445, ADR 0019).

const HOLES = { ...REGIONAL_16, holesFirst: true };
const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 2, 0, 2];
/** A real VIC 16 hole is about 0.28 column widths across its radius. */
const REAL_HOLE = 0.28;

function read(card: Partial<SyntheticCard>, profile = HOLES) {
  const drawn = { punches: scores.map((s) => [s]), holeRadius: REAL_HOLE, ...card };
  const r = readCard(syntheticCard(drawn, profile), profile, blankReferenceFor(profile));
  if (!r.ok) throw new Error(`no card: ${r.reason}`);
  return r.card.rows;
}

const values = (rows: readonly RowReading[]) => rows.map((r) => (r.flag ? r.flag : r.value));

describe('the hole-first reader on a drawn card', () => {
  it('reads every score, and a correction as the number left', () => {
    expect(values(read({}))).toEqual(scores);
    const corrected = scores.map((s) => REGIONAL_16.values.filter((v) => v !== s));
    const rows = read({ punches: corrected });
    expect(values(rows)).toEqual(scores);
    expect(rows.every((r) => r.inverse)).toBe(true);
  }, 30_000);

  it('reads holes punched beside their numbers with no settings for it', () => {
    const plain = { ...HOLES, besideColumn: 0 };
    const beside = (section: number) => ({
      du: 0.04,
      dv: (scores[section - 1] ?? 0) < 2 ? 0.13 : -0.13,
    });
    expect(values(read({ holeOffsetOf: beside }, plain))).toEqual(scores);
  }, 30_000);

  it('sends two holes, and a missed section, to a person', () => {
    const punches = scores.map((s, i) => (i === 2 ? [2, 3] : i === 7 ? [] : [s]));
    const rows = values(read({ punches }));
    expect(rows[2]).toBe('MULTI_PUNCH');
    expect(rows[7]).toBe('NO_PUNCH');
    expect(rows.filter((_, i) => i !== 2 && i !== 7)).toEqual(
      scores.filter((_, i) => i !== 2 && i !== 7),
    );
  }, 30_000);

  it('never scores a row with a torn second hole', () => {
    const rows = read({ punches: [[3], ...scores.slice(1).map((s) => [s])], torn: [[0]] });
    expect(rows[0]?.flag).toBeDefined();
  }, 30_000);

  it('reads a gate card as the sum of its holes', () => {
    const gates = { ...HOLES, sumMarks: true, inverseCorrections: false };
    const punches = scores.map((_, i) => (i % 2 ? [1, 3, 5] : [2, 3]));
    expect(values(read({ punches }, gates))).toEqual(scores.map((_, i) => (i % 2 ? 9 : 5)));
  }, 30_000);

  it('reads a card placed by its corners too', () => {
    const profile = cardProfile('regional-16');
    if (!profile) throw new Error('no card type');
    const reader = { ...readerProfile(profile), holesFirst: true };
    const drawn = { punches: scores.map((s) => [s]), holeRadius: REAL_HOLE };
    const r = readCardFromCorners(
      syntheticCard(drawn, reader),
      syntheticCorners(profile),
      profile,
      reader,
    );
    if (!r.ok) throw new Error(r.reason);
    expect(values(r.card.rows)).toEqual(scores);
  }, 30_000);

  it('leaves pen-marked cards as they were read', () => {
    const pen = cardProfile('cbr-v1');
    if (!pen) throw new Error('no card type');
    const profile = readerProfile(pen);
    const card = {
      punches: Array.from({ length: profile.rows }, (_, i) => [profile.values[i % 5] ?? 0]),
      marking: 'ink' as const,
      printedRings: false,
      header: 0,
    };
    const picture = syntheticCard(card, profile);
    const reference = blankReferenceFor(profile);
    const now = readCard(picture, profile, reference);
    expect(now.ok).toBe(true);
    expect(readCard(picture, { ...profile, holesFirst: true }, reference)).toEqual(now);
  }, 30_000);
});

const USUAL = 0.25;
const patch = (across: number, size = 1): Patch => {
  const area = size * USUAL;
  const half = Math.sqrt(area / Math.PI);
  return { across, left: across - half, right: across + half, area };
};
const shut = { left: -Infinity, right: Infinity };
const offsets = REGIONAL_16.cellOffsets;
const at = (cell: number) => offsets[cell] ?? 0;
const blank = [0, 0, 0, 0, 0];

describe('which numbers the holes are at', () => {
  const numbers = (patches: Patch[], open: { left: number; right: number } = shut, dark = blank) =>
    punchedNumbers({ patches, open }, USUAL, offsets, dark)?.map(Number);

  it('gives each hole to the nearest number, and splits holes run together', () => {
    expect(numbers([patch(at(3) + 0.1)])).toEqual([0, 0, 0, 1, 0]);
    const both: Patch = {
      across: (at(3) + at(4)) / 2,
      left: at(3) - 0.28,
      right: at(4) + 0.28,
      area: 2 * USUAL,
    };
    expect(numbers([both])).toEqual([0, 0, 0, 1, 1]);
  });

  it('won’t choose for a hole between two numbers, or part of a hole', () => {
    expect(numbers([patch((at(3) + at(4)) / 2)])).toBeUndefined();
    expect(numbers([patch(at(3), 0.4)])).toBeUndefined();
  });

  it('counts a hole that broke through the card’s edge, once', () => {
    const open = { left: at(0) - 0.05, right: Infinity };
    const rest: Patch = { across: at(0) + 0.1, left: at(0) - 0.05, right: at(0) + 0.27, area: 0.1 };
    expect(numbers([rest], open, [0.9, 0, 0, 0, 0])).toEqual([1, 0, 0, 0, 0]);
    // The card's edge open that far, but the number still there: a person looks.
    expect(numbers([rest], open)).toBeUndefined();
  });
});

describe('the holes checked against the cells', () => {
  const row = (over: Partial<RowReading>): RowReading => ({
    section: 1,
    darkness: blank,
    punched: blank.map(() => false),
    value: null,
    inverse: false,
    margin: 0.1,
    ...over,
  });
  const decide = (r: RowReading, patches: Patch[]) => {
    const holes: CardHoles = { rows: [{ patches, open: shut }], usual: USUAL };
    return readByHoles([r], holes, REGIONAL_16)[0];
  };
  const clear3 = row({
    value: 3,
    darkness: [0, 0, 0, 1, 0],
    punched: [false, false, false, true, false],
  });

  it('scores a row the cells weren’t sure of from its one hole', () => {
    const unsure = row({ flag: 'LOW_CONF', darkness: [0, 0, 0, 0.4, 0] });
    expect(decide(unsure, [patch(at(3))])).toMatchObject({ value: 3 });
    expect(decide(unsure, [patch(at(3))])?.flag).toBeUndefined();
  });

  it('sends a row the two read differently to a person', () => {
    expect(decide(clear3, [patch(at(1))])).toMatchObject({ value: null, flag: 'LOW_CONF' });
  });

  it('keeps the cells’ score when the holes make no sense on their own', () => {
    expect(decide(clear3, [patch(at(3), 0.4)])).toEqual(clear3);
    expect(decide(clear3, [])).toEqual(clear3);
  });

  it('sends a row with part of a second hole to a person', () => {
    const second = patch(at(0), 0.2);
    expect(decide(clear3, [patch(at(3)), second])).toMatchObject({ value: null, flag: 'LOW_CONF' });
  });

  it('never calls a section missed when anything in it is dark', () => {
    const missed = row({ flag: 'NO_PUNCH' });
    expect(decide(missed, [])?.flag).toBe('NO_PUNCH');
    expect(decide(missed, [patch(at(2), 0.15)])?.flag).toBe('LOW_CONF');
  });

  it('leaves a damaged edge and a half-moon as they were read', () => {
    for (const r of [
      row({ flag: 'EDGE_DAMAGED' }),
      row({ flag: 'PROBABLE', value: 0, edge: 'left' }),
    ]) {
      expect(decide(r, [patch(at(3))])).toEqual(r);
    }
  });
});
