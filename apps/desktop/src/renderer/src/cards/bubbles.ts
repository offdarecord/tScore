/**
 * Moving the bubbles on a blank card onto its scores (#445). The person places a bubble; tScore
 * keeps the rest of its column, and the rows between the top and bottom ones, in line with it.
 * Millimetres on the card, x from its left and y up from its bottom.
 */
import type { CardSize, TeachColumn, TeachGrid } from '@tscore/vision';

/** Where every score is on the card. */
export interface Placed {
  readonly rows: number;
  readonly grid: TeachGrid;
  readonly columns: readonly TeachColumn[];
}

/** The smallest row a card has. */
const LEAST_ROW_MM = 1;
/**
 * A drag this short one way is the hand's wobble on a drag the other way: straightening a column
 * mustn't shift its rows.
 */
const WOBBLE_MM = 0.5;

const clamp = (x: number, min: number, max: number) =>
  Math.min(Math.max(min, max), Math.max(min, x));
const round = (x: number, places: number) => Math.round(x * 10 ** places) / 10 ** places;
const steady = (d: number) => Math.sign(d) * Math.max(0, Math.abs(d) - WOBBLE_MM);

/** The grid with the top or bottom row moved up by `by`, and the rows between spread evenly. */
export function moveRow(
  placed: Pick<Placed, 'rows' | 'grid'>,
  card: CardSize,
  which: 'top' | 'bottom' | 'all',
  by: number,
): TeachGrid {
  const { rows, grid } = placed;
  const { origin_y_mm: base, row_mm: row } = grid;
  if (which === 'all' || rows < 2) {
    return {
      ...grid,
      origin_y_mm: round(clamp(base + by, 0, card.height_mm - rows * row), 2),
    };
  }
  // The other end's row keeps its middle.
  if (which === 'top') {
    const still = base + row / 2;
    const most = Math.min(2 * still, (card.height_mm - still) / (rows - 0.5));
    const next = clamp(row + by / (rows - 1), LEAST_ROW_MM, most);
    return { ...grid, row_mm: round(next, 3), origin_y_mm: round(still - next / 2, 2) };
  }
  const still = base + (rows - 0.5) * row;
  const most = Math.min(still / (rows - 0.5), 2 * (card.height_mm - still));
  const next = clamp(row - by / (rows - 1), LEAST_ROW_MM, most);
  return { ...grid, row_mm: round(next, 3), origin_y_mm: round(still - (rows - 0.5) * next, 2) };
}

/**
 * Everything's place once a bubble has been dragged by this much. `row` counts up from the bottom
 * row, 0; below 0 only the column moves, and a `column` below 0 moves only the rows.
 */
export function dragBubble(
  placed: Placed,
  card: CardSize,
  bubble: { readonly column: number; readonly row: number },
  by: { readonly x: number; readonly y: number },
): Placed {
  const both = bubble.column >= 0 && bubble.row >= 0;
  const x = both ? steady(by.x) : by.x;
  const y = bubble.row < 0 ? 0 : both ? steady(by.y) : by.y;
  const which = bubble.row === placed.rows - 1 ? 'top' : bubble.row === 0 ? 'bottom' : 'all';
  return {
    rows: placed.rows,
    grid: y ? moveRow(placed, card, which, y) : placed.grid,
    columns: placed.columns.map((c, i) =>
      i === bubble.column
        ? { ...c, x_mm: round(clamp(c.x_mm + x, 0.1, card.width_mm - 0.1), 1) }
        : c,
    ),
  };
}

/** A different number of rows: the top row and the rows' height stay, unless they won't fit. */
export function withRows(placed: Placed, rows: number): Placed {
  const { grid } = placed;
  const top = grid.origin_y_mm + placed.rows * grid.row_mm;
  const row = Math.min(grid.row_mm, top / rows);
  return {
    ...placed,
    rows,
    grid: { ...grid, row_mm: round(row, 3), origin_y_mm: round(Math.max(0, top - rows * row), 2) },
  };
}

/** Another score column, in the widest gap between those there are (or beside them). */
export function withColumn(placed: Placed, card: CardSize): Placed {
  const at = [0, ...placed.columns.map((c) => c.x_mm).sort((a, b) => a - b), card.width_mm];
  let best = 0;
  at.forEach((x, i) => {
    if ((at[i + 1] ?? x) - x > (at[best + 1] ?? 0) - (at[best] ?? 0)) best = i;
  });
  const x_mm = round(((at[best] ?? 0) + (at[best + 1] ?? 0)) / 2, 1);
  const score = Math.max(-1, ...placed.columns.map((c) => c.score)) + 1;
  return { ...placed, columns: leftToRight([...placed.columns, { score, x_mm }]) };
}

export function leftToRight(columns: readonly TeachColumn[]): TeachColumn[] {
  return [...columns].sort((a, b) => a.x_mm - b.x_mm);
}
