import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAMERA_SETTINGS } from './camera-bench.js';
import { checkTestCard } from './camera-setup.js';
import { simulateCamera } from './camera-sim.js';
import {
  drawTestCard,
  TEST_CARD_PATTERN,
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

  it('prints at the VIC 16 card’s actual size on an A4 page', () => {
    const svg = testCardSvg({ title: 'Test card', lines: ['One', 'Two'] });
    expect(svg).toContain('width="210mm" height="297mm"');
    expect(TEST_CARD_UNIT_MM).toBeCloseTo(9.773, 3);
    // Sixteen holes, black, the size of a punched hole.
    const holes = svg.match(/<circle [^>]*fill="#000000"\/>/g) ?? [];
    expect(holes).toHaveLength(16);
    expect(svg).toContain(`r="${Math.round(0.2 * TEST_CARD_UNIT_MM * 1000) / 1000}"`);
    expect(svg).toContain('>Test card</text>');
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
