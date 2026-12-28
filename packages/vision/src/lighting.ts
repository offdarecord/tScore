/**
 * Is the light even (#271)? A shadow on the mat or the card (the camera head's, under one light
 * straight overhead) makes paper in it look too close to a hole. Two measures, each on a grid of
 * cells large enough to smooth away fine texture (a mesh mat's honeycomb, the camera's noise):
 *
 * - the empty mat, before the event: a dark patch, or a strong gradient across the view;
 * - a card read at the desk: its paper's level from one part of the card to another.
 *
 * Kept apart from the reader, as the mat checks are: these only say what they see.
 */
import type { RgbaImage } from './image.js';
import { matColoured } from './mat.js';
import type { CardPose, Point } from './reader.js';

/** Where in the picture, in nine parts. */
export type PictureArea =
  | 'top-left'
  | 'top'
  | 'top-right'
  | 'left'
  | 'middle'
  | 'right'
  | 'bottom-left'
  | 'bottom'
  | 'bottom-right';

/** A box in the picture, as shares (0–1) of its width and height. */
export interface PictureBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** How evenly the empty mat is lit. */
export interface MatLight {
  /** No dark patch and no strong gradient: nothing to say. */
  readonly even: boolean;
  /** The mat's level where it's well lit (grey, 0–255): the brighter cells' level. */
  readonly lit: number;
  /** The darkest cell's level. */
  readonly darkest: number;
  /** darkest ÷ lit (1 = even). */
  readonly ratio: number;
  /** Round the darker cells, when it isn't even. */
  readonly dark: PictureBox | null;
  /** Where the darker cells are, taken together, when it isn't even. */
  readonly where: PictureArea | null;
}

/** How evenly a card's paper is lit. */
export interface CardLight {
  /** The paper's level is about the same all over the card. */
  readonly even: boolean;
  /** The paper's level where it's best lit (grey, 0–255). */
  readonly lit: number;
  /** Its level in the card's darkest part. */
  readonly darkest: number;
  /** darkest ÷ lit (1 = even). */
  readonly ratio: number;
}

/** The empty mat is cut into this many cells across its long side (fewer down its short one). */
const MAT_CELLS = 10;
/**
 * Mat pixels only: darker than this and near grey (as in the black-mat check, #205). A table or
 * paper in view isn't counted in the mat's light.
 */
const MAT_LUMA = 95;
/** A cell is measured when at least this share of it is mat. */
const MAT_CELL_SHARE = 0.5;
/**
 * The mat is uneven when its darkest cell is below this share of its well-lit level (the 75th
 * percentile of the cells, so one bright spot doesn't count as the lit level)...
 */
export const MAT_EVEN_RATIO = 0.6;
/** ...and at least this many grey levels below it: a very dark mat's noise isn't a shadow. */
export const MAT_EVEN_LEVELS = 6;

/** A card's paper is measured in this many cells across and along it. */
const CARD_ACROSS = 4;
const CARD_ALONG = 10;
/** Room left inside the card's outline, as a share of each side, for the outline being a little off. */
const CARD_INSET = 0.08;
/** Points looked at in each cell, each way. */
const CARD_SAMPLES = 12;
/**
 * The card is unevenly lit when its darkest paper is below this share of its best-lit paper...
 */
export const CARD_EVEN_RATIO = 0.72;
/** ...and at least this many grey levels below it. */
export const CARD_EVEN_LEVELS = 25;
/**
 * A cell's paper level: this quantile of its points. Paper is most of every cell bar the black
 * column's, so ink, printing and holes fall below it.
 */
const PAPER_SHARE = 0.9;
/**
 * The black column and this much round it, in column widths, isn't paper: its white numbers and
 * blurred edges read as grey as paper in shadow, on a card whose column fills most of a cell.
 */
const COLUMN_ROOM = 0.15;
/** A cell with less than this share of its points on paper is left out. */
const CARD_CELL_SHARE = 0.25;
/** A cell whose paper reads below this share of the best is ink (the black column), not paper. */
const CARD_INK = 0.35;

function lumaAt(frame: RgbaImage, x: number, y: number): number {
  const xi = Math.min(frame.width - 1, Math.max(0, Math.round(x)));
  const yi = Math.min(frame.height - 1, Math.max(0, Math.round(y)));
  const p = (yi * frame.width + xi) * 4;
  const d = frame.data;
  return ((d[p] ?? 0) * 299 + (d[p + 1] ?? 0) * 587 + (d[p + 2] ?? 0) * 114) / 1000;
}

/** A sorted copy's value at share `q` (0–1) of the way up. */
function quantile(values: readonly number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))] ?? 0;
}

/** Which of the picture's nine parts a point (as shares of its width and height) is in. */
export function pictureArea(x: number, y: number): PictureArea {
  const col = x < 1 / 3 ? 0 : x < 2 / 3 ? 1 : 2;
  const row = y < 1 / 3 ? 0 : y < 2 / 3 ? 1 : 2;
  const areas: readonly PictureArea[] = [
    'top-left',
    'top',
    'top-right',
    'left',
    'middle',
    'right',
    'bottom-left',
    'bottom',
    'bottom-right',
  ];
  return areas[row * 3 + col] ?? 'middle';
}

/**
 * The light on the empty mat (#271): each cell's mean level over its mat pixels, which smooths
 * away a mesh mat's texture and the camera's noise. Uneven when the darkest cell is well below
 * the lit level: a round shadow, or a strong gradient from one side to the other.
 */
