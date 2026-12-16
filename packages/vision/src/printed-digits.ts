/**
 * The scores printed on a blank card, read from their numbers (#445), so a card type set up from
 * one photo starts with the right score in each column.
 *
 * A score is printed the same in every row, so a column's rows are laid over each other: glare,
 * shade and the camera's noise differ from row to row and fade out, and the number is left. That
 * is then matched against the digits of some common fonts, drawn by the app from the computer's
 * own (nothing drawn from a font is kept in tScore). Every column is read both ways up, as a card
 * photographed upside down is easily missed: 0 and 1 look much the same.
 *
 * Only the setup screen uses this, and the person there still checks every score.
 */
import { sample, type GreyImage, type RgbaImage } from './image.js';
import { digitTemplates, matchDigit, toCells, type DigitTemplate } from './printed-number.js';

/** Where a blank card's score columns are, in the straightened card's pixels (y down). */
export interface PrintedPlaces {
  /** The middle of the top row, and the rows' even height. */
  readonly firstRow: number;
  readonly rowHeight: number;
  readonly rows: number;
  /** The middle of each score column, left to right. */
  readonly columns: readonly number[];
}

/** One column's number, read one way up. */
interface Read {
  readonly score: number | null;
  /** How well its digits match, 0 to 1: the worst of them. */
  readonly match: number;
}

export interface PrintedDigits {
  /** Each column's score, left to right as the card lies; null for one not read clearly. */
  readonly scores: readonly (number | null)[];
  /** The numbers only make sense turned half way round: the card is upside down. */
  readonly upsideDown: boolean;
}

/** Points a number is drawn at, to a pixel of the card's picture: many rows show more detail. */
const FINE = 3;
/** The share of the room to the next column that is looked at, each side of a number. */
const REACH = 0.48;
/** Number heights, as shares of the rows' height. */
const TALL = { least: 0.2, most: 0.9 };
/** Ink is at least this share of the way from the paper to the darkest of the number. */
const INK = 0.45;
/** Print paler than this share of the paper isn't read. */
const PALEST = 0.12;
/** A digit matches a font's at least this well, and the next digit by this much less. */
const LEAST_MATCH = 0.72;
const LEAST_MARGIN = 0.07;
/** A shape within another by this share of it is inside it: a digit inside a printed ring. */
const RING = 0.8;
/** The digits of one number are level to this share of their height, and this near the middle. */
const LEVEL = 0.12;
const MIDDLE = 0.35;
/** A card is upside down only when at least this many more of its scores read that way up. */
const MORE_READ = 2;

const middle = (xs: number[]) => xs.sort((a, b) => a - b)[xs.length >> 1] ?? 0;

/** A column's number: how dark each point is, 0 = paper, the middle of every row's. */
function laidOver(
  img: GreyImage,
  places: PrintedPlaces,
  x: number,
  reach: number,
): { ink: Float32Array; w: number; h: number } {
  const w = Math.max(1, Math.round(2 * reach * FINE));
  const h = Math.max(1, Math.round(places.rowHeight * FINE));
  const rows = Array.from({ length: places.rows }, (_, k) => {
    const y0 = places.firstRow + (k - 0.5) * places.rowHeight;
    const cell = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let i = 0; i < w; i++) {
        cell[y * w + i] = sample(
          img,
          x - reach + (i + 0.5) / FINE - 0.5,
          y0 + (y + 0.5) / FINE - 0.5,
        );
      }
    }
    const paper = Float32Array.from(cell).sort()[Math.floor(cell.length * 0.85)] ?? 255;
    return cell.map((g) => 1 - g / Math.max(1, paper));
  });
  const ink = new Float32Array(w * h);
  for (let i = 0; i < ink.length; i++) ink[i] = middle(rows.map((r) => r[i] ?? 0));
  return { ink, w, h };
}

interface Shape {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
  readonly id: number;
}

/**
 * The joined-up dark shapes inside a cell, and which each point is in (0: none). `cutOff`: part of
 * another digit is at the cell's side, so what's inside may not be the whole number.
 */
