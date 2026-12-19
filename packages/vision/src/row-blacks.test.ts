import { describe, expect, it } from 'vitest';
import { blankReferenceFrom } from './blank-reference.js';
import { readByRowBlack, readCells, REGIONAL_16, rowBlacks } from './reader.js';

// A card drawn in code: bold print, and glare that turns the middle of its column grey.

const { rows, pitch, values, cellOffsets } = REGIONAL_16;
const PAPER = 190;
const MAT = 2;
const scores = [0, 2, 1, 3, 5, 0, 1, 2, 3, 5, 0, 2, 1, 3, 5, 0];

/** The row (0 at the top) and the place in it of a point up the card. */
const rowOf = (u: number) => Math.min(rows - 1, Math.max(0, Math.floor(rows - u / pitch)));
/** The level glare lifts black to at a row: grey in the middle, fading to none at the ends. */
const inkAt = (row: number, glare = 60) =>
  3 + (glare - 3) * Math.min(1, Math.max(0, 1.5 - Math.abs(row - 8) / 5));
const bold = (dv: number) => Math.abs(dv) < 0.08;

/** The blank card's picture, whose print is paler than real ink. */
const blank = blankReferenceFrom(REGIONAL_16, (_u, v) =>
  cellOffsets.some((c) => bold(v - c)) ? 0.15 : 1,
);

/**
 * The card's brightness, with a hole at each row's value, moved `shift` across from it. `pale`
 * print is lighter than the column (0 to 1), and `glare` is the level the column is lifted to.
 */
function card(punches: readonly (number | null)[], { shift = 0, pale = 0, glare = 60 } = {}) {
  return (u: number, v: number): number => {
    const row = rowOf(u);
    const ink = inkAt(row, glare);
    if (Math.abs(v) <= 0.5) return ink;
    const dv = cellOffsets.map((c) => v - c);
    const du = u - (rows - row - 0.5) * pitch;
    const hole = punches[row];
    if (hole !== null && hole !== undefined) {
      const at = dv[values.indexOf(hole as (typeof values)[number])] ?? 9;
      if (Math.hypot(at - shift, du) < 0.24) return MAT;
    }
    return dv.some(bold) ? ink + pale * (PAPER - ink) : PAPER;
  };
}

const read = (punches: readonly (number | null)[]) =>
  readByRowBlack(card(punches), REGIONAL_16, blank, pitch, PAPER, 60);

describe("each row's black, with glare over the middle of the column", () => {
  it('follows the column where it is darker, and is never lighter than the card', () => {
    const blacks = rowBlacks(card(scores), rows, pitch, 40);
    expect(blacks[0]).toBeLessThan(10);
    expect(blacks[8]).toBe(40);
    expect(blacks[rows - 1]).toBeLessThan(15);
  });

  it('keeps bold print out of the glare from reading as part-punched', () => {
    const at = card(scores);
    const oneBlack = readCells(at, REGIONAL_16, blank, pitch, PAPER, 60);
    const open = (rowsRead: typeof oneBlack, k: number) =>
      Math.max(...(rowsRead[k]?.darkness.filter((_, c) => values[c] !== scores[k]) ?? []));
    const byRow = read(scores);
    for (const k of [0, 1, rows - 1]) expect(open(byRow, k)).toBeLessThan(open(oneBlack, k));
    expect(byRow.map((r) => r.value)).toEqual(scores);
    expect(byRow.every((r) => !r.flag)).toBe(true);
  });

  it('still flags a missed section, in the glare and out of it', () => {
    const missed = scores.map((s, k) => (k === 0 || k === 8 ? null : s));
    const got = read(missed);
    for (const k of [0, 8]) expect(got[k]).toMatchObject({ value: null, flag: 'NO_PUNCH' });
    expect(got.filter((_, k) => k !== 0 && k !== 8).every((r) => r.value !== null)).toBe(true);
  });

  // A hole over the 1 that covers part of the 0: for a person, never a 1 taken without asking.
  it.each([
    { seen: 'two punches', row: 3, glare: 80, flag: 'MULTI_PUNCH' },
    { seen: 'a hole and half of one', row: 0, glare: 60, flag: 'LOW_CONF' },
  ])('keeps a hole that clips the next number in doubt ($seen)', ({ row, glare, flag }) => {
    const shift = 0.64 * ((cellOffsets[1] ?? 0) - (cellOffsets[0] ?? 0));
    const at = card(
      scores.map(() => 0),
      { shift, pale: 0.3, glare },
    );
    // Against its own black alone, the row was taken as a score.
    const blacks = rowBlacks(at, rows, pitch, glare);
    const byRow = readCells(at, REGIONAL_16, blank, pitch, PAPER, blacks);
    expect(byRow[row]?.flag).toBeUndefined();

    const got = readByRowBlack(at, REGIONAL_16, blank, pitch, PAPER, glare);
    expect(got[row]).toMatchObject({ value: null, flag });
  });
});
