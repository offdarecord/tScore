import { describe, expect, it } from 'vitest';
import type { RgbaImage } from './image.js';
import { lookOnMat } from './presence.js';
import { syntheticCard, syntheticMat, withHand, type SyntheticCard } from './synthetic.js';

// Is a card lying on the mat, when the reader can't place it? (#272) Drawn pictures only.

const SIZE = { width: 640, height: 860 } as const;
/** A regional card, ten sections, nothing punched. */
const card = (more: Partial<SyntheticCard> = {}) =>
  syntheticCard({
    punches: Array.from({ length: 10 }, () => [1]),
    ...SIZE,
    columnWidth: 30,
    ...more,
  });

/** A copy of the frame with a rectangle filled in one colour. */
function paint(
  frame: RgbaImage,
  box: { x0: number; y0: number; x1: number; y1: number },
  rgb: readonly [number, number, number],
  round = false,
): RgbaImage {
  const data = new Uint8ClampedArray(frame.data);
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  const r = (box.x1 - box.x0) / 2;
  for (let y = Math.max(0, box.y0); y < Math.min(frame.height, box.y1); y++) {
    for (let x = Math.max(0, box.x0); x < Math.min(frame.width, box.x1); x++) {
      if (round && Math.hypot(x - cx, y - cy) > r) continue;
      data.set([rgb[0], rgb[1], rgb[2], 255], (y * frame.width + x) * 4);
    }
  }
  return { width: frame.width, height: frame.height, data };
}

describe('an empty mat (#272)', () => {
  it('has no card on it, evenly lit', () => {
    expect(lookOnMat(syntheticMat({ ...SIZE }))).toEqual({ card: null, hand: false });
    expect(lookOnMat(syntheticMat({ ...SIZE, mat: 60, noise: 8 }))).toEqual({
      card: null,
      hand: false,
    });
  });

  it('has no card on it with the camera’s round shadow across it', () => {
    // The lit mat round a large shadow reads light against the shadow's grey: still no card.
    for (const shadow of [
      { x: 0.5, y: 0.5, radius: 0.45, grey: 30 },
      { x: 0.4, y: 0.6, radius: 0.7, grey: 25 },
      { x: 0.5, y: 0.45, radius: 0.25, grey: 20 },
    ]) {
      const frame = syntheticMat({ ...SIZE, mat: 140, shadow, noise: 4 });
      expect(lookOnMat(frame).card).toBeNull();
    }
  });

  it('has no card on it with a fine mesh catching the light', () => {
    for (const mesh of [
      { cell: 10, grey: 160 },
      { cell: 16, grey: 200, thread: 2.5 },
      { cell: 24, grey: 230, thread: 3 },
      { cell: 7, grey: 255, thread: 2 },
    ]) {
      expect(lookOnMat(syntheticMat({ ...SIZE, mesh, noise: 5 })).card).toBeNull();
    }
    // A mesh with the camera's shadow on it too.
    const both = syntheticMat({
      ...SIZE,
      mat: 70,
      mesh: { cell: 14, grey: 220, thread: 2 },
      shadow: { x: 0.5, y: 0.3, radius: 0.5, grey: 20 },
    });
    expect(lookOnMat(both).card).toBeNull();
  });

  it('has no card on it with a round patch of glare or a sheet of paper', () => {
    const mat = syntheticMat({ ...SIZE });
    const glare = paint(mat, { x0: 200, y0: 300, x1: 440, y1: 540 }, [250, 250, 250], true);
    expect(lookOnMat(glare).card).toBeNull();
    const sheet = paint(mat, { x0: 120, y0: 160, x1: 520, y1: 720 }, [235, 235, 235]);
    expect(lookOnMat(sheet).card).toBeNull();
  });
});

describe('a card on the mat (#272)', () => {
  it('is card-shaped: long and narrow, filling its outline', () => {
    for (const angle of [0, 4, 25, 90]) {
      const seen = lookOnMat(card({ angle, at: { x: 0.5, y: 0.5 } }));
      expect(seen.hand).toBe(false);
      expect(seen.card).not.toBeNull();
      const ratio = (seen.card?.length ?? 0) / (seen.card?.width ?? 1);
      expect(ratio).toBeGreaterThan(3);
      expect(ratio).toBeLessThan(4.6);
      if (angle === 0)
        expect(Math.abs((seen.card?.centre.x ?? 0) - SIZE.width / 2)).toBeLessThan(20);
    }
  });

  it('is found on a mesh mat too', () => {
    const mesh = syntheticMat({ ...SIZE, mesh: { cell: 12, grey: 150, thread: 2 } });
    const frame = card({
      background: (x, y) => {
        const i = (Math.floor(y) * SIZE.width + Math.floor(x)) * 4;
        return [mesh.data[i] ?? 0, mesh.data[i + 1] ?? 0, mesh.data[i + 2] ?? 0];
      },
    });
    expect(lookOnMat(frame).card).not.toBeNull();
  });

  it('a plain white card with a label’s print on it is one', () => {
    const plain = paint(
      syntheticMat({ ...SIZE }),
      { x0: 200, y0: 100, x1: 440, y1: 800 },
      [240, 240, 240],
    );
    const printed = paint(plain, { x0: 230, y0: 130, x1: 380, y1: 280 }, [20, 20, 20]);
    expect(lookOnMat(printed).card).not.toBeNull();
  });

  it('is not one while cut off by the picture’s edge, on its way in or out', () => {
    expect(lookOnMat(card({ at: { x: 0.5, y: 0.08 } })).card).toBeNull();
    expect(lookOnMat(card({ angle: 90, at: { x: 0.05, y: 0.5 } })).card).toBeNull();
  });

  it('marked in red ink is no hand', () => {
    const inked = card({
      punches: Array.from({ length: 10 }, () => [2]),
      marking: 'ink',
      ink: 'red',
      columnWidth: 40,
    });
    expect(lookOnMat(inked).hand).toBe(false);
  });
});

describe('a hand in view (#272)', () => {
  it('is seen over a card, or coming in from the edge, light or dark skinned', () => {
    for (const skin of [
      [222, 170, 138],
      [176, 118, 84],
      [110, 70, 50],
    ] as const) {
      const over = withHand(card(), { from: 'bottom', at: 0.55, reach: 0.4, skin });
      expect(lookOnMat(over).hand).toBe(true);
      const empty = withHand(syntheticMat({ ...SIZE }), {
        from: 'right',
        at: 0.5,
        reach: 0.3,
        skin,
      });
      expect(lookOnMat(empty)).toEqual({ card: null, hand: true });
    }
  });

  it('is seen with a sleeve on: a hand alone, touching the card', () => {
    const palm = paint(card(), { x0: 330, y0: 380, x1: 450, y1: 500 }, [222, 170, 138], true);
    expect(lookOnMat(palm).hand).toBe(true);
  });

  it('is not a wooden table showing along the bottom of the picture', () => {
    const table = paint(card(), { x0: 0, y0: 800, x1: 640, y1: 860 }, [196, 150, 104]);
    const seen = lookOnMat(table);
    expect(seen.hand).toBe(false);
    expect(seen.card).not.toBeNull();
  });
});
