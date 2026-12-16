/**
 * Setting a card type up from one photo of a blank card (#445), whatever the card's design. There
 * is always a start for the person to check and drag into place, so nobody marks a corner or
 * measures a card:
 *
 * 1. A card with a black section column: its layout, read from the print ({@link readBlankLayout}).
 * 2. Otherwise the card's outline on the mat, and the scores its print repeats in every row
 *    ({@link printedScores}).
 * 3. Otherwise an even spread of scores over the card.
 */
import type { CardProfile, MarkingStyle } from '@tscore/core';
import { cardPrint, findCardByPrint, outlined } from './card-edges.js';
import { CORNER_ORDER, type CardCorners } from './corners.js';
import type { GreyImage, RgbaImage } from './image.js';
import {
  proposeScores,
  readBlankLayout,
  retakePhoto,
  type BlankLayoutResult,
  type RetakeProblem,
} from './layout.js';
import { printedScores } from './printed-scores.js';
import {
  CELL_MM,
  evenColumns,
  gridFromColumn,
  lookForColumnOnBlank,
  startingColumns,
  startingGrid,
  straightenCard,
  TEACH_PX_PER_MM,
  type CardSize,
  type TeachColumn,
  type TeachGrid,
  type TeachLayout,
} from './teach.js';

/** How sure tScore is of where the scores are: found, or only a start to drag into place. */
export type SetupStart = 'found' | 'guessed';

/** A card type to check, from a photo of its blank card. */
export interface CardSetup {
  readonly start: SetupStart;
  /** The scores match the regional card's places, so they're proposed with some confidence. */
  readonly pattern: boolean;
  readonly card: CardSize;
  readonly corners: CardCorners;
  readonly rows: number;
  readonly grid: TeachGrid;
  readonly columns: readonly TeachColumn[];
  /** The grid was measured from the card's black section column. */
  readonly byColumn: boolean;
  /** The card straightened, to keep as its blank reference. */
  readonly straight: GreyImage;
}

export interface CardSetupResult {
  /** The layout as first read, for the record kept with the photo. */
  readonly read: BlankLayoutResult;
  /** Null: take the picture again, for the reason in `retake`. */
  readonly setup: CardSetup | null;
  readonly retake: RetakeProblem | null;
}

/**
 * Widths tried for a card with no column to measure by, in millimetres: the size of its print
 * says which is nearest. Only the card's shape matters to the reader, never its size.
 */
const WIDTHS_MM = [43, 60, 80, 105, 148];
/** A card at least this many times as tall as wide is taken for a narrow observer card. */
const NARROW = 2;
/** Rows offered when none could be counted. */
const ROWS_TO_START = 10;
/** The rows sit where the column says when both ends are within this share of a row. */
const SAME_ROWS = 0.3;

const round = (x: number, places: number) => Math.round(x * 10 ** places) / 10 ** places;
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** How many times as tall as wide the card is in the picture. */
function shapeOf(c: CardCorners): number {
  const across = apart(c.topLeft, c.topRight) + apart(c.bottomLeft, c.bottomRight);
  return (apart(c.topLeft, c.bottomLeft) + apart(c.topRight, c.bottomRight)) / Math.max(1, across);
}

/** The corners of the same card turned a quarter clockwise, `quarters` times. */
export function turnCorners(corners: CardCorners, quarters: number): CardCorners {
  const points = CORNER_ORDER.map((n) => corners[n]);
  const at = (k: number) => points[(((k - quarters) % 4) + 4) % 4] ?? corners.topLeft;
  return { topLeft: at(0), topRight: at(1), bottomRight: at(2), bottomLeft: at(3) };
}

/** A start from the card's outline alone: the scores its print repeats, or an even spread. */
export function setUpByOutline(frame: RgbaImage, corners: CardCorners): CardSetup | null {
  const shape = shapeOf(corners);
  const sized = (width_mm: number): CardSize => ({
    width_mm,
    height_mm: Math.max(1, Math.round(width_mm * shape)),
  });
  let best: CardSetup | null = null;
  for (const width of WIDTHS_MM) {
    const card = sized(width);
    const straight = straightenCard(frame, corners, card);
    const print = straight && printedScores(straight, TEACH_PX_PER_MM);
    if (!print) continue;
    if (best && print.rows * print.columns.length <= best.rows * best.columns.length) continue;
    const row = print.rowHeight / TEACH_PX_PER_MM;
    const top = card.height_mm - print.firstRow / TEACH_PX_PER_MM + row / 2;
    const across = print.columns.map((x) => x / TEACH_PX_PER_MM);
    const { scores } = proposeScores(across);
    best = {
      start: 'found',
      pattern: false,
      card,
      corners,
      rows: print.rows,
      grid: {
        origin_x_mm: 0,
        origin_y_mm: round(Math.max(0, top - print.rows * row), 2),
        unit_mm: 10,
        row_mm: round(row, 2),
      },
      columns: across.map((x, i) => ({ score: scores[i] ?? i, x_mm: round(x, 1) })),
      byColumn: false,
      straight,
    };
  }
  if (best) return best;
  const card = sized(shape >= NARROW ? 43 : 105);
  const straight = straightenCard(frame, corners, card);
  if (!straight) return null;
  return {
    start: 'guessed',
    pattern: false,
    card,
    corners,
    rows: ROWS_TO_START,
    grid: startingGrid(card, ROWS_TO_START),
    columns: evenColumns(card),
    byColumn: false,
    straight,
  };
}

