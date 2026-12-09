import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAMERA_SETTINGS } from './camera-bench.js';
import { checkTestCard } from './camera-setup.js';
import { simulateCamera } from './camera-sim.js';
import type { RgbaImage } from './image.js';
import { digitTemplates } from './printed-number.js';
import type { FrameBox } from './reader.js';
import { standInDigitPictures } from './synthetic.js';
import {
  drawTestCard,
  TEST_CARD_PATTERN,
  TEST_CARD_RIDER,
  TEST_CARD_UNIT_MM,
  testCardSvg,
  type DrawnTestCard,
} from './test-card.js';

// The printable test card (#277): the page printed and the picture read come from one list of
// shapes, so reading the drawn card proves the printed design reads.

/** As the scan desk reads it: upright in a 960 × 1280 picture (a camera turned 90°). */
const DESK: DrawnTestCard = {
  width: 960,
  height: 1280,
  columnWidth: 34,
  at: { x: 0.5, y: 0.5 },
  angle: 2,
};

/** Printed black isn't as black as the mat: ink still reflects a little light. */
const PRINTED: DrawnTestCard = { ...DESK, mat: 6, ink: 40, paper: 225 };

const rowsRead = (card: DrawnTestCard, steps?: string) => {
  const setting = steps ? CAMERA_SETTINGS.find((s) => s.name.startsWith(steps)) : undefined;
  if (steps) expect(setting, steps).toBeDefined();
  const frame = setting ? simulateCamera(drawTestCard(card), setting) : drawTestCard(card);
  const r = checkTestCard(frame);
  return r.found ? r.rows.map((x) => x.read) : r.reason;
};

/** The drawn card's digits are tScore's stand-ins, so they're read by those. */
const templates = digitTemplates(standInDigitPictures());

/** The same card drawn `k` times larger, cut to a box of the desk's frame, as a camera's full size. */
const fullSize = (card: DrawnTestCard, k: number) => {
  const full = drawTestCard({
    ...card,
    width: (card.width ?? 720) * k,
    height: (card.height ?? 960) * k,
    columnWidth: (card.columnWidth ?? 44) * k,
  });
  return (b: FrameBox): RgbaImage => {
    const [x, y, w, h] = [b.x, b.y, b.width, b.height].map((n) => Math.round(n * k)) as [
      number,
      number,
      number,
      number,
    ];
    const data = new Uint8ClampedArray(w * h * 4);
    for (let r = 0; r < h; r++) {
      const from = ((y + r) * full.width + x) * 4;
      data.set(full.data.subarray(from, from + w * 4), r * w * 4);
    }
    return { width: w, height: h, data };
  };
};

describe('the printable test card', () => {
  it('marks every value, one in each of the VIC 16 card’s sections', () => {
    expect(TEST_CARD_PATTERN).toHaveLength(16);
    expect(new Set(TEST_CARD_PATTERN)).toEqual(new Set([0, 1, 2, 3, 5]));
  });

  it.each<[string, DrawnTestCard]>([
    ['as drawn', DESK],
    ['as printed, with ink a little lighter than the mat', PRINTED],
    ['turned a little the other way, smaller', { ...PRINTED, angle: -8, columnWidth: 26 }],
    ['larger, off centre', { ...PRINTED, columnWidth: 44, at: { x: 0.45, y: 0.52 } }],
  ])('reads right on the bench, %s', (_name, card) => {
    expect(rowsRead(card)).toEqual(TEST_CARD_PATTERN);
  });

  it.each([
    'first document camera',
    'warm cast (tungsten)',
    'grey noise 12',
    'JPEG quality 70',
    'dim tent: noise, blur and JPEG 70',
    'WDR, warm cast and noise, turned 12°',
  ])('reads right through the bench camera setting "%s"', (setting) => {
    expect(rowsRead(PRINTED, setting)).toEqual(TEST_CARD_PATTERN);
  });

  // Its label (#299): a QR code and the rider's number, read as the desk reads labels.
  it('has a label whose QR code and printed number read, with the desk’s full-size look', () => {
    const r = checkTestCard(drawTestCard(PRINTED), TEST_CARD_PATTERN, {
      templates,
      fullResolution: fullSize(PRINTED, 2),
    });
    expect(r.found && r.label).toEqual({ qr: true, printed: true });
    expect(r.ok).toBe(true);
  }, 30_000);

  it('reads the label straight from a large enough picture, and the rows decide the step', () => {
    const big: DrawnTestCard = { ...PRINTED, columnWidth: 80, width: 1400, height: 2000 };
    const r = checkTestCard(drawTestCard(big), TEST_CARD_PATTERN, { templates });
    expect(r.found && r.label).toEqual({ qr: true, printed: true });
    // A label that doesn't read is advice: the rows alone pass or fail the step.
    const small = checkTestCard(drawTestCard({ ...PRINTED, columnWidth: 26 }));
    expect(small.found && small.label.printed).toBeNull();
    expect(small.found && small.ok).toBe(true);
  }, 30_000);

  it('prints at the VIC 16 card’s actual size on an A4 page', () => {
    const svg = testCardSvg({ title: 'Test card', lines: ['One', 'Two'] });
    expect(svg).toContain('width="210mm" height="297mm"');
    expect(TEST_CARD_UNIT_MM).toBeCloseTo(9.773, 3);
    // Sixteen holes, black, the size of a punched hole.
    const holes = svg.match(/<circle [^>]*fill="#000000"\/>/g) ?? [];
    expect(holes).toHaveLength(16);
    expect(svg).toContain(`r="${Math.round(0.2 * TEST_CARD_UNIT_MM * 1000) / 1000}"`);
    expect(svg).toContain('>Test card</text>');
    // The label: the QR code's squares, and the rider's number in the labels' bold font.
    expect(svg).toMatch(
      new RegExp(
        `font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="[0-9.]+" fill="#000000">${TEST_CARD_RIDER}</text>`,
      ),
    );
    const squares = svg.match(/<rect [^>]*fill="#000000"\/>/g) ?? [];
    expect(squares.length).toBeGreaterThan(100);
  });

  it('is in the user guide as the app prints it', () => {
    const en = JSON.parse(
      readFileSync(new URL('../../../apps/desktop/src/locales/en.json', import.meta.url), 'utf8'),
    ) as { cameraSetup: { sheet: Record<string, string> } };
    const { title, ...rest } = en.cameraSetup.sheet;
    const svg = testCardSvg({ title: title ?? '', lines: Object.values(rest) });
    const file = new URL('../../../docs/guide/images/test-card.svg', import.meta.url);
    // TSCORE_WRITE_TEST_CARD=1 npx vitest run test-card: write the guide's copy afresh.
    if (process.env['TSCORE_WRITE_TEST_CARD'] === '1') {
      writeFileSync(file, svg);
    }
    expect(existsSync(file), 'docs/guide/images/test-card.svg').toBe(true);
    expect(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).toBe(svg);
  });
});
