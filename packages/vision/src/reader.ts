/**
 * Read a punched regional card from a camera frame (architecture §5.3).
 *
 * The card locates itself: its black section column is the one large, long, dark shape inside
 * the white card, so its position, angle and width give the whole grid. Everything is measured
 * in column widths, so camera height and zoom don't matter, and no marker mat is needed. The
 * card sits on a matte black backing, so a hole reads as black.
 *
 * 0. Even out the light on the card's paper (#270, light.ts): paper in shadow reads as paper in
 *    the light, and the mat is left as it is.
 * 1. Find the column (on a shrunk copy, for speed), then refine its edges and ends at full size.
 *    A column a camera shows lifted towards grey is found relative to the card's own paper
 *    (#275).
 *    If the column doesn't add up, it is measured again as one whose white section numbers
 *    reach nearly to its edges (#178).
 * 2. Find the row pitch from the printed row lines beside the column.
 * 3. Measure each value cell's darkness, normalised between the card's paper and the black of
 *    the column (or of the mat beside the card, when the column is lifted towards grey), then
 *    decide each row with {@link decodeRow}. What was measured (the mat, the paper, the column,
 *    the card's size, sharpness) is kept with the reading.
 *
 * Assumes the card is roughly upright (the header at the top, within about 45°), as the rough
 * guide on the mat keeps it.
 */
import { cardProfile, type CardProfile } from '@tscore/core';
import {
  otsu,
  sample,
  shrink,
  toGrey,
  type Channel,
  type GreyImage,
  type RgbaImage,
} from './image.js';
import {
  besideShift,
  blankReferenceFor,
  RING_SECTORS,
  type BlankReference,
} from './blank-reference.js';
import {
  evenLight,
  matLevelAround,
  paperLight,
  relativeToPaper,
  type PaperLight,
} from './light.js';
import { cardSize, edgeSharpness, roundedMeasures, type FrameMeasures } from './measure.js';
import { decodeRow, EDGE_DAMAGED, PROBABLE, sumRow, type RowFlag } from './row-decision.js';
import { edgeMarks, type CardSides, type RowEdges } from './edges.js';
import { inkRows } from './ink-rows.js';
import { rowHoles, settledByHoles, withHolesChecked } from './row-holes.js';
import {
  adaptiveLimits,
  cardThreshold,
  rowThreshold,
  type AdaptiveThresholds,
  type RowThreshold,
} from './thresholds.js';

/**
 * What the reader needs from a card profile (presets/card-profiles/, #105): geometry in column
 * widths from the column's centre line, and the reading thresholds.
 */
export interface ReaderProfile {
  readonly id: string;
  readonly rows: number;
  /** Score values, in the order of `cellOffsets`. */
  readonly values: readonly number[];
  /** Each value cell's centre across the card (negative = left of the column). */
  readonly cellOffsets: readonly number[];
  /** Expected row height, used as the starting point for the search. */
  readonly pitch: number;
  /** Radius of the hole-sized area measured in each cell. */
  readonly cellRadius: number;
  /** A cell darker than this (on the 0–1 scale) counts as punched. */
  readonly markThreshold: number;
  /** Below this margin a row is LOW_CONF: torn or partial holes go to a person. */
  readonly minMargin: number;
  /**
   * Limits for setting each row's threshold from its own cells (#285); null: every row uses
   * `markThreshold`.
   */
  readonly adaptive: AdaptiveThresholds | null;
  /** The colour darkness is measured in. */
  readonly channel: Channel;
  /** Whether all-but-one marks read as a correction to the unmarked value. */
  readonly inverseCorrections: boolean;
  /**
   * A gate trial's card (ADR 0018): a row's score is the sum of its marked cells (see
   * {@link sumRow}), with no corrections. Set by the desk for a gate event; unset: one value.
   */
  readonly sumMarks?: boolean;
  /**
   * Where the card's edges are, from the profile's grid on the card (#317): half-moon holes
   * punched over them are read. Unset: the edges aren't traced.
   */
  readonly sides?: CardSides | null;
  /**
   * Pen-marked cards (#398): a thin stroke across a number, or a ring drawn round it, counts as a
   * mark as well as ink over it. Unset or false: a cell is its disc's average change only.
   */
  readonly penMarks?: boolean;
  /**
   * How much of the column sits above the top row line, in rows: 1, a header cell (the regional
   * card); 0, a column whose colour starts at the first row (the Canberra card). Unset: 1.
   */
  readonly headerRows?: number;
  /**
   * How far, in column widths, the value cell nearest the section column on each side is also
   * read moved towards the column (#442): a hole punched hard against the column falls mostly
   * outside the cell's own disc. Unset or 0: each cell is read at its own place only.
   */
  readonly besideColumn?: number;
  /**
   * Whether the blank card's picture is read as printing every row alike (#442): each point
   * takes the darker rows' print, so glare over some of its rows isn't read as marks on a real
   * card. Pen-marked cards always are.
   */
  readonly evenPrint?: boolean;
}

/** A punched hole's radius, from the cell's measured area (#317). */
export function holeRadius(profile: Pick<ReaderProfile, 'cellRadius'>): number {
  return (profile.cellRadius * 4) / 3;
}

/** The card's edges, in column widths either side of the column's centre line, if known (#317). */
function sidesOf(profile: CardProfile): CardSides | null {
  const g = profile.grid.on_card;
  if (!g || !(g.unit_mm > 0)) return null;
  return {
    left: g.origin_x_mm / g.unit_mm,
    right: (profile.card.width_mm - g.origin_x_mm) / g.unit_mm,
  };
}

/**
 * The reader's view of a card profile. Only cards this reader can find are accepted: by their
 * black section column, by their outline and print (`readCardByPrint`), or by the four corners the
 * desk clicks (`readCardFromCorners`). Punched, pen-hole and ink marks are all read as change from the
 * blank card, with the profile's thresholds and colour.
 */
export function readerProfile(profile: CardProfile): ReaderProfile {
  if (profile.locator === 'corner-markers') {
    throw new Error(`Card profile ${profile.id}: ${profile.locator} cards can't be read yet.`);
  }
  return {
    id: profile.id,
    rows: profile.rows,
    values: profile.columns.map((c) => c.score),
    cellOffsets: profile.columns.map((c) => c.across),
    pitch: profile.grid.row_pitch,
    cellRadius: profile.grid.cell_radius,
    markThreshold: profile.thresholds.mark,
    minMargin: profile.thresholds.confidence_gap,
    adaptive: adaptiveLimits(profile.thresholds.mark, profile.thresholds.adaptive),
    channel: profile.thresholds.colour_channel,
    inverseCorrections: profile.correction_rules === 'inverse-all-but-one',
    sides: sidesOf(profile),
    penMarks: profile.marking_style === 'ink',
    headerRows: profile.grid.header_rows ?? 1,
    ...(profile.grid.beside_column && { besideColumn: profile.grid.beside_column }),
    ...(profile.grid.even_print && { evenPrint: true }),
  };
}

function builtIn(id: string): ReaderProfile {
  const profile = cardProfile(id);
  if (!profile) throw new Error(`Card profile ${id} is not installed.`);
  return readerProfile(profile);
}

/** The regional card: `0 1 | SECTN | 2 3 5`, 16 rows (presets/card-profiles/regional-16.json). */
export const REGIONAL_16: ReaderProfile = builtIn('regional-16');

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Where the card is in the frame. */
export interface CardPose {
  /** The column's centre line at its bottom end (bottom of the last row). */
  readonly bottom: Point;
  /** Unit vector up the column (towards the header). */
  readonly up: Point;
  /** Unit vector across, to the card's right (towards 2 3 5). */
  readonly right: Point;
  /** Column width in pixels. */
  readonly width: number;
  /** Row height in column widths. */
  readonly pitch: number;
  /** The column's length in pixels. */
  readonly length: number;
  /**
   * How far the camera leans from square to the card along its column (#194), placed from the
   * printed row lines: the card's scale across falls by this share for each column width up the
   * picture from the grid's bottom, and its rows' heights by about twice that. 0 or unset: the
   * camera is square to the card, and the grid is even. With a lean, `width` and `pitch` are the
   * column's width at the grid's bottom and the card's true row height.
   */
  readonly lean?: number;
}

/**
 * The picture's point at a place on the card: `u` up from the grid's bottom and `v` across from
 * the column's centre line, in the card's column widths. With a lean (#194), places further up
 * the card are nearer together in the picture, as a camera that isn't square to the card sees
 * them; without one, the grid is even.
 */
export function poseAt(pose: CardPose): (u: number, v: number) => Point {
  const { bottom, up, right, width } = pose;
  const m = pose.lean ?? 0;
  return (u, v) => {
    const along = u / (1 + m * u);
    const across = v * (1 - m * along);
    return {
      x: bottom.x + (up.x * along + right.x * across) * width,
      y: bottom.y + (up.y * along + right.y * across) * width,
    };
  };
}

/** The column's length, from the grid's bottom to its top, in the card's column widths. */
export function poseSpan(pose: CardPose): number {
  const u = pose.length / pose.width;
  return u / (1 - (pose.lean ?? 0) * u);
}

export interface RowReading {
  /** Section number, from 1. */
  readonly section: number;
  /** Each value cell's darkness: 0 = paper, 1 = as dark as the column. */
  readonly darkness: readonly number[];
  readonly punched: readonly boolean[];
  /** The score read, or null with a flag. */
  readonly value: number | null;
  readonly inverse: boolean;
  /**
   * Why the row isn't read clearly. PROBABLE (#315): one clear winner, its likely score in
   * `value`, for a person to confirm; never saved by itself. EDGE_DAMAGED (#317): the card's edge
   * is torn or bitten beside the row, so a mark there can't be told.
   */
  readonly flag?: RowFlag | 'LOW_CONF' | typeof PROBABLE | typeof EDGE_DAMAGED;
  /** A probable score read from a half-moon punched over this edge of the card (#317). */
  readonly edge?: 'left' | 'right';
  /** How clearly punched and unpunched cells differ (0 = not at all, 1 = perfectly). */
  readonly margin: number;
  /** The threshold the row was read with, and where it came from (#285). */
  readonly threshold?: RowThreshold;
}

export interface CardReading {
  readonly profile: string;
  readonly pose: CardPose;
  readonly rows: readonly RowReading[];
  /** Darkness levels used: paper and black, in grey levels. */
  readonly paper: number;
  readonly black: number;
  /** What was measured on the frame (#275): the camera's levels and sharpness. */
  readonly measured?: FrameMeasures;
  /** Which way of finding the column found it (#444): for {@link ReadOptions.lookFirst}. */
  readonly look?: number;
}

export type ReadResult =
  | { readonly ok: true; readonly card: CardReading }
  | {
      readonly ok: false;
      /** UNSURE: a card is there but its grid doesn't add up (blur, glare, a fold): try again. */
      readonly reason: 'NO_CARD' | 'CARD_CUT_OFF' | 'TOO_SMALL' | 'TILTED' | 'UNSURE';
    };

/**
 * A column whose black is further than this share of the way from the mat to the paper is one a
 * camera has lifted towards grey (#275): holes are then read against the mat, not the column.
 */
const LIFTED = 0.3;

/** The regional card's punch threshold (its profile's `thresholds.mark`). */
export const PUNCH_THRESHOLD = REGIONAL_16.markThreshold;
/** The regional card's least margin (its profile's `thresholds.confidence_gap`). */
export const MIN_MARGIN = REGIONAL_16.minMargin;

/**
 * An unmarked cell must look blank: changed from the blank card by less than this share of the
 * mark threshold. The printed digit is in the reference, so a blank cell reads near 0; a cell
 * part-way (a torn or half-made hole, a smudge, a faint mark) goes to a person.
 */
const PARTIAL = 0.5;

/**
 * A row not read clearly is probable (#315) when one cell is at least this share of the mark
 * (0.4 on a punched card), at least PROBABLE_RATIO times the next cell, and every other cell is
 * near blank (under the floor). Starting numbers, to be set on the bench.
 */
export const PROBABLE_SHARE = 0.72;
export const PROBABLE_RATIO = 3;

/**
 * The one clear winner of a row not read clearly (#315), or null: a cell well marked, at least
 * PROBABLE_RATIO times the next one, with every other cell near blank. A hole sitting between two
 * cells (both about 0.3), no mark at all, or two marks are never probable.
 */
export function probableCell(
  darkness: readonly number[],
  mark: number,
  limits?: AdaptiveThresholds | null,
): number | null {
  if (darkness.length < 2) return null;
  const floor = limits?.floor ?? mark * 0.5;
  let top = -1;
  for (let i = 0; i < darkness.length; i++) {
    if (top < 0 || (darkness[i] ?? 0) > (darkness[top] ?? 0)) top = i;
  }
  const winner = darkness[top] ?? 0;
  const next = Math.max(...darkness.filter((_, i) => i !== top));
  if (winner < mark * PROBABLE_SHARE) return null;
  if (next * PROBABLE_RATIO > winner || next >= floor) return null;
  return top;
}

/** The work size for finding the card: about 320 pixels on the long side. */
const WORK_SIZE = 320;

interface Blob {
  readonly pixels: number[];
  readonly touchesEdge: boolean;
  /** The longer side of the box it fits in, in pixels. */
  readonly extent: number;
}