export function matLight(frame: RgbaImage): MatLight {
  const long = Math.max(frame.width, frame.height);
  const across = Math.max(2, Math.round((MAT_CELLS * frame.width) / long));
  const down = Math.max(2, Math.round((MAT_CELLS * frame.height) / long));
  const sums = new Float64Array(across * down);
  const counts = new Uint32Array(across * down);
  const totals = new Uint32Array(across * down);
  const d = frame.data;
  // Every second pixel each way is plenty for a mean.
  for (let y = 0; y < frame.height; y += 2) {
    const cy = Math.min(down - 1, Math.floor((y * down) / frame.height));
    for (let x = 0; x < frame.width; x += 2) {
      const cx = Math.min(across - 1, Math.floor((x * across) / frame.width));
      const p = (y * frame.width + x) * 4;
      const r = d[p] ?? 0;
      const g = d[p + 1] ?? 0;
      const b = d[p + 2] ?? 0;
      const c = cy * across + cx;
      totals[c] = (totals[c] ?? 0) + 1;
      const luma = (r * 299 + g * 587 + b * 114) / 1000;
      if (luma > MAT_LUMA || matColoured(r, g, b)) continue;
      sums[c] = (sums[c] ?? 0) + luma;
      counts[c] = (counts[c] ?? 0) + 1;
    }
  }
  const level: (number | null)[] = Array.from({ length: across * down }, (_, c) =>
    (counts[c] ?? 0) >= MAT_CELL_SHARE * (totals[c] ?? 1) && counts[c]
      ? (sums[c] ?? 0) / (counts[c] ?? 1)
      : null,
  );
  const measured = level.filter((v): v is number => v !== null);
  if (measured.length < 4) {
    return { even: true, lit: 0, darkest: 0, ratio: 1, dark: null, where: null };
  }
  const lit = quantile(measured, 0.75);
  const darkest = Math.min(...measured);
  const ratio = lit > 0 ? darkest / lit : 1;
  const even = !(darkest < MAT_EVEN_RATIO * lit && lit - darkest >= MAT_EVEN_LEVELS);
  if (even) return { even, lit, darkest, ratio, dark: null, where: null };
  // The darker cells: nearer the darkest than the lit level.
  const cut = (lit + darkest) / 2;
  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  let sx = 0;
  let sy = 0;
  let n = 0;
  level.forEach((v, c) => {
    if (v === null || v > cut) return;
    const cx = c % across;
    const cy = Math.floor(c / across);
    sx += (cx + 0.5) / across;
    sy += (cy + 0.5) / down;
    n++;
    x0 = Math.min(x0, cx / across);
    y0 = Math.min(y0, cy / down);
    x1 = Math.max(x1, (cx + 1) / across);
    y1 = Math.max(y1, (cy + 1) / down);
  });
  const where = pictureArea(sx / n, sy / n);
  return { even, lit, darkest, ratio, dark: { x0, y0, x1, y1 }, where };
}

/**
 * The light on a card read (#271), from its outline in the frame (top left, top right, bottom
 * right, bottom left, as `cornersFromPose` gives them). Each cell's paper level is a high
 * quantile of its points, so ink, holes and printing don't count; a cell that is nearly all ink
 * (on the black column) is left out. So is the column itself, given where it lies. Uneven when the
 * darkest paper is well below the best lit.
 */
export function cardLight(
  frame: RgbaImage,
  outline: readonly Point[],
  column: Pick<CardPose, 'bottom' | 'up' | 'right' | 'width' | 'length'> | null,
): CardLight {
  const [tl, tr, br, bl] = outline;
  if (!tl || !tr || !br || !bl) return { even: true, lit: 0, darkest: 0, ratio: 1 };
  // A point of the card: s across (0 = left edge), t along (0 = top).
  const at = (s: number, t: number) => ({
    x: (1 - t) * ((1 - s) * tl.x + s * tr.x) + t * ((1 - s) * bl.x + s * br.x),
    y: (1 - t) * ((1 - s) * tl.y + s * tr.y) + t * ((1 - s) * bl.y + s * br.y),
  });
  const onColumn = (p: Point) => {
    if (!column) return false;
    const { bottom, up, right, width, length } = column;
    const dx = p.x - bottom.x;
    const dy = p.y - bottom.y;
    const room = COLUMN_ROOM * width;
    const along = dx * up.x + dy * up.y;
    return (
      Math.abs(dx * right.x + dy * right.y) < width / 2 + room &&
      along > -room &&
      along < length + room
    );
  };
  const span = 1 - 2 * CARD_INSET;
  const levels: number[] = [];
  for (let j = 0; j < CARD_ALONG; j++) {
    for (let i = 0; i < CARD_ACROSS; i++) {
      const values: number[] = [];
      for (let b = 0; b < CARD_SAMPLES; b++) {
        for (let a = 0; a < CARD_SAMPLES; a++) {
          const s = CARD_INSET + (span * (i + (a + 0.5) / CARD_SAMPLES)) / CARD_ACROSS;
          const t = CARD_INSET + (span * (j + (b + 0.5) / CARD_SAMPLES)) / CARD_ALONG;
          const p = at(s, t);
          if (p.x < 0 || p.y < 0 || p.x >= frame.width || p.y >= frame.height) continue;
          if (onColumn(p)) continue;
          values.push(lumaAt(frame, p.x, p.y));
        }
      }
      if (values.length < CARD_SAMPLES * CARD_SAMPLES * CARD_CELL_SHARE) continue;
      levels.push(quantile(values, PAPER_SHARE));
    }
  }
  if (levels.length < 4) return { even: true, lit: 0, darkest: 0, ratio: 1 };
  const best = Math.max(...levels);
  const paper = levels.filter((v) => v >= CARD_INK * best);
  const lit = quantile(paper, 0.9);
  const darkest = Math.min(...paper);
  const ratio = lit > 0 ? darkest / lit : 1;
  const even = !(darkest < CARD_EVEN_RATIO * lit && lit - darkest >= CARD_EVEN_LEVELS);
  return { even, lit, darkest, ratio };
}
