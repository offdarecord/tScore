import { describe, expect, it } from 'vitest';
import { decideCard, decideRow, probableCell, REGIONAL_16 } from './reader.js';
import {
  adaptiveLimits,
  cardThreshold,
  middleOfFirstGap,
  middleOfGap,
  rowThreshold,
} from './thresholds.js';

// The regional card: values 0 1 2 3 5, mark 0.55, inverse corrections.
const profile = REGIONAL_16;
const limits = adaptiveLimits(0.55);

/** A card of rows, each row's cells as given; other rows one clear hole (a 1). */
function card(rows: number[][]): number[][] {
  const plain = [0.04, 0.93, 0.05, 0.03, 0.06];
  return Array.from({ length: 16 }, (_, k) => rows[k] ?? plain);
}

const read = (rows: number[][]) => decideCard(card(rows), profile);

describe('a threshold for each row (#285)', () => {
  it('has defaults that scale with the mark', () => {
    expect(limits).toEqual({ minJump: 0.275, range: 0.183, floor: 0.275, ceiling: 0.82 });
    expect(adaptiveLimits(0.25)).toMatchObject({ minJump: 0.125, floor: 0.125 });
    expect(adaptiveLimits(0.55, { range: 0, min_jump: 0.4 })).toMatchObject({
      range: 0,
      minJump: 0.4,
    });
  });

  it('sets the threshold in the middle of the biggest gap, if clear enough', () => {
    expect(middleOfGap([0.1, 0.9, 0.05, 0.12, 0.08], 0.275)).toBeCloseTo(0.51);
    expect(middleOfGap([0.1, 0.2, 0.05, 0.12, 0.08], 0.275)).toBeNull();
  });

  it('reads one hole with the row threshold', () => {
    const [row] = read([[0.05, 0.04, 0.9, 0.06, 0.03]]);
    expect(row?.value).toBe(2);
    expect(row?.threshold?.source).toBe('row');
    expect(row?.threshold?.value).toBeCloseTo(0.48);
  });

  it('reads four holes as an inverse correction', () => {
    const [row] = read([[0.9, 0.92, 0.88, 0.05, 0.91]]);
    expect(row).toMatchObject({ value: 3, inverse: true });
    expect(row?.threshold?.source).toBe('row');
  });

  it('uses the card-wide threshold for a row with no holes, or every cell punched', () => {
    const [none, all] = read([
      [0.05, 0.04, 0.03, 0.06, 0.02],
      [0.9, 0.92, 0.88, 0.93, 0.91],
    ]);
    expect(none?.threshold?.source).toBe('card');
    expect(none?.flag).toBe('NO_PUNCH');
    expect(all?.threshold?.source).toBe('card');
    expect(all?.value).toBeNull();
  });

  it('falls back to the fixed mark on a card with no clear gap anywhere', () => {
    const blank = Array.from({ length: 16 }, () => [0.05, 0.04, 0.03, 0.06, 0.02]);
    const rows = decideCard(blank, profile);
    expect(rows.every((r) => r.threshold?.source === 'fixed' && r.threshold.value === 0.55)).toBe(
      true,
    );
  });

  it('reads a row whose values are all shifted down, which the fixed mark misses', () => {
    const faint = [0.02, 0.01, 0.52, 0.03, 0.02];
    // With the fixed mark it isn't read clearly: at best probable, for a person (#315).
    expect(decideRow(1, faint, { ...profile, adaptive: null })).toMatchObject({
      flag: 'PROBABLE',
    });
    const [row] = read([faint]);
    expect(row?.value).toBe(2);
  });

  it('reads a row whose values are all shifted up', () => {
    const [row] = read([[0.3, 0.29, 0.98, 0.31, 0.3]]);
    // Paper this changed is still doubtful: it goes to a person rather than being guessed.
    expect(row?.value === 2 || row?.flag === 'LOW_CONF').toBe(true);
    expect(row?.punched).toEqual([false, false, true, false, false]);
  });

  it('sends a row with a small gap to a person', () => {
    const [row] = read([[0.05, 0.04, 0.5, 0.36, 0.03]]);
    // No score is guessed: a person decides it.
    expect(row?.value).toBeNull();
    expect(row?.flag).toBeDefined();
  });

  it("doesn't let a faint mark on a blank row read as a hole", () => {
    // A smudge, with nothing punched: the gap is clear, but the threshold can't drop that far.
    const [row] = read([[0.02, 0.03, 0.3, 0.02, 0.01]]);
    expect(row?.value).toBeNull();
  });

  it('keeps the row threshold near the card threshold and the mark', () => {
    const cardWide = cardThreshold(card([]), 0.55, limits);
    expect(cardWide.source).toBe('card');
    const row = rowThreshold([0.01, 0.02, 0.2, 0.01, 0.02], 0.55, limits, cardWide);
    expect(row.value).toBeGreaterThanOrEqual(0.55 - limits.range - 1e-9);
  });
});