/** Dark connected regions of a thresholded image (4-connected). */
function darkBlobs(img: GreyImage, threshold: number, minArea: number): Blob[] {
  const { width: w, height: h, data } = img;
  const seen = new Uint8Array(w * h);
  const blobs: Blob[] = [];
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || (data[start] ?? 0) > threshold) continue;
    const pixels: number[] = [];
    let touchesEdge = false;
    let [x0, x1, y0, y1] = [w, 0, h, 0];
    stack.push(start);
    seen[start] = 1;
    const visit = (n: number) => {
      if (!seen[n] && (data[n] ?? 0) <= threshold) {
        seen[n] = 1;
        stack.push(n);
      }
    };
    while (stack.length) {
      const p = stack.pop() ?? 0;
      pixels.push(p);
      const x = p % w;
      const y = (p - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesEdge = true;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (y > 0) visit(p - w);
      if (y < h - 1) visit(p + w);
    }
    if (pixels.length >= minArea) {
      blobs.push({ pixels, touchesEdge, extent: Math.max(x1 - x0, y1 - y0) + 1 });
    }
  }
  return blobs;
}

/** The dark areas, closed then opened by `r` pixels: 0 where dark, 255 where light. */
function open(img: GreyImage, threshold: number, r: number): GreyImage {
  const { width: w, height: h } = img;
  let dark = new Uint8Array(w * h);
  for (let i = 0; i < dark.length; i++) dark[i] = (img.data[i] ?? 0) <= threshold ? 1 : 0;
  // Each pixel's count of dark pixels within r: summed along each row, then down each column.
  // `grow`: dark where any is (dilate); otherwise dark where all are (erode).
  const rowSums = new Uint16Array(w * h);
  const columnSums = new Uint16Array(w);
  const pass = (src: Uint8Array, grow: boolean) => {
    for (let y = 0; y < h; y++) {
      const o = y * w;
      let sum = 0;
      for (let x = 0; x < Math.min(r, w); x++) sum += src[o + x] ?? 0;
      for (let x = 0; x < w; x++) {
        if (x + r < w) sum += src[o + x + r] ?? 0;
        if (x - r - 1 >= 0) sum -= src[o + x - r - 1] ?? 0;
        rowSums[o + x] = sum;
      }
    }
    const out = new Uint8Array(w * h);
    columnSums.fill(0);
    for (let y = 0; y < Math.min(r, h); y++) {
      for (let x = 0; x < w; x++) columnSums[x] = (columnSums[x] ?? 0) + (rowSums[y * w + x] ?? 0);
    }
    for (let y = 0; y < h; y++) {
      if (y + r < h) {
        const o = (y + r) * w;
        for (let x = 0; x < w; x++) columnSums[x] = (columnSums[x] ?? 0) + (rowSums[o + x] ?? 0);
      }
      if (y - r - 1 >= 0) {
        const o = (y - r - 1) * w;
        for (let x = 0; x < w; x++) columnSums[x] = (columnSums[x] ?? 0) - (rowSums[o + x] ?? 0);
      }
      const down = Math.min(h, y + r + 1) - Math.max(0, y - r);
      const o = y * w;
      for (let x = 0; x < w; x++) {
        const count = columnSums[x] ?? 0;
        const size = (Math.min(w, x + r + 1) - Math.max(0, x - r)) * down;
        out[o + x] = (grow ? count > 0 : count === size) ? 1 : 0;
      }
    }
    return out;
  };
  // Close first (dilate, erode): fills the white section numbers, so the column stays whole.
  dark = pass(dark, true);
  dark = pass(dark, false);
  // Then open (erode, dilate): removes thin printed lines.
  dark = pass(dark, false);
  dark = pass(dark, true);
  const data = new Uint8Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = dark[i] ? 0 : 255;
  return { width: w, height: h, data };
}

interface Axis {
  readonly cx: number;
  readonly cy: number;
  readonly up: Point;
  readonly length: number;
  readonly width: number;
}

/** A run across a shape at one place along it: where it starts and ends across. */
interface Run {
  readonly along: number;
  readonly from: number;
  readonly to: number;
}

/** The middle value of some numbers (the upper middle of an even count). */
function middleOf(xs: readonly number[]): number {
  return [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
}

/**
 * Pixels this far apart across a shape still belong to one run: a pixel apart along a slanted
 * line can be up to √2 apart across it.
 */
const RUN_GAP = 2;

/** A run wider than this share of the column's own width has a hole against it. */
const HOLED_RUN = 1.25;

/**
 * The column alone in a shape that may have holes joined to its sides (the VIC card's 1 and 2
 * cells sit half a column from its edges, and a hole punched a little off its cell touches it).
 * Across the shape at each place along it, the run through its middle; the column is as wide as
 * most runs, and its centre line is the straight line through the middles of the runs no hole
 * has widened. Null when too few runs are found to tell.
 *
 * A shape's main axis alone (`axisOf`) is pulled by such holes: widened to twice the column's
 * width it isn't long and thin enough to be the column, and tilted by holes towards one end on
 * one side and the other end on the other, its row lines are looked for inside the column.
 */
function columnCore(blob: Blob, w: number, axis: Axis): { axis: Axis; area: number } | null {
  const { up } = axis;
  const right = { x: -up.y, y: up.x };
  const places = new Map<number, number[]>();
  const all: number[] = [];
  for (const p of blob.pixels) {
    const dx = (p % w) - axis.cx;
    const dy = Math.floor(p / w) - axis.cy;
    const along = Math.round(dx * up.x + dy * up.y);
    const across = dx * right.x + dy * right.y;
    all.push(across);
    let at = places.get(along);
    if (!at) places.set(along, (at = []));
    at.push(across);
  }
  // Most of the shape is the column: its middle across is inside the column.
  const middle = middleOf(all);
  const runs: Run[] = [];
  for (const [along, xs] of places) {
    xs.sort((a, b) => a - b);
    let k = 0;
    for (let i = 1; i < xs.length; i++) {
      if (Math.abs((xs[i] ?? 0) - middle) < Math.abs((xs[k] ?? 0) - middle)) k = i;
    }
    if (Math.abs((xs[k] ?? 0) - middle) > RUN_GAP) continue;
    let lo = k;
    let hi = k;
    while (lo > 0 && (xs[lo] ?? 0) - (xs[lo - 1] ?? 0) <= RUN_GAP) lo--;
    while (hi < xs.length - 1 && (xs[hi + 1] ?? 0) - (xs[hi] ?? 0) <= RUN_GAP) hi++;
    runs.push({ along, from: xs[lo] ?? 0, to: xs[hi] ?? 0 });
  }
  const MIN_RUNS = 10;
  if (runs.length < MIN_RUNS) return null;
  const runWidth = (r: Run) => r.to - r.from + 1;
  const width = middleOf(runs.map(runWidth));
  // Its length: where the runs are at least half the column's width, less the odd stray one.
  const kept = runs
    .filter((r) => runWidth(r) >= width / 2)
    .map((r) => r.along)
    .sort((a, b) => a - b);
  if (kept.length < MIN_RUNS) return null;
  const first = kept[Math.floor(kept.length * 0.005)] ?? 0;
  const last = kept[Math.min(kept.length - 1, Math.floor(kept.length * 0.995))] ?? 0;
  const inside = runs.filter((r) => r.along >= first && r.along <= last);
  // The centre line: least squares through the middles of the runs no hole has widened.
  const clean = inside.filter((r) => runWidth(r) <= width * HOLED_RUN);
  if (clean.length < MIN_RUNS) return null;
  let sa = 0;
  let sc = 0;
  let saa = 0;
  let sac = 0;
  for (const r of clean) {
    const c = (r.from + r.to) / 2;
    sa += r.along;
    sc += c;
    saa += r.along * r.along;
    sac += r.along * c;
  }
  const n = clean.length;
  const slope = (n * sac - sa * sc) / Math.max(1e-9, n * saa - sa * sa);
  const offset = (sc - slope * sa) / n;
  const mid = (first + last) / 2;
  const across = offset + slope * mid;
  const tilted = { x: up.x + slope * right.x, y: up.y + slope * right.y };
  const norm = Math.hypot(tilted.x, tilted.y);
  // Its area for the fill check: each run counted no wider than a hole could leave it.
  const area = inside.reduce((sum, r) => sum + Math.min(runWidth(r), width * 1.5), 0);
  return {
    axis: {
      cx: axis.cx + up.x * mid + right.x * across,
      cy: axis.cy + up.y * mid + right.y * across,
      up: { x: tilted.x / norm, y: tilted.y / norm },
      length: last - first + 1,
      width,
    },
    area,
  };
}

/** A blob's main axis (PCA), with its length and width along and across it. */
function axisOf(blob: Blob, w: number): Axis {
  let sx = 0;
  let sy = 0;
  for (const p of blob.pixels) {
    sx += p % w;
    sy += Math.floor(p / w);
  }
  const n = blob.pixels.length;
  const cx = sx / n;
  const cy = sy / n;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const p of blob.pixels) {
    const dx = (p % w) - cx;
    const dy = Math.floor(p / w) - cy;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  let up = { x: Math.cos(angle), y: Math.sin(angle) };
  if (up.y > 0) up = { x: -up.x, y: -up.y };
  const along: number[] = [];
  const across: number[] = [];
  for (const p of blob.pixels) {
    const dx = (p % w) - cx;
    const dy = Math.floor(p / w) - cy;
    along.push(dx * up.x + dy * up.y);
    across.push(-dx * up.y + dy * up.x);
  }
  along.sort((a, b) => a - b);
  across.sort((a, b) => a - b);
  const q = (xs: number[], f: number) =>
    xs[Math.min(xs.length - 1, Math.floor(f * xs.length))] ?? 0;
  return {
    cx,
    cy,
    up,
    length: q(along, 0.995) - q(along, 0.005),
    width: q(across, 0.98) - q(across, 0.02),
  };
}

/**
 * How the column is looked for on the shrunk picture: shrunk by averaging, or keeping each
 * patch's darker pixels (so white section numbers don't lighten a column that prints dark grey
 * on camera, #208); and the dark cut-off, as a share of the way from the picture's black (the
 * mat) to Otsu's split between dark and light.
 */
interface Look {
  /** `relative`: the picture relative to its paper, dark where a patch is wholly grey. */
  /**
   * `shaded`: the picture relative to its paper, dark where a patch is wholly darker than
   * {@link SHADED_BAND}'s top: a column black in parts and lifted to grey by glare in others.
   */
  readonly shrink: 'mean' | 'dark' | 'relative' | 'shaded';
  readonly share: number;
}

/**
 * The ways the column is looked for, in turn until a card is read. The first is how it always
 * was, so every card that read before reads exactly as it did. Some cards' black column prints
 * dark grey on camera, about 60 to the mat's 5: at the first cut-off it breaks into pieces or
 * vanishes, so it is looked for again on a dark-favouring shrink and at higher cut-offs (#208).
 * A camera that lifts its blacks can show the column at 0.4 of the paper or more, as light as or
 * lighter than the card's printing (#275): it is looked for second, relative to the card's own paper, as the
 * long stripe that is wholly grey. Black and dark grey columns aren't grey enough to be seen
 * that way, so they read as they did.
 */
const LOOKS: readonly Look[] = [
  { shrink: 'mean', share: 0.6 },
  { shrink: 'relative', share: 0.5 },
  { shrink: 'dark', share: 0.6 },
  { shrink: 'dark', share: 0.8 },
  { shrink: 'mean', share: 0.8 },
  { shrink: 'mean', share: 0.95 },
  // Last, so every card that read before reads exactly as it did: a glossy column with a band
  // of glare across part of it (the VIC card under the document camera's light), black at its
  // ends and grey in the band, which no single cut-off takes in whole.
  { shrink: 'shaded', share: 0.5 },
];

/**
 * A column a camera has lifted towards grey (#275) lets through this share of the paper's light:
 * darker than the paper, lighter than the holes. From 0.33 it takes in a column at 0.4 of the
 * paper, which the whole-frame looks find only now and then (#276's bench).
 */
const LIFTED_BAND = [0.33, 0.9] as const;

/**
 * A column part black and part lifted by glare lets through up to this share of the paper's
 * light: the VIC card's glare band reaches about 0.4 of it. Printed digits and row lines leave a
 * lighter point in every patch they cross, so they aren't taken in.
 */
const SHADED_BAND = [0, 0.6] as const;

/** Whether a look is made relative to the card's paper: the lifted and the shaded looks. */
function relativeLook(look: Look): boolean {
  return look.shrink === 'relative' || look.shrink === 'shaded';
}

/**
 * A smaller copy of a picture relative to its paper: dark (0) where a patch is wholly as grey as
 * a lifted column, light (255) elsewhere. The column then stands out whole, while the printing,
 * the holes and their edges, each with a darker or a paper-white point in every patch, are left
 * out.
 */
function lifted(
  relative: GreyImage,
  factor: number,
  band: readonly [number, number] = LIFTED_BAND,
): GreyImage {
  const f = Math.max(1, Math.floor(factor));
  const w = Math.floor(relative.width / f);
  const h = Math.floor(relative.height / f);
  const lo = 255 * band[0];
  const hi = 255 * band[1];
  const d = relative.data;
  const out = new Uint8Array(w * h).fill(255);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let grey = true;
      for (let dy = 0; dy < f && grey; dy++) {
        const row = (y * f + dy) * relative.width + x * f;
        for (let dx = 0; dx < f; dx++) {
          const v = d[row + dx] as number;
          if (v < lo || v > hi) {
            grey = false;
            break;
          }
        }
      }
      if (grey) out[y * w + x] = 0;
    }
  }
  return { width: w, height: h, data: out };
}

