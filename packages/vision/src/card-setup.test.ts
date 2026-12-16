import { describe, expect, it } from 'vitest';
import {
  cellMm,
  howItsFound,
  setUpByOutline,
  setUpCard,
  turnCorners,
  type CardSetup,
} from './card-setup.js';
import type { RgbaImage } from './image.js';
import { profileFromBlank } from './layout.js';
import { readerProfile, REGIONAL_16, type ReaderProfile } from './reader.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';
import { blankReferenceFromStraight, readTeachCard } from './teach.js';

/** A card with no black column: its print alone says where the scores are. */
const NO_STRIP = {
  columnShare: 1,
  printedRings: false,
  columnWidth: 60,
  width: 1000,
  height: 1400,
  noise: 3,
} as const;
const TWELVE: ReaderProfile = { ...REGIONAL_16, rows: 12 };

function setup(card: Partial<SyntheticCard> = {}, profile = TWELVE): CardSetup {
  const r = setUpCard(syntheticCard({ punches: [], ...NO_STRIP, ...card }, profile));
  if (!r.setup) throw new Error(`no setup: ${r.retake}`);
  return r.setup;
}

/** The gaps between score columns, as shares of a row's height: the card's size drops out. */
const gaps = (s: CardSetup) =>
  s.columns.slice(1).map((c, i) => (c.x_mm - (s.columns[i]?.x_mm ?? 0)) / s.grid.row_mm);

/** A plain sheet on the mat with nothing printed on it. */
function plain(width = 600, height = 800): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data.fill(x > 200 && x < 400 && y > 100 && y < 700 ? 235 : 20, i, i + 3);
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

describe('setting a card type up from one photo, whatever its design (#445)', () => {
  it('finds the rows and scores of a card with no black column from its print', () => {
    const s = setup();
    expect(s).toMatchObject({ start: 'found', byColumn: false, rows: 12 });
    expect(s.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
    const drawn = TWELVE.cellOffsets;
    gaps(s).forEach((g, i) =>
      expect(Math.abs(g - ((drawn[i + 1] ?? 0) - (drawn[i] ?? 0)) / TWELVE.pitch)).toBeLessThan(
        0.08,
      ),
    );
  }, 60_000);

  it('finds them on a card turned a little, on coloured stock', () => {
    const s = setup({ angle: 4, paperColour: [1, 0.85, 0.3], shade: 0.2 });
    expect(s).toMatchObject({ start: 'found', rows: 12 });
    expect(s.columns).toHaveLength(5);
  }, 60_000);

  it('keeps reading a card with a black column by its column', () => {
    const r = setUpCard(syntheticCard({ punches: [] }));
    expect(r.retake).toBeNull();
    expect(r.setup).toMatchObject({ start: 'found', byColumn: true, pattern: true, rows: 16 });
  }, 60_000);

  it('starts from the column when only its scores are missing', () => {
    const r = setUpCard(
      syntheticCard({ punches: [] }, { ...REGIONAL_16, values: [], cellOffsets: [] }),
    );
    expect(r.setup).toMatchObject({ start: 'guessed', byColumn: true, rows: 16 });
    expect(r.setup?.columns).toHaveLength(5);
  }, 60_000);

  it('spreads scores evenly over a card it can read nothing on, all of them on the card', () => {
    const { setup: s } = setUpCard(plain());
    expect(s).toMatchObject({ start: 'guessed', byColumn: false });
    if (!s) return;
    expect(s.columns.every((c) => c.x_mm > 0 && c.x_mm < s.card.width_mm)).toBe(true);
    expect(s.grid.origin_y_mm + s.rows * s.grid.row_mm).toBeLessThan(s.card.height_mm);
  }, 60_000);

  it('asks for another photo when there is no card in it', () => {
    const r = setUpCard(syntheticCard({ punches: [], at: { x: 5, y: 5 } }));
    expect(r).toMatchObject({ setup: null, retake: 'NO_CARD' });
  });

  it('turns a card photographed upside down the right way up', () => {
    const s = setup({ angle: 180, at: { x: 0.5, y: 0.45 } });
    const turned = turnCorners(s.corners, 2);
    expect(turned.topLeft).toEqual(s.corners.bottomRight);
    expect(turnCorners(turned, 2)).toEqual(s.corners);
    expect(turnCorners(s.corners, 1).topRight).toEqual(s.corners.topLeft);
    const frame = syntheticCard(
      { punches: [], ...NO_STRIP, angle: 180, at: { x: 0.5, y: 0.45 } },
      TWELVE,
    );
    const up = setUpByOutline(frame, turned);
    // The header is above the rows again, as on a card laid the right way up.
    expect(up?.grid.origin_y_mm).toBeCloseTo(setup().grid.origin_y_mm, -1);
    expect(up?.rows).toBe(12);
  }, 60_000);

  it('never reads an area so large that it reaches the next score', () => {
    const grid = { origin_x_mm: 0, origin_y_mm: 5, unit_mm: 10, row_mm: 6 };
    const at = (...xs: number[]) => xs.map((x_mm, score) => ({ score, x_mm }));
    expect(cellMm('punch', { grid, columns: at(5, 12, 20) })).toBe(1.5);
    expect(cellMm('punch', { grid, columns: at(5, 7, 9) })).toBe(0.9);
  });

  it('finds a card by its column only while the rows sit on it', () => {
    const frame = syntheticCard({ punches: [] });
    const { setup: s } = setUpCard(frame);
    if (!s) throw new Error('no setup');
    expect(howItsFound(frame, s, s).locator).toBe('black-column');
    const nudged = { rows: s.rows, grid: { ...s.grid, origin_y_mm: s.grid.origin_y_mm + 0.5 } };
    expect(howItsFound(frame, s, nudged).locator).toBe('black-column');
    const moved = { rows: 12, grid: s.grid };
    expect(howItsFound(frame, s, moved).locator).toBe('manual-corners');
  }, 60_000);

  it('makes a card type with no column that reads marked cards of the same design', () => {
    const s = setup();
    const profile = profileFromBlank(
      s,
      {
        id: 'no-strip',
        name: 'No strip',
        columns: s.columns,
        marking_style: 'punch',
        correction_rules: 'inverse-all-but-one',
        locator: 'manual-corners',
        cell_mm: cellMm('punch', s),
      },
      { drawn: true },
    );
    const reference = blankReferenceFromStraight(s.straight, profile, readerProfile(profile));
    const punches = [[0], [1], [2], [3], [5], [0, 1, 2, 3], [], [1, 2], [5], [3], [0], [2]];
    const marked = syntheticCard({ ...NO_STRIP, punches }, TWELVE);
    const corners = setUpCard(marked).setup?.corners;
    if (!corners) throw new Error('no outline');
    const r = readTeachCard(marked, profile, reference, corners);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const want = [0, 1, 2, 3, 5, 5, null, null, 5, 3, 0, 2];
    // Never a wrong score: a row reads as marked, or goes to a person.
    r.card.rows.forEach((row, k) => {
      if (row.value !== null) expect(row.value).toBe(want[k]);
    });
    expect(r.card.rows.filter((row) => row.value !== null).length).toBeGreaterThan(8);
  }, 60_000);
});
