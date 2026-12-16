/**
 * A new card type from one photo of a blank card (#186). Most of what tScore needs is
 * printed on the card, so tScore reads it from the print's positions. No digit is read here; card
 * setup reads the scores' own numbers afterwards (`printed-digits.ts`):
 *
 * 1. Find the black section column and count the rows beside it ({@link findRows}). Its rows
 *    are placed from the printed row lines, allowing for a camera that isn't square to the card,
 *    and everything below is measured on that grid: the column isn't measured again (#194).
 * 2. Find the card's edges by walking out from the column to the black mat: the card's size,
 *    and its corners in the picture.
 * 3. Find the printed score cells: compact printed marks (a digit, or a digit's ring) centred in
 *    the rows, beside the column, at the same place across most rows.
 * 4. Propose each cell's score from the regional pattern, `0 1 | SECTN | 2 3 5`. The person checks
 *    them on one screen, where any value can be corrected, so a wrong guess is never saved
 *    unseen.
 * 5. Straighten the card, to keep as its blank reference.
 *
 * A photo can't say how big a millimetre is, so the card is measured in column widths and kept
 * in millimetres of the regional card's printed column ({@link COLUMN_MM}). Everything tScore
 * reads is measured in column widths, so a different column never changes how cards are read;
 * the size isn't shown as measured, only the card's shape (#194).
 */
import {
  cardProfile,
  MARKING_STYLE_THRESHOLDS,
  type CardProfile,
  type MarkingStyle,
} from '@tscore/core';
import type { CardCorners } from './corners.js';
import { otsu, sample, shrink, toGrey, type GreyImage, type RgbaImage } from './image.js';
import { LAYOUT_COLUMNS } from './layout-limits.js';
import { evenLight, paperLight } from './light.js';
import {
  findRows,
  poseAt,
  poseSpan,
  trueColumnWidth,
  type CardPose,
  type Point,
} from './reader.js';
import {
  CELL_MM,
  straightenCard,
  taughtProfile,
  type CardSize,
  type TeachColumn,
  type TeachGrid,
  type TeachLayout,
} from './teach.js';

/**
 * Millimetres in one column width: the regional card's printed column (its profile's
 * `grid.on_card.unit_mm`), the one length a photo can't measure.
 */
export const COLUMN_MM = cardProfile('regional-16')?.grid.on_card?.unit_mm ?? 9.307;

/** The regional pattern: scores left of the section column, then right of it. */
export const REGIONAL_PATTERN = { left: [0, 1], right: [2, 3, 5] } as const;

/** Scores proposed, left to right, for cells that don't match the regional pattern. */
export const OTHER_SCORES = [0, 1, 2, 3, 5, 10, 20, 30, 40, 50] as const;

export { LAYOUT_COLUMNS };

/** What reading a blank card's layout found. */
export interface BlankLayout {
  /** The card's size, held upright. */
  readonly card: CardSize;
  readonly rows: number;
  /** The card's corners in the picture. */
  readonly corners: CardCorners;
  /** Where the grid sits on the card. */
  readonly grid: TeachGrid;
  /** Each score cell's place across the card, with the score proposed for it. */
  readonly columns: readonly TeachColumn[];
  /** The cells match the regional pattern (2 left of the column, 3 right), so its scores are. */
  readonly pattern: boolean;
  /** The card straightened, to keep as its blank reference. */
  readonly straight: GreyImage;
}

/**
 * Why a blank card's layout couldn't be read. The first five: the photo needs taking again.
 * The rest: the card is there but its layout can't be read from the photo, so the person drags
 * the scores into place, starting from what was found.
 */
export type BlankLayoutProblem =
  | 'NO_CARD'
  | 'CARD_CUT_OFF'
  | 'TOO_SMALL'
  | 'TILTED'
  /** The score numbers go on past the column found: glare hides the rest of it (#445). */
  | 'COLUMN_HIDDEN'
  /** No black section column: found by its edges only. */
  | 'NO_COLUMN'
  /** A column, but its rows couldn't be counted. */
  | 'NO_ROWS'
  /** The rows, but not 3 to 10 score cells in them. */
  | 'NO_SCORES';

/** The problems that mean the photo should be taken again. */
export type RetakeProblem = Exclude<BlankLayoutProblem, 'NO_COLUMN' | 'NO_ROWS' | 'NO_SCORES'>;

