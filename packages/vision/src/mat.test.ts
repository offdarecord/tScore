import { readFileSync } from 'node:fs';
import type { CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import type { RgbaImage } from './image.js';
import { emptyMat, matAround, MatWatch } from './mat.js';
import { readCard, type Point } from './reader.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';
import { cornersFromPose } from './teach.js';

// Synthetic frames only: invented scores, drawn in code (#205).

const REGIONAL = JSON.parse(
  readFileSync(new URL('../../../presets/card-profiles/regional-16.json', import.meta.url), 'utf8'),
) as CardProfile;
const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 0, 0, 2];

type Rgb = readonly [number, number, number];
const BACKGROUNDS: Record<string, (x: number, y: number) => Rgb> = {
  'a white table': () => [215, 212, 205],
  'a wooden table': (x) => [165 + 15 * Math.sin(x / 9), 120 + 10 * Math.sin(x / 9), 80],
  'a red placemat': () => [185, 40, 45],
  'a patterned cloth': (x, y) =>
    (Math.floor(x / 24) + Math.floor(y / 24)) % 2 ? [30, 30, 34] : [150, 150, 140],
  'a dark blue cloth': () => [25, 40, 110],
};

/** A background by name. */
function bg(name: string): (x: number, y: number) => Rgb {
  const b = BACKGROUNDS[name];
  if (!b) throw new Error(`no background ${name}`);
  return b;
}

function frameOf(extra: Partial<SyntheticCard> = {}): RgbaImage {
  return syntheticCard({ punches: scores.map((s) => [s]), ...extra });
}

/** The card's outline as the desk places it: from where the reader found its grid. */
function outline(frame: RgbaImage): readonly Point[] | null {
  const r = readCard(frame);
  if (!r.ok) return null;
  const c = cornersFromPose(r.card.pose, REGIONAL);
  return c && [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft];
}

describe('the card on the black mat (#205)', () => {
  it.each([
    {},
    { angle: 12, at: { x: 0.4, y: 0.5 } },
    { shade: 0.5, paper: 200, noise: 18, seed: 7, angle: -6 },
    { lean: 0.004, angle: 3, noise: 6, seed: 5 },
    { columnWidth: 34, width: 1280, height: 720, at: { x: 0.6, y: 0.55 } },
  ])('never warns for a card on the black mat: %o', (placed) => {
    const frame = frameOf(placed);
    const around = outline(frame);
    expect(around).not.toBeNull();
    expect(matAround(frame, around)).toMatchObject({ onMat: true, light: false });
    // Nor when the card isn't found: the edge of the view is mat.
    expect(matAround(frame, null)).toMatchObject({ onMat: true, light: false });
  });

  it.each(Object.keys(BACKGROUNDS))('warns for a card on %s', (name) => {
    const frame = frameOf({ background: bg(name), angle: 4 });
    const around = outline(frame);
    // Read or not, the area round it isn't the mat.
    expect(matAround(frame, around).onMat).toBe(false);
    expect(matAround(frame, null).onMat).toBe(false);
  });

  it('finds a light background too light to set up a card type on, and a dark one not', () => {
    const light = frameOf({ background: bg('a white table') });
    expect(matAround(light, outline(light)).light).toBe(true);
    const wood = frameOf({ background: bg('a wooden table') });
    expect(matAround(wood, outline(wood)).light).toBe(true);
    const blue = frameOf({ background: bg('a dark blue cloth') });
    expect(matAround(blue, outline(blue)).light).toBe(false);
  });

  it('warns when a card lies on a small mat, with the table round it in view', () => {
    // The mat covers the middle of the view only.
    const frame = frameOf({
      background: (x, y) =>
        x > 150 && x < 570 && y > 60 && y < 900 ? [22, 22, 22] : [200, 190, 175],
    });
    expect(matAround(frame, outline(frame)).onMat).toBe(false);
  });
});

