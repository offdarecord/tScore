/**
 * Read a punched regional card from a camera frame (architecture §5.3).
 *
 * The card locates itself: its black section column is the one large, long, dark shape inside
 * the white card, so its position, angle and width give the whole grid. Everything is measured
 * in column widths, so camera height and zoom don't matter, and no marker mat is needed. The
 * card sits on a matte black backing, so a hole reads as black.
 *
 * 1. Find the column (on a shrunk copy, for speed), then refine its edges and ends at full size.
 *    If the column doesn't add up, it is measured again as one whose white section numbers
 *    reach nearly to its edges (#178).
 * 2. Find the row pitch from the printed row lines beside the column.
 * 3. Measure each value cell's darkness, normalised between the card's paper and the black of
 *    the column, then decide each row with {@link decodeRow}.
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
import { blankReferenceFor, type BlankReference } from './blank-reference.js';
import { decodeRow, type RowFlag } from './row-decision.js';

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
  /** The colour darkness is measured in. */
  readonly channel: Channel;
  /** Whether all-but-one marks read as a correction to the unmarked value. */
  readonly inverseCorrections: boolean;
}

/**
 * The reader's view of a card profile. Only cards this reader can find are accepted: by their
 * black section column, or by the four corners the desk clicks (`readCardFromCorners`);
 * card-edges comes with #130. Punched, pen-hole and ink marks are all read as change from the
 * blank card, with the profile's thresholds and colour.
 */
export function readerProfile(profile: CardProfile): ReaderProfile {
  if (profile.locator !== 'black-column' && profile.locator !== 'manual-corners') {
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
    channel: profile.thresholds.colour_channel,
    inverseCorrections: profile.correction_rules === 'inverse-all-but-one',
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
  readonly flag?: RowFlag | 'LOW_CONF';
  /** How clearly punched and unpunched cells differ (0 = not at all, 1 = perfectly). */
  readonly margin: number;
}

export interface CardReading {
  readonly profile: string;
  readonly pose: CardPose;
  readonly rows: readonly RowReading[];
  /** Darkness levels used: paper and black, in grey levels. */
  readonly paper: number;
  readonly black: number;
}

export type ReadResult =
  | { readonly ok: true; readonly card: CardReading }
  | {
      readonly ok: false;
      /** UNSURE: a card is there but its grid doesn't add up (blur, glare, a fold): try again. */
      readonly reason: 'NO_CARD' | 'CARD_CUT_OFF' | 'TOO_SMALL' | 'TILTED' | 'UNSURE';
    };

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

/** The work size for finding the card: about 320 pixels on the long side. */
const WORK_SIZE = 320;

interface Blob {
  readonly pixels: number[];
  readonly touchesEdge: boolean;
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
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop() ?? 0;
      pixels.push(p);
      const x = p % w;
      const y = (p - x) / w;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesEdge = true;
      const next = [
        x > 0 ? p - 1 : -1,
        x < w - 1 ? p + 1 : -1,
        y > 0 ? p - w : -1,
        y < h - 1 ? p + w : -1,
      ];
      for (const n of next) {
        if (n >= 0 && !seen[n] && (data[n] ?? 0) <= threshold) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    if (pixels.length >= minArea) blobs.push({ pixels, touchesEdge });
  }
  return blobs;
}

/** The dark areas, closed then opened by `r` pixels: 0 where dark, 255 where light. */
function open(img: GreyImage, threshold: number, r: number): GreyImage {
  const { width: w, height: h } = img;
  let dark = new Uint8Array(w * h);
  for (let i = 0; i < dark.length; i++) dark[i] = (img.data[i] ?? 0) <= threshold ? 1 : 0;
  const pass = (src: Uint8Array, keep: (count: number, size: number) => boolean) => {
    const out = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let count = 0;
        let size = 0;
        for (let dy = -r; dy <= r; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -r; dx <= r; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            size++;
            count += src[yy * w + xx] ?? 0;
          }
        }
        out[y * w + x] = keep(count, size) ? 1 : 0;
      }
    }
    return out;
  };
  // Close first (dilate, erode): fills the white section numbers, so the column stays whole.
  dark = pass(dark, (c) => c > 0);
  dark = pass(dark, (c, n) => c === n);
  // Then open (erode, dilate): removes thin printed lines.
  dark = pass(dark, (c, n) => c === n);
  dark = pass(dark, (c) => c > 0);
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

