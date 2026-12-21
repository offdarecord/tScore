import { describe, expect, it } from 'vitest';
import { cellCentres, drawLayout, type CheckLayout } from './setup-check.js';

const layout: CheckLayout = {
  card: { width_mm: 40, height_mm: 100 },
  rows: 3,
  grid: { origin_x_mm: 0, origin_y_mm: 10, unit_mm: 10, row_mm: 20 },
  columns: [
    { score: 1, x_mm: 30 },
    { score: 0, x_mm: 10 },
  ],
  cell_mm: 1.5,
};

describe('the card setup check picture (#515)', () => {
  it('puts a cell at each row and column, top row first, left to right', () => {
    const c = cellCentres(layout, 1);
    // Rows span 10 mm to 70 mm up from the bottom: the top row's centre is 40 mm down.
    expect(c.map((row) => row[0]?.y)).toEqual([40, 60, 80]);
    expect(c[0]?.map((p) => p.x)).toEqual([10, 30]);
  });

  it('rings each cell in red on the grey card', () => {
    const straight = { width: 200, height: 500, data: new Uint8Array(200 * 500).fill(200) };
    const img = drawLayout(straight, layout);
    const at = (x: number, y: number) => [
      ...img.data.subarray((y * 200 + x) * 4, (y * 200 + x) * 4 + 3),
    ];
    // 5 px a millimetre: the top-left cell is at (50, 200), with a 7.5 px ring.
    expect(at(50, 200)).toEqual([200, 200, 200]);
    expect(at(58, 200)).toEqual([220, 0, 0]);
  });
});