export type BlankLayoutResult =
  | { readonly ok: true; readonly layout: BlankLayout }
  | {
      readonly ok: false;
      readonly problem: BlankLayoutProblem;
      /** What was found before the problem, for the person to start from. */
      readonly found: Partial<BlankLayout>;
    };

/** Whether a problem means the photo should be taken again, rather than the scores dragged into place. */
export function retakePhoto(problem: BlankLayoutProblem): problem is RetakeProblem {
  return (
    problem === 'NO_CARD' ||
    problem === 'CARD_CUT_OFF' ||
    problem === 'TOO_SMALL' ||
    problem === 'TILTED' ||
    problem === 'COLUMN_HIDDEN'
  );
}

const round = (x: number, places: number) => Math.round(x * 10 ** places) / 10 ** places;
const median = (xs: readonly number[]) =>
  [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

/** Where the card's top and bottom edges are looked for, across from the column (its widths). */
const ALONG = [-1.2, -0.8, 0.8, 1.2, 1.6, -1.6, 2, -2];

/** The edges of the card around its column, in column widths from the grid's bottom centre. */
interface Edges {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

/** Steps taken walking out to the card's edge, in column widths. */
const WALK_STEP = 0.02;
/** The mat is dark for at least this far (column widths): printing is never this wide. */
const MAT_RUN = 0.6;

/** The picture the card's edges are looked for in. */
interface EdgePicture {
  /** The light on the paper evened out, as the column was found in. */
  readonly even: GreyImage;
  /**
   * As taken: evening out the light can brighten the weave of a textured mat beside the card to
   * the paper's own level, so the mat is looked for here too.
   */
  readonly raw: GreyImage;
  /** The mat's grey level in `raw`. */
  readonly mat: number;
  /** The column's black, in `even`. */
  readonly black: number;
}
/** The mat as taken is averaged over this far either way (column widths), so its weave is evened. */
const WEAVE = 0.1;
/** As taken, the mat is darker than this share of the way from its own level to the paper's. */
const MAT_SHARE = 0.35;

/**
 * Walk from a point on the card in one direction until the black mat: where it starts, in column
 * widths from the start. 'cut' when the picture ends first (the card is cut off); null when no
 * mat is found within `limit`.
 */
function walkToMat(
  { even, raw, mat, black }: EdgePicture,
  at: (u: number, v: number) => Point,
  from: { u: number; v: number },
  dir: { u: number; v: number },
  limit: number,
): number | 'cut' | null {
  const asTaken = (u: number, v: number) => {
    let sum = 0;
    for (const du of [-WEAVE, -WEAVE / 2, 0, WEAVE / 2, WEAVE]) {
      for (const dv of [-WEAVE, -WEAVE / 2, 0, WEAVE / 2, WEAVE]) {
        const q = at(u + du, v + dv);
        sum += sample(raw, q.x, q.y);
      }
    }
    return sum / 25;
  };
  let paper = 0;
  let rawPaper = 0;
  let run = 0;
  for (let d = 0; d <= limit; d += WALK_STEP) {
    const [u, v] = [from.u + dir.u * d, from.v + dir.v * d];
    const p = at(u, v);
    if (p.x < 1 || p.y < 1 || p.x > even.width - 2 || p.y > even.height - 2) return 'cut';
    const g = sample(even, p.x, p.y);
    const taken = asTaken(u, v);
    // The paper's brightness here, as the brightest seen so far (light falls off across a desk).
    paper = Math.max(paper, g);
    rawPaper = Math.max(rawPaper, taken);
    if (g < black + (paper - black) * 0.45 || taken < mat + (rawPaper - mat) * MAT_SHARE) {
      run += WALK_STEP;
      if (run >= MAT_RUN) return d - run + WALK_STEP;
    } else run = 0;
  }
  return null;
}

/** The card's edges, walked out to from its column on several lines; null if not all found. */
function edgesOf(picture: EdgePicture, pose: CardPose, rows: number): Edges | 'cut' | null {
  const at = poseAt(pose);
  const span = poseSpan(pose);
  const limit = span * 1.5 + 4;
  const sideAt = Array.from({ length: Math.min(rows, 6) }, (_, i) =>
    Math.floor(((i + 0.5) * rows) / Math.min(rows, 6)),
  ).map((k) => (k + 0.5) * pose.pitch);
  const sides = {
    left: sideAt.map((u) => walkToMat(picture, at, { u, v: -0.6 }, { u: 0, v: -1 }, limit)),
    right: sideAt.map((u) => walkToMat(picture, at, { u, v: 0.6 }, { u: 0, v: 1 }, limit)),
  };
  // The card's ends are looked for where there's card: a column close to one side of the card
  // has mat, not paper, a little way past it on that side (#445).
  const reach = (side: readonly (number | 'cut' | null)[]) => {
    const seen = side.filter((x) => typeof x === 'number');
    return seen.length ? 0.6 + median(seen) : Infinity;
  };
  const [left, right] = [reach(sides.left), reach(sides.right)];
  const alongAt = ALONG.filter((v) => v > 0.15 - left && v < right - 0.15)
    .sort((a, b) => Math.abs(a) - Math.abs(b))
    .slice(0, 4);
  const found = {
    ...sides,
    bottom: alongAt.map((v) => walkToMat(picture, at, { u: -0.05, v }, { u: -1, v: 0 }, limit)),
    top: alongAt.map((v) => walkToMat(picture, at, { u: span + 0.05, v }, { u: 1, v: 0 }, limit)),
  };
  const all = [...found.left, ...found.right, ...found.bottom, ...found.top];
  const counted = (xs: (number | 'cut' | null)[]) => xs.filter((x) => typeof x === 'number');
  // Most lines on each side must reach the mat; a line cut off on a side most others reach is
  // printing (a logo, a label) or glare, not the edge.
  for (const side of Object.values(found)) {
    if (counted(side).length * 2 <= side.length) {
      return side.some((x) => x === 'cut') || all.some((x) => x === 'cut') ? 'cut' : null;
    }
  }
  return {
    left: -0.6 - median(counted(found.left)),
    right: 0.6 + median(counted(found.right)),
    bottom: -0.05 - median(counted(found.bottom)),
    top: span + 0.05 + median(counted(found.top)),
  };
}

/** A printed mark in a row: its row (0 = bottom), its centre across the card, and how dark. */
interface Mark {
  readonly row: number;
  readonly v: number;
  readonly dark: number;
}

/** The picture is looked at this many points to a column width when finding printed cells. */
const CELL_RES = 40;
/** A printed mark is at least this dark (0 = the paper, 1 = the column's black). */
const PRINT_DARK = 0.4;
/** Print under glare is paler: enough where every score number is looked for at its own place. */
const PRINT_PALE = 0.15;
/** A cell is at the same place across rows to within this (column widths). */
const SAME_PLACE = 0.15;
/** A cell's printing is in at least this share of the rows. */
const IN_ROWS = 0.6;
/**
 * Score cells are at least this far apart (column widths, about 4 mm): a hole needs room. Of
 * two places closer than this, the darker printing is the cell: a digit, not part of a ring
 * round it that the camera's noise broke off.
 */
const CELL_APART = 0.4;

/**
 * The compact printed marks centred in each row, beside the column: digits, or the rings round
 * them. Row lines, the column and its numbers, and anything bigger than a cell are left out.
 */
function printedMarks(
  grey: GreyImage,
  pose: CardPose,
  rows: number,
  edges: Edges,
  black: number,
  look: { readonly from: number; readonly least: number } = { from: 0, least: PRINT_DARK },
): Mark[] {
  const marks: Mark[] = [];
  const p = pose.pitch;
  const point = poseAt(pose);
  const at = (u: number, v: number) => {
    const q = point(u, v);
    return sample(grey, q.x, q.y);
  };
  const v0 = edges.left + 0.1;
  const w = Math.max(1, Math.floor((edges.right - 0.1 - v0) * CELL_RES));
  const h = Math.max(1, Math.floor(p * CELL_RES));
  for (let row = look.from; row < rows; row++) {
    const values = new Float32Array(w * h);
    const beside: number[] = [];
    for (let y = 0; y < h; y++) {
      const u = row * p + (y + 0.5) / CELL_RES;
      for (let x = 0; x < w; x++) {
        const v = v0 + (x + 0.5) / CELL_RES;
        const g = at(u, v);
        values[y * w + x] = g;
        if (Math.abs(v) > 0.6) beside.push(g);
      }
    }
    // This row's paper, so light falling off across the desk doesn't count as print.
    beside.sort((a, b) => a - b);
    const paper = beside[Math.floor(beside.length * 0.9)] ?? 255;
    if (paper - black < 20) continue;
    const dark = new Uint8Array(w * h);
    for (let i = 0; i < dark.length; i++) {
      dark[i] = (paper - (values[i] ?? 0)) / (paper - black) >= look.least ? 1 : 0;
    }
    const seen = new Uint8Array(w * h);
    const stack: number[] = [];
    for (let start = 0; start < w * h; start++) {
      if (!dark[start] || seen[start]) continue;
      let minX = w;
      let maxX = -1;
      let minY = h;
      let maxY = -1;
      let area = 0;
      let sum = 0;
      stack.push(start);
      seen[start] = 1;
      while (stack.length) {
        const i = stack.pop() ?? 0;
        const x = i % w;
        const y = (i - x) / w;
        area++;
        sum += (paper - (values[i] ?? 0)) / (paper - black);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
          if (n >= 0 && n < w * h && dark[n] && !seen[n]) {
            seen[n] = 1;
            stack.push(n);
          }
        }
      }
      // Touching the row's top or bottom: a row line, or something joined to one.
      if (minY === 0 || maxY === h - 1) continue;
      const tall = (maxY - minY + 1) / CELL_RES;
      const wide = (maxX - minX + 1) / CELL_RES;
      const v = v0 + (minX + maxX + 1) / 2 / CELL_RES;
      const du = (minY + maxY + 1) / 2 / CELL_RES - p / 2;
      if (area < 3 || tall < 0.06 || tall > 0.9 * p || wide > 0.9) continue;
      if (Math.abs(du) > 0.2 * p) continue;
      // The column and its section numbers.
      if (v - wide / 2 < 0.55 && v + wide / 2 > -0.55) continue;
      marks.push({ row, v, dark: sum / area });
    }
  }
  return marks;
}

/** Whether the section column goes on above the top row, as a header cell. */
function columnAbove(
  grey: GreyImage,
  pose: CardPose,
  rows: number,
  levels: { readonly paper: number; readonly black: number },
): boolean {
  const point = poseAt(pose);
  const darker = [0.2, 0.35, 0.5].map((up) => {
    const on = (v: number) => {
      const p = point((rows + up) * pose.pitch, v);
      return sample(grey, p.x, p.y);
    };
    return (on(-0.64) + on(0.64) - on(-0.42) - on(0.42)) / 2;
  });
  return median(darker) > 0.3 * (levels.paper - levels.black);
}

/** Each score cell's place across the card: marks at the same place in most rows. */
function cellPlaces(marks: readonly Mark[], rows: number): number[] {
  if (!marks.length) return [];
  const lo = Math.min(...marks.map((m) => m.v));
  const hi = Math.max(...marks.map((m) => m.v));
  // Every place across the card: the marks near it, in how many rows, and how dark.
  const near: { v: number; rows: number; dark: number }[] = [];
  for (let x = lo; x <= hi + 1e-9; x += 0.01) {
    const here = marks.filter((m) => Math.abs(m.v - x) <= SAME_PLACE / 2);
    const inRows = new Set(here.map((m) => m.row)).size;
    if (inRows < IN_ROWS * rows) continue;
    near.push({
      v: median(here.map((m) => m.v)),
      rows: inRows,
      dark: median(here.map((m) => m.dark)),
    });
  }
  near.sort((a, b) => b.dark - a.dark || b.rows - a.rows);
  const places: number[] = [];
  for (const g of near) {
    if (places.every((v) => Math.abs(v - g.v) >= CELL_APART)) places.push(g.v);
  }
  return places.sort((a, b) => a - b);
}

/** Scores for the cells found, left to right: the regional pattern's when they match it. */
export function proposeScores(across: readonly number[]): { scores: number[]; pattern: boolean } {
  const left = across.filter((v) => v < 0).length;
  const right = across.length - left;
  const pattern = left === REGIONAL_PATTERN.left.length && right === REGIONAL_PATTERN.right.length;
  if (pattern) return { scores: [...REGIONAL_PATTERN.left, ...REGIONAL_PATTERN.right], pattern };
  return { scores: OTHER_SCORES.slice(0, across.length).map(Number), pattern };
}

/** The card's corners in the picture, from its edges around the column. */
function cornersOf(pose: CardPose, e: Edges): CardCorners {
  // With a camera not square to the card, its corners make a trapezoid in the picture.
  const at = poseAt(pose);
  return {
    topLeft: at(e.top, e.left),
    topRight: at(e.top, e.right),
    bottomRight: at(e.bottom, e.right),
    bottomLeft: at(e.bottom, e.left),
  };
}

/**
 * A card with no black column, found by its edges instead: the largest light shape on the mat,
 * its corners the furthest points along its own diagonals. Null when there's no such shape, or
 * it touches the picture's edge.
 */
export function cardByEdges(frame: RgbaImage): CardCorners | null {
  const grey = toGrey(frame, 'luma');
  const scale = Math.max(1, Math.floor(Math.max(grey.width, grey.height) / 320));
  const small = shrink(grey, scale);
  return outlineOf(small, scale, otsu(small));
}

/**
 * The corners of the largest shape lighter than `threshold` in a picture made `scale` times
 * smaller, in the full picture's pixels. Null when there's no such shape, or it touches the edge.
 */
export function outlineOf(small: GreyImage, scale: number, threshold: number): CardCorners | null {
  const { width: w, height: h, data } = small;
  const seen = new Uint8Array(w * h);
  let best: number[] = [];
  let touches = false;
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || (data[start] ?? 0) <= threshold) continue;
    const pixels: number[] = [];
    let edge = false;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop() ?? 0;
      pixels.push(i);
      const x = i % w;
      const y = (i - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
      for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (n >= 0 && n < w * h && !seen[n] && (data[n] ?? 0) > threshold) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    if (pixels.length > best.length) {
      best = pixels;
      touches = edge;
    }
  }
  if (best.length < (w * h) / 50 || touches) return null;
  // The shape's own axes: the long one up the card.
  let sx = 0;
  let sy = 0;
  for (const i of best) {
    sx += i % w;
    sy += Math.floor(i / w);
  }
  const cx = sx / best.length;
  const cy = sy / best.length;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const i of best) {
    const dx = (i % w) - cx;
    const dy = Math.floor(i / w) - cy;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  let up = { x: Math.cos(angle), y: Math.sin(angle) };
  // Upright: the long axis points up the picture (the card is held roughly upright).
  if (Math.abs(up.x) > Math.abs(up.y)) up = { x: -up.y, y: up.x };
  if (up.y > 0) up = { x: -up.x, y: -up.y };
  const right = { x: -up.y, y: up.x };
  const furthest = (a: number, b: number) => {
    let top = -Infinity;
    let at = { x: 0, y: 0 };
    for (const i of best) {
      const dx = (i % w) - cx;
      const dy = Math.floor(i / w) - cy;
      const along = a * (dx * right.x + dy * right.y) + b * (dx * up.x + dy * up.y);
      if (along > top) {
        top = along;
        at = { x: ((i % w) + 0.5) * scale, y: (Math.floor(i / w) + 0.5) * scale };
      }
    }
    return at;
  };
  return {
    topLeft: furthest(-1, 1),
    topRight: furthest(1, 1),
    bottomRight: furthest(1, -1),
    bottomLeft: furthest(-1, -1),
  };
}

