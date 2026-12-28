import { readFileSync } from 'node:fs';
import type { CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import type { RgbaImage } from './image.js';
import { cardLight, matLight, pictureArea } from './lighting.js';
import { emptyMat, offMatSides } from './mat.js';
import { readCard, type Point } from './reader.js';
import {
  syntheticCard,
  syntheticLitMat,
  type SyntheticCard,
  type SyntheticLitMat,
} from './synthetic.js';
import { cornersFromPose } from './teach.js';

// Synthetic frames only: invented scores, drawn in code (#271).

const REGIONAL = JSON.parse(
  readFileSync(new URL('../../../presets/card-profiles/regional-16.json', import.meta.url), 'utf8'),
) as CardProfile;
const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 0, 0, 2];

/** The camera head's round shadow, over the middle of the view. */
const HEAD = { x: 0.5, y: 0.4, radius: 0.18, depth: 0.55 } as const;
/** A mesh mat's honeycomb, close up. */
const MESH = { depth: 14, pitch: 9 } as const;

describe('the light on the empty mat (#271)', () => {
  it.each<[string, SyntheticLitMat]>([
    ['plain', {}],
    ['with camera noise', { noise: 10, seed: 3 }],
    ['with a fine mesh texture', { mesh: MESH, noise: 6 }],
    ['with a coarse mesh texture', { mesh: { depth: 20, pitch: 24 }, mat: 40 }],
    ['with a gentle gradient', { shade: 0.3, mat: 40 }],
    ['very dark', { mat: 6, noise: 3 }],
    ['in a 1280 × 720 picture', { width: 1280, height: 720, mesh: MESH }],
    ['with the table showing below it', { onMat: (_x, y) => y < 640 }],
  ])('never warns for an evenly lit mat, %s', (_name, mat) => {
    expect(matLight(syntheticLitMat(mat))).toMatchObject({ even: true, dark: null, where: null });
  });

  it.each<[string, SyntheticLitMat, string]>([
    ["the camera head's round shadow", { mat: 40, shadow: HEAD }, 'middle'],
    ['a round shadow on a mesh mat', { mat: 40, mesh: MESH, noise: 6, shadow: HEAD }, 'middle'],
    [
      'a small shadow to one side',
      { mat: 40, shadow: { x: 0.2, y: 0.75, radius: 0.1, depth: 0.6 } },
      'bottom-left',
    ],
    ['a strong gradient', { mat: 45, shade: 0.8 }, 'bottom-right'],
  ])('warns for %s, and says where', (_name, mat, where) => {
    const light = matLight(syntheticLitMat(mat));
    expect(light.even).toBe(false);
    expect(light.where).toBe(where);
    expect(light.ratio).toBeLessThan(0.6);
    // The mat still fills the view: the shadow is the only thing to say.
    expect(emptyMat(syntheticLitMat(mat)).onMat).toBe(true);
  });

  it('outlines the shadow', () => {
    const { dark } = matLight(syntheticLitMat({ mat: 40, shadow: HEAD }));
    expect(dark).not.toBeNull();
    const box = dark as NonNullable<typeof dark>;
    // Round the shadow's middle, and not the whole view.
    expect(box.x0).toBeLessThan(0.5);
    expect(box.x1).toBeGreaterThan(0.5);
    expect(box.y0).toBeLessThan(0.4);
    expect(box.y1).toBeGreaterThan(0.4);
    expect((box.x1 - box.x0) * (box.y1 - box.y0)).toBeLessThan(0.4);
  });

  it('names the nine parts of the picture', () => {
    expect(pictureArea(0.1, 0.1)).toBe('top-left');
    expect(pictureArea(0.5, 0.5)).toBe('middle');
    expect(pictureArea(0.9, 0.5)).toBe('right');
    expect(pictureArea(0.5, 0.9)).toBe('bottom');
  });
});

function cardFrame(extra: Partial<SyntheticCard> = {}): RgbaImage {
  return syntheticCard({ punches: scores.map((s) => [s]), ...extra });
}

/** The card's outline as the desk places it: from where the reader found its grid. */
function outline(frame: RgbaImage): readonly Point[] {
  return placed(frame).outline;
}

/** The outline, and where the reader found the black column. */
function placed(frame: RgbaImage) {
  const r = readCard(frame);
  if (!r.ok) throw new Error(`not read: ${r.reason}`);
  const c = cornersFromPose(r.card.pose, REGIONAL);
  if (!c) throw new Error('no corners');
  return { outline: [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft], pose: r.card.pose };
}

