import { describe, expect, it } from 'vitest';
import {
  fitPicture,
  LOUPE_GAP,
  LOUPE_SIZE,
  loupeBackground,
  nudgeLast,
  placeLoupe,
  toBox,
  toPicture,
} from './cornerLoupe';

const box = { width: 478, height: 638 };

describe('placeLoupe', () => {
  it('sits above and to the right of the point, a gap away', () => {
    const at = { x: 100, y: 400 };
    expect(placeLoupe(at, box)).toEqual({
      left: 100 + LOUPE_GAP,
      top: 400 - LOUPE_GAP - LOUPE_SIZE,
      flippedX: false,
      flippedY: false,
    });
  });

  it('flips to the left near the right edge', () => {
    const at = { x: 400, y: 400 };
    const place = placeLoupe(at, box);
    expect(place.flippedX).toBe(true);
    expect(place.left).toBe(400 - LOUPE_GAP - LOUPE_SIZE);
    expect(place.left + LOUPE_SIZE).toBeLessThan(at.x);
  });

  it('flips below near the top edge', () => {
    const at = { x: 100, y: 50 };
    const place = placeLoupe(at, box);
    expect(place.flippedY).toBe(true);
    expect(place.top).toBe(50 + LOUPE_GAP);
  });

  it('flips both ways in the top-right corner, and never covers the point', () => {
    const at = { x: 470, y: 5 };
    const place = placeLoupe(at, box);
    expect(place).toMatchObject({ flippedX: true, flippedY: true });
    const covers =
      at.x >= place.left &&
      at.x <= place.left + LOUPE_SIZE &&
      at.y >= place.top &&
      at.y <= place.top + LOUPE_SIZE;
    expect(covers).toBe(false);
  });

  it('keeps the loupe inside the box', () => {
    for (const at of [
      { x: 0, y: 0 },
      { x: box.width, y: 0 },
      { x: 0, y: box.height },
      { x: box.width, y: box.height },
      { x: box.width / 2, y: box.height / 2 },
    ]) {
      const p = placeLoupe(at, box);
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.top).toBeGreaterThanOrEqual(0);
      expect(p.left + LOUPE_SIZE).toBeLessThanOrEqual(box.width);
      expect(p.top + LOUPE_SIZE).toBeLessThanOrEqual(box.height);
    }
  });
});

describe('fitting the picture', () => {
  const picture = { width: 640, height: 900 };

  it('fits and centres, and maps points both ways', () => {
    const fit = fitPicture(picture, box);
    expect(fit.scale).toBeCloseTo(638 / 900);
    expect(fit.top).toBeCloseTo(0);
    expect(fit.left).toBeCloseTo((478 - 640 * fit.scale) / 2);
    const p = { x: 123, y: 456 };
    const back = toPicture(toBox(p, fit), fit, picture);
    expect(back?.x).toBeCloseTo(123);
    expect(back?.y).toBeCloseTo(456);
  });

  it('has no picture point in the black margin', () => {
    const fit = fitPicture(picture, box);
    expect(toPicture({ x: 1, y: 300 }, fit, picture)).toBeNull();
  });

  it('centres the magnified picture on the point', () => {
    const bg = loupeBackground({ x: 10, y: 20 }, picture, 0.5, 100, 4);
    expect(bg).toEqual({ size: '1280px 1800px', position: '30px 10px' });
  });
});

describe('nudgeLast', () => {
  const picture = { width: 640, height: 900 };
  const points = [
    { x: 10, y: 10 },
    { x: 300.5, y: 200 },
  ];

  it('moves only the last corner, by whole picture pixels', () => {
    expect(nudgeLast(points, 1, 0, picture)).toEqual([
      { x: 10, y: 10 },
      { x: 301.5, y: 200 },
    ]);
    expect(nudgeLast(points, 0, -1, picture)).toEqual([
      { x: 10, y: 10 },
      { x: 300.5, y: 199 },
    ]);
  });

  it('keeps the corner on the picture', () => {
    expect(nudgeLast([{ x: 0, y: 900 }], -1, 1, picture)).toEqual([{ x: 0, y: 900 }]);
    expect(nudgeLast([{ x: 640, y: 0 }], 1, -1, picture)).toEqual([{ x: 640, y: 0 }]);
  });

  it('does nothing before a corner is placed, and leaves the input alone', () => {
    expect(nudgeLast([], 1, 1, picture)).toEqual([]);
    nudgeLast(points, 5, 5, picture);
    expect(points[1]).toEqual({ x: 300.5, y: 200 });
  });
});