/**
 * The lifted picture without its lone grey patches: printed rings and lines leave one here and
 * there, and the widest closing, which bridges a column broken by large section numbers (the TAS
 * card), would join them to the column and widen it (#276's bench). Kept: dark patches with at
 * least three dark neighbours.
 */
function despeckled(img: GreyImage): GreyImage {
  const { width: w, height: h, data } = img;
  const out = data.slice();
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (data[y * w + x]) continue;
      let neighbours = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx || dy) && !data[(y + dy) * w + x + dx]) neighbours++;
        }
      }
      if (neighbours < 3) out[y * w + x] = 255;
    }
  }
  return { width: w, height: h, data: out };
}

/** A column found, and whether as a column lifted towards grey (the relative look, #275). */
type FoundColumn =
  { axis: Axis; scale: number; lifted: boolean } | { reason: 'NO_CARD' | 'CARD_CUT_OFF' };

/**
 * A finder for the section column in a picture: long, straight, thick, and wholly inside the
 * frame. Each look's shrunk picture is made once.
 */
function columnFinder(
  grey: GreyImage,
  relative?: () => GreyImage,
): (radius: number, look: Look) => FoundColumn {
  const scale = Math.max(1, Math.floor(Math.max(grey.width, grey.height) / WORK_SIZE));
  const smalls = new Map<
    Look['shrink'],
    { small: GreyImage; black: number; light: number; bright: number }
  >();
  const found = new Map<string, FoundColumn>();
  const despeckledSmalls = new Map<Look['shrink'], GreyImage>();
  return (radius, look) => {
    const key = `${radius} ${look.shrink} ${look.share}`;
    const known = found.get(key);
    if (known) return known;
    let shrunk = smalls.get(look.shrink);
    if (!shrunk) {
      const small =
        look.shrink === 'relative'
          ? lifted(relative?.() ?? grey, scale)
          : look.shrink === 'shaded'
            ? lifted(relative?.() ?? grey, scale, SHADED_BAND)
            : look.shrink === 'mean'
              ? shrink(grey, scale)
              : shrinkDark(grey, scale);
      // Near-black only: the column and the mat are black, printed rings and lines mid-grey.
      const sorted = Uint8Array.from(small.data).sort();
      shrunk = {
        small,
        black: sorted[Math.floor(sorted.length * 0.02)] ?? 0,
        light: otsu(small),
        bright: sorted[Math.floor(sorted.length * 0.98)] ?? 0,
      };
      smalls.set(look.shrink, shrunk);
    }
    const { black, light, bright } = shrunk;
    // The widest closing of a lifted column, without the lone grey patches it would take in.
    let small = shrunk.small;
    if (relativeLook(look) && radius >= 3) {
      let clean = despeckledSmalls.get(look.shrink);
      if (!clean) despeckledSmalls.set(look.shrink, (clean = despeckled(small)));
      small = clean;
    }
    // Looking again is only worth it when there is paper in the picture: not on the bare mat.
    // Relative to the card's own paper (#275): the paper reads 255, the mat round it too, so the
    // column is the darkest long stripe in it, however light the camera shows it.
    if (relativeLook(look)) {
      if (!relative) return { reason: 'NO_CARD' };
    } else if (look !== LOOKS[0] && bright - black < 40) return { reason: 'NO_CARD' };
    const threshold = relativeLook(look) ? 255 * look.share : black + (light - black) * look.share;
    const minArea = (small.width * small.height) / 2000;
    const at = columnAt(small, threshold, radius, minArea, {
      paperCheck: !relativeLook(look),
      core: look.shrink === 'shaded',
    });
    const result: FoundColumn =
      'axis' in at
        ? {
            axis: {
              cx: at.axis.cx * scale + scale / 2,
              cy: at.axis.cy * scale + scale / 2,
              up: at.axis.up,
              length: at.axis.length * scale,
              width: at.axis.width * scale,
            },
            scale,
            lifted: relativeLook(look),
          }
        : { reason: at.cutOff ? 'CARD_CUT_OFF' : 'NO_CARD' };
    found.set(key, result);
    return result;
  };
}

/**
 * A smaller copy keeping each patch's darker pixels (its fourth darkest of every sixteen, at a
 * shrink of four), so thin white strokes inside a dark area don't lighten it, while one dark
 * speck of camera noise doesn't darken the paper (#208).
 */
function shrinkDark(img: GreyImage, factor: number): GreyImage {
  if (factor <= 1) return img;
  const f = Math.floor(factor);
  const w = Math.floor(img.width / f);
  const h = Math.floor(img.height / f);
  const out = new Uint8Array(w * h);
  const patch = new Uint8Array(f * f);
  const k = Math.floor((f * f) / 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let n = 0;
      for (let dy = 0; dy < f; dy++) {
        const row = (y * f + dy) * img.width + x * f;
        for (let dx = 0; dx < f; dx++) patch[n++] = img.data[row + dx] ?? 0;
      }
      patch.sort();
      out[y * w + x] = patch[k] ?? 0;
    }
  }
  return { width: w, height: h, data: out };
}

/** The column in the shrunk picture, at one dark cut-off. */
/** Paper is at least this much brighter than most of the picture (the mat) (#328). */
const PAPER_OVER_MAT = 40;

/**
 * Whether there's paper beside a dark stripe: the picture beside it, on both sides along its
 * length (where a card's column has its card's paper), is much brighter than the picture's
 * middle level, which is the mat's when no card fills most of the view (#328).
 */
function paperBeside(small: GreyImage, axis: Axis): boolean {
  const { width: w, height: h, data } = small;
  const across = { x: -axis.up.y, y: axis.up.x };
  const away = axis.width * 1.1;
  const beside: number[] = [];
  for (let k = -4; k <= 4; k++) {
    const along = (k / 10) * axis.length;
    for (const side of [-1, 1]) {
      const x = Math.round(axis.cx + axis.up.x * along + across.x * side * away);
      const y = Math.round(axis.cy + axis.up.y * along + across.y * side * away);
      if (x >= 0 && y >= 0 && x < w && y < h) beside.push(data[y * w + x] ?? 0);
    }
  }
  if (beside.length < 4) return false;
  const middle = (xs: number[]) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
  const mat = middle(Array.from(data));
  return middle(beside) - mat >= PAPER_OVER_MAT;
}

/**
 * How {@link columnAt} looks. `paperCheck`: a stripe at the view's edge is a card cut off only
 * with paper beside it (#328). `core`: each shape is measured by its column alone, without the
 * holes punched against its sides ({@link columnCore}); shapes at the view's edge are passed
 * over, never reported as a card cut off.
 */
interface ColumnSearch {
  readonly paperCheck: boolean;
  readonly core: boolean;
}

function columnAt(
  small: GreyImage,
  threshold: number,
  radius: number,
  minArea: number,
  { paperCheck, core }: ColumnSearch = { paperCheck: true, core: false },
): { axis: Axis } | { cutOff: boolean } {
  // Opening (erode then dilate the dark areas) removes thin printed lines, which would
  // otherwise join the column to the card's edge and the mat.
  const opened = open(small, threshold, radius);
  let best: { axis: Axis; score: number } | null = null;
  let cutOff = false;
  // No column (about 11 times as long as it is wide, inside the picture) covers a quarter of
  // it: larger dark areas are the mat, and measuring them is slow.
  const maxArea = (small.width * small.height) / 4;
  for (const blob of darkBlobs(opened, 127, minArea)) {
    // Nor is it shorter than 6 times its least width of 3 (holes, digits, lines): the box it
    // fits in is then at least 18 / √2 pixels on its longer side.
    if (blob.pixels.length > maxArea || blob.extent < 12) continue;
    const whole = axisOf(blob, small.width);
    const cored = core ? columnCore(blob, small.width, whole) : null;
    if (core && !cored) continue;
    const axis = cored?.axis ?? whole;
    const aspect = axis.length / Math.max(1, axis.width);
    // The column is about 11 times as long as it is wide; holes, digits and lines are not.
    if (aspect < 6 || aspect > 25 || axis.width < 3) continue;
    // Solid: most of the box it spans is dark (white section numbers take some out).
    const fill = (cored?.area ?? blob.pixels.length) / (axis.length * axis.width);
    if (fill < 0.55) continue;
    if (blob.touchesEdge) {
      if (core) continue;
      // A card cut off at the view's edge only when there's paper beside the stripe: a dark
      // strip at the edge of a light mat isn't one (#328).
      if (!paperCheck || paperBeside(small, axis)) cutOff = true;
      continue;
    }
    const score = blob.pixels.length;
    if (!best || score > best.score) best = { axis, score };
  }
  return best ? { axis: best.axis } : { cutOff };
}

/**
 * How the column is measured. `small-numbers` (the regional card): its edges are walked out to
 * from the centre, and its ends found halfway between the centre and the edges. `large-numbers`:
 * the section numbers reach nearly to the edges, so walking out from the centre would stop at a
 * digit; the edges are the dark-to-light crossings nearest the found shape's own edges, and the
 * ends are found close to the edges, where the digits don't reach (#178).
 */
type Measure = 'small-numbers' | 'large-numbers';

/** Refine the column's centre line, width and ends at full resolution. */
function refine(
  grey: GreyImage,
  axis: Axis,
  measure: Measure,
  lifted = false,
): { centre: Point; up: Point; width: number; top: number; bottom: number } {
  const found = axis.up;
  const across = { x: -found.y, y: found.x };
  const at = (u: number, v: number) =>
    sample(grey, axis.cx + found.x * u + across.x * v, axis.cy + found.y * u + across.y * v);
  // Edges: across the column at points along it.
  const lefts: number[] = [];
  const rights: number[] = [];
  const alongs: number[] = [];
  const reach = axis.width * 1.2;
  for (let k = 1; k < 20; k++) {
    const u = (k / 20 - 0.5) * axis.length * 0.9;
    const step = Math.max(0.5, axis.width / 60);
    const profile: number[] = [];
    for (let v = -reach; v <= reach; v += step) profile.push(at(u, v));
    const darkest = Math.min(...profile);
    const light = Math.max(...profile);
    // The column is the darkest thing across the card, unless it was found as a column a camera
    // has lifted towards grey (#275): then the holes beside it are darker, and the column's own
    // dark is measured inside it. A darker grey column found by the other looks is measured as it
    // always was: its found shape can take in the holes beside it, and edges at half its own dark
    // would be found at those holes.
    const inside = profile.filter((_, i) => Math.abs(-reach + i * step) <= 0.3 * axis.width);
    const own = inside.length ? Math.min(...inside) : darkest;
    const dark = lifted && own - darkest > LIFTED * (light - darkest) ? own : darkest;
    const mid = (dark + light) / 2;
    const centre = Math.floor(profile.length / 2);
    const leftEdge = (i: number) => (profile[i] ?? 0) <= mid && (profile[i - 1] ?? 0) > mid;
    const rightEdge = (i: number) => (profile[i] ?? 0) <= mid && (profile[i + 1] ?? 0) > mid;
    let l = centre;
    let r = centre;
    if (measure === 'small-numbers') {
      while (l > 0 && !leftEdge(l)) l--;
      while (r < profile.length - 1 && !rightEdge(r)) r++;
    } else {
      // The crossings nearest where the found shape says the edges are, so neither a digit
      // inside the column nor the printing beside it is taken for an edge.
      const nearest = (edge: (i: number) => boolean, expected: number) => {
        let best = -1;
        for (let i = 1; i < profile.length - 1; i++) {
          if (edge(i) && (best < 0 || Math.abs(i - expected) < Math.abs(best - expected))) best = i;
        }
        return best;
      };
      const half = axis.width / 2 / step;
      l = nearest(leftEdge, centre - half);
      r = nearest(rightEdge, centre + half);
    }
    if (l > 0 && r > 0 && r < profile.length - 1) {
      lefts.push(-reach + l * step);
      rights.push(-reach + r * step);
      alongs.push(u);
    }
  }
  const up = trueUp(found, alongs, lefts, rights, axis.width, axis.length);
  const right = { x: -up.y, y: up.x };
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
  const left = lefts.length ? median(lefts) : -axis.width / 2;
  const rightEdge = rights.length ? median(rights) : axis.width / 2;
  const width = rightEdge - left;
  const offset = (left + rightEdge) / 2;
  const centre = { x: axis.cx + across.x * offset, y: axis.cy + across.y * offset };
  // Ends: along the column near its edges (clear of the section numbers), where it turns light.
  // Large numbers can reach the edges, so then the column goes on while any point across it is
  // dark: no section number fills the whole width at once (#194).
  const [inner, outer] = measure === 'small-numbers' ? [0.33, 0.4] : [0.42, 0.45];
  const along = (u: number) => {
    const p = (v: number) =>
      sample(grey, centre.x + up.x * u + right.x * v, centre.y + up.y * u + right.y * v);
    if (measure === 'large-numbers') {
      return Math.min(...[-0.46, -0.3, -0.15, 0, 0.15, 0.3, 0.46].map((v) => p(v * width)));
    }
    // Several points near both edges, so camera noise can't end the column early.
    return (p(-outer * width) + p(-inner * width) + p(inner * width) + p(outer * width)) / 4;
  };
  // Compare with the paper just beside the column (never the mat beyond the card's ends).
  const besides: number[] = [];
  const insides: number[] = [];
  // A column ten rows long is looked at on every row line by ten even steps, and a line is darker
  // than a column lifted to grey: such a column is looked at between them too.
  const places = lifted ? 18 : 4;
  for (let k = -places; k <= places; k++) {
    const u = ((k / places) * 0.4 + (lifted ? 0.011 : 0)) * axis.length;
    insides.push(along(u));
    for (const v of [-0.61, 0.61]) {
      besides.push(
        sample(
          grey,
          centre.x + up.x * u + right.x * v * width,
          centre.y + up.y * u + right.y * v * width,
        ),
      );
    }
  }
  const mid = (median(insides) + median(besides)) / 2;
  const step = Math.max(0.5, width / 40);
  // The end is where it stays light for a few steps, not one noisy sample.
  // Large numbers can split the found shape, so then the column may reach well beyond it.
  const limit = axis.length * (measure === 'small-numbers' ? 1 : 3);
  // A large number's stroke can be light right across the column for a stroke's width, so then
  // the column's end must stay light for twice that.
  const run = measure === 'small-numbers' ? 4 : 8;
  const end = (dir: 1 | -1) => {
    let u = 0;
    let light = 0;
    while (Math.abs(u) < limit) {
      u += dir * step;
      light = along(u) > mid ? light + 1 : 0;
      if (light >= run) return u - dir * step * (run - 0.5);
    }
    return u;
  };
  const top = end(1);
  const bottom = end(-1);
  return { centre, up, width, top, bottom };
}