function shapesIn(
  dark: Uint8Array,
  w: number,
  h: number,
): { shapes: Shape[]; of: Int32Array; cutOff: boolean } {
  const of = new Int32Array(w * h);
  const shapes: Shape[] = [];
  let id = 0;
  let cutOff = false;
  for (let start = 0; start < dark.length; start++) {
    if (!dark[start] || of[start]) continue;
    id++;
    of[start] = id;
    let [x0, x1, y0, y1] = [w, 0, h, 0];
    const open = [start];
    for (let i = open.pop(); i !== undefined; i = open.pop()) {
      const x = i % w;
      const y = (i - x) / w;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) {
          const n = ny * w + nx;
          if (!dark[n] || of[n]) continue;
          of[n] = id;
          open.push(n);
        }
      }
    }
    // Touching the cell's top or bottom: a row line, or the section column.
    if (y0 === 0 || y1 === h - 1) continue;
    if (x0 > 0 && x1 < w - 1) shapes.push({ x0, x1, y0, y1, id });
    else if (y1 - y0 + 1 >= TALL.least * h) cutOff = true;
  }
  return { shapes, of, cutOff };
}

/** The number in a cell's picture, the way up it is. */
function numberIn(
  ink: Float32Array,
  w: number,
  h: number,
  templates: readonly DigitTemplate[],
): Read {
  const unread: Read = { score: null, match: 0 };
  // The darkest of the number, not of a row line at the cell's edge.
  const inner: number[] = [];
  for (let y = Math.round(h * 0.2); y < h * 0.8; y++) {
    for (let x = Math.round(w * 0.2); x < w * 0.8; x++) inner.push(ink[y * w + x] ?? 0);
  }
  inner.sort((a, b) => a - b);
  const darkest = inner[Math.floor(inner.length * 0.97)] ?? 0;
  if (darkest < PALEST) return unread;
  const dark = Uint8Array.from(ink, (v) => (v >= INK * darkest ? 1 : 0));
  const { shapes, of, cutOff } = shapesIn(dark, w, h);
  if (cutOff) return unread;
  const tall = shapes.filter((s) => s.y1 - s.y0 + 1 >= TALL.least * h);
  // A ring printed round the number is the shape the others are inside.
  const digits = tall
    .filter((s) => !tall.some((o) => o !== s && inside(o, s)))
    .filter((s) => s.y1 - s.y0 + 1 <= TALL.most * h)
    .sort((a, b) => a.x0 - b.x0);
  const first = digits[0];
  const last = digits[digits.length - 1];
  if (!first || !last || digits.length > 2 || !oneNumber(first, last, w)) return unread;
  const read = digits.map((s) => {
    const own = (x: number, y: number) => {
      const i = Math.floor(y) * w + Math.floor(x);
      return of[i] === s.id ? Math.min(1, (ink[i] ?? 0) / darkest) : 0;
    };
    const box = { x: s.x0, y: s.y0, width: s.x1 - s.x0 + 1, height: s.y1 - s.y0 + 1 };
    return matchDigit(toCells(own, box), templates);
  });
  const match = Math.min(...read.map((m) => m?.match ?? 0));
  const clear = read.every((m) => m && m.match >= LEAST_MATCH && m.margin >= LEAST_MARGIN);
  return { score: clear ? Number(read.map((m) => m?.digit).join('')) : null, match };
}

/** Whether a number's first and last digits stand side by side, the same height, in the middle. */
function oneNumber(first: Shape, last: Shape, w: number): boolean {
  const tall = first.y1 - first.y0 + 1;
  return (
    Math.abs(last.y0 - first.y0) <= LEVEL * tall &&
    Math.abs(last.y1 - first.y1) <= LEVEL * tall &&
    Math.abs((first.x0 + last.x1 + 1) / 2 - w / 2) <= MIDDLE * tall
  );
}

