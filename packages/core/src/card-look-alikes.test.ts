import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { looksAlike, lookAlikesOf, lookAlikeSets } from './card-look-alikes.js';
import { CARD_PROFILES, cardProfile, type CardProfile } from './card-profiles.js';

const VIC = cardProfile('regional-16') as CardProfile;
const NZ = cardProfile('nz-south-15') as CardProfile;

/** A card type like this one, with its boxes moved (in its section column's widths). */
const moved = (
  from: CardProfile,
  id: string,
  by: (across: number) => number,
  more: Partial<CardProfile> = {},
): CardProfile => ({
  ...from,
  id,
  columns: from.columns.map((c) => ({ ...c, across: by(c.across) })),
  ...more,
});
const rightOut = (d: number) => (x: number) => (x > 0 ? x + d : x);

describe('card types the camera could take for each other (#658)', () => {
  it('finds none among the built-in card types', () => {
    expect(lookAlikeSets(CARD_PROFILES)).toEqual([]);
  });

  it('finds a card with its boxes one step further out', () => {
    expect(looksAlike(VIC, moved(VIC, 'x', rightOut(0.52)))).toBe(true);
    expect(looksAlike(moved(VIC, 'x', rightOut(0.52)), VIC)).toBe(true);
  });

  it('finds a card with the same boxes standing for other scores', () => {
    const columns = VIC.columns.map((c, i) => ({
      ...c,
      score: VIC.columns[VIC.columns.length - 1 - i]?.score ?? 0,
    }));
    expect(looksAlike(VIC, { ...VIC, id: 'x', columns })).toBe(true);
  });

  it('leaves the same card alone: read as either, its scores are the same', () => {
    expect(looksAlike(VIC, { ...VIC, id: 'copy' })).toBe(false);
    expect(looksAlike(VIC, moved(VIC, 'measured-again', rightOut(0.05)))).toBe(false);
    expect(looksAlike(VIC, VIC)).toBe(false);
  });

  it('leaves alone a card the reader tells apart: other rows, or another row height', () => {
    const grid = { ...VIC.grid, row_pitch: VIC.grid.row_pitch * 1.2 };
    expect(looksAlike(VIC, moved(VIC, 'x', rightOut(0.52), { rows: 15 }))).toBe(false);
    expect(looksAlike(VIC, moved(VIC, 'x', rightOut(0.52), { grid }))).toBe(false);
  });

  it('compares cards with no black column by where things sit on the card', () => {
    expect(looksAlike(NZ, { ...NZ, id: 'copy' })).toBe(false);
    expect(looksAlike(NZ, moved(NZ, 'x', rightOut(0.78)))).toBe(true);
    const on_card = NZ.grid.on_card as NonNullable<CardProfile['grid']['on_card']>;
    // The same boxes, half a row lower: a hole could be read as the next section's.
    const lower = { ...NZ.grid, on_card: { ...on_card, origin_y_mm: on_card.origin_y_mm - 2.5 } };
    expect(looksAlike(NZ, { ...NZ, id: 'x', grid: lower })).toBe(true);
    expect(looksAlike(NZ, { ...NZ, id: 'x', card: { width_mm: 60, height_mm: 136 } })).toBe(false);
  });

  it('puts look-alikes together, in the order given', () => {
    const x = moved(VIC, 'x', rightOut(0.52));
    expect(lookAlikeSets([NZ, x, VIC]).map((s) => s.map((p) => p.id))).toEqual([
      ['x', 'regional-16'],
    ]);
    expect(lookAlikesOf(NZ, [x, VIC])).toEqual([]);
  });

  it('is the same whichever card is named first', async () => {
    await fc.assert(
      fc.property(
        fc.double({ min: -1, max: 1, noNaN: true }),
        fc.double({ min: 0.8, max: 1.25, noNaN: true }),
        (d, s) => {
          const grid = { ...VIC.grid, row_pitch: VIC.grid.row_pitch * s };
          const x = moved(VIC, 'x', rightOut(d), { grid });
          return looksAlike(VIC, x) === looksAlike(x, VIC);
        },
      ),
    );
  });
});