/**
 * A found column turned by more than this share of its width from end to end is turned back to
 * its own edges (see {@link trueUp}).
 */
const TURNED_BY = 0.1;

/**
 * The column's direction from its own edges, measured across it at points along it. On the
 * shrunk picture a hole punched just beside the column can join it, and holes joined near one
 * end on one side and near the other end on the other side turn the found shape a degree or
 * two; at full size the paper between shows, and the edges' middles lie along the column.
 * Straight through them (least squares, the one point furthest off left out), and kept only
 * when it turns the column by more than {@link TURNED_BY} of its width over its length: a
 * column found square stays exactly as found.
 */
function trueUp(
  up: Point,
  alongs: readonly number[],
  lefts: readonly number[],
  rights: readonly number[],
  width: number,
  length: number,
): Point {
  if (alongs.length < 8) return up;
  const fit = (keep: (i: number) => boolean) => {
    let n = 0;
    let sa = 0;
    let sc = 0;
    let saa = 0;
    let sac = 0;
    alongs.forEach((a, i) => {
      if (!keep(i)) return;
      const c = ((lefts[i] ?? 0) + (rights[i] ?? 0)) / 2;
      n++;
      sa += a;
      sc += c;
      saa += a * a;
      sac += a * c;
    });
    const slope = (n * sac - sa * sc) / Math.max(1e-9, n * saa - sa * sa);
    return { slope, offset: (sc - slope * sa) / n };
  };
  const first = fit(() => true);
  let worst = 0;
  alongs.forEach((a, i) => {
    const off = (c: number) => Math.abs(c - first.offset - first.slope * a);
    const mid = ((lefts[i] ?? 0) + (rights[i] ?? 0)) / 2;
    if (off(mid) > off(((lefts[worst] ?? 0) + (rights[worst] ?? 0)) / 2)) worst = i;
  });
  const { slope } = fit((i) => i !== worst);
  if (Math.abs(slope) * length <= TURNED_BY * width) return up;
  const right = { x: -up.y, y: up.x };
  const turned = { x: up.x + slope * right.x, y: up.y + slope * right.y };
  const norm = Math.hypot(turned.x, turned.y);
  return { x: turned.x / norm, y: turned.y / norm };
}

/** Row height from the printed row lines in the gaps beside the column. */
function findPitch(grey: GreyImage, pose: Omit<CardPose, 'pitch'>, profile: ReaderProfile): number {
  const { bottom, up, right, width } = pose;
  const strip = (u: number) => {
    let sum = 0;
    let n = 0;
    for (const v of [-0.6, -0.56, 0.56, 0.6]) {
      sum += sample(
        grey,
        bottom.x + up.x * u * width + right.x * v * width,
        bottom.y + up.y * u * width + right.y * v * width,
      );
      n++;
    }
    return sum / n;
  };
  let best = profile.pitch;
  let bestScore = -Infinity;
  for (let p = profile.pitch * 0.85; p <= profile.pitch * 1.15; p += 0.002) {
    let lines = 0;
    let mids = 0;
    for (let j = 0; j <= profile.rows; j++) {
      lines += Math.min(strip(j * p - 0.01), strip(j * p), strip(j * p + 0.01));
      if (j < profile.rows) mids += strip((j + 0.5) * p);
    }
    const score = mids / profile.rows - lines / (profile.rows + 1);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/**
 * The column's width in the reader's own units (its measured width): the reader finds the
 * column's edges to the nearest sample inside them, so it measures the column a little narrow.
 * Millimetres need the true width, found here to a fraction of a pixel where the column's edges
 * cross halfway between its black and the paper, just beside the row lines (#186). Null when it
 * can't be measured, or isn't within a tenth of the measured width: then the column wasn't
 * measured at its edges.
 */
export function trueColumnWidth(
  grey: GreyImage,
  pose: CardPose,
  rows: number,
  levels: { readonly paper: number; readonly black: number },
): number | null {
  const { width: w, measured } = columnWidths(grey, pose, rows, levels);
  return measured >= rows && w > 0.9 && w < 1.1 ? w : null;
}

/** The column's width measured as {@link trueColumnWidth} does, and in how many places. */
function columnWidths(
  grey: GreyImage,
  pose: CardPose,
  rows: number,
  levels: { readonly paper: number; readonly black: number },
): { width: number; measured: number } {
  const mid = (levels.paper + levels.black) / 2;
  const point = poseAt(pose);
  const at = (u: number, v: number) => {
    const p = point(u, v);
    return sample(grey, p.x, p.y);
  };
  // Where the brightness crosses the halfway level, going across from one place to another.
  const crossing = (u: number, from: number, to: number) => {
    const step = (to - from) / 60;
    let prev = at(u, from);
    for (let k = 1; k <= 60; k++) {
      const v = from + step * k;
      const g = at(u, v);
      if (prev > mid && g <= mid) return v - step + (step * (prev - mid)) / (prev - g);
      prev = g;
    }
    return null;
  };
  const widths: number[] = [];
  for (let j = 1; j < rows; j++) {
    for (const off of [-0.05, 0.05]) {
      const u = j * pose.pitch + off;
      const left = crossing(u, -0.65, -0.35);
      const right = crossing(u, 0.65, 0.35);
      if (left !== null && right !== null) widths.push(right - left);
    }
  }
  const width = [...widths].sort((a, b) => a - b)[Math.floor(widths.length / 2)] ?? 0;
  return { width, measured: widths.length };
}

/** How much darker the printed row lines are than the paper between them, for this row height. */
function lineContrast(
  grey: GreyImage,
  pose: Omit<CardPose, 'pitch'>,
  rows: number,
  p: number,
): number {
  const { bottom, up, right, width } = pose;
  const strip = (u: number) => {
    let sum = 0;
    for (const v of [-0.6, -0.56, 0.56, 0.6]) {
      sum += sample(
        grey,
        bottom.x + up.x * u * width + right.x * v * width,
        bottom.y + up.y * u * width + right.y * v * width,
      );
    }
    return sum / 4;
  };
  let lines = 0;
  let mids = 0;
  for (let j = 0; j <= rows; j++) {
    lines += Math.min(strip(j * p - 0.01), strip(j * p), strip(j * p + 0.01));
    if (j < rows) mids += strip((j + 0.5) * p);
  }
  return mids / rows - lines / (rows + 1);
}

/**
 * Whether the column fits another row count (one or two more or fewer) better than the
 * profile's: it spans that count's rows too, and their row lines stand out more clearly.
 */
function otherCountFits(
  grey: GreyImage,
  base: Omit<CardPose, 'pitch'>,
  profile: ReaderProfile,
  pitch: number,
): boolean {
  const own = lineContrast(grey, base, profile.rows, pitch);
  for (const n of [profile.rows - 2, profile.rows - 1, profile.rows + 1, profile.rows + 2]) {
    if (n < 1) continue;
    const p = findPitch(grey, base, { ...profile, rows: n });
    if (Math.abs(base.length / base.width / p - (n + headerOf(profile))) > 0.45) continue;
    if (lineContrast(grey, base, n, p) > own) return true;
  }
  return false;
}

/**
 * How the printed row lines must sit for rows to be placed from them (#194). `spacing`: each
 * line follows the last by this share of the row height before it (a camera that isn't square
 * to the card makes rows shorter towards one end). `change`: the top row's height as a share of
 * the bottom row's. `fit`: each line is within this share of a row of where the camera's lean
 * puts it. `header`: the header row (the column above the top row line), in rows.
 */
const ROW_LINES = {
  spacing: [0.85, 1.15],
  change: [0.75, 1.33],
  fit: 0.1,
  header: [0.4, 1.2],
} as const;

/**
 * The header's height (in rows) when reading a card of a known type: a rider's label stuck on
 * the header can cover most of it, leaving a short stub of column above the top row line (#206).
 * Not so short that the column's own top end could be taken for a row line (then the header
 * would read as nothing).
 */
const READ_HEADER = [0.15, 1.2] as const;

/**
 * The header's height (in rows) for a column with no header cell, whose colour starts at the
 * first row (the Canberra card, #398): its top end is the top row line, give or take a little
 * of the line's own thickness.
 */
const NO_HEADER = [-0.2, 0.2] as const;

/** How much of the profile's column sits above its top row line, in rows. */
function headerOf(profile: ReaderProfile): number {
  return profile.headerRows ?? 1;
}

/** The header heights (in rows) the printed row lines may leave when reading this profile. */
function readHeader(profile: ReaderProfile): readonly [number, number] {
  const h = headerOf(profile);
  if (h >= 1) return READ_HEADER;
  if (h <= 0) return NO_HEADER;
  return [Math.max(NO_HEADER[0], h - 0.3), h + 0.3];
}

/**
 * How far a card's row height (in its column's widths) may be from its profile's, as a share:
 * a camera at an angle or a column measured a little narrow changes it by a few hundredths; a
 * card of another design read with this profile changes it more (#204).
 */
const ROW_STRETCH = 0.1;

/** The rows placed from the printed row lines. */
interface RowLines {
  /** The grid, from the last row line up, allowing for the camera's lean. */
  readonly pose: CardPose;
  /** Each row line's place, bottom first, in the measured column's widths from its bottom. */
  readonly lines: readonly number[];
  /** How much darker the lines are than the paper either side, on average (grey levels). */
  readonly contrast: number;
}

/**
 * Place `rows` rows from the printed row lines beside the column (#194), rather than from one
 * even row height measured from the column's end: the column's end can be found inside a large
 * section number, and a camera that isn't square to the card makes the rows shorter towards one
 * end. The lines must be found one after another, `rows + 1` of them, each spaced as a camera's
 * lean allows; the last row line is the grid's bottom, and the column above the top one is the
 * header, 0.4 to 1.2 rows high (or `header`). Null when they aren't.
 */
function rowLines(
  grey: GreyImage,
  base: Omit<CardPose, 'pitch'>,
  rows: number,
  pitch: number,
  header: readonly [number, number] = ROW_LINES.header,
): RowLines | null {
  const { bottom, up, right, width } = base;
  const span = base.length / width;
  const at = (u: number, v: number) =>
    sample(
      grey,
      bottom.x + (up.x * u + right.x * v) * width,
      bottom.y + (up.y * u + right.y * v) * width,
    );
  // The strip beside the column, from more than a row below its measured bottom to its top.
  const STEP = 0.005;
  const from = -1.2 * pitch;
  const raw = Float32Array.from({ length: Math.ceil((span + 0.1 - from) / STEP) + 1 }, (_, i) => {
    const u = from + i * STEP;
    return (at(u, -0.6) + at(u, -0.56) + at(u, 0.56) + at(u, 0.6)) / 4;
  });
  // Smoothed a little, so camera noise doesn't make lines.
  const strips = raw.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (let k = Math.max(0, i - 2); k <= Math.min(raw.length - 1, i + 2); k++) {
      sum += raw[k] ?? 0;
      n++;
    }
    return sum / n;
  });
  const sorted = (xs: Iterable<number>) => [...xs].sort((x, y) => x - y);
  const paper = sorted(strips)[Math.floor(strips.length * 0.6)] ?? 0;
  // The column's black, between its numbers: its darker part.
  const inColumn = sorted(
    Array.from({ length: 60 }, (_, i) => (i + 0.5) / 60).flatMap((f) => [
      at(f * span, -0.3),
      at(f * span, 0.3),
    ]),
  );
  const black = inColumn[Math.floor(inColumn.length * 0.1)] ?? 0;
  if (paper - black < leastContrast(paper)) return null;
  const least = ROW_LINE_CONTRAST * (paper - black);
  // The printed lines: the darkest place nearby, darker than the paper either side.
  const near = 8;
  const half = Math.round((0.25 * pitch) / STEP);
  const candidates: { u: number; depth: number }[] = [];
  for (let i = 1; i < strips.length - 1; i++) {
    const g = strips[i] ?? 0;
    let lowest = true;
    for (let k = Math.max(0, i - near); k <= Math.min(strips.length - 1, i + near); k++) {
      const h = strips[k] ?? 0;
      if (h < g || (h === g && k < i)) lowest = false;
    }
    if (!lowest) continue;
    let below = -Infinity;
    let above = -Infinity;
    for (let k = Math.max(0, i - half); k < i - near; k++) below = Math.max(below, strips[k] ?? 0);
    for (let k = i + near + 1; k <= Math.min(strips.length - 1, i + half); k++) {
      above = Math.max(above, strips[k] ?? 0);
    }
    const side = Math.min(below === -Infinity ? above : below, above === -Infinity ? below : above);
    if (side - g >= least) candidates.push({ u: from + i * STEP, depth: side - g });
  }
  const midLevel = (paper + black) / 2;
  const across = [-0.3, 0, 0.3];
  // Follow the lines up from each one that could be the grid's bottom.
  let best: RowLines | null = null;
  for (const start of candidates) {
    if (start.u < -pitch || start.u > 0.6 * pitch) continue;
    // The column ends at the grid's bottom: paper below it, the column's black just above it.
    // Below, one speck of dirt or ink on the paper mustn't hide it: at most one place is dark.
    const below = [0.25, 0.3, 0.35].flatMap((d) => across.map((v) => at(start.u - d, v)));
    if (below.filter((g) => g <= midLevel).length > 1) continue;
    if (Math.min(...[-0.45, ...across, 0.45].map((v) => at(start.u + 0.04, v))) > midLevel) {
      continue;
    }
    for (const second of candidates) {
      const first = second.u - start.u;
      if (first < 0.7 * pitch || first > 1.35 * pitch) continue;
      const chain = [start, second];
      while (chain.length < rows + 1) {
        const last = chain[chain.length - 1] ?? start;
        const gap = last.u - (chain[chain.length - 2] ?? start).u;
        let next: { u: number; depth: number } | null = null;
        for (const c of candidates) {
          const step = (c.u - last.u) / gap;
          if (step < ROW_LINES.spacing[0] || step > ROW_LINES.spacing[1]) continue;
          if (!next || Math.abs(c.u - last.u - gap) < Math.abs(next.u - last.u - gap)) next = c;
        }
        if (!next) break;
        chain.push(next);
      }
      if (chain.length < rows + 1) continue;
      const lines = chain.map((c) => c.u);
      const pose = placeRows(lines, span, base, header);
      if (!pose) continue;
      const contrast = chain.reduce((sum, c) => sum + c.depth, 0) / chain.length;
      if (!best || contrast > best.contrast) best = { pose, lines, contrast };
    }
  }
  return best;
}