/** Find the section column: long, straight, thick, and wholly inside the frame. */
function findColumn(
  grey: GreyImage,
  radius: number,
): { axis: Axis; scale: number } | { reason: 'NO_CARD' | 'CARD_CUT_OFF' } {
  const scale = Math.max(1, Math.floor(Math.max(grey.width, grey.height) / WORK_SIZE));
  const small = shrink(grey, scale);
  // Near-black only: the column and the mat are black, printed rings and lines mid-grey.
  const sorted = Uint8Array.from(small.data).sort();
  const blackLevel = sorted[Math.floor(sorted.length * 0.02)] ?? 0;
  const threshold = blackLevel + (otsu(small) - blackLevel) * 0.6;
  // Opening (erode then dilate the dark areas) removes thin printed lines, which would
  // otherwise join the column to the card's edge and the mat.
  const opened = open(small, threshold, radius);
  const minArea = (small.width * small.height) / 2000;
  let best: { axis: Axis; score: number } | null = null;
  let cutOff = false;
  for (const blob of darkBlobs(opened, 127, minArea)) {
    const axis = axisOf(blob, small.width);
    const aspect = axis.length / Math.max(1, axis.width);
    // The column is about 11 times as long as it is wide; holes, digits and lines are not.
    if (aspect < 6 || aspect > 25 || axis.width < 3) continue;
    // Solid: most of the box it spans is dark (white section numbers take some out).
    const fill = blob.pixels.length / (axis.length * axis.width);
    if (fill < 0.55) continue;
    if (blob.touchesEdge) {
      cutOff = true;
      continue;
    }
    const score = blob.pixels.length;
    if (!best || score > best.score) best = { axis, score };
  }
  if (!best) return { reason: cutOff ? 'CARD_CUT_OFF' : 'NO_CARD' };
  const a = best.axis;
  return {
    axis: {
      cx: a.cx * scale + scale / 2,
      cy: a.cy * scale + scale / 2,
      up: a.up,
      length: a.length * scale,
      width: a.width * scale,
    },
    scale,
  };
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
): { centre: Point; width: number; top: number; bottom: number } {
  const { up } = axis;
  const right = { x: -up.y, y: up.x };
  const at = (u: number, v: number) =>
    sample(grey, axis.cx + up.x * u + right.x * v, axis.cy + up.y * u + right.y * v);
  // Edges: across the column at points along it.
  const lefts: number[] = [];
  const rights: number[] = [];
  const reach = axis.width * 1.2;
  for (let k = 1; k < 20; k++) {
    const u = (k / 20 - 0.5) * axis.length * 0.9;
    const step = Math.max(0.5, axis.width / 60);
    const profile: number[] = [];
    for (let v = -reach; v <= reach; v += step) profile.push(at(u, v));
    const dark = Math.min(...profile);
    const light = Math.max(...profile);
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
    }
  }
  const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
  const left = lefts.length ? median(lefts) : -axis.width / 2;
  const rightEdge = rights.length ? median(rights) : axis.width / 2;
  const width = rightEdge - left;
  const offset = (left + rightEdge) / 2;
  const centre = { x: axis.cx + right.x * offset, y: axis.cy + right.y * offset };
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
  for (let k = -4; k <= 4; k++) {
    const u = (k / 10) * axis.length;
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
  return { centre, width, top, bottom };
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
    if (Math.abs(base.length / base.width / p - (n + 1)) > 0.45) continue;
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
 * header, 0.4 to 1.2 rows high. Null when they aren't.
 */
function rowLines(
  grey: GreyImage,
  base: Omit<CardPose, 'pitch'>,
  rows: number,
  pitch: number,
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
  if (paper - black < 40) return null;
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
    if (Math.min(...across.map((v) => at(start.u - 0.3, v))) <= midLevel) continue;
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
      const pose = placeRows(lines, span, base);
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
 * they don't, or the header above them isn't 0.4 to 1.2 rows high (#194).
 */
function placeRows(
  lines: readonly number[],
  span: number,
  base: Omit<CardPose, 'pitch'>,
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
  if (header < ROW_LINES.header[0] || header > ROW_LINES.header[1]) return null;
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
 * being black there (#194).
 */
function endsWhereMeasured(grey: GreyImage, base: Omit<CardPose, 'pitch'>): boolean {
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
  return edges(-0.25) > half && edges(span + 0.25) > half;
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
  const grey = toGrey(frame, channel);
  let last: FoundRows = { ok: false, reason: 'NO_CARD' };
  const rank = (x: FoundRows) =>
    x.ok ? 0 : x.reason === 'CARD_CUT_OFF' ? 3 : x.reason === 'NO_CARD' ? 1 : 2;
  const columns = new Map<number, ReturnType<typeof findColumn>>();
  for (const measure of ['small-numbers', 'large-numbers'] as const) {
    for (const radius of [1, 2, 3]) {
      const found = columns.get(radius) ?? findColumn(grey, radius);
      columns.set(radius, found);
      const r = rowsWith(grey, found, measure);
      if (r.ok) return r;
      if (rank(r) > rank(last)) last = r;
    }
  }
  return last;
}

function rowsWith(
  grey: GreyImage,
  found: ReturnType<typeof findColumn>,
  measure: Measure,
): FoundRows {
  if ('reason' in found) return { ok: false, reason: found.reason };
  const { axis } = found;
  if (Math.abs(axis.up.x) > Math.SQRT1_2) return { ok: false, reason: 'TILTED' };
  if (axis.width < 12) return { ok: false, reason: 'TOO_SMALL' };
  const r = refine(grey, axis, measure);
  const up = axis.up;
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
  if (paper - black < 40) return { ok: false, reason: 'NO_CARD' };
  if (placed.contrast < ROW_LINE_CONTRAST * (paper - black)) return { ok: false, reason: 'UNSURE' };
  // The column's edges must be where they were measured: a column measured across its large
  // section numbers (or the small ones) is narrower or wider than its true edges. Everything
  // read with the card type made from this card is measured in these widths, so they must be
  // the column's own, to within a twentieth (#194).
  const truly = trueColumnWidth(grey, pose, rows, { paper, black });
  if (truly === null || Math.abs(truly - 1) > 0.05) return { ok: false, reason: 'UNSURE' };
  return { ok: true, pose, rows, paper, black };
}

/** How {@link readCard} reads a card. */
export interface ReadOptions {
  /**
   * Read the number of rows from the card when it isn't the profile's (default true), so a
   * 15-row card of a 16-row card's design reads the same way (#186). The profile's own count is
   * always tried first, and a card read with another count has fewer or more rows in its
   * reading: the scan desk has a person confirm it. False: only the profile's count, as the
   * Teach a card wizard needs.
   */
  readonly rowsFromCard?: boolean;
}

/** A card's row count read from the card may differ from its profile's by at most this. */
export const ROWS_FROM_CARD_RANGE = 4;

/**
 * Read the card in a frame. The column's white section numbers can split it into pieces when
 * the card is small in the frame, so finding it is tried with a growing clean-up radius.
 */
export function readCard(
  frame: RgbaImage,
  profile: ReaderProfile = REGIONAL_16,
  reference: BlankReference = blankReferenceFor(profile),
  options: ReadOptions = {},
): ReadResult {
  const grey = toGrey(frame, profile.channel);
  let last: ReadResult = { ok: false, reason: 'NO_CARD' };
  // Report the most useful reason: cut off, then unsure, then no card.
  const rank = (x: ReadResult) =>
    x.ok ? 0 : x.reason === 'CARD_CUT_OFF' ? 3 : x.reason === 'NO_CARD' ? 1 : 2;
  // Each radius's column is found once and kept for the second measuring.
  const columns = new Map<number, ReturnType<typeof findColumn>>();
  const columnAt = (radius: number) => {
    const found = columns.get(radius) ?? findColumn(grey, radius);
    columns.set(radius, found);
    return found;
  };
  // The regional card's small section numbers first; then, only if the column didn't add up,
  // again as a column whose numbers reach nearly to its edges.
  for (const measure of ['small-numbers', 'large-numbers'] as const) {
    let unsure = false;
    for (const radius of [1, 2, 3]) {
      const r = readWith(grey, profile, reference, columnAt(radius), measure);
      if (r.ok) return r;
      if (r.reason === 'UNSURE') unsure = true;
      if (rank(r) > rank(last)) last = r;
    }
    if (!unsure) break;
  }
  // Only when the column didn't span the profile's rows: is it a card of the same design with
  // another number of rows? The profile's own count always comes first, so every card that
  // reads with it reads exactly as before.
  if (options.rowsFromCard === false || last.ok || last.reason !== 'UNSURE') return last;
  for (const measure of ['small-numbers', 'large-numbers'] as const) {
    for (const radius of [1, 2, 3]) {
      const r = readWith(grey, profile, reference, columnAt(radius), measure, true);
      if (r.ok) return r;
    }
  }
  return last;
}

/**
 * A reference for a card with `rows` rows, from one made for another count: each section's
 * cells as that section's on the reference card, and the last section's for any beyond it. A
 * card of the same design prints the same cells in every row.
 */
function referenceForRows(
  reference: BlankReference,
  profile: ReaderProfile,
  rows: number,
): BlankReference {
  const perRow = profile.cellOffsets.length * reference.points.length;
  const have = Math.floor(reference.levels.length / Math.max(1, perRow));
  const levels = new Float32Array(rows * perRow);
  for (let k = 0; k < rows; k++) {
    const from = Math.max(0, Math.min(k, have - 1));
    levels.set(reference.levels.subarray(from * perRow, (from + 1) * perRow), k * perRow);
  }
  return { ...reference, levels };
}

function readWith(
  grey: GreyImage,
  profile: ReaderProfile,
  reference: BlankReference,
  found: ReturnType<typeof findColumn>,
  measure: Measure,
  /** true: read the row count from the card. null: the profile's count, with no check. */
  rowsFromCard: boolean | null = false,
): ReadResult {
  if ('reason' in found) return { ok: false, reason: found.reason };
  const { axis } = found;
  if (Math.abs(axis.up.x) > Math.SQRT1_2) return { ok: false, reason: 'TILTED' };
  if (axis.width < 12) return { ok: false, reason: 'TOO_SMALL' };

  const r = refine(grey, axis, measure);
  const up = axis.up;
  const right = { x: -up.y, y: up.x };
  const bottom = { x: r.centre.x + up.x * r.bottom, y: r.centre.y + up.y * r.bottom };
  const base = { bottom, up, right, width: r.width, length: r.top - r.bottom };
  const span = base.length / base.width;
  if (!endsWhereMeasured(grey, base)) return { ok: false, reason: 'UNSURE' };
  // Rows placed from the printed row lines must have about the profile's row height.
  const lined = (rows: number, guess: number) => {
    const lines = rowLines(grey, base, rows, guess);
    return lines && Math.abs(lines.pose.pitch / profile.pitch - 1) <= 0.15 ? lines : null;
  };
  let pose: CardPose;
  if (rowsFromCard !== true) {
    const pitch = findPitch(grey, base, profile);
    // Self-check: the column spans the header row and every score row, so its length must be
    // rows + 1 pitches. If not, the grid would be shifted: then the rows are placed from the
    // printed row lines (#194), or refused rather than misread.
    const spans = Math.abs(span / pitch - (profile.rows + 1)) <= 0.45;
    // A card with a row or two more or fewer can pass that check with a row height stretched
    // to fit (#186). Its printed row lines then fit its own count better: refuse, and read it
    // with that count below, rather than misread every row.
    if (spans && rowsFromCard !== null && otherCountFits(grey, base, profile, pitch)) {
      return { ok: false, reason: 'UNSURE' };
    }
    const lines = lined(profile.rows, pitch);
    if (spans) pose = lines && !evenFits(lines, pitch) ? lines.pose : { ...base, pitch };
    else if (lines) pose = lines.pose;
    else return { ok: false, reason: 'UNSURE' };
  } else {
    // Another row count of the same design: the same row height, so the column's length says
    // how many rows it spans. The same self-check then holds for that count.
    const counted = (n: number) =>
      n >= 1 && n !== profile.rows && Math.abs(n - profile.rows) <= ROWS_FROM_CARD_RANGE;
    const guess = Math.round(span / profile.pitch) - 1;
    const counts = [guess, guess - 1, guess + 1].filter(counted);
    const fits = counts.flatMap((n) => {
      const p = findPitch(grey, base, { ...profile, rows: n });
      const off = Math.abs(span / p - (n + 1));
      return off <= 0.45 ? [{ n, pose: { ...base, pitch: p }, off }] : [];
    });
    fits.sort((x, y) => x.off - y.off);
    let fit: { n: number; pose: CardPose } | undefined = fits[0];
    if (!fit) {
      // Or the count whose printed row lines are found, with a header above them (#194).
      let contrast = -Infinity;
      for (
        let n = Math.floor(span / profile.pitch - 1.6);
        n <= Math.ceil(span / profile.pitch);
        n++
      ) {
        if (!counted(n)) continue;
        const lines = lined(n, profile.pitch);
        if (lines && lines.contrast > contrast) {
          contrast = lines.contrast;
          fit = { n, pose: lines.pose };
        }
      }
    }
    if (!fit) return { ok: false, reason: 'UNSURE' };
    pose = fit.pose;
    reference = referenceForRows(reference, profile, fit.n);
    profile = { ...profile, rows: fit.n };
  }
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
  if (paper - black < 40) return { ok: false, reason: 'NO_CARD' };
  // A column measured across section numbers that reach its edges is narrower than it is, and
  // every cell would be read too far out; one measured inside its numbers, or a piece of it,
  // hasn't its edges where they were measured. Refuse, so it's measured as such a column (#194).
  const truly = columnWidths(grey, pose, profile.rows, { paper, black });
  if (truly.measured < profile.rows || Math.abs(truly.width - 1) > 0.05) {
    return { ok: false, reason: 'UNSURE' };
  }

  const rows = readCells(at, profile, reference, pitch, paper, black);
  return { ok: true, card: { profile: profile.id, pose, rows, paper, black } };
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
  const rows: RowReading[] = [];
  for (let k = 0; k < profile.rows; k++) {
    const section = k + 1;
    const u = (profile.rows - section + 0.5) * pitch;
    // Each cell's change from its blank self, normalised against this card's paper and black:
    // 0 = as the blank card, 1 = black right across the cell (a punched hole).
    const darkness = profile.cellOffsets.map((v, c) => {
      const base = (k * profile.cellOffsets.length + c) * points.length;
      let change = 0;
      let room = 0;
      points.forEach((p, i) => {
        const blank = black + (reference.levels[base + i] ?? 1) * (paper - black);
        change += blank - at(u + p.du, v + p.dv);
        room += blank - black;
      });
      return Math.min(1, Math.max(0, change / Math.max(room, 1e-9)));
    });
    rows.push(decideRow(section, darkness, profile));
  }
  return rows;
}

/**
 * Decide a row from each value cell's change from the blank card (0–1): which cells are marked,
 * how clearly, and the score. Rows marked part-way, or not clearly enough, go to a person.
 */
export function decideRow(
  section: number,
  darkness: readonly number[],
  profile: Pick<ReaderProfile, 'values' | 'markThreshold' | 'minMargin' | 'inverseCorrections'>,
): RowReading {
  const threshold = profile.markThreshold;
  const punched = darkness.map((d) => d >= threshold);
  const holes = darkness.filter((_, i) => punched[i]);
  const open = darkness.filter((_, i) => !punched[i]);
  const margin =
    Math.min(
      holes.length ? Math.min(...holes) - threshold : 1,
      open.length ? threshold - Math.max(...open) : 1,
    ) / Math.max(threshold, 1 - threshold);
  const decision = decodeRow(profile.values, punched, { inverse: profile.inverseCorrections });
  if (decision.kind === 'flag') {
    return { section, darkness, punched, value: null, inverse: false, flag: decision.flag, margin };
  }
  if (margin < profile.minMargin || open.some((d) => d > threshold * PARTIAL)) {
    return {
      section,
      darkness,
      punched,
      value: null,
      inverse: decision.inverse,
      flag: 'LOW_CONF',
      margin,
    };
  }
  return { section, darkness, punched, value: decision.value, inverse: decision.inverse, margin };
}