/** Read a blank card's layout from one photo of it on the black mat. */
export function readBlankLayout(frame: RgbaImage): BlankLayoutResult {
  const byEdges = (problem: BlankLayoutProblem): BlankLayoutResult => {
    const corners = cardByEdges(frame);
    return { ok: false, problem, found: corners ? { corners } : {} };
  };
  const counted = findRows(frame);
  if (!counted.ok) {
    if (counted.reason === 'NO_CARD') {
      return cardByEdges(frame) ? byEdges('NO_COLUMN') : byEdges('NO_CARD');
    }
    if (counted.reason === 'UNSURE') return byEdges('NO_ROWS');
    return { ok: false, problem: counted.reason, found: {} };
  }
  // The column, its rows and the camera's lean as findRows placed them from the printed row
  // lines: measuring the column again could end it inside a large section number (#194).
  const { pose } = counted;
  let { rows } = counted;
  // As findRows saw it: the light on the paper evened out (#270).
  const raw = toGrey(frame, 'luma');
  const light = paperLight(raw);
  const grey = evenLight(raw, light);
  const edges = edgesOf({ even: grey, raw, mat: light.mat, black: counted.black }, pose, rows);
  if (edges === 'cut') return { ok: false, problem: 'CARD_CUT_OFF', found: { rows } };
  if (!edges) return byEdges('NO_ROWS');

  // Millimetres, the card's size rounded to whole ones. The grid stays in the reader's own
  // units, so it reads marked cards of this design the way it read the blank one.
  const unit = COLUMN_MM / (trueColumnWidth(grey, pose, rows, counted) ?? 1);
  const card = {
    width_mm: Math.max(1, Math.round((edges.right - edges.left) * unit)),
    height_mm: Math.max(1, Math.round((edges.top - edges.bottom) * unit)),
  };
  const sized: Edges = {
    ...edges,
    right: edges.left + card.width_mm / unit,
    top: edges.bottom + card.height_mm / unit,
  };
  const corners = cornersOf(pose, sized);
  // Rows the card has room for above those counted, and one below.
  const room = Math.max(0, Math.floor((sized.top - rows * pose.pitch) / pose.pitch));
  const across = cellPlaces(printedMarks(grey, pose, rows, sized, counted.black), rows);
  const marks = printedMarks(grey, pose, rows + room, sized, counted.black, {
    from: -1,
    least: PRINT_PALE,
  });
  const printed = (row: number) =>
    across.length >= LAYOUT_COLUMNS.min &&
    across.every((v) => marks.some((m) => m.row === row && Math.abs(m.v - v) <= SAME_PLACE / 2));
  // The score numbers in what was taken for the header cell, with no column above them: the
  // column has no header cell, and that's its top row.
  const noHeader =
    printed(rows) && !printed(rows + 1) && !columnAbove(grey, pose, rows + 1, counted);
  // Score numbers past the column's ends otherwise: glare hides part of it, so the rows counted
  // are only some of the card's. Never offered as the whole card (#445).
  if (printed(-1) || (printed(rows) && !noHeader)) return byEdges('COLUMN_HIDDEN');
  if (noHeader) rows += 1;
  const grid: TeachGrid = {
    ...(noHeader && { header_rows: 0 }),
    origin_x_mm: round(-edges.left * unit, 2),
    origin_y_mm: round(-edges.bottom * unit, 2),
    unit_mm: round(unit, 3),
    row_mm: round(pose.pitch * unit, 2),
  };
  const straight = straightenCard(frame, corners, card);
  if (!straight) return { ok: false, problem: 'NO_ROWS', found: { rows, corners, card } };
  const found = { rows, corners, card, grid, straight };

  if (across.length < LAYOUT_COLUMNS.min || across.length > LAYOUT_COLUMNS.max) {
    return { ok: false, problem: 'NO_SCORES', found };
  }
  const { scores, pattern } = proposeScores(across);
  const columns = across.map((v, i) => ({
    score: scores[i] ?? i,
    x_mm: round(grid.origin_x_mm + v * unit, 1),
  }));
  return { ok: true, layout: { ...found, columns, pattern } };
}