/**
 * The grid placed on row lines found at `lines` (bottom first, in the measured column's widths
 * from its measured bottom), allowing for the camera's lean: the lines of a card's evenly spaced
 * rows, seen by a camera leaning along the column, sit at u = a + j q / (1 + μ j q). Null when
 * they don't, or the header above them isn't `headerRange` rows high (#194).
 */
function placeRows(
  lines: readonly number[],
  span: number,
  base: Omit<CardPose, 'pitch'>,
  headerRange: readonly [number, number],
): CardPose | null {
  const n = lines.length - 1;
  // Least squares for u_j = (A j + B) / (C j + 1), written as u_j = A j + B - C j u_j.
  const m = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const r = [0, 0, 0];
  lines.forEach((u, j) => {
    const x = [j, 1, -j * u];
    for (let a = 0; a < 3; a++) {
      const row = m[a] ?? [];
      for (let b = 0; b < 3; b++) row[b] = (row[b] ?? 0) + (x[a] ?? 0) * (x[b] ?? 0);
      r[a] = (r[a] ?? 0) + (x[a] ?? 0) * u;
    }
  });
  const solved = solve3(m, r);
  if (!solved) return null;
  const [A, B, C] = solved;
  const q = A - B * C;
  if (!(q > 0)) return null;
  const mu = C / q;
  const place = (j: number) => B + (j * q) / (1 + mu * j * q);
  const first = place(1) - place(0);
  const last = place(n) - place(n - 1);
  if (!(first > 0 && last > 0)) return null;
  // Evenly spaced, allowing for the lean.
  for (let j = 0; j <= n; j++) {
    const row = j < n ? place(j + 1) - place(j) : last;
    if (Math.abs((lines[j] ?? 0) - place(j)) > ROW_LINES.fit * row) return null;
  }
  const change = last / first;
  if (change < ROW_LINES.change[0] || change > ROW_LINES.change[1]) return null;
  // The header: the column above the top row line.
  const header = (span - place(n)) / last;
  if (header < headerRange[0] || header > headerRange[1]) return null;
  // The column's width was measured across its middle: at the grid's bottom it is wider (or
  // narrower) by the lean.
  const atBottom = 1 / (1 - mu * (span / 2 - B));
  if (!(atBottom > 0.8 && atBottom < 1.25)) return null;
  const { bottom, up, right, width, length } = base;
  return {
    bottom: { x: bottom.x + up.x * B * width, y: bottom.y + up.y * B * width },
    up,
    right,
    width: width * atBottom,
    length: length - B * width,
    pitch: q / atBottom,
    lean: mu * atBottom,
  };
}

/** Solve a 3 × 3 linear system; null when it has no single answer. */
function solve3(m: readonly (readonly number[])[], r: readonly number[]) {
  const a = m.map((row, i) => [...row, r[i] ?? 0]);
  const get = (i: number, k: number) => a[i]?.[k] ?? 0;
  for (let c = 0; c < 3; c++) {
    let pivot = c;
    for (let i = c + 1; i < 3; i++) if (Math.abs(get(i, c)) > Math.abs(get(pivot, c))) pivot = i;
    if (Math.abs(get(pivot, c)) < 1e-12) return null;
    const top = a[pivot] ?? [];
    a[pivot] = a[c] ?? [];
    a[c] = top;
    for (let i = 0; i < 3; i++) {
      if (i === c) continue;
      const f = get(i, c) / get(c, c);
      const row = a[i] ?? [];
      for (let k = c; k < 4; k++) row[k] = (row[k] ?? 0) - f * get(c, k);
    }
  }
  return [get(0, 3) / get(0, 0), get(1, 3) / get(1, 1), get(2, 3) / get(2, 2)] as const;
}

/**
 * Whether the column ends where it was measured: beyond each end, its edges turn to paper. A
 * column measured short (a piece of it, split by section numbers that reach its edges) goes on
 * being black there (#194). A column with no header cell (`header` under 1, #398) has the
 * header's printed word just above it and the rider's total often written just below it, so
 * there most of the places looked at must be paper, close to its ends.
 */
function endsWhereMeasured(grey: GreyImage, base: Omit<CardPose, 'pitch'>, header = 1): boolean {
  const { bottom, up, right, width } = base;
  const span = base.length / width;
  const at = (u: number, v: number) =>
    sample(
      grey,
      bottom.x + (up.x * u + right.x * v) * width,
      bottom.y + (up.y * u + right.y * v) * width,
    );
  const edges = (u: number) => (at(u, -0.42) + at(u, 0.42)) / 2;
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
  const places = Array.from({ length: 20 }, (_, i) => ((i + 0.5) / 20) * span);
  const inColumn = median(places.map(edges));
  const beside = median(places.flatMap((u) => [at(u, -0.6), at(u, 0.6)]));
  const half = (inColumn + beside) / 2;
  if (header >= 1) return edges(-0.25) > half && edges(span + 0.25) > half;
  const paper = (from: number, sign: number) =>
    [0, 1, 2, 3, 4].filter((k) => edges(from + sign * (0.08 + 0.04 * k)) > half).length >= 3;
  return paper(0, -1) && paper(span, 1);
}

/**
 * Whether the rows placed from the printed row lines are where an even grid from the column's
 * measured bottom puts them, to within a twentieth of a row: then the even grid is kept, so a
 * card that read before #194 reads exactly as it did.
 */
function evenFits(lines: RowLines, pitch: number): boolean {
  return lines.lines.every((u, j) => Math.abs(u - j * pitch) <= 0.05 * pitch);
}

/**
 * The fewest and most rows looked for when the count isn't known, and the row heights (in column
 * widths) a card's rows can have.
 */
const FIND_ROWS = { min: 5, max: 40, pitch: [0.25, 1.3] } as const;
/**
 * The printed row lines must be at least this much darker than the paper between them (as a
 * share of the paper's difference from the column's black) for rows to count as found.
 */
const ROW_LINE_CONTRAST = 0.08;

/**
 * The least the paper must be brighter than the section column, in grey levels, for it to be a
 * column: 40 on bright paper with a black or dark grey column, but a pale grey column on coloured
 * paper (the yellow Canberra card) is only about 36 darker than its paper. A share of the paper's
 * brightness, so it is the column's shade that counts, and never so little that camera noise
 * passes.
 */
function leastContrast(paper: number): number {
  return Math.max(20, Math.min(PALE_COLUMN, 0.12 * paper));
}

/** A column less than this much darker than its paper (grey levels) is pale: see {@link leastContrast}. */
const PALE_COLUMN = 40;

/** A row read clearly, as its probable score: shown, and never saved until a person confirms it. */
function toConfirm(row: RowReading): RowReading {
  return row.flag || row.value === null ? row : { ...row, flag: PROBABLE };
}

/** What looking for a card's rows found, with no row count to go on (#186). */
export type FoundRows =
  | {
      readonly ok: true;
      /** Where the column is, with the row height found. */
      readonly pose: CardPose;
      readonly rows: number;
      /** The card's levels: its paper and the column's black, in grey levels. */
      readonly paper: number;
      readonly black: number;
    }
  | { readonly ok: false; readonly reason: Exclude<ReadResult, { ok: true }>['reason'] };

/**
 * Find a card's black column and count its rows, without knowing the card (#186): the column
 * spans a header row and every score row, so its length is (rows + 1) row heights, and the
 * printed row lines beside it fall on every row boundary. Each row count's row height is tried,
 * and the count whose row lines stand out most clearly from the paper between them is taken.
 */
export function findRows(frame: RgbaImage, channel: Channel = 'luma'): FoundRows {
  const picture = toGrey(frame, channel);
  const light = paperLight(picture);
  const grey = evenLight(picture, light);
  let last: FoundRows = { ok: false, reason: 'NO_CARD' };
  const rank = (x: FoundRows) =>
    x.ok ? 0 : x.reason === 'CARD_CUT_OFF' ? 3 : x.reason === 'NO_CARD' ? 1 : 2;
  const columnAt = columnFinder(grey, relativeOnce(picture, light));
  for (const look of LOOKS) {
    for (const measure of ['small-numbers', 'large-numbers'] as const) {
      for (const radius of [1, 2, 3]) {
        const r = rowsWith(grey, columnAt(radius, look), measure);
        if (r.ok) return r;
        if (rank(r) > rank(last)) last = r;
      }
    }
  }
  return last;
}