/** Whether a shape is inside another, as a digit is inside its ring. */
function inside(s: Shape, o: Shape): boolean {
  return (
    s.x0 > o.x0 && s.x1 < o.x1 && s.y0 > o.y0 && s.y1 < o.y1 && s.y1 - s.y0 < RING * (o.y1 - o.y0)
  );
}

/** Each column's score. No card has one score twice, so a number read twice is wrong once. */
function scoresOf(reads: readonly Read[]): (number | null)[] {
  const all = reads.map((r) => r.score);
  return all.map((x) => (all.filter((y) => y === x).length > 1 ? null : x));
}

/** The scores printed in a straightened blank card's columns. */
export function readPrintedScores(
  img: GreyImage,
  places: PrintedPlaces,
  templates: readonly DigitTemplate[],
): PrintedDigits {
  const { columns } = places;
  const gaps = columns.slice(1).map((x, i) => x - (columns[i] ?? 0));
  const reach = REACH * Math.min(places.rowHeight * 1.5, ...gaps);
  const cells = columns.map((x) => laidOver(img, places, x, reach));
  const up = cells.map(({ ink, w, h }) => numberIn(ink, w, h, templates));
  // Half way round, a cell's points are in the opposite order.
  const down = cells.map(({ ink, w, h }) => numberIn(ink.slice().reverse(), w, h, templates));
  const clear = (reads: readonly Read[]) => scoresOf(reads).filter((x) => x !== null).length;
  const upsideDown = clear(down) >= clear(up) + MORE_READ;
  // A little more read the other way up: it can't be told which way up it is.
  if (!upsideDown && clear(down) > clear(up)) {
    return { scores: columns.map(() => null), upsideDown };
  }
  return { scores: scoresOf(upsideDown ? down : up), upsideDown };
}

/** How blurred the digits are matched, as shares of their height: sharp, and out of focus. */
const BLURS = [0, 0.07, 0.12] as const;

/**
 * The templates printed scores are matched with, from pictures of the digits 0–9 in each of some
 * fonts (as {@link digitTemplates}), each sharp and as a camera a little out of focus sees it.
 */
export function scoreTemplates(fonts: readonly (readonly RgbaImage[])[]): DigitTemplate[] {
  return fonts.flatMap((glyphs) =>
    BLURS.flatMap((blur) => digitTemplates(glyphs.map((g) => (blur ? blurred(g, blur) : g)))),
  );
}

/** A digit's picture out of focus, its ink as dark as before at its darkest. */
function blurred(img: RgbaImage, blur: number): RgbaImage {
  const { width: w, height: h } = img;
  let ink: Float32Array = new Float32Array(w * h);
  for (let i = 0; i < ink.length; i++) ink[i] = 1 - (img.data[i * 4] ?? 255) / 255;
  const rows = Array.from({ length: h }, (_, y) =>
    ink.subarray(y * w, (y + 1) * w).some((v) => v > 0.5),
  );
  const tall = rows.lastIndexOf(true) - rows.indexOf(true) + 1;
  // Three passes of a box make near enough a lens's blur.
  const r = Math.max(1, Math.round(blur * tall));
  for (let pass = 0; pass < 3; pass++) ink = boxed(boxed(ink, w, h, 1, r), w, h, w, r);
  const darkest = ink.reduce((a, b) => Math.max(a, b), 0) || 1;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < ink.length; i++) {
    const v = (ink[i] ?? 0) / darkest;
    data.fill(v < INK ? 255 : Math.min(127, 255 * (1 - v)), i * 4, i * 4 + 4);
  }
  return { width: w, height: h, data };
}

/** Each point the mean of those within `r` steps of it, along or down (`step` 1 or the width). */
function boxed(ink: Float32Array, w: number, h: number, step: number, r: number): Float32Array {
  const out = new Float32Array(ink.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const at = step === 1 ? x : y;
      const last = step === 1 ? w : h;
      let sum = 0;
      for (let k = Math.max(0, at - r); k <= Math.min(last - 1, at + r); k++) {
        sum += ink[y * w + x + (k - at) * step] ?? 0;
      }
      out[y * w + x] = sum / (2 * r + 1);
    }
  }
  return out;
}