/** The camera's view of the empty mat: `mat` says where the mat is. */
function emptyView(mat: (x: number, y: number) => boolean, noise = 0): RgbaImage {
  const width = 1280;
  const height = 720;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const grain = noise * Math.sin(x * 12.9898 + y * 78.233);
      const v: Rgb = mat(x, y) ? [24, 24, 26] : [190, 170, 140];
      data.set([v[0] + grain, v[1] + grain, v[2] + grain, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

describe('the empty mat, before the event (#205)', () => {
  it('is fine when the mat fills the view', () => {
    expect(emptyMat(emptyView(() => true, 8))).toMatchObject({ onMat: true, short: [] });
  });

  it('says which side of the view sees past the mat', () => {
    const r = emptyMat(emptyView((x) => x < 1150));
    expect(r.onMat).toBe(false);
    expect(r.short).toEqual(['right']);
    expect(emptyMat(emptyView((x, y) => y > 60 && x > 90)).short).toEqual(['top', 'left']);
  });
});

/** An empty view all one colour, with a little grain. */
function plainView(rgb: Rgb): RgbaImage {
  const width = 640;
  const height = 480;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const grain = 3 * Math.sin(i * 12.9898);
    data.set([rgb[0] + grain, rgb[1] + grain, rgb[2] + grain, 255], i * 4);
  }
  return { width, height, data };
}

describe('a black mat under a camera colour cast (#325)', () => {
  it.each([
    ['blue', [0, 2, 50]],
    ['strong blue', [5, 10, 70]],
    ['orange', [60, 30, 4]],
    ['green', [8, 55, 12]],
  ] as const)('passes a black mat under a %s cast', (_, rgb) => {
    expect(emptyMat(plainView(rgb))).toMatchObject({ onMat: true, short: [] });
  });

  it.each([
    ['a mid-dark blue cloth', [25, 40, 120]],
    ['a dark red cloth', [110, 25, 30]],
    ['a dark green cloth', [20, 90, 30]],
  ] as const)('still fails %s', (_, rgb) => {
    expect(emptyMat(plainView(rgb)).onMat).toBe(false);
  });
});

/** A grey level with a little grain, as the camera shows a plain surface. */
function grey(level: number): (x: number, y: number) => Rgb {
  return (x, y) => {
    const v = level + 5 * Math.sin(x * 12.9898 + y * 78.233);
    return [v, v, v + 1];
  };
}

describe("the mat judged against the card's paper, not a fixed darkness (#392)", () => {
  it.each([100, 105, 110])('passes a black mat lifted to grey %i under a bright card', (level) => {
    const frame = frameOf({ background: grey(level), angle: 3 });
    const around = outline(frame);
    expect(around).not.toBeNull();
    expect(matAround(frame, around)).toMatchObject({ onMat: true, light: false });
  });

  it.each([
    ['a light table', [205, 203, 198]],
    ['a grey table', [150, 150, 148]],
  ] as const)('still fails %s under the same card', (_, rgb) => {
    const frame = frameOf({ background: () => rgb, angle: 3 });
    expect(matAround(frame, outline(frame)).onMat).toBe(false);
  });

  it('asks no more of the mat under a dim card than the fixed limit did', () => {
    const frame = frameOf({ background: grey(85), paper: 150, angle: 3 });
    const around = outline(frame);
    expect(around).not.toBeNull();
    expect(matAround(frame, around).onMat).toBe(true);
  });

  it('passes an empty mat a little lifted, and still fails a grey table filling the view', () => {
    expect(emptyMat(plainView([105, 105, 106])).onMat).toBe(true);
    expect(emptyMat(plainView([150, 150, 148])).onMat).toBe(false);
  });
});

describe('the mat warning near the limit (#392)', () => {
  // Paper 235: the mat's limit is about 117, and about 106 to clear once the warning is up.
  const near = [112, 122].map((level) => frameOf({ background: grey(level), angle: 3 }));
  const table = frameOf({ background: () => [205, 203, 198], angle: 3 });
  const mat = frameOf({ angle: 3 });
  const outlines = new Map([...near, table, mat].map((f) => [f, outline(f)]));

  /** The warning after each frame. */
  function warnings(frames: readonly RgbaImage[], watch = new MatWatch()): boolean[] {
    return frames.map((f) => watch.push(f, outlines.get(f) ?? null).warn);
  }

  it('reads the card on each frame', () => {
    for (const o of outlines.values()) expect(o).not.toBeNull();
  });

  it("doesn't raise the warning for a mat that hovers at the limit", () => {
    const frames = Array.from({ length: 12 }, (_, i) => near[i % 2] as RgbaImage);
    expect(warnings(frames)).not.toContain(true);
  });

  it("doesn't clear and raise it again frame to frame once it's up", () => {
    const watch = new MatWatch();
    warnings([table, table, table], watch);
    expect(watch.warning).toBe(true);
    const frames = Array.from({ length: 12 }, (_, i) => near[i % 2] as RgbaImage);
    expect(warnings(frames, watch)).not.toContain(false);
  });

  it('raises it after a few frames off the mat, and clears it after a few on the black mat', () => {
    expect(warnings([table, table, table, mat, mat, mat])).toEqual([
      false,
      false,
      true,
      true,
      true,
      false,
    ]);
    // A passing hand (one frame) doesn't raise it.
    expect(warnings([mat, table, mat, table, mat])).not.toContain(true);
  });
});