function rowsWith(grey: GreyImage, found: FoundColumn, measure: Measure): FoundRows {
  if ('reason' in found) return { ok: false, reason: found.reason };
  const { axis } = found;
  if (Math.abs(axis.up.x) > Math.SQRT1_2) return { ok: false, reason: 'TILTED' };
  if (axis.width < 12) return { ok: false, reason: 'TOO_SMALL' };
  const r = refine(grey, axis, measure, found.lifted);
  const up = r.up;
  const right = { x: -up.y, y: up.x };
  const bottom = { x: r.centre.x + up.x * r.bottom, y: r.centre.y + up.y * r.bottom };
  const width = r.width;
  const length = r.top - r.bottom;
  if (!(width > 0) || !(length > 0)) return { ok: false, reason: 'UNSURE' };
  const at = (u: number, v: number) =>
    sample(
      grey,
      bottom.x + (up.x * u + right.x * v) * width,
      bottom.y + (up.y * u + right.y * v) * width,
    );
  const span = length / width;
  // The strip beside the column, sampled once along its length (and a little beyond its ends).
  const STEP = 0.005;
  const from = -0.3;
  const strips = Float32Array.from({ length: Math.ceil((span + 0.6) / STEP) + 1 }, (_, i) => {
    const u = from + i * STEP;
    return (at(u, -0.6) + at(u, -0.56) + at(u, 0.56) + at(u, 0.6)) / 4;
  });
  const strip = (u: number) => strips[Math.round((u - from) / STEP)] ?? 0;
  const line = (u: number) => Math.min(strip(u - 0.01), strip(u), strip(u + 0.01));
  // The column must end where it was measured: beyond each end, its edges turn to paper. A
  // column measured short (a piece of it, split by its numbers) goes on being black there.
  const edges = (u: number) => (at(u, -0.42) + at(u, 0.42)) / 2;
  const sorted = (xs: Iterable<number>) => [...xs].sort((x, y) => x - y);
  const inColumn = sorted(Array.from({ length: 20 }, (_, i) => edges(((i + 0.5) / 20) * span)));
  const besideLevel = sorted(strips)[Math.floor(strips.length / 2)] ?? 0;
  const half = ((inColumn[Math.floor(inColumn.length / 2)] ?? 0) + besideLevel) / 2;
  if (edges(-0.25) <= half || edges(span + 0.25) <= half) return { ok: false, reason: 'UNSURE' };
  // How much darker the printed row lines are than the paper between them, for rows of height p
  // with a line o from the column's bottom, along the whole column.
  const score = (p: number, o: number) => {
    let lines = 0;
    let mids = 0;
    let n = 0;
    for (let u = o; u + p <= span + 0.1; u += p) {
      lines += line(u);
      mids += strip(u + p / 2);
      n++;
    }
    return n ? (mids - lines) / n : -Infinity;
  };
  // The row height whose lines stand out most. Three rows' height fits the same lines (its
  // lines fall on every third, the paper between on a row's middle), so of the heights that fit
  // about as well as the best, the smallest.
  const fits: { pitch: number; score: number }[] = [];
  for (let p = FIND_ROWS.pitch[0]; p <= FIND_ROWS.pitch[1]; p *= 1.002) {
    let best = -Infinity;
    for (let o = -0.1; o < p - 0.1; o += 0.01) best = Math.max(best, score(p, o));
    fits.push({ pitch: p, score: best });
  }
  const top = Math.max(...fits.map((x) => x.score));
  const fit = fits.find((x) => x.score >= top * 0.9);
  if (!fit) return { ok: false, reason: 'UNSURE' };
  // The column spans the header row and every score row: (rows + 1) row heights. Then the rows
  // are where an even grid from its bottom puts them, unless the printed row lines say otherwise.
  const base = { bottom, up, right, width, length };
  const even = Math.round(span / fit.pitch) - 1;
  let placed: { pose: CardPose; rows: number; contrast: number } | null = null;
  if (even >= FIND_ROWS.min && even <= FIND_ROWS.max) {
    // The row height to a finer step, as the reader finds it for that count.
    const pitch = findPitch(grey, base, { ...REGIONAL_16, rows: even, pitch: fit.pitch });
    if (Math.abs(span / pitch - (even + 1)) <= 0.45) {
      const lines = rowLines(grey, base, even, pitch);
      placed =
        lines && !evenFits(lines, pitch)
          ? { pose: lines.pose, rows: even, contrast: lines.contrast }
          : { pose: { ...base, pitch }, rows: even, contrast: fit.score };
    }
  }
  if (!placed) {
    // A short header, or a camera not square to the card: the rows the printed row lines show,
    // with a header of 0.4 to 1.2 rows above them (#194).
    for (let n = Math.floor(span / fit.pitch - 1.6); n <= Math.ceil(span / fit.pitch); n++) {
      if (n < FIND_ROWS.min || n > FIND_ROWS.max) continue;
      const lines = rowLines(grey, base, n, fit.pitch);
      if (lines && (!placed || lines.contrast > placed.contrast)) {
        placed = { pose: lines.pose, rows: n, contrast: lines.contrast };
      }
    }
  }
  if (!placed) return { ok: false, reason: 'UNSURE' };
  const { pose, rows } = placed;
  const { pitch } = pose;
  const point = poseAt(pose);
  const on = (u: number, v: number) => {
    const p = point(u, v);
    return sample(grey, p.x, p.y);
  };

  const blacks: number[] = [];
  const papers: number[] = [];
  for (let k = 0; k < rows; k++) {
    const u = (k + 0.5) * pitch;
    if (measure === 'small-numbers') blacks.push(on(u, -0.36), on(u, 0.36));
    else blacks.push(on((k + 1) * pitch, -0.25), on((k + 1) * pitch, 0.25));
    papers.push(on(u, -0.61), on(u, 0.61));
  }
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
  const black = median(blacks);
  const paper = median(papers);
  if (paper - black < leastContrast(paper)) return { ok: false, reason: 'NO_CARD' };
  if (placed.contrast < ROW_LINE_CONTRAST * (paper - black)) return { ok: false, reason: 'UNSURE' };
  // The column's edges must be where they were measured: a column measured across its large
  // section numbers (or the small ones) is narrower or wider than its true edges. Everything
  // read with the card type made from this card is measured in these widths, so they must be
  // the column's own, to within a twentieth (#194).
  const truly = trueColumnWidth(grey, pose, rows, { paper, black });
  if (truly === null || Math.abs(truly - 1) > 0.05) return { ok: false, reason: 'UNSURE' };
  return { ok: true, pose, rows, paper, black };
}

/** A part of a frame, in its pixels. */
export interface FrameBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** How {@link readCard} reads a card. */
export interface ReadOptions {
  /**
   * The same picture at the camera's full resolution, cut to a part of the frame (#206): the
   * part in the frame's pixels, returned at the higher resolution (or null when there is none).
   * When the card is small in the frame, it is read again from this, so its holes are sharper.
   */
  readonly fullResolution?: (box: FrameBox) => RgbaImage | null;
  /**
   * The way of finding the column to try first (#444): the one the last card on this desk was
   * found by, from {@link CardReading.look}. A desk keeps one light, so its cards are usually
   * found the same way; the glossy VIC card under glare is found only by the last way, after every
   * other one has been tried. Unset: each way in turn, as always.
   */
  readonly lookFirst?: number;
}

/**
 * Below this column width in the frame (pixels), a card is read again from the full-resolution
 * picture when there is one (#206). At the desk's 1280-pixel frames a column under 30 pixels is
 * a card about 280 pixels wide: its holes are a couple of dozen pixels across.
 */
export const SMALL_COLUMN = 30;

/**
 * Whether a card read is small in its frame (#206): the scan desk and the camera check then
 * suggest moving the camera closer or zooming in.
 */
export function smallInFrame(pose: CardPose): boolean {
  return pose.width < SMALL_COLUMN;
}

/** Paper is coloured when its weakest colour is under this share of its strongest. */
const COLOURED = 0.6;

/** Whether the bright part of the picture, the card's paper, is coloured stock. */
function colouredPaper(frame: RgbaImage): boolean {
  const { data } = frame;
  const sum = [0, 0, 0];
  // One pixel in 16 is plenty; a pixel is paper when any of its colours is bright.
  for (let i = 0; i < data.length; i += 64) {
    const rgb = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
    if (Math.max(...rgb) < 120) continue;
    rgb.forEach((x, ch) => (sum[ch] = (sum[ch] ?? 0) + x));
  }
  return Math.min(...sum) < COLOURED * Math.max(...sum);
}

/**
 * Read the card in a frame ({@link readOneChannel}). On coloured stock a pen-marked card's pale
 * column can be as bright as its paper and differ only in colour: the yellow Canberra card's
 * prints orange on some cameras, and shows in green alone. So a card there but not read is looked
 * for again in green, and then a person confirms every score.
 */
export function readCard(
  frame: RgbaImage,
  profile: ReaderProfile = REGIONAL_16,
  reference: BlankReference = blankReferenceFor(profile),
  options: ReadOptions = {},
): ReadResult {
  const first = readOneChannel(frame, profile, reference, options);
  if (first.ok || !profile.penMarks || profile.channel === 'green' || !colouredPaper(frame)) {
    return first;
  }
  const green = readOneChannel(frame, { ...profile, channel: 'green' }, reference, options);
  if (!green.ok) return first;
  return { ok: true, card: { ...green.card, rows: green.card.rows.map(toConfirm) } };
}

/**
 * Read the card in one channel of a frame. The column's white section numbers can split it into pieces when
 * the card is small in the frame, so finding it is tried with a growing clean-up radius. A card
 * small in the frame is read again from the full-resolution picture, when there is one (#206).
 */
function readOneChannel(
  frame: RgbaImage,
  profile: ReaderProfile,
  reference: BlankReference,
  options: ReadOptions,
): ReadResult {
  const grey = toGrey(frame, profile.channel);
  const { result, seen } = readGrey(grey, profile, reference, options.lookFirst);
  const full = options.fullResolution;
  // Where the card is, and how wide its column: as read, or as last seen.
  const column = result.ok
    ? {
        x: result.card.pose.bottom.x + (result.card.pose.up.x * result.card.pose.length) / 2,
        y: result.card.pose.bottom.y + (result.card.pose.up.y * result.card.pose.length) / 2,
        width: result.card.pose.width,
        length: result.card.pose.length,
      }
    : seen && { x: seen.cx, y: seen.cy, width: seen.width, length: seen.length };
  if (!full || !column || column.width >= SMALL_COLUMN) return result;
  // The card is all within half its column's length and six column widths of its middle (its
  // header and label above, its Total box below), however it lies.
  const reach = column.length / 2 + 6 * column.width;
  const x0 = Math.max(0, Math.floor(column.x - reach));
  const y0 = Math.max(0, Math.floor(column.y - reach));
  const x1 = Math.min(frame.width, Math.ceil(column.x + reach));
  const y1 = Math.min(frame.height, Math.ceil(column.y + reach));
  const box = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  if (box.width <= 0 || box.height <= 0) return result;
  const picture = full(box);
  if (!picture || picture.width <= box.width) return result;
  const sharper = readGrey(
    toGrey(picture, profile.channel),
    profile,
    reference,
    options.lookFirst,
  ).result;
  if (!sharper.ok) return result;
  // Both read: keep the clearer reading (more rows decided, then the larger least margin).
  if (result.ok && clarity(result.card) >= clarity(sharper.card)) return result;
  // Back into the frame's pixels: the grid is in column widths, so only the place and size change.
  const f = picture.width / box.width;
  const pose = sharper.card.pose;
  return {
    ok: true,
    card: {
      ...sharper.card,
      pose: {
        ...pose,
        bottom: { x: box.x + pose.bottom.x / f, y: box.y + pose.bottom.y / f },
        width: pose.width / f,
        length: pose.length / f,
      },
    },
  };
}

/** How clearly a card read: its rows decided, then (as a fraction) its least margin. */
function clarity(card: CardReading): number {
  const decided = card.rows.filter((r) => r.value !== null).length;
  return decided + Math.max(0, Math.min(0.999, ...card.rows.map((r) => r.margin)));
}

/** Read the card in a grey picture, and the column last seen, if any. */
function readGrey(
  picture: GreyImage,
  profile: ReaderProfile,
  reference: BlankReference,
  lookFirst?: number,
): { result: ReadResult; seen: Axis | null } {
  // The paper read alike in shadow and out of it (#270).
  const light = paperLight(picture);
  const grey = evenLight(picture, light);
  let last: ReadResult = { ok: false, reason: 'NO_CARD' };
  // Report the most useful reason: cut off, then unsure, then no card.
  const rank = (x: ReadResult) =>
    x.ok ? 0 : x.reason === 'CARD_CUT_OFF' ? 3 : x.reason === 'NO_CARD' ? 1 : 2;
  // Each column found is kept for the second measuring.
  const columnAt = columnFinder(grey, relativeOnce(picture, light));
  // A column found again by another look, where it was found before, reads as it did.
  const tried: { axis: Axis; measure: Measure; result: ReadResult }[] = [];
  const readOnce = (found: FoundColumn, measure: Measure): ReadResult => {
    if ('reason' in found) return { ok: false, reason: found.reason };
    const { axis } = found;
    const near = (a: Axis) =>
      Math.hypot(a.cx - axis.cx, a.cy - axis.cy) <= found.scale / 2 &&
      Math.abs(a.width - axis.width) <= found.scale / 2 &&
      Math.abs(a.length - axis.length) <= found.scale &&
      a.up.x * axis.up.x + a.up.y * axis.up.y > 0.9999;
    const before = tried.find((t) => t.measure === measure && near(t.axis));
    if (before) return before.result;
    const result = readWith(grey, profile, reference, found, measure, light);
    tried.push({ axis, measure, result });
    return result;
  };
  // Each way of looking for the column in turn (#208). With each, the regional card's small
  // section numbers first; then, only if the column didn't add up, again as a column whose
  // numbers reach nearly to its edges.
  const first = lookFirst !== undefined ? LOOKS[lookFirst] : undefined;
  const looks = first ? [first, ...LOOKS.filter((l) => l !== first)] : LOOKS;
  for (const look of looks) {
    for (const measure of ['small-numbers', 'large-numbers'] as const) {
      let unsure = false;
      for (const radius of [1, 2, 3]) {
        const r = readOnce(columnAt(radius, look), measure);
        if (r.ok) {
          return {
            result: { ok: true, card: { ...r.card, look: LOOKS.indexOf(look) } },
            seen: null,
          };
        }
        if (r.reason === 'UNSURE') unsure = true;
        if (rank(r) > rank(last)) last = r;
      }
      if (!unsure) break;
    }
  }
  // Last of all, a column seen only in part because glare hides the rest of it (#445).
  for (const t of tried.slice()) {
    if (t.result.ok || t.result.reason !== 'UNSURE') continue;
    const whole = throughGlare(grey, t.axis, t.measure, profile);
    if (!whole) continue;
    const r = readPosed(grey, profile, reference, whole, t.measure, true, light);
    if (r.ok) return { result: r, seen: null };
  }
  // The longest column seen, so a small card can be looked at more closely.
  let seen: Axis | null = null;
  for (const t of tried) if (!seen || t.axis.length > seen.length) seen = t.axis;
  return { result: last, seen };
}

/** A column seen in part must be at least this share of the card's, to be followed further (#445). */
const PART_SEEN = 0.35;
/** Along the column, its edges let through at most this share of the light of the paper beside them. */
const BESIDE_PAPER = 0.8;

