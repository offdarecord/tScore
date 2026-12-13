import { describe, expect, it } from 'vitest';
import { straightenColour, straightScale } from './straighten.js';

/** A 40 × 30 picture: a red 10 × 20 rectangle at (5, 4), the rest black. */
function picture() {
  const width = 40;
  const height = 30;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const inside = x >= 5 && x < 15 && y >= 4 && y < 24;
      data[o] = inside ? 200 : 0;
      data[o + 3] = 255;
    }
  }
  return { width, height, data };
}

describe('a card straightened out of its photo, in colour', () => {
  const corners = [
    { x: 5, y: 4 },
    { x: 15, y: 4 },
    { x: 15, y: 24 },
    { x: 5, y: 24 },
  ];
  const card = { width_mm: 10, height_mm: 20 };

  it('cuts out the card at the size asked, keeping its colours', () => {
    const out = straightenColour(picture(), corners, card, 2);
    expect(out).not.toBeNull();
    expect([out?.width, out?.height]).toEqual([20, 40]);
    // The middle is the card's red, opaque.
    const o = (20 * 20 + 10) * 4;
    expect(Array.from(out?.data.slice(o, o + 4) ?? [])).toEqual([200, 0, 0, 255]);
  });

  it("refuses corners that don't make a card", () => {
    expect(straightenColour(picture(), corners.slice(0, 3), card, 2)).toBeNull();
    const flat = corners.map((p) => ({ x: p.x, y: 4 }));
    expect(straightenColour(picture(), flat, card, 2)).toBeNull();
  });

  it('picks about as many pixels per millimetre as the photo holds, from 4 to 16', () => {
    expect(straightScale(corners, card)).toBe(4);
    const big = corners.map((p) => ({ x: p.x * 8, y: p.y * 8 }));
    expect(straightScale(big, card)).toBe(8);
    expect(
      straightScale(
        corners.map((p) => ({ x: p.x * 100, y: p.y * 100 })),
        card,
      ),
    ).toBe(16);
  });
});
