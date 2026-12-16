import { describe, expect, it } from 'vitest';
import { dragBubble, moveRow, withColumn, withRows, type Placed } from './bubbles';

const card = { width_mm: 43, height_mm: 133 };
const placed: Placed = {
  rows: 11,
  grid: { origin_x_mm: 0, origin_y_mm: 10, unit_mm: 10, row_mm: 6 },
  columns: [
    { score: 0, x_mm: 5 },
    { score: 1, x_mm: 10 },
    { score: 2, x_mm: 30 },
  ],
};
const middle = (p: Pick<Placed, 'grid'>, k: number) =>
  p.grid.origin_y_mm + (k + 0.5) * p.grid.row_mm;

describe('dragging bubbles onto a card’s scores (#445)', () => {
  it('moves a whole column with any of its bubbles, and leaves the rows alone', () => {
    const p = dragBubble(placed, card, { column: 1, row: 4 }, { x: 3.5, y: 0.4 });
    expect(p.columns.map((c) => c.x_mm)).toEqual([5, 13, 30]);
    expect(p.grid).toEqual(placed.grid);
  });

  it('moves the top row on its own, the bottom row staying and the rest spread evenly', () => {
    const p = dragBubble(placed, card, { column: 0, row: 10 }, { x: 0, y: 5.5 });
    expect(middle(p, 0)).toBeCloseTo(middle(placed, 0), 1);
    expect(middle(p, 10)).toBeCloseTo(middle(placed, 10) + 5, 1);
    expect(p.columns).toEqual(placed.columns);
  });

  it('moves the bottom row on its own, the top row staying', () => {
    const p = dragBubble(placed, card, { column: 0, row: 0 }, { x: 0, y: -5.5 });
    expect(middle(p, 10)).toBeCloseTo(middle(placed, 10), 1);
    expect(middle(p, 0)).toBeCloseTo(middle(placed, 0) - 5, 1);
  });

  it('moves every row together with a bubble between them', () => {
    const p = dragBubble(placed, card, { column: 0, row: 5 }, { x: 0, y: 4.5 });
    expect(p.grid).toEqual({ ...placed.grid, origin_y_mm: 14 });
  });

  it('keeps every bubble on the card however far it is dragged', () => {
    for (const row of [0, 5, 10]) {
      for (const by of [-500, 500]) {
        const p = dragBubble(placed, card, { column: 2, row }, { x: by, y: by });
        expect(p.grid.origin_y_mm).toBeGreaterThanOrEqual(0);
        expect(p.grid.row_mm).toBeGreaterThanOrEqual(1);
        expect(p.grid.origin_y_mm + p.rows * p.grid.row_mm).toBeLessThanOrEqual(
          card.height_mm + 0.05,
        );
        expect(p.columns[2]?.x_mm).toBeGreaterThan(0);
        expect(p.columns[2]?.x_mm).toBeLessThan(card.width_mm);
      }
    }
  });

  it('moves a card’s only row up and down', () => {
    const one = { rows: 1, grid: placed.grid };
    expect(moveRow(one, card, 'top', 3).origin_y_mm).toBe(13);
  });

  it('adds rows below the top one, smaller only when they won’t fit', () => {
    const more = withRows(placed, 12);
    expect(more.grid).toMatchObject({ row_mm: 6, origin_y_mm: 4 });
    const many = withRows(placed, 20);
    expect(many.grid.origin_y_mm).toBeCloseTo(0, 1);
    expect(many.grid.row_mm).toBeCloseTo(3.8, 2);
  });

  it('adds a column in the widest gap, with a score of its own', () => {
    const p = withColumn(placed, card);
    expect(p.columns.map((c) => c.x_mm)).toEqual([5, 10, 20, 30]);
    expect(new Set(p.columns.map((c) => c.score)).size).toBe(4);
  });
});