/**
 * The whole column, followed both ways from a part of it (#445). Glare on a glossy card lifts a
 * stretch of its column to grey, so the column is found only as far as the glare. The grey
 * stretch is still darker than the paper right beside it, so the column is followed for as long
 * as it is, each place judged against its own paper. Null when the part seen isn't a short piece
 * of the card's column. What is followed is still only read when the printed row lines and the
 * column's own width agree with the card, like any other column.
 */
function throughGlare(
  grey: GreyImage,
  part: Axis,
  measure: Measure,
  profile: ReaderProfile,
): Omit<CardPose, 'pitch'> | null {
  const span = (profile.rows + headerOf(profile)) * profile.pitch;
  const follow = (axis: Axis) => {
    const r = refine(grey, axis, measure, true);
    const { centre, up, width } = r;
    const right = { x: -up.y, y: up.x };
    const at = (u: number, v: number) =>
      sample(
        grey,
        centre.x + up.x * u + right.x * v * width,
        centre.y + up.y * u + right.y * v * width,
      );
    const isColumn = (u: number) => {
      const own = (at(u, -0.4) + at(u, -0.33) + at(u, 0.33) + at(u, 0.4)) / 4;
      // The lighter side: a hole punched against the column is dark on the other.
      const beside = Math.max(at(u, -0.62), at(u, 0.62));
      // Across a printed row line, and where both sides are punched, nothing can be told.
      return own <= BESIDE_PAPER * beside || beside < 60;
    };
    const step = Math.max(0.5, width / 40);
    const end = (dir: 1 | -1) => {
      let u = 0;
      let light = 0;
      while (Math.abs(u) < span * width) {
        u += dir * step;
        light = isColumn(u) ? 0 : light + 1;
        if (light >= 4) return u - dir * step * 3.5;
      }
      return null;
    };
    const top = end(1);
    const bottom = end(-1);
    return top === null || bottom === null ? null : { centre, up, right, width, top, bottom };
  };
  const seen = part.length / part.width;
  if (seen < PART_SEEN * span || seen > 1.1 * span) return null;
  const first = follow(part);
  if (!first) return null;
  // Measured again over its whole length, which says better which way it runs.
  const middle = (first.top + first.bottom) / 2;
  const whole = follow({
    cx: first.centre.x + first.up.x * middle,
    cy: first.centre.y + first.up.y * middle,
    up: first.up,
    width: first.width,
    length: first.top - first.bottom,
  });
  if (!whole) return null;
  const { centre, up, right, width, top, bottom } = whole;
  return {
    bottom: { x: centre.x + up.x * bottom, y: centre.y + up.y * bottom },
    up,
    right,
    width,
    length: top - bottom,
  };
}

function readWith(
  grey: GreyImage,
  profile: ReaderProfile,
  reference: BlankReference,
  found: FoundColumn,
  measure: Measure,
  light: PaperLight,
): ReadResult {
  if ('reason' in found) return { ok: false, reason: found.reason };
  const { axis } = found;
  if (Math.abs(axis.up.x) > Math.SQRT1_2) return { ok: false, reason: 'TILTED' };
  if (axis.width < 12) return { ok: false, reason: 'TOO_SMALL' };

  const r = refine(grey, axis, measure, found.lifted);
  const up = r.up;
  const right = { x: -up.y, y: up.x };
  const bottom = { x: r.centre.x + up.x * r.bottom, y: r.centre.y + up.y * r.bottom };
  return readPosed(
    grey,
    profile,
    reference,
    { bottom, up, right, width: r.width, length: r.top - r.bottom },
    measure,
    true,
    light,
  );
}

/** The picture relative to its paper, made the first time it's wanted. */
function relativeOnce(picture: GreyImage, light: PaperLight): (() => GreyImage) | undefined {
  if (!light.hasPaper) return undefined;
  let relative: GreyImage | null = null;
  return () => (relative ??= relativeToPaper(picture, light));
}

/**
 * Read the card from its column's place and width. `again`: when the column's edges, measured
 * to a fraction of a pixel beside the row lines, put its width a little off the one measured
 * (a column printed dark grey, or holes beside it, can move the first measuring's edges by a
 * pixel or two), read once more with that width (#208).
 */
function readPosed(
  grey: GreyImage,
  profile: ReaderProfile,
  reference: BlankReference,
  base: Omit<CardPose, 'pitch'>,
  measure: Measure,
  again: boolean,
  light: PaperLight,
): ReadResult {
  const span = base.length / base.width;
  if (!endsWhereMeasured(grey, base, headerOf(profile))) return { ok: false, reason: 'UNSURE' };
  // Rows placed from the printed row lines must have about the profile's row height.
  const lined = (rows: number, guess: number) => {
    const lines = rowLines(grey, base, rows, guess, readHeader(profile));
    return lines && Math.abs(lines.pose.pitch / profile.pitch - 1) <= ROW_STRETCH ? lines : null;
  };
  // Only the profile's own row count: a card that doesn't fit it is refused, never read as
  // another count (#210). Counting a card's rows is for setting up a card type from a blank
  // card (findRows, #186).
  const pitch0 = findPitch(grey, base, profile);
  // Self-check: the column spans the header row (if it has one) and every score row, so its
  // length must be rows + 1 pitches (or rows, #398). If not, the grid would be shifted: then the
  // rows are placed from the printed row lines (#194), or refused rather than misread.
  const spans = Math.abs(span / pitch0 - (profile.rows + headerOf(profile))) <= 0.45;
  // A card with a row or two more or fewer can pass that check with a row height stretched
  // to fit (#186). Its printed row lines then fit its own count better: refuse rather than
  // misread every row.
  if (spans && otherCountFits(grey, base, profile, pitch0)) return { ok: false, reason: 'UNSURE' };
  // The printed row lines must be found, exactly the profile's rows + 1 of them, evenly spaced
  // (allowing for a camera at an angle), with a header of a plausible height above them and the
  // row height within a tenth of the profile's. A card of another design, such as a 15-row card
  // with a short header read as a 16-row card, can stretch an even grid over its column; its
  // row lines can't be found that way (#204).
  const lines = lined(profile.rows, pitch0);
  if (!lines) return { ok: false, reason: 'UNSURE' };
  const pose: CardPose =
    spans && evenFits(lines, pitch0) && Math.abs(pitch0 / profile.pitch - 1) <= ROW_STRETCH
      ? { ...base, pitch: pitch0 }
      : lines.pose;
  const { pitch } = pose;
  const point = poseAt(pose);
  const at = (u: number, v: number) => {
    const p = point(u, v);
    return sample(grey, p.x, p.y);
  };
  // Reference levels: the column's own black, and the paper between the cells mid-row. Large
  // section numbers fill the column mid-row, so then its black is taken between the rows.
  const blacks: number[] = [];
  const papers: number[] = [];
  for (let k = 0; k < profile.rows; k++) {
    const u = (k + 0.5) * pitch;
    if (measure === 'small-numbers') blacks.push(at(u, -0.36), at(u, 0.36));
    else blacks.push(at((k + 1) * pitch, -0.25), at((k + 1) * pitch, 0.25));
    papers.push(at(u, -0.61), at(u, 0.61));
  }
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
  const black = median(blacks);
  const paper = median(papers);
  if (paper - black < leastContrast(paper)) return { ok: false, reason: 'NO_CARD' };
  // A column measured across section numbers that reach its edges is narrower than it is, and
  // every cell would be read too far out; one measured inside its numbers, or a piece of it,
  // hasn't its edges where they were measured. Refuse, so it's measured as such a column (#194).
  const truly = columnWidths(grey, pose, profile.rows, { paper, black });
  if (truly.measured < profile.rows || Math.abs(truly.width - 1) > 0.05) {
    if (again && truly.measured >= profile.rows && Math.abs(truly.width - 1) <= 0.15) {
      const width = base.width * truly.width;
      return readPosed(grey, profile, reference, { ...base, width }, measure, false, light);
    }
    return { ok: false, reason: 'UNSURE' };
  }

  // Holes show the mat through the card: a column the camera shows much lighter than the mat
  // (#275) is no measure of a hole's black, so the mat is. Otherwise the column's black, as
  // always.
  // The mat beside the card: the darkest large area within the card's reach of its middle.
  const middle = point(poseSpan(pose) / 2, 0.5);
  const mat = matLevelAround(light, middle.x, middle.y, (poseSpan(pose) / 2 + 4) * pose.width);
  const holeBlack = black - mat > LIFTED * (paper - mat) ? mat : black;
  const cells = readCells(at, profile, reference, pitch, paper, holeBlack);
  // Half-moons punched over the card's edges, and damage there (#317).
  const edged = profile.sides
    ? withEdges(
        cells,
        edgeMarks(at, profile.rows, pitch, profile.sides, { paper, mat }, holeRadius(profile)),
        profile,
      )
    : cells;
  // A hole anywhere in a row that the cells' reading lost sends the row to a person.
  const holes = rowHoles(at, profile, pitch, { paper, mat }, holeRadius(profile));
  const checked = withHolesChecked(edged, holes, profile.cellOffsets);
  // And one whole hole at one number settles a row the cells weren't sure of (#445).
  const settled = settledByHoles(checked, holes, profile);
  // A column this little darker than its paper is new to the reader, and drawn pen marks on
  // the yellow Canberra card were now and then read wrong: a person confirms each of its scores.
  const rows = paper - black < PALE_COLUMN ? settled.map(toConfirm) : settled;
  const measured = roundedMeasures({
    mat,
    paper,
    matShare: paper > 0 ? mat / paper : 0,
    columnShare: paper > 0 ? black / paper : null,
    card: cardSize(light, middle),
    sharpness: edgeSharpness(
      grey,
      point,
      poseSpan(pose),
      1 / pose.width,
      { paper, column: black },
      sample,
    ),
  });
  return {
    ok: true,
    card: { profile: profile.id, pose, rows, paper, black: holeBlack, measured },
  };
}

/**
 * Read every row: each value cell's change from the blank card, then the row's decision.
 * `at(u, v)` is the frame's brightness at a point on the card, in grid units (u up from the
 * grid's bottom, v across from its reference line); `paper` and `black` are this card's levels.
 */
export function readCells(
  at: (u: number, v: number) => number,
  profile: ReaderProfile,
  reference: BlankReference,
  pitch: number,
  paper: number,
  black: number,
): RowReading[] {
  const points = reference.points;
  const pen = profile.penMarks && !reference.plain ? penMarkReader(profile, reference) : null;
  const cells: number[][] = [];
  for (let k = 0; k < profile.rows; k++) {
    const section = k + 1;
    const u = (profile.rows - section + 0.5) * pitch;
    // Each cell's change from its blank self, normalised against this card's paper and black:
    // 0 = as the blank card, 1 = black right across the cell (a punched hole).
    const darkness = profile.cellOffsets.map((v, c) => {
      const cell = k * profile.cellOffsets.length + c;
      const base = cell * points.length;
      const discAt = (levels: Float32Array, across: number) => {
        let change = 0;
        let room = 0;
        points.forEach((p, i) => {
          const blank = black + (levels[base + i] ?? 1) * (paper - black);
          change += blank - at(u + p.du, across + p.dv);
          room += blank - black;
        });
        return Math.min(1, Math.max(0, change / Math.max(room, 1e-9)));
      };
      const own = discAt(reference.levels, v);
      // A hole punched hard against the column (#442): the darker of the cell's own disc and
      // one moved towards the column.
      const shift = reference.besideLevels ? besideShift(profile, c) : 0;
      const average =
        shift !== 0 && reference.besideLevels
          ? Math.max(own, discAt(reference.besideLevels, v + shift))
          : own;
      if (!pen) return average;
      const marks = pen(cell, (du, dv) => at(u + du, v + dv), paper, black);
      return Math.max(average, marks.stroke, marks.ring);
    });
    cells.push(darkness);
  }
  const decided = decideCard(cells, profile);
  // A pen-marked card is read against its own other rows (#398), with this as its check.
  return pen ? inkRows(at, profile, reference, pitch, black, decided) : decided;
}

/** How much a single point must darken, from its blank self towards black, to be ink (#398). */
export const PEN_INK = 0.35;
/** The share of a cell's clear paper that a stroke across its number covers, to read fully marked. */
export const STROKE_FULL = 0.12;
/** How far, in column widths, a cell's printed number is looked for round where it should be. */
export const MAX_SHIFT = 0.09;
const SHIFT_STEPS = 3;
/** The share of the band's sectors with ink at which a ring starts to count, and fully counts. */
export const RING_FROM = 0.5;
export const RING_FULL = 0.9;

type PointAt = (du: number, dv: number) => number;

/**
 * Reading a pen-marked cell (#398) beyond its average change, both from 0 (nothing) to 1:
 *
 * - `stroke`: how much of the cell's clear paper has turned to ink, on a fine grid so a thin
 *   line isn't missed between points. Only points that are paper on the blank card, with paper
 *   all round them, count, so a picture a little off the printed number never reads its edge as
 *   ink.
 * - `ring`: how far round the band outside the number ink goes. A ring drawn round a number goes
 *   most of the way round; a stroke from the next cell, or a printed line, only touches one side,
 *   and scores 0.
 *
 * Ink is measured against the paper right round the cell, not the card's paper as a whole, so a
 * shadow or uneven light over part of the card is never read as ink.
 */
