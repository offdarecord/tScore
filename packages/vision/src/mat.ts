/**
 * Is the card on the black mat? (#205) tScore reads a hole as the mat showing through, and finds
 * the card against a dark background. On a light, coloured or patterned surface the holes don't
 * read black and the card's edges are faint, so the area round the card must be dark and even.
 *
 * Kept apart from the reader: these look at the frame round the card, or at the empty mat.
 */
import type { RgbaImage } from './image.js';
import type { Point } from './reader.js';

/** What the area looked at shows. */
export interface MatCheck {
  /** Dark and even, as the black mat is: nothing to say. */
  readonly onMat: boolean;
  /** Much of it is light (a table, paper, a wall): too light to set up a card type on. */
  readonly light: boolean;
  /** The share of the area that isn't dark mat (0–1). */
  readonly offMat: number;
}

/** About this many pixels on the long side are looked at. */
const WORK_SIZE = 240;
/** The mat: darker than this, whatever the light... */
const MAT_LUMA = 95;
/** ...and near grey (the largest colour less the smallest), so not a dark red or blue cloth... */
const MAT_COLOUR = 45;
/**
 * ...where colour means something: a pixel whose brightest channel is no more than this is near
 * black, whatever its cast. A camera's colour cast (#325) shows a black mat as dark navy, about
 * (0, 2, 50); a mid-dark blue or red cloth is much brighter in its own colour.
 */
const CAST_MAX = 75;

/** Whether a pixel is coloured, not a black or grey mat under a camera's colour cast (#325). */
export function matColoured(r: number, g: number, b: number): boolean {
  const most = Math.max(r, g, b);
  return most - Math.min(r, g, b) > MAT_COLOUR && most > CAST_MAX;
}
/** Light: brighter than this. */
const LIGHT_LUMA = 130;
/** Round a card, this share of the area may be off the mat (a shadow, a fingertip). */
const AROUND_CARD = 0.1;
/** An empty mat should fill the camera's view: this share may be off it, no more. */
const EMPTY = 0.03;
/** This share of the area light means it is too light to set up a card type on. */
const TOO_LIGHT = 0.25;

/** Whether a point is inside a convex outline (its corners in order, either way round). */
function inside(p: Point, outline: readonly Point[]): boolean {
  let sign = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i] ?? p;
    const b = outline[(i + 1) % outline.length] ?? p;
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (cross === 0) continue;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

/** The outline grown by `by` pixels all round its centre. */
function grown(outline: readonly Point[], by: number): Point[] {
  const cx = outline.reduce((s, p) => s + p.x, 0) / outline.length;
  const cy = outline.reduce((s, p) => s + p.y, 0) / outline.length;
  return outline.map((p) => {
    const d = Math.hypot(p.x - cx, p.y - cy) || 1;
    return { x: p.x + ((p.x - cx) / d) * by, y: p.y + ((p.y - cy) / d) * by };
  });
}

/** Measure the frame's pixels that `look` picks (in frame pixels), on a small copy. */
function measure(frame: RgbaImage, look: (x: number, y: number) => boolean): MatCheck {
  const f = Math.max(1, Math.floor(Math.max(frame.width, frame.height) / WORK_SIZE));
  const w = Math.floor(frame.width / f);
  const h = Math.floor(frame.height / f);
  const d = frame.data;
  let seen = 0;
  let off = 0;
  let light = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!look((x + 0.5) * f, (y + 0.5) * f)) continue;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let dy = 0; dy < f; dy++) {
        let p = ((y * f + dy) * frame.width + x * f) * 4;
        for (let dx = 0; dx < f; dx++, p += 4) {
          r += d[p] ?? 0;
          g += d[p + 1] ?? 0;
          b += d[p + 2] ?? 0;
        }
      }
      const n = f * f;
      const luma = (r * 299 + g * 587 + b * 114) / 1000 / n;
      seen++;
      if (luma > MAT_LUMA || matColoured(r / n, g / n, b / n)) off++;
      if (luma > LIGHT_LUMA) light++;
    }
  }
  const share = seen ? off / seen : 0;
  return {
    onMat: share <= AROUND_CARD,
    light: seen > 0 && light / seen >= TOO_LIGHT,
    offMat: share,
  };
}

/**
 * The area round a card, outside its outline (its corners in the frame, in order) and inside the
 * frame: is it the black mat? With no outline (the card wasn't found), the frame's outer edge is
 * looked at instead, which a card in the middle doesn't reach.
 */
export function matAround(frame: RgbaImage, outline: readonly Point[] | null): MatCheck {
  if (!outline || outline.length < 3) {
    const bx = 0.08 * frame.width;
    const by = 0.08 * frame.height;
    return measure(
      frame,
      (x, y) => x < bx || y < by || x > frame.width - bx || y > frame.height - by,
    );
  }
  // Room for a shadow by the card's edge, and for its outline not being placed quite on it.
  const sides = outline.map((p, i) => {
    const q = outline[(i + 1) % outline.length] ?? p;
    return Math.hypot(q.x - p.x, q.y - p.y);
  });
  const card = grown(outline, 0.12 * Math.min(...sides));
  return measure(frame, (x, y) => !inside({ x, y }, card));
}

/** The four sides of the camera's view. */
export type ViewSide = 'top' | 'bottom' | 'left' | 'right';

/** Each side's band of the view, without the corners it shares with the sides next to it. */
function bands(frame: RgbaImage): Record<ViewSide, (x: number, y: number) => boolean> {
  const bx = 0.15 * frame.width;
  const by = 0.15 * frame.height;
  const across = (x: number) => x >= bx && x <= frame.width - bx;
  const down = (y: number) => y >= by && y <= frame.height - by;
  return {
    top: (x, y) => y < by && across(x),
    bottom: (x, y) => y > frame.height - by && across(x),
    left: (x, y) => x < bx && down(y),
    right: (x, y) => x > frame.width - bx && down(y),
  };
}

const SIDES: readonly ViewSide[] = ['top', 'bottom', 'left', 'right'];

/**
 * The empty mat, before the event (#205): does the dark mat fill the camera's whole view? Also
 * which sides of the view see past the mat, to say where it falls short.
 */
export function emptyMat(frame: RgbaImage): MatCheck & { readonly short: readonly ViewSide[] } {
  const all = measure(frame, () => true);
  const band = bands(frame);
  const short = SIDES.filter((side) => measure(frame, band[side]).offMat > EMPTY);
  return { ...all, onMat: all.offMat <= EMPTY, short };
}

/**
 * Which sides of the view see something other than the mat round a card (#271): a 4:3 picture
 * can show the table below the mat. Each side's band is looked at outside the card's outline
 * (grown as `matAround` grows it); none when the card wasn't found.
 */
export function offMatSides(
  frame: RgbaImage,
  outline: readonly Point[] | null,
): readonly ViewSide[] {
  let off: (x: number, y: number) => boolean = () => false;
  if (outline && outline.length >= 3) {
    const sides = outline.map((p, i) => {
      const q = outline[(i + 1) % outline.length] ?? p;
      return Math.hypot(q.x - p.x, q.y - p.y);
    });
    const card = grown(outline, 0.12 * Math.min(...sides));
    off = (x, y) => inside({ x, y }, card);
  }
  const band = bands(frame);
  return SIDES.filter(
    (side) => measure(frame, (x, y) => band[side](x, y) && !off(x, y)).offMat > AROUND_CARD,
  );
}
