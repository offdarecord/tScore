import { cardProfile, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { drawnBlankReference } from './blank-reference.js';
import { toGrey } from './image.js';
import { evenLight, paperLight } from './light.js';
import {
  measureFrame,
  readCard,
  readerProfile,
  REGIONAL_16,
  type CardReading,
  type ReaderProfile,
} from './reader.js';
import {
  lightAlong,
  roundShadow,
  shadowEdge,
  syntheticCard,
  type SyntheticCard,
} from './synthetic.js';

// Cards read relative to their own paper (#270, #275): in shadow, in light that falls off along
// the card, and from cameras that lift the black column towards grey. Drawn cards only, with
// invented scores.

const VALUES = REGIONAL_16.values;
const TAS = readerProfile(cardProfile('tas-15') as CardProfile);
/** The TAS 15 card's layout: large section numbers, a short header, a Total box below. */
const TAS_LAYOUT: Partial<SyntheticCard> = {
  digitWidth: 1,
  narrowSingles: true,
  header: 0.7,
  footerLine: 1.5,
  paper: 240,
  edges: { left: 2.58, right: 3.45, below: 1.59, above: 4.1 },
};

const CARDS: { name: string; profile: ReaderProfile; layout: Partial<SyntheticCard> }[] = [
  { name: 'VIC 16', profile: REGIONAL_16, layout: {} },
  { name: 'TAS 15', profile: TAS, layout: TAS_LAYOUT },
];

/** Desk-like poses: a 960 × 1280 frame, the column 35 to 41 pixels wide, a little turned. */
const POSES: Partial<SyntheticCard>[] = [1, 2, 3].map((seed) => ({
  width: 960,
  height: 1280,
  columnWidth: 32 + seed * 3,
  angle: seed * 3 - 6,
  noise: seed * 3,
  seed,
  mat: 5,
}));

/** Repeatable scores, every fifth row an inverse correction (every value but one punched). */
function scores(seed: number, rows: number): number[] {
  let s = seed * 4517;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: rows }, () => VALUES[Math.floor(next() * VALUES.length)]!);
}
const punches = (truth: readonly number[]) =>
  truth.map((t, i) => (i % 5 === 3 ? VALUES.filter((v) => v !== t) : [t]));

function read(profile: ReaderProfile, card: SyntheticCard): CardReading {
  const r = readCard(syntheticCard(card, profile), profile, drawnBlankReference(profile));
  if (!r.ok) throw new Error(`no card: ${r.reason}`);
  return r.card;
}

const values = (c: CardReading) => c.rows.map((r) => r.value);
const flags = (c: CardReading) => c.rows.map((r) => r.flag ?? null);
const margin = (c: CardReading) => Math.min(...c.rows.map((r) => r.margin));

/**
 * Each case read as the same card in even light: the same scores, flags and about the margins.
 * `review`: rows that may go to a person instead (never to another score).
 */
function readsAsEven(changes: Partial<SyntheticCard>, review = 0) {
  for (const { name, profile, layout } of CARDS) {
    POSES.forEach((pose, i) => {
      const truth = scores(i + 1, profile.rows);
      const card = { punches: punches(truth), ...layout, ...pose };
      const even = read(profile, card);
      const changed = read(profile, { ...card, ...changes });
      const where = `${name}, pose ${i + 1}`;
      expect(
        values(changed).every((v, k) => v === null || v === truth[k]),
        where,
      ).toBe(true);
      const differ = values(changed).filter((v, k) => v !== values(even)[k]).length;
      if (review === 0) {
        expect(values(changed), where).toEqual(values(even));
        expect(flags(changed), where).toEqual(flags(even));
        expect(margin(changed), where).toBeGreaterThan(Math.min(margin(even) - 0.15, 0.6));
      } else {
        expect(differ, where).toBeLessThanOrEqual(review);
      }
    });
  }
}

describe('evening out the light on the paper (#270)', () => {
  it('leaves a card in even light exactly as it is', () => {
    const grey = toGrey(syntheticCard({ punches: [[0]], mat: 5 }));
    expect(evenLight(grey)).toBe(grey);
    expect(paperLight(grey)).toMatchObject({ even: true });
  });

  it('brings paper in shadow up to the paper in the light, and leaves the mat alone', () => {
    const grey = toGrey(
      syntheticCard({
        punches: [],
        mat: 5,
        light: shadowEdge({ v: 0.25, depth: 0.45 }),
        width: 720,
        height: 960,
      }),
    );
    const evened = evenLight(grey);
    expect(evened).not.toBe(grey);
    // The card's paper either side of the shadow's edge (the column is at x = 360, 44 wide): the
    // brightest of a few points down the card, clear of the printing.
    const at = (img: typeof grey, x: number) =>
      Math.max(...[480, 490, 500, 510, 520].map((y) => img.data[y * img.width + x] ?? 0));
    expect(at(grey, 334)).toBeGreaterThan(200);
    expect(at(grey, 386)).toBeLessThan(120);
    expect(Math.abs(at(evened, 386) - at(evened, 334))).toBeLessThan(15);
    // The mat beyond the card.
    expect(at(evened, 20)).toBe(at(grey, 20));
  });
});

