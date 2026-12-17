import { describe, expect, it } from 'vitest';
import type { Placed } from './bubbles';
import { demoFrame } from './PlaceHowTo';

const card = { width_mm: 43, height_mm: 136 };
const right: Placed = {
  rows: 15,
  grid: { origin_x_mm: 0, origin_y_mm: 10.11, unit_mm: 10, row_mm: 5.005 },
  columns: [0, 1, 2, 3, 5].map((score, i) => ({ score, x_mm: [3.7, 11.3, 24.1, 31.9, 39.6][i]! })),
};

describe('How to place the circles (#445)', () => {
  it('starts with the last two columns off and the rows too tall, and ends placed right', () => {
    const start = demoFrame(card, right, 0);
    expect(start.placed.columns[4]!.x_mm).toBeLessThan(39.6 - 3);
    expect(start.placed.columns[3]!.x_mm).toBeLessThan(31.9 - 2);
    expect(start.placed.columns[0]!.x_mm).toBe(3.7);
    expect(start.placed.grid.row_mm).toBeGreaterThan(right.grid.row_mm);
    expect(start.done).toBe(false);

    const end = demoFrame(card, right, 0.99);
    expect(end.done).toBe(true);
    expect(end.showing).toEqual({ handle: null, hand: null });
    expect(end.placed.columns.map((c) => c.x_mm)).toEqual(right.columns.map((c) => c.x_mm));
    expect(end.placed.grid.row_mm).toBeCloseTo(right.grid.row_mm, 6);
    expect(end.placed.grid.origin_y_mm).toBeCloseTo(right.grid.origin_y_mm, 6);
  });

  it('shows the handles in order: the columns, then the top row, then the bottom row', () => {
    const held: string[] = [];
    for (let at = 0; at < 1; at += 0.005) {
      const { showing } = demoFrame(card, right, at);
      const h = showing.handle;
      const name = !h ? null : h.kind === 'column' ? `column ${h.index}` : h.kind;
      if (name && showing.hand?.holding && held.at(-1) !== name) held.push(name);
    }
    expect(held).toEqual(['column 4', 'column 3', 'top', 'bottom']);
  });
});
