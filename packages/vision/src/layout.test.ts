import { cardProfile, checkCardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import {
  COLUMN_MM,
  proposeScores,
  profileFromBlank,
  readBlankLayout,
  retakePhoto,
  type BlankLayout,
} from './layout.js';
import { readCard, readerProfile, REGIONAL_16, type ReaderProfile } from './reader.js';
import { leanFor, REGIONAL_EDGES, syntheticCard, type SyntheticCard } from './synthetic.js';
import { blankReferenceFromStraight } from './teach.js';

// A new card type from one photo of a blank card (#186). Drawn cards only, never photos.

const FIFTEEN: ReaderProfile = { ...REGIONAL_16, rows: 15 };
/** The VIC card's size, measured on a real blank one: the drawn card measures the same. */
const VIC_CARD = cardProfile('regional-16')!.card;

/** The edges of a card `height_mm` tall, of the regional design with `rows` rows. */
function tall(height_mm: number, rows: number) {
  const above = height_mm / COLUMN_MM - REGIONAL_EDGES.below - (rows + 1) * REGIONAL_16.pitch;
  return { ...REGIONAL_EDGES, above };
}

function layoutOf(card: SyntheticCard, profile: ReaderProfile = REGIONAL_16): BlankLayout {
  const r = readBlankLayout(syntheticCard(card, profile));
  if (!r.ok) throw new Error(`layout not read: ${r.problem}`);
  return r.layout;
}

/** Each column's place across the card, in (true) column widths from the column's centre. */
const across = (l: BlankLayout) => l.columns.map((c) => (c.x_mm - l.grid.origin_x_mm) / COLUMN_MM);

/** Within 0.06 column widths (about half a millimetre) of where the cells are drawn. */
function expectNear(found: readonly number[], drawn: readonly number[]) {
  expect(found).toHaveLength(drawn.length);
  found.forEach((v, i) => expect(Math.abs(v - (drawn[i] ?? 0))).toBeLessThan(0.06));
}

describe('a card type from one photo of a blank card', () => {
  it('reads the 16-row regional card: rows, size, cells and the regional scores', () => {
    const l = layoutOf({ punches: [] });
    expect(l.rows).toBe(16);
    expect(l.card).toEqual(VIC_CARD);
    expect(l.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
    expect(l.pattern).toBe(true);
    expectNear(across(l), REGIONAL_16.cellOffsets);
    expect(l.straight.width).toBeGreaterThan(0);
  });

  it('reads a 15-row card whose section numbers fill the column (#178)', () => {
    for (const placed of [{}, { angle: 9, columnWidth: 60, width: 1000, height: 1300 }]) {
      const l = layoutOf({ punches: [], digitWidth: 0.8, ...placed }, FIFTEEN);
      expect(l.rows).toBe(15);
      expect(l.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
      expectNear(across(l), FIFTEEN.cellOffsets);
    }
  }, 60_000);

  it('sets up a 15-row card with large numbers and a short header, photographed at an angle (#194)', () => {
    // As some clubs print them: two-digit section numbers right across the column, a header
    // row 0.7 of a row high, and a Total box below; the camera leans so the top row looks 7%,
    // 15% or 20% shorter than the bottom one.
    for (const change of [0.93, 0.85, 0.8]) {
      const design: SyntheticCard = {
        punches: [],
        digitWidth: 1,
        narrowSingles: true,
        header: 0.7,
        footerLine: 1.5,
        lean: leanFor(change, 15),
      };
      for (const placed of [
        {},
        { angle: 6, columnWidth: 50, width: 900, height: 1200 },
        { noise: 12, seed: 4, angle: -4 },
      ]) {
        const l = layoutOf({ ...design, ...placed }, FIFTEEN);
        expect(l.rows).toBe(15);
        expect(l.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
        expect(l.pattern).toBe(true);
        expectNear(across(l), FIFTEEN.cellOffsets);
      }

      // The card type it makes reads marked cards of the design, square on or leaning.
      const blank = layoutOf(design, FIFTEEN);
      const made = profileFromBlank(
        blank,
        {
          id: 'example-15',
          name: 'Example 15-row card',
          columns: blank.columns,
          marking_style: 'punch',
          correction_rules: 'inverse-all-but-one',
        },
        { drawn: true, date: '2026-12-02' },
      );
      const reader = readerProfile(made);
      const reference = blankReferenceFromStraight(blank.straight, made, reader);
      const scores = [0, 1, 2, 3, 3, 0, 0, 1, 5, 3, 2, 0, 1, 0, 5];
      const punches = scores.map((s) => [s]);
      punches[4] = [0, 1, 2, 5]; // an all-but-one correction: 3
      for (const placed of [
        { angle: 3, columnWidth: 44, noise: 6, seed: 9 },
        { angle: -5, columnWidth: 50, width: 900, height: 1200, noise: 6, seed: 2, lean: 0 },
      ]) {
        const r = readCard(
          syntheticCard({ ...design, ...placed, punches }, FIFTEEN),
          reader,
          reference,
        );
        if (!r.ok) throw new Error(r.reason);
        expect(r.card.rows.map((row) => row.value)).toEqual(scores);
        expect(r.card.rows[4]).toMatchObject({ value: 3, inverse: true });
      }
    }
  }, 120_000);

  it('measures a 150 mm card, 15 or 16 rows', () => {
    for (const profile of [REGIONAL_16, FIFTEEN]) {
      const l = layoutOf({ punches: [], edges: tall(150, profile.rows) }, profile);
      expect(l.rows).toBe(profile.rows);
      expect(l.card).toEqual({ width_mm: 43, height_mm: 150 });
      expect(l.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
    }
  }, 60_000);

  it('finds cells where they are printed, not where the regional card has them', () => {
    const shifted = { ...REGIONAL_16, cellOffsets: [-1.7, -1.1, 1.05, 1.6, 2.15] };
    const l = layoutOf(
      { punches: [], edges: { left: 2.1, right: 2.6, below: 1.6, above: 3 } },
      shifted,
    );
    expectNear(across(l), shifted.cellOffsets);
    expect(l.card.width_mm).toBe(44);
  });

  it('copes with a turned card, uneven light, dull paper and camera noise', () => {
    for (const placed of [
      { angle: -12, columnWidth: 40 },
      { angle: 20, columnWidth: 36, width: 900, height: 900 },
      { shade: 0.5, paper: 200, noise: 18, seed: 7, angle: -6 },
    ]) {
      const l = layoutOf({ punches: [], ...placed });
      expect(l.rows).toBe(16);
      expect(l.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
      expectNear(across(l), REGIONAL_16.cellOffsets);
      expect(Math.abs(l.card.height_mm - VIC_CARD.height_mm)).toBeLessThanOrEqual(1);
    }
  }, 60_000);

  it('makes a profile that reads marked cards of the same design, with no marked cards taught', () => {
    for (const profile of [REGIONAL_16, FIFTEEN]) {
      const edges = tall(150, profile.rows);
      const blank = layoutOf({ punches: [], edges }, profile);
      const made = profileFromBlank(
        blank,
        {
          id: 'example-150',
          name: 'Example 150 mm card',
          columns: blank.columns,
          marking_style: 'punch',
          correction_rules: 'inverse-all-but-one',
        },
        { drawn: true, date: '2026-12-01' },
      );
      expect(checkCardProfile(made)).toMatchObject({ trust: 'assisted', rows: profile.rows });
      const reader = readerProfile(made);
      const reference = blankReferenceFromStraight(blank.straight, made, reader);
      const scores = [0, 1, 2, 3, 3, 0, 0, 1, 5, 3, 2, 0, 1, 0, 0, 2].slice(0, profile.rows);
      const punches = scores.map((s) => [s]);
      punches[4] = [0, 1, 2, 5]; // an all-but-one correction: 3
      const r = readCard(
        syntheticCard({ punches, edges, angle: 5, columnWidth: 40, seed: 3, noise: 6 }, profile),
        reader,
        reference,
      );
      if (!r.ok) throw new Error(r.reason);
      expect(r.card.rows.map((row) => row.value)).toEqual(scores);
      expect(r.card.rows[4]).toMatchObject({ value: 3, inverse: true });
    }
  }, 60_000);

  describe('a card with its section column at the left (#445)', () => {
    const SIDE: ReaderProfile = {
      ...REGIONAL_16,
      rows: 10,
      cellOffsets: [1.2, 1.9, 2.6, 3.3, 4],
    };

    it.each([
      [0.6, 1],
      [0.75, 1],
      [1, 1],
      [1.5, 1],
      [0.6, 0],
      [1, 0],
    ])('is set up, and reads marked cards: %s from the edge, header %s', (left, header) => {
      const edges = { ...REGIONAL_EDGES, left, right: 4.6 };
      const drawn = { edges, header, columnWidth: 60, width: 1000, height: 1300, angle: 4 };
      const r = readBlankLayout(syntheticCard({ punches: [], ...drawn }, SIDE));
      if (!r.ok) throw new Error(r.problem);
      const l = r.layout;
      expect(l.rows).toBe(10);
      expect(l.grid.header_rows).toBe(header === 0 ? 0 : undefined);
      expect(l.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
      // It doesn't have the regional card's layout, so the scores are a guess to check.
      expect(l.pattern).toBe(false);
      expectNear(across(l), SIDE.cellOffsets);
      const made = profileFromBlank(
        l,
        {
          id: 'side',
          name: 'Side',
          columns: l.columns,
          marking_style: 'punch',
          correction_rules: 'inverse-all-but-one',
        },
        { drawn: true },
      );
      expect(checkCardProfile(made)).toMatchObject({ trust: 'assisted', rows: 10 });
      const truth = [0, 1, 2, 3, 5, 5, 3, 2, 1, 0];
      const reader = readerProfile(made);
      const blank = blankReferenceFromStraight(l.straight, made, reader);
      const read = readCard(
        syntheticCard({ punches: truth.map((t) => [t]), ...drawn }, SIDE),
        reader,
        blank,
      );
      expect(read.ok && read.card.rows.map((x) => x.value)).toEqual(truth);
    });
  });

  it('never offers part of a card as the whole of it when glare hides part of its column (#445)', () => {
    const p = REGIONAL_16.pitch;
    for (const [from, to] of [
      [9, 17],
      [12, 17],
      [0, 5],
      [6, 10],
    ] as const) {
      for (const share of [0.5, 0.7, 0.9]) {
        const r = readBlankLayout(
          syntheticCard(
            { punches: [], columnGlare: { from: from * p, to: to * p, share, fade: 0.5 } },
            REGIONAL_16,
          ),
        );
        if (r.ok) expect(r.layout.rows).toBe(16);
        else expect(r.found.rows).toBeUndefined();
      }
    }
    const half = readBlankLayout(
      syntheticCard(
        { punches: [], columnGlare: { from: 9 * p, to: 17 * p, share: 0.8, fade: 0.5 } },
        REGIONAL_16,
      ),
    );
    expect(half).toMatchObject({ ok: false, problem: 'COLUMN_HIDDEN' });
    expect(retakePhoto('COLUMN_HIDDEN')).toBe(true);
  }, 120_000);

  it("proposes the regional pattern's scores only when the cells match it", () => {
    expect(proposeScores([-1.5, -1, 1, 1.5, 2])).toEqual({
      scores: [0, 1, 2, 3, 5],
      pattern: true,
    });
    expect(proposeScores([-1, 1, 1.5, 2])).toEqual({ scores: [0, 1, 2, 3], pattern: false });
    expect(proposeScores([1, 1.5, 2, 2.5, 3, 3.5])).toMatchObject({ pattern: false });
  });

  it('says what it found when the layout can’t be read, for Teach a card to start from', () => {
    // No score cells printed: the rows and size are found, the cells aren't.
    const bare = readBlankLayout(
      syntheticCard({ punches: [] }, { ...REGIONAL_16, values: [], cellOffsets: [] }),
    );
    expect(bare).toMatchObject({ ok: false, problem: 'NO_SCORES', found: { rows: 16 } });
    if (!bare.ok) {
      expect(bare.found.card).toEqual(VIC_CARD);
      expect(bare.found.corners).toBeDefined();
      expect(retakePhoto(bare.problem)).toBe(false);
    }

    // A plain card with no black column: found by its edges.
    const width = 600;
    const height = 800;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const g = x > 200 && x < 400 && y > 100 && y < 700 ? 235 : 20;
        data.fill(g, i, i + 3);
        data[i + 3] = 255;
      }
    }
    const plain = readBlankLayout({ width, height, data });
    expect(plain).toMatchObject({ ok: false, problem: 'NO_COLUMN' });
    if (!plain.ok) {
      const c = plain.found.corners;
      expect(c).toBeDefined();
      expect(Math.abs((c?.topLeft.x ?? 0) - 200)).toBeLessThan(6);
      expect(Math.abs((c?.bottomRight.y ?? 0) - 700)).toBeLessThan(6);
      expect(retakePhoto(plain.problem)).toBe(false);
    }

    // No card at all, or a card cut off: take the photo again.
    const none = readBlankLayout(syntheticCard({ punches: [], at: { x: 5, y: 5 } }));
    expect(none).toMatchObject({ ok: false, problem: 'NO_CARD' });
    const cut = readBlankLayout(syntheticCard({ punches: [], at: { x: 0.5, y: 0.12 } }));
    expect(cut.ok).toBe(false);
    if (!cut.ok) expect(retakePhoto(cut.problem)).toBe(true);
  }, 60_000);
});
