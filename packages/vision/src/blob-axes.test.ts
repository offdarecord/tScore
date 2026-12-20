import { describe, expect, it } from 'vitest';
import { blobAxes } from './blob-axes.js';

/** Pixel indexes of a filled axis-aligned rectangle in a `w`-wide image. */
function rect(x0: number, y0: number, width: number, height: number, w: number): number[] {
  const out: number[] = [];
  for (let y = y0; y < y0 + height; y++) for (let x = x0; x < x0 + width; x++) out.push(y * w + x);
  return out;
}

describe('blobAxes', () => {
  it('finds a wide bar lying along x: its centre, axis and reach', () => {
    const a = blobAxes(rect(10, 20, 30, 6, 100), 100);
    expect(a.cx).toBeCloseTo(24.5);
    expect(a.cy).toBeCloseTo(22.5);
    expect(Math.abs(a.angle)).toBeCloseTo(0);
    expect(a.a1 - a.a0 + 1).toBeCloseTo(30);
    expect(a.b1 - a.b0 + 1).toBeCloseTo(6);
  });

  it('finds a tall bar lying along y', () => {
    const a = blobAxes(rect(5, 5, 4, 20, 50), 50);
    expect(Math.abs(a.angle)).toBeCloseTo(Math.PI / 2);
    expect(a.a1 - a.a0 + 1).toBeCloseTo(20);
    expect(a.b1 - a.b0 + 1).toBeCloseTo(4);
  });
});
