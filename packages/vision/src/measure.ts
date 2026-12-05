/**
 * What the reader measured on a frame (#275): the levels the camera showed and how sharp its
 * picture was, kept with each reading and with each frame the desk couldn't read, so a camera's
 * tones can be checked without guessing.
 */
import type { GreyImage } from './image.js';
import type { PaperLight } from './light.js';

export interface FrameMeasures {
  /** The mat's grey level: the darkest large area. */
  readonly mat: number;
  /** The card's paper, as a grey level. */
  readonly paper: number;
  /** The mat's grey level as a share of the paper's: near 0 for a black mat. */
  readonly matShare: number;
  /** The section column's grey level as a share of the paper's (null: no column found). */
  readonly columnShare: number | null;
  /** The card's size in the frame, in pixels, along and across it (null: no card found). */
  readonly card: { readonly length: number; readonly width: number } | null;
  /**
   * How sharp the column's edges are: the steepest change from one pixel to the next across
   * them, as a share of the change from the column to the paper (1: an edge one pixel wide;
   * 0.25: spread over about four). Null: no column found.
   */
  readonly sharpness: number | null;
}

const round = (x: number, places: number) => {
  const f = 10 ** places;
  return Math.round(x * f) / f;
};

/** The measures rounded for keeping: levels to whole grey levels, shares to hundredths. */
export function roundedMeasures(m: FrameMeasures): FrameMeasures {
  return {
    mat: Math.round(m.mat),
    paper: Math.round(m.paper),
    matShare: round(m.matShare, 2),
    columnShare: m.columnShare === null ? null : round(m.columnShare, 2),
    card: m.card && { length: Math.round(m.card.length), width: Math.round(m.card.width) },
    sharpness: m.sharpness === null ? null : round(m.sharpness, 2),
  };
}

/**
 * The card's size in the frame: the paper's area (where the light is a paper's) that holds the
 * point (x, y), or the largest when no point is given, measured along and across its main axis.
 * Null when there is none, or it is too small to be a card.
 */
export function cardSize(
  light: PaperLight,
  at?: { readonly x: number; readonly y: number },
): { length: number; width: number } | null {
  const { light: img, least, f } = light;
  const { width: w, height: h, data } = img;
  const seen = new Uint8Array(w * h);
  let best: number[] | null = null;
  const stack: number[] = [];
  const want = at
    ? Math.min(h - 1, Math.max(0, Math.floor(at.y / f))) * w +
      Math.min(w - 1, Math.max(0, Math.floor(at.x / f)))
    : -1;
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || (data[start] ?? 0) < least) continue;
    const pixels: number[] = [];
    seen[start] = 1;
    stack.push(start);
    let holds = false;
    while (stack.length) {
      const p = stack.pop() ?? 0;
      pixels.push(p);
      if (p === want) holds = true;
      const x = p % w;
      for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (n < 0 || n >= w * h || seen[n] || (data[n] ?? 0) < least) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    if (at ? holds : !best || pixels.length > best.length) best = pixels;
    if (at && holds) break;
  }
  if (!best || best.length < 6) return null;
  let sx = 0;
  let sy = 0;
  for (const p of best) {
    sx += p % w;
    sy += Math.floor(p / w);
  }
  const cx = sx / best.length;
  const cy = sy / best.length;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const p of best) {
    const dx = (p % w) - cx;
    const dy = Math.floor(p / w) - cy;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let a0 = Infinity;
  let a1 = -Infinity;
  let b0 = Infinity;
  let b1 = -Infinity;
  for (const p of best) {
    const dx = (p % w) - cx;
    const dy = Math.floor(p / w) - cy;
    const a = dx * ux + dy * uy;
    const b = -dx * uy + dy * ux;
    if (a < a0) a0 = a;
    if (a > a1) a1 = a;
    if (b < b0) b0 = b;
    if (b > b1) b1 = b;
  }
  const along = (a1 - a0 + 1) * f;
  const across = (b1 - b0 + 1) * f;
  return { length: Math.max(along, across), width: Math.min(along, across) };
}

/**
 * How sharp the column's edges are (see {@link FrameMeasures.sharpness}): across both its edges
 * at places along it, in steps of a quarter of a pixel. `at(u, v)` is the picture's point at a
 * place on the card, in column widths; `pixel` is one pixel in column widths.
 */
export function edgeSharpness(
  grey: GreyImage,
  at: (u: number, v: number) => { x: number; y: number },
  span: number,
  pixel: number,
  levels: { readonly paper: number; readonly column: number },
  sample: (img: GreyImage, x: number, y: number) => number,
): number | null {
  const contrast = levels.paper - levels.column;
  if (!(contrast > 10) || !(pixel > 0)) return null;
  const steps: number[] = [];
  for (let k = 1; k < 12; k++) {
    // Between the row lines, clear of them: a fraction of the way up the column.
    const u = (k / 12) * span;
    for (const side of [-1, 1]) {
      let steepest = 0;
      for (let v = 0.3; v <= 0.7; v += pixel / 4) {
        const p = at(u, side * v);
        const q = at(u, side * (v + pixel));
        const change = Math.abs(sample(grey, q.x, q.y) - sample(grey, p.x, p.y));
        if (change > steepest) steepest = change;
      }
      steps.push(steepest / contrast);
    }
  }
  steps.sort((a, b) => a - b);
  return Math.min(1, steps[Math.floor(steps.length / 2)] ?? 0);
}