describe('reading cards in shadow (#270)', () => {
  it.each([
    [
      'a round shadow over part of the card',
      roundShadow({ u: 9, v: 2, radius: 4, depth: 0.45, soft: 0.6 }),
    ],
    ['a hard shadow edge down the middle', shadowEdge({ v: 0, depth: 0.45, soft: 0.05 })],
    ['light falling off from end to end', lightAlong({ bottom: 1, top: 0.4, length: 15 })],
  ])('reads %s as in even light', (_, light) => readsAsEven({ light }), 120_000);

  it('reads a deep round shadow whose soft rim crosses a hole at the card corner, a row at most to a person', () => {
    // The light falls to a third over the column; its rim runs through the last row's 5 hole.
    readsAsEven({ light: roundShadow({ u: 5, v: 0.5, radius: 5, depth: 0.35, soft: 0.3 }) }, 1);
  }, 120_000);

  it('reads a hard shadow edge running straight through the holes as in even light', () => {
    for (const { name, profile, layout } of CARDS) {
      POSES.forEach((pose, i) => {
        const truth = scores(i + 1, profile.rows);
        const card = { punches: punches(truth), ...layout, ...pose };
        const even = read(profile, card);
        // Down the 3 column's holes, leaning a little across them.
        const light = shadowEdge({ v: profile.cellOffsets[3]!, depth: 0.45, slope: 0.005 });
        const changed = read(profile, { ...card, light });
        expect(values(changed), `${name}, pose ${i + 1}`).toEqual(values(even));
        expect(margin(changed)).toBeGreaterThan(Math.min(margin(even) - 0.15, 0.6));
      });
    }
  }, 120_000);
});

describe('reading cards from cameras that lift the black column towards grey (#275)', () => {
  it.each([0.4, 0.6, 0.7])(
    'reads a column %f of the paper as a black one',
    (columnShare) => {
      readsAsEven({ columnShare, mat: 2 });
    },
    120_000,
  );

  it('reads a camera like the KB-700: dull paper, grey column, honeycomb sharpening', () => {
    readsAsEven({ columnShare: 0.61, mat: 2, paper: 189, honeycomb: 8 });
  }, 120_000);

  it('reads a grey column in shadow', () => {
    readsAsEven({
      columnShare: 0.6,
      mat: 2,
      light: roundShadow({ u: 9, v: 2, radius: 4, depth: 0.45, soft: 0.6 }),
    });
  }, 120_000);

  it('records what it measured: the mat, the paper, the column and the card', () => {
    const truth = scores(1, 16);
    const card = { punches: punches(truth), ...POSES[0] };
    const black = read(REGIONAL_16, card).measured;
    expect(black).toMatchObject({ mat: expect.any(Number), paper: expect.any(Number) });
    expect(black?.columnShare).toBeLessThan(0.15);
    expect(black?.matShare).toBeLessThan(0.05);
    expect(black?.sharpness).toBeGreaterThan(0.3);
    // The regional card is about 4.4 column widths wide.
    expect(black?.card?.width).toBeGreaterThan(4 * 35);
    expect(black?.card?.width).toBeLessThan(5 * 35);
    const grey = read(REGIONAL_16, { ...card, columnShare: 0.6, mat: 2 }).measured;
    expect(grey?.columnShare).toBeGreaterThan(0.55);
    expect(grey?.columnShare).toBeLessThan(0.65);
    // The same on a frame, read or not.
    const frame = measureFrame(syntheticCard({ ...card, columnShare: 0.6, mat: 2 }));
    expect(frame.columnShare).toBeGreaterThan(0.55);
    expect(frame.columnShare).toBeLessThan(0.65);
    expect(frame.card?.width).toBeGreaterThan(4 * 35);
    expect(measureFrame(syntheticCard({ punches: [], at: { x: 5, y: 5 } }))).toMatchObject({
      card: null,
      columnShare: null,
    });
  }, 60_000);
});

describe('never a wrong score on a lighter mat or under glare (#275)', () => {
  it('sends rows to a person, or reads nothing, but never reads a wrong score', () => {
    const glare = (u: number, v: number) =>
      Math.min(1.6, 1 + 0.8 * Math.exp(-((u - 6) ** 2 + (v - 1.5) ** 2) / 3));
    let wrong = 0;
    let read = 0;
    for (const { profile, layout } of CARDS) {
      const cases: Partial<SyntheticCard>[] = [
        { mat: 60 },
        { mat: 100 },
        { mat: 140 },
        { mat: 100, columnShare: 0.6 },
        { light: glare },
        { light: glare, columnShare: 0.65, mat: 2 },
      ];
      cases.forEach((change, i) => {
        const truth = scores(i + 7, profile.rows);
        const r = readCard(
          syntheticCard(
            { punches: punches(truth), ...layout, ...POSES[i % 3], ...change },
            profile,
          ),
          profile,
          drawnBlankReference(profile),
        );
        if (!r.ok) return;
        read++;
        wrong += r.card.rows.filter(
          (row, k) => row.value !== null && row.value !== truth[k],
        ).length;
      });
    }
    expect(read).toBeGreaterThan(0);
    expect(wrong).toBe(0);
  }, 240_000);
});