function penMarkReader(profile: ReaderProfile, reference: BlankReference) {
  const pen = reference.pen;
  if (!pen) return null;
  const { fine, fineLevels, fineClear, ring, ringLevels, ringClear } = pen;
  const disc = reference.points;
  const cells = profile.rows * profile.cellOffsets.length;
  const clearIn = (n: number, flags: Uint8Array) => {
    const out: number[][] = [];
    for (let cell = 0; cell < cells; cell++) {
      const mine: number[] = [];
      for (let k = 0; k < n; k++) if (flags[cell * n + k]) mine.push(k);
      out.push(mine);
    }
    return out;
  };
  // For each cell, the fine points and band points that are clear paper on the blank card.
  const clear = clearIn(fine.length, fineClear);
  const paperRing = clearIn(ring.length, ringClear);
  // The paper's brightness round a cell as this picture shows it: most of the band is clear.
  const localPaper = (cell: number, at: PointAt, paper: number): number => {
    const seen = (paperRing[cell] ?? []).map((k) => {
      const p = ring[k];
      return p ? at(p.du, p.dv) : paper;
    });
    if (seen.length < 8) return paper;
    seen.sort((a, b) => a - b);
    return seen[Math.floor(seen.length * 0.8)] ?? paper;
  };
  const inkAt = (level: number, seen: number, paper: number, black: number) => {
    const blank = black + level * (paper - black);
    return (blank - seen) / Math.max(blank - black, 1e-9);
  };
  // Where the printed number really is in this picture: a row's place can be a little off,
  // most at the far end of a long card, and the number's edge must never read as a stroke.
  const shifts: { du: number; dv: number }[] = [];
  for (let i = -SHIFT_STEPS; i <= SHIFT_STEPS; i++) {
    for (let j = -SHIFT_STEPS; j <= SHIFT_STEPS; j++) {
      shifts.push({ du: (i * MAX_SHIFT) / SHIFT_STEPS, dv: (j * MAX_SHIFT) / SHIFT_STEPS });
    }
  }
  const aligned = (cell: number, at: PointAt, paper: number, black: number): PointAt => {
    const base = cell * disc.length;
    let best = { du: 0, dv: 0 };
    let bestMiss = Infinity;
    for (const s of shifts) {
      let miss = 0;
      disc.forEach((p, i) => {
        const blank = black + (reference.levels[base + i] ?? 1) * (paper - black);
        miss += Math.abs(blank - at(p.du + s.du, p.dv + s.dv));
      });
      // Prefer no shift when it fits as well.
      miss += Math.hypot(s.du, s.dv) * 1e-6;
      if (miss < bestMiss) {
        bestMiss = miss;
        best = s;
      }
    }
    return (du, dv) => at(du + best.du, dv + best.dv);
  };
  return (cell: number, seenAt: PointAt, cardPaper: number, black: number) => {
    const roughPaper = Math.min(cardPaper, localPaper(cell, seenAt, cardPaper));
    const at = aligned(cell, seenAt, roughPaper, black);
    const paper = Math.min(cardPaper, localPaper(cell, at, cardPaper));
    let stroke = 0;
    const mine = clear[cell] ?? [];
    if (mine.length >= 12) {
      let inked = 0;
      for (const k of mine) {
        const p = fine[k];
        if (
          p &&
          inkAt(fineLevels[cell * fine.length + k] ?? 1, at(p.du, p.dv), paper, black) >= PEN_INK
        ) {
          inked++;
        }
      }
      stroke = Math.min(1, inked / mine.length / STROKE_FULL);
    }
    // Sectors with clear paper to look at, and those with ink there.
    const seen = new Set<number>();
    const sectors = new Set<number>();
    for (const k of paperRing[cell] ?? []) {
      const p = ring[k];
      if (!p) continue;
      seen.add(p.sector);
      if (sectors.has(p.sector)) continue;
      if (inkAt(ringLevels[cell * ring.length + k] ?? 1, at(p.du, p.dv), paper, black) >= PEN_INK) {
        sectors.add(p.sector);
      }
    }
    const share = seen.size >= RING_SECTORS * 0.75 ? sectors.size / seen.size : 0;
    const round = Math.min(1, Math.max(0, (share - RING_FROM) / (RING_FULL - RING_FROM)));
    return { stroke, ring: round };
  };
}

/**
 * Each row as its card edges say (#317). A half-moon over the left edge is the leftmost value
 * (0), over the right edge the rightmost (5): read as probable when it's the row's only mark,
 * for a person to confirm. A row with another mark as well, or a half-moon on both edges, goes
 * to a person. Damage beside a row sends it to a person too (EDGE_DAMAGED). A row read clearly
 * with the edge's own cell marked is left as read: the bite is that hole.
 *
 * A pen can't bite a card's edge, but ink that reaches it looks the same. So on a pen-marked card
 * an edge never adds a mark: it only leaves a clear score for a person to confirm.
 */
export function withEdges(
  rows: readonly RowReading[],
  edges: readonly RowEdges[],
  profile: Pick<
    ReaderProfile,
    'values' | 'cellOffsets' | 'markThreshold' | 'adaptive' | 'penMarks'
  >,
): RowReading[] {
  const offsets = profile.cellOffsets;
  const cellOf = {
    left: offsets.indexOf(Math.min(...offsets)),
    right: offsets.indexOf(Math.max(...offsets)),
  };
  const floor = profile.adaptive?.floor ?? profile.markThreshold * 0.5;
  return rows.map((row, k) => {
    const e = edges[k];
    if (!e || (!e.left && !e.right)) return row;
    if (profile.penMarks) return toConfirm(row);
    const unclear = (flag: NonNullable<RowReading['flag']>): RowReading => ({
      section: row.section,
      darkness: row.darkness,
      punched: row.punched,
      value: null,
      inverse: false,
      flag,
      margin: row.margin,
      ...(row.threshold && { threshold: row.threshold }),
    });
    // What each edge shows. Read clearly with that edge's cell marked: the bite is that hole.
    // A half-moon, or any bite beside a part-marked edge cell (a hole reaching the edge): a mark
    // there. Any other bite: damage.
    const marks: ('left' | 'right')[] = [];
    let damaged = false;
    for (const side of ['left', 'right'] as const) {
      const mark = e[side];
      const cell = cellOf[side];
      if (!mark || (!row.flag && row.punched[cell])) continue;
      if (mark === 'notch' || (row.darkness[cell] ?? 0) >= floor) marks.push(side);
      else damaged = true;
    }
    if (damaged) return unclear(EDGE_DAMAGED);
    if (marks.length === 0) return row;
    if (marks.length > 1) return unclear('MULTI_PUNCH');
    const side = marks[0] as 'left' | 'right';
    const cell = cellOf[side];
    // Another mark in the row as well: two marks, for a person.
    if (!row.flag || row.darkness.some((d, i) => i !== cell && d >= floor)) {
      return unclear(row.flag && row.flag !== PROBABLE ? row.flag : 'MULTI_PUNCH');
    }
    return {
      section: row.section,
      darkness: row.darkness,
      punched: row.darkness.map((_, i) => i === cell),
      value: profile.values[cell] ?? null,
      inverse: false,
      flag: PROBABLE,
      edge: side,
      margin: row.margin,
      ...(row.threshold && { threshold: row.threshold }),
    };
  });
}

/**
 * Decide every row of a card from its cells' change from the blank card (0–1), each row with its
 * own threshold where the profile sets limits for one (#285).
 */
export function decideCard(
  cells: readonly (readonly number[])[],
  profile: Pick<
    ReaderProfile,
    'values' | 'markThreshold' | 'minMargin' | 'inverseCorrections' | 'adaptive' | 'sumMarks'
  >,
): RowReading[] {
  const { adaptive, markThreshold: mark } = profile;
  const card = adaptive ? cardThreshold(cells, mark, adaptive) : undefined;
  return cells.map((darkness, k) =>
    decideRow(
      k + 1,
      darkness,
      profile,
      adaptive && card ? rowThreshold(darkness, mark, adaptive, card) : undefined,
    ),
  );
}

/**
 * Decide a row from each value cell's change from the blank card (0–1): which cells are marked,
 * how clearly, and the score. Rows marked part-way, or not clearly enough, go to a person.
 */
export function decideRow(
  section: number,
  darkness: readonly number[],
  profile: Pick<ReaderProfile, 'values' | 'markThreshold' | 'minMargin' | 'inverseCorrections'> & {
    readonly adaptive?: AdaptiveThresholds | null;
    readonly sumMarks?: boolean;
  },
  set: RowThreshold = { source: 'fixed', value: profile.markThreshold },
): RowReading {
  const threshold = set.value;
  const limits = profile.adaptive;
  // Whatever the threshold, a cell barely changed is never marked and one nearly black always is.
  const punched = darkness.map((d) =>
    limits ? d > limits.ceiling || (d >= threshold && d >= limits.floor) : d >= threshold,
  );
  const holes = darkness.filter((_, i) => punched[i]);
  const open = darkness.filter((_, i) => !punched[i]);
  const margin =
    Math.min(
      holes.length ? Math.min(...holes) - threshold : 1,
      open.length ? threshold - Math.max(...open) : 1,
    ) / Math.max(threshold, 1 - threshold);
  const decision = profile.sumMarks
    ? sumRow(profile.values, punched)
    : decodeRow(profile.values, punched, { inverse: profile.inverseCorrections });
  // Not clear, but one cell stands out: its likely score, for a person to confirm (#315). Not on
  // a gate card with more than one cell marked: there every mark counts, so one cell's value
  // isn't the likely score.
  const probable = (): RowReading | null => {
    if (profile.sumMarks && holes.length > 1) return null;
    const at = probableCell(darkness, profile.markThreshold, limits);
    if (at === null) return null;
    const one = darkness.map((_, i) => i === at);
    const d = decodeRow(profile.values, one, { inverse: profile.inverseCorrections });
    if (d.kind !== 'value') return null;
    return {
      section,
      darkness,
      punched: one,
      value: d.value,
      inverse: false,
      flag: PROBABLE,
      margin,
      threshold: set,
    };
  };
  if (decision.kind === 'flag') {
    const likely = probable();
    if (likely) return likely;
    // "No mark" only when every cell looks blank: a faint or part-made mark, or a hole between
    // two cells, is unclear (LOW_CONF), so the desk never offers to score it as missed.
    const blank = darkness.every((d) => d <= threshold * PARTIAL);
    return {
      section,
      darkness,
      punched,
      value: null,
      inverse: false,
      flag: decision.flag === 'NO_PUNCH' && !blank ? 'LOW_CONF' : decision.flag,
      margin,
      threshold: set,
    };
  }
  if (margin < profile.minMargin || open.some((d) => d > threshold * PARTIAL)) {
    const likely = probable();
    if (likely) return likely;
    return {
      section,
      darkness,
      punched,
      value: null,
      inverse: decision.inverse,
      flag: 'LOW_CONF',
      margin,
      threshold: set,
    };
  }
  return {
    section,
    darkness,
    punched,
    value: decision.value,
    inverse: decision.inverse,
    margin,
    threshold: set,
  };
}

/**
 * Measure a frame as the reader sees it (#275), whether or not a card can be read in it: the
 * mat's and the paper's levels, the card's size, and the column's level and sharpness when a
 * column is found. Kept with frames the desk couldn't read, so a camera's tones can be checked.
 */
export function measureFrame(frame: RgbaImage, channel: Channel = 'luma'): FrameMeasures {
  const picture = toGrey(frame, channel);
  const light = paperLight(picture);
  const grey = evenLight(picture, light);
  const columnAt = columnFinder(grey, relativeOnce(picture, light));
  let axis: Axis | null = null;
  for (const look of LOOKS.slice(0, 2)) {
    for (const radius of [1, 2, 3]) {
      const found = columnAt(radius, look);
      if ('axis' in found) {
        axis = found.axis;
        break;
      }
    }
    if (axis) break;
  }
  const paper = light.paper;
  if (!axis || !(axis.width > 0)) {
    return roundedMeasures({
      mat: light.mat,
      paper,
      matShare: paper > 0 ? light.mat / paper : 0,
      columnShare: null,
      card: cardSize(light),
      sharpness: null,
    });
  }
  const { up, width } = axis;
  const right = { x: -up.y, y: up.x };
  const span = axis.length / width;
  const point = (u: number, v: number) => ({
    x: axis.cx + (up.x * (u - span / 2) + right.x * v) * width,
    y: axis.cy + (up.y * (u - span / 2) + right.y * v) * width,
  });
  const inColumn: number[] = [];
  for (let k = 1; k < 20; k++) {
    for (const v of [-0.3, 0.3]) {
      const p = point((k / 20) * span, v);
      inColumn.push(sample(grey, p.x, p.y));
    }
  }
  inColumn.sort((a, b) => a - b);
  const column = inColumn[Math.floor(inColumn.length / 2)] ?? 0;
  const mat = matLevelAround(light, axis.cx, axis.cy, axis.length / 2 + 4 * width);
  return roundedMeasures({
    mat,
    paper,
    matShare: paper > 0 ? mat / paper : 0,
    columnShare: paper > 0 ? column / paper : null,
    card: cardSize(light, { x: axis.cx, y: axis.cy }),
    sharpness: edgeSharpness(grey, point, span, 1 / width, { paper, column }, sample),
  });
}
