import { describe, expect, it } from 'vitest';
import { decideCard, decideRow, REGIONAL_16 } from './reader.js';
import { adaptiveLimits, cardThreshold, middleOfGap, rowThreshold } from './thresholds.js';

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
    expect(decideRow(1, faint, { ...profile, adaptive: null }).value).toBeNull();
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
