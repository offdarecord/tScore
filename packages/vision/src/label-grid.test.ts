import { qrMatrix, qrPayload } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { checkFrame } from './frame-checks.js';
import type { RgbaImage } from './image.js';
import { locateLabelByGrid, readModules } from './label-grid.js';
import { locateLabel, locateLabelSoftened } from './label.js';
import { readCard } from './reader.js';
import { syntheticCard } from './synthetic.js';

const SLOW = { timeout: 30_000 };
const LABEL = { event: 'TT', number: 26, day: 1, lap: 3 };
const code = qrMatrix(qrPayload('TT', 26, 1, 3));
/** Labels printed up to 0.9.17. */
const old = qrMatrix('TS1;E=TT;R=26;D=1;L=3');

const card = (label?: boolean[][]) =>
  syntheticCard({
    punches: [[0]],
    width: 900,
    height: 1200,
    columnWidth: 52,
    noise: 2,
    ...(label && { label, labelPlace: { v: -1.8, top: 2.6, size: 1.57 } }),
  });
const drawn = card(code);
const read = readCard(drawn);
if (!read.ok) throw new Error('the drawn card should read');
const { pose } = read.card;
const corners = locateLabel(drawn, pose)?.corners ?? [];

/** The picture with something over the code: `over` is given the place in it, 0 to 1 each way. */
function damaged(img: RgbaImage, over: (u: number, v: number) => number | null): RgbaImage {
  const data = new Uint8ClampedArray(img.data);
  const [a, b, , d] = corners;
  if (!a || !b || !d) throw new Error('the drawn label should read');
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const u = (x - a.x) / (b.x - a.x);
      const v = (y - a.y) / (d.y - a.y);
      const grey = u >= -0.1 && u <= 1.1 && v >= -0.1 && v <= 1.1 ? over(u, v) : null;
      if (grey !== null) data.fill(grey, (y * img.width + x) * 4, (y * img.width + x) * 4 + 3);
    }
  }
  return { ...img, data };
}

const mud = (u: number, v: number) => (Math.hypot(u - 0.1, v - 0.12) < 0.17 ? 70 : null);
const worn = (u: number) => (u > 0.9 ? 205 : null);
const crease = (u: number, v: number) => (Math.abs(v - 0.16 - 0.1 * u) < 0.025 ? 215 : null);

describe('a damaged QR code, read by its grid', () => {
  it.each([
    ['mud over a corner square', mud],
    ['an edge worn away', worn],
    ['a crease through two corner squares', crease],
  ])('reads with %s', SLOW, (_what, over) => {
    const found = locateLabelByGrid(damaged(drawn, over), pose);
    expect(found?.id).toEqual(LABEL);
    found?.corners.forEach((c, i) => {
      const at = corners[i];
      expect(Math.hypot(c.x - (at?.x ?? NaN), c.y - (at?.y ?? NaN))).toBeLessThan(6);
    });
  });

  it('is the last look, once the others have failed, and says so', SLOW, () => {
    const img = damaged(drawn, mud);
    expect(locateLabel(img, pose)).toBeNull();
    expect(locateLabelSoftened(img, pose)).toBeNull();
    expect(checkFrame(img, read.card)).toEqual({ ok: true, label: LABEL, byGrid: true });
  });

  it('uses the camera’s full-size picture when there is one', SLOW, () => {
    const img = damaged(drawn, worn);
    let asked = 0;
    const found = locateLabelByGrid(img, pose, () => {
      asked++;
      return null;
    });
    expect(asked).toBe(1);
    expect(found?.id).toEqual(LABEL);
  });

  it('reads the labels printed up to 0.9.17 too', SLOW, () => {
    expect(locateLabelByGrid(damaged(card(old), worn), pose)?.id).toEqual(LABEL);
  });

  it('finds nothing on a card with no label, or one mostly covered', SLOW, () => {
    expect(locateLabelByGrid(card(), pose)).toBeNull();
    const covered = damaged(drawn, (u) => (u > 0.4 ? 70 : null));
    expect(locateLabelByGrid(covered, pose)).toBeNull();
  });
});

describe('never another rider or lap', () => {
  /** A fixed run of numbers, so the same damage every time. */
  function run(seed: number) {
    let s = seed;
    return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  }

  it('from a code with any share of its squares wrong', SLOW, () => {
    const next = run(11);
    let right = 0;
    for (let i = 0; i < 300; i++) {
      const share = next() * 0.5;
      const from = i % 2 ? old : code;
      const id = readModules(from.flat().map((d) => (next() < share ? !d : d)));
      if (id) {
        expect(id).toEqual(LABEL);
        right++;
      }
    }
    expect(right).toBeGreaterThan(10);
  });

  it('from two labels’ codes run together: one of them, or neither', SLOW, () => {
    const other = { event: 'TT', number: 62, day: 1, lap: 2 };
    const under = qrMatrix(qrPayload('TT', 62, 1, 2)).flat();
    for (let cut = 1; cut < 25; cut++) {
      const id = readModules(code.flat().map((d, i) => (i % 25 < cut ? d : (under[i] ?? false))));
      if (id) expect([LABEL, other]).toContainEqual(id);
    }
  });
});