describe('the light on a card read (#271)', () => {
  it.each<Partial<SyntheticCard>>([
    {},
    { angle: 12, at: { x: 0.4, y: 0.5 } },
    { shade: 0.5, paper: 200, noise: 18, seed: 7, angle: -6 },
    { lean: 0.004, angle: 3, noise: 6, seed: 5 },
    { columnWidth: 34, width: 1280, height: 720, at: { x: 0.6, y: 0.55 } },
    { columnInk: 60, mat: 5 },
  ])('never notes a shadow on an evenly lit card: %o', { timeout: 30_000 }, (extra) => {
    const frame = cardFrame(extra);
    const at = placed(frame);
    expect(cardLight(frame, at.outline, at.pose).even).toBe(true);
  });

  it.each<[string, Partial<SyntheticCard>]>([
    ['a round shadow over its top', { shadow: { x: 0.5, y: 0.35, radius: 0.25, depth: 0.45 } }],
    ['a round shadow over one side', { shadow: { x: 0.2, y: 0.5, radius: 0.3, depth: 0.45 } }],
    [
      'a lighter shadow it still reads through',
      { shadow: { x: 0.5, y: 0.3, radius: 0.2, depth: 0.32 } },
    ],
    ['a strong gradient from end to end', { shade: 1.2 }],
  ])('notes %s', { timeout: 30_000 }, (_name, extra) => {
    const frame = cardFrame(extra);
    const at = placed(frame);
    const light = cardLight(frame, at.outline, at.pose);
    expect(light.even).toBe(false);
    expect(light.ratio).toBeLessThan(0.72);
  });

  describe('on a small card, whose black column fills most of a cell', () => {
    const corners = [
      { x: 100, y: 50 },
      { x: 300, y: 50 },
      { x: 300, y: 650 },
      { x: 100, y: 650 },
    ];
    const pose = {
      bottom: { x: 178, y: 560 },
      up: { x: 0, y: -1 },
      right: { x: 1, y: 0 },
      width: 36,
      length: 400,
    };
    /** Paper with a column a camera greys, soft at its edges, in light that is `lit` at (x, y). */
    const small = (lit: (x: number, y: number) => number): RgbaImage => {
      const [width, height] = [400, 700];
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const onCard = x >= 100 && x < 300 && y >= 50 && y < 650;
          const off = Math.abs(x - pose.bottom.x) - pose.width / 2;
          const ink = y > 160 && y <= 560 ? Math.min(1, Math.max(0, (3 - off) / 6)) : 0;
          const level = onCard ? (185 - 115 * ink) * lit(x, y) : 8;
          data.set([level, level, level, 255], (y * width + x) * 4);
        }
      }
      return { width, height, data };
    };

    it('doesn’t take the column for a shadow', () => {
      const frame = small(() => 1);
      // The column is what the check would otherwise see.
      expect(cardLight(frame, corners, null).even).toBe(false);
      expect(cardLight(frame, corners, pose).even).toBe(true);
    });

    it.each<[string, (x: number, y: number) => number]>([
      ['across its top', (_x, y) => (y < 230 ? 0.55 : 1)],
      ['down one side', (x) => (x > 235 ? 0.55 : 1)],
      ['in its middle, over the column', (x, y) => (Math.hypot(x - 178, y - 350) < 90 ? 0.55 : 1)],
    ])('still notes a shadow %s', (_where, lit) => {
      expect(cardLight(small(lit), corners, pose).even).toBe(false);
    });
  });

  it('says nothing without an outline', () => {
    expect(cardLight(cardFrame(), [], null).even).toBe(true);
  });
});

describe('which side of the picture is off the mat, round a card (#271)', () => {
  it('names the side that shows the table', { timeout: 30_000 }, () => {
    // A 4:3 picture: the table shows below the mat.
    const frame = cardFrame({
      width: 960,
      height: 720,
      columnWidth: 30,
      background: (_x, y) => (y > 640 ? [200, 190, 175] : [22, 22, 22]),
    });
    expect(offMatSides(frame, outline(frame))).toEqual(['bottom']);
  });

  it(
    'names none for a card on the mat, and every side for a card on a table',
    {
      timeout: 30_000,
    },
    () => {
      const on = cardFrame();
      expect(offMatSides(on, outline(on))).toEqual([]);
      const table = cardFrame({ background: () => [200, 190, 175] });
      expect(offMatSides(table, null)).toEqual(['top', 'bottom', 'left', 'right']);
    },
  );
});