describe('holes punched off-centre (#315)', () => {
  // The real card of 7 Dec: section 1 and 6 punched off-centre, section 7 centred, on a card
  // whose other rows are centred holes. Cells 0, 1, 2, 3, 5; 1.0 = fully punched.
  const S1 = [0.07, 0.53, 0, 0.13, 0];
  const S6 = [0.12, 0, 0, 0.03, 0.55];
  const S7 = [0.17, 0, 0, 0.03, 0.93];

  it('sets the card threshold from the first clear gap above blank, not the biggest', () => {
    expect(middleOfFirstGap([0.02, 0.05, 0.17, 0.53, 0.55, 0.93, 1], 0.275)).toBeCloseTo(0.35);
    expect(middleOfFirstGap([0.02, 0.05, 0.17, 0.2], 0.275)).toBeNull();
    // The biggest gap is between the off-centre holes and the centred ones.
    const rows = card([S1, [0.02, 0.98, 0.03, 0.01, 0.02], [0.01, 0.02, 0.97, 0.01, 0.02]]);
    rows[5] = S6;
    rows[6] = S7;
    expect(cardThreshold(rows, 0.55, limits).value).toBeLessThan(0.5);
  });

  it('reads the card of 7 Dec: its off-centre holes are clear, or probable at worst', () => {
    const rows = card([S1]);
    rows[5] = S6;
    rows[6] = S7;
    const read7 = decideCard(rows, profile);
    for (const [i, value] of [
      [0, 1],
      [5, 5],
      [6, 5],
    ] as const) {
      const row = read7[i];
      expect(row?.value, `section ${i + 1}`).toBe(value);
      expect([undefined, 'PROBABLE'], `section ${i + 1}`).toContain(row?.flag);
    }
  });

  it('finds one clear winner, at least 3 times the next cell, the rest near blank', () => {
    expect(probableCell(S1, 0.55, limits)).toBe(1);
    expect(probableCell(S6, 0.55, limits)).toBe(4);
    expect(probableCell([0.02, 0.45, 0.03, 0.01, 0.02], 0.55, limits)).toBe(1);
  });

  it('never makes a probable reading of no mark, two marks, or a hole between two cells', () => {
    // No mark: nothing reaches 0.4.
    expect(probableCell([0.02, 0.3, 0.03, 0.01, 0.02], 0.55, limits)).toBeNull();
    // A hole between two cells: both about 0.3.
    expect(probableCell([0.02, 0.31, 0.29, 0.01, 0.02], 0.55, limits)).toBeNull();
    // Two marks.
    expect(probableCell([0.02, 0.9, 0.5, 0.01, 0.02], 0.55, limits)).toBeNull();
    // A winner under 3 times the next cell.
    expect(probableCell([0.02, 0.6, 0.25, 0.01, 0.02], 0.55, limits)).toBeNull();
    // And as read: unclear stays unclear.
    for (const cells of [
      [0.02, 0.03, 0.01, 0.02, 0.01],
      [0.02, 0.31, 0.29, 0.01, 0.02],
      [0.02, 0.9, 0.5, 0.01, 0.02],
    ]) {
      const row = decideRow(1, cells, { ...profile, adaptive: limits });
      expect(row.flag, cells.join()).not.toBe('PROBABLE');
      expect(row.value === null || row.flag === undefined, cells.join()).toBe(true);
    }
  });

  it('fills in the likely score of a probable row, never as clear', () => {
    const row = decideRow(
      1,
      [0.02, 0.5, 0.03, 0.01, 0.02],
      {
        ...profile,
        adaptive: limits,
      },
      { source: 'fixed', value: 0.55 },
    );
    expect(row).toMatchObject({ value: 1, flag: 'PROBABLE', inverse: false });
    expect(row.punched).toEqual([false, true, false, false, false]);
  });
});

describe('a row with no mark (decision 21)', () => {
  it('says "no mark" only when every cell looks blank', () => {
    const row = decideRow(1, [0.02, 0.05, 0.03, 0.1, 0.02], profile);
    expect(row).toMatchObject({ value: null, flag: 'NO_PUNCH' });
  });

  it('calls a faint mark, or a hole between two cells, unclear, so it is never offered as missed', () => {
    for (const cells of [
      [0.02, 0.03, 0.01, 0.35, 0.02],
      [0.02, 0.03, 0.01, 0.3, 0.3],
      [0.02, 0.03, 0.01, 0.5, 0.5],
    ]) {
      for (const p of [profile, { ...profile, adaptive: limits }]) {
        const row = decideRow(1, cells, p);
        expect(row, cells.join()).toMatchObject({ value: null, flag: 'LOW_CONF' });
      }
    }
  });
});

describe('a gate trial card (ADR 0018)', () => {
  const gates = { ...profile, sumMarks: true };

  it('reads a row with several clear holes as the sum of its gates', () => {
    // 1, 3 and 5 punched: 9. Every hole is clear, so it's read, not sent to a person.
    const row = decideRow(1, [0.04, 0.93, 0.05, 0.9, 0.92], gates);
    expect(row).toMatchObject({ value: 9, inverse: false });
    expect(row.flag).toBeUndefined();
    // On a normal card the same row is two-or-more holes: a person reads it.
    expect(decideRow(1, [0.04, 0.93, 0.05, 0.9, 0.92], profile)).toMatchObject({ value: null });
  });

  it('never reads all-but-one holes as a correction', () => {
    expect(decideRow(1, [0.03, 0.93, 0.92, 0.9, 0.91], gates)).toMatchObject({
      value: 11,
      inverse: false,
    });
  });

  it('sends a row with nothing marked to a person, as no punch', () => {
    expect(decideRow(1, [0.03, 0.04, 0.05, 0.03, 0.04], gates)).toMatchObject({
      value: null,
      flag: 'NO_PUNCH',
    });
  });

  it('sends a row with a doubtful hole among clear ones to a person, with no likely score', () => {
    // 1 and 5 clear, 3 half-punched: 6 or 9, for a person. One cell's value isn't offered.
    const row = decideRow(1, [0.04, 0.93, 0.05, 0.4, 0.92], gates);
    expect(row).toMatchObject({ value: null, flag: 'LOW_CONF' });
  });
});