/** What the person chose on the confirmation screen. */
export interface BlankChoice {
  readonly id: string;
  readonly name: string;
  readonly columns: readonly TeachColumn[];
  readonly marking_style: MarkingStyle;
  readonly correction_rules: CardProfile['correction_rules'];
  /** How the card is found at the scan desk. Unset: by its black column. */
  readonly locator?: TeachLayout['locator'];
  /** The radius of the area read in each cell. Unset: the marking style's own. */
  readonly cell_mm?: number;
}

/**
 * The card profile a blank card's layout makes: read by its black column, with the marking
 * style's starting thresholds, tuned on no marked cards yet. Always `assisted`: a person
 * confirms every card it reads.
 */
export function profileFromBlank(
  layout: Pick<BlankLayout, 'card' | 'rows' | 'grid'>,
  choice: BlankChoice,
  tuned: { readonly drawn: boolean; readonly date?: string },
): CardProfile {
  const start = MARKING_STYLE_THRESHOLDS[choice.marking_style];
  return taughtProfile(
    {
      id: choice.id,
      name: choice.name,
      card: layout.card,
      rows: layout.rows,
      locator: choice.locator ?? 'black-column',
      grid: layout.grid,
      columns: [...choice.columns],
      cell_mm: choice.cell_mm ?? CELL_MM[choice.marking_style],
      marking_style: choice.marking_style,
      correction_rules: choice.correction_rules,
    },
    {
      mark: start.mark,
      confidence_gap: start.confidence_gap,
      tuned_from: {
        source: tuned.drawn ? 'synthetic' : 'real',
        cards: 0,
        rows: 0,
        rows_read: 0,
        wrong_auto_accepts: 0,
        ...(tuned.date !== undefined && { date: tuned.date }),
      },
    },
  );
}