/** A card type to check from one photo of its blank card, or why to take the photo again. */
export function setUpCard(frame: RgbaImage): CardSetupResult {
  const read = readBlankLayout(frame);
  const done = (setup: CardSetup | null): CardSetupResult => ({
    read,
    setup,
    retake: setup ? null : read.ok || !retakePhoto(read.problem) ? 'NO_CARD' : read.problem,
  });
  if (read.ok) return done({ ...read.layout, start: 'found', byColumn: true });
  if (retakePhoto(read.problem)) return done(null);
  const { corners, card, rows, grid, straight } = read.found;
  if (corners && card && rows && grid && straight) {
    // The column and its rows, but not the scores beside it.
    return done({
      start: 'guessed',
      pattern: false,
      card,
      corners,
      rows,
      grid,
      columns: startingColumns(grid),
      byColumn: true,
      straight,
    });
  }
  return done(corners ? setUpByOutline(frame, corners) : null);
}

/**
 * The area read in each cell, for a way of marking: never so large that it reaches the next
 * score or row on a card printed small.
 */
export function cellMm(
  style: MarkingStyle,
  layout: { readonly grid: TeachGrid; readonly columns: readonly TeachColumn[] },
): number {
  const across = layout.columns.map((c) => c.x_mm).sort((a, b) => a - b);
  const gaps = across.slice(1).map((x, i) => x - (across[i] ?? 0));
  const room = Math.min(layout.grid.row_mm, ...gaps.filter((g) => g > 0));
  return round(Math.min(CELL_MM[style], room * 0.45), 2);
}

/**
 * How the card will be found at the scan desk, once the person has put the scores in place: by
 * its black column, when it has one and the rows sit on it; otherwise by its outline and print
 * ({@link foundByPrint} says whether that works). The grid is the column's own when it had to be looked for again.
 */
export function howItsFound(
  frame: RgbaImage,
  setup: CardSetup,
  placed: { readonly rows: number; readonly grid: TeachGrid },
): { readonly locator: TeachLayout['locator']; readonly grid: TeachGrid } {
  const onRows = (g: TeachGrid) => {
    const off = SAME_ROWS * placed.grid.row_mm;
    const top = (x: TeachGrid) => x.origin_y_mm + placed.rows * x.row_mm;
    return (
      Math.abs(g.origin_y_mm - placed.grid.origin_y_mm) <= off &&
      Math.abs(top(g) - top(placed.grid)) <= off
    );
  };
  if (setup.byColumn && placed.rows === setup.rows && onRows(setup.grid)) {
    return { locator: 'black-column', grid: placed.grid };
  }
  const { pose } = lookForColumnOnBlank(frame, placed.rows);
  const grid = pose && gridFromColumn(pose, setup.corners, setup.card);
  return grid && onRows(grid)
    ? { locator: 'black-column', grid }
    : { locator: 'card-edges', grid: placed.grid };
}

/**
 * Whether a card type with no black column can be found by its outline and print: the blank card
 * it was set up from is, where it lies in its own photo. A card whose rows can't be told apart by
 * its ends isn't.
 */
export function foundByPrint(
  frame: RgbaImage,
  straight: GreyImage,
  profile: CardProfile,
  corners: CardCorners,
): boolean {
  const print = cardPrint(straight, profile);
  if (!print) return false;
  const { grey, outlines } = outlined(frame);
  const found = findCardByPrint(grey, outlines, print);
  const near = print.row / 2 / profile.card.width_mm;
  const side = Math.hypot(
    corners.topRight.x - corners.topLeft.x,
    corners.topRight.y - corners.topLeft.y,
  );
  return (
    !!found &&
    CORNER_ORDER.every(
      (n) => Math.hypot(found[n].x - corners[n].x, found[n].y - corners[n].y) < near * side,
    )
  );
}
