/**
 * Half-moon holes punched over the card's edge (#317). Observers often punch a 0 or a 5 over the
 * card's left or right edge, so the hole is a round bite out of the edge rather than a hole in
 * its cell. The cell then reads blank or part-marked; the edge shows the mark.
 *
 * Each side of the card is traced row by row: where the paper starts, scanning in from the mat,
 * against a straight line fitted to the whole side. A round notch about a hole's size within one
 * row's span is a punch; anything else that bites into the edge (a tear, a chewed or folded
 * edge, a notch across two rows) is damage, and its row goes to a person.
 */

/** What a side of one row shows: a punched half-moon, damage, or a plain edge (null). */
export type EdgeMark = 'notch' | 'damaged' | null;

/** One row's two edges. */
export interface RowEdges {
  readonly left: EdgeMark;
  readonly right: EdgeMark;
}

/** Where the card's edges are, in column widths left and right of the column's centre line. */
export interface CardSides {
  readonly left: number;
  readonly right: number;
}

/** Samples along the edge, in column widths, inside each row. */
const STEP = 0.03;
/** How far outside the expected edge the scan starts, and how far in it looks for paper. */
const SCAN_OUT = 0.5;
const SCAN_IN = 0.7;
const SCAN_STEP = 0.01;
/** How far in the line's paper level is looked for. */
const PAPER_REACH = 1.1;
/** Printed row lines may reach the edge: no samples this close to one. */
const LINE_GAP = 0.07;
/** An edge further in than the fitted line by more than this is bitten. */
const MIN_DEPTH = 0.05;
/** A bite this deep or more is a mark or damage; shallower ones are the paper's own roughness. */
const MARK_DEPTH = 0.08;
/**
 * A bite shorter than this along the edge is a printed line's end or a speck, not a hole or a
 * tear: a hole's chord at MIN_DEPTH is longer.
 */
const LEAST_LENGTH = 0.12;
/** The paper is at least this share of the way from the mat's level to the paper's. */
const PAPER_SHARE = 0.2;
/** At least this share of a side's samples must find its edge, or the side isn't traced. */
const TRACED = 0.7;
/** The mat must be this much darker than the paper for the edge to be seen. */
const LEAST_CONTRAST = 60;

interface Sample {
  readonly u: number;
  /** How far in from the expected edge the paper starts; null: no edge found here. */
  readonly s: number | null;
}

/**
 * Where the paper starts on a line across the card at `u`, as a distance in from the expected
 * edge: the first paper after the mat, scanning in. SCAN_IN when there's no paper within reach
 * (a deep cut); null when there's paper from the start (the edge is further out) or the line
 * shows no mat against paper. Paper and mat are taken from the line itself, so a shadow over
 * part of the card doesn't look like a bite out of it.
 */
function edgeAt(
  at: (u: number, v: number) => number,
  u: number,
  edge: number,
  inward: 1 | -1,
): number | null {
  const line: number[] = [];
  for (let s = -SCAN_OUT; s <= PAPER_REACH + 1e-9; s += SCAN_STEP)
    line.push(at(u, edge + inward * s));
  const outside = line.slice(0, Math.round((SCAN_OUT - 0.15) / SCAN_STEP)).sort((a, b) => a - b);
  const mat = outside[Math.floor(outside.length / 2)] ?? 0;
  const paper = Math.max(...line.slice(Math.round(SCAN_OUT / SCAN_STEP)));
  if (paper - mat < LEAST_CONTRAST) return null;
  const level = mat + PAPER_SHARE * (paper - mat);
  let dark = false;
  for (let i = 0; i * SCAN_STEP <= SCAN_OUT + SCAN_IN + 1e-9; i++) {
    if ((line[i] ?? 0) < level) {
      dark = true;
      continue;
    }
    return dark ? i * SCAN_STEP - SCAN_OUT : null;
  }
  return dark ? SCAN_IN : null;
}

/** A line fitted to (u, s), least squares, ignoring the points far from it (the bites). */
function fitEdge(points: readonly { u: number; s: number }[]): (u: number) => number {
  let kept = points;
  let line = (u: number) => 0 * u;
  for (let pass = 0; pass < 3; pass++) {
    const n = kept.length;
    if (n < 2) break;
    const mu = kept.reduce((a, p) => a + p.u, 0) / n;
    const ms = kept.reduce((a, p) => a + p.s, 0) / n;
    const suu = kept.reduce((a, p) => a + (p.u - mu) ** 2, 0);
    const sus = kept.reduce((a, p) => a + (p.u - mu) * (p.s - ms), 0);
    const b = suu > 1e-9 ? sus / suu : 0;
    line = (u: number) => ms + b * (u - mu);
    const fitted = line;
    const residuals = points.map((p) => Math.abs(p.s - fitted(p.u))).sort((x, y) => x - y);
    const mad = residuals[Math.floor(residuals.length / 2)] ?? 0;
    const limit = Math.max(MIN_DEPTH * 0.6, 3 * mad);
    kept = points.filter((p) => Math.abs(p.s - fitted(p.u)) <= limit);
  }
  return line;
}

/**
 * Whether a bite into the edge is a punched half-moon: round, about a hole's radius `hole`, its
 * deepest point near its middle. `run` is the bite's depths at evenly spaced samples.
 */
export function roundNotch(run: readonly number[], hole: number, clipped = false): boolean {
  if (run.length < 3) return false;
  const deepest = Math.max(...run);
  if (deepest < MARK_DEPTH) return false;
  // The circle through the bite: its chord where it's MIN_DEPTH deep, and its depth.
  const half = (run.length * STEP) / 2;
  const depth = deepest - MIN_DEPTH;
  const r = (half * half + depth * depth) / (2 * depth);
  if (r < hole * 0.5 || r > hole * 2) return false;
  // No deeper than the hole is wide.
  if (deepest > 2 * r + 0.03) return false;
  // Deepest near the middle: the middle of the samples nearly as deep as the deepest.
  const deep = run.flatMap((d, i) => (d >= deepest * 0.9 ? [i] : []));
  const at = deep.reduce((a, i) => a + i, 0) / deep.length;
  const mid = (run.length - 1) / 2;
  if (!clipped && Math.abs(at - mid) * STEP > half * 0.5) return false;
  // And curved like the circle all along.
  let err = 0;
  run.forEach((d, i) => {
    const x = (i - mid) * STEP;
    const expected = deepest - r + Math.sqrt(Math.max(0, r * r - x * x));
    err += (d - expected) ** 2;
  });
  return clipped || Math.sqrt(err / run.length) <= 0.25 * deepest + 0.015;
}

/**
 * Each row's edges (#317), index 0 = section 1. `at(u, v)` is the picture's brightness at a
 * point on the card (u up from the grid's bottom, v across from the column's centre line, in
 * column widths); `hole` is a punched hole's radius. A side that can't be traced (no dark mat
 * beside it, or the card further out than expected) reads as a plain edge.
 */
export function edgeMarks(
  at: (u: number, v: number) => number,
  rows: number,
  pitch: number,
  sides: CardSides,
  levels: { readonly paper: number; readonly mat: number },
  hole: number,
): RowEdges[] {
  const plain = Array.from({ length: rows }, (): RowEdges => ({ left: null, right: null }));
  if (levels.paper - levels.mat < LEAST_CONTRAST) return plain;
  const side = (edge: number, inward: 1 | -1): EdgeMark[] => {
    // Samples inside each row, clear of its printed lines.
    const perRow: Sample[][] = [];
    for (let k = 0; k < rows; k++) {
      const section = k + 1;
      const low = (rows - section) * pitch;
      const samples: Sample[] = [];
      for (let u = low + LINE_GAP; u <= low + pitch - LINE_GAP + 1e-9; u += STEP) {
        samples.push({ u, s: edgeAt(at, u, edge, inward) });
      }
      perRow.push(samples);
    }
    const all = perRow.flat();
    const found = all.filter((p): p is { u: number; s: number } => p.s !== null);
    if (found.length < all.length * TRACED) return perRow.map(() => null);
    const line = fitEdge(found);
    const depths = perRow.map((samples) =>
      samples.map((p) => (p.s === null ? 0 : p.s - line(p.u))),
    );
    return depths.map((row, k) => {
      const runs: { from: number; to: number }[] = [];
      let from = -1;
      row.forEach((d, i) => {
        if (d > MIN_DEPTH && from < 0) from = i;
        if (d <= MIN_DEPTH && from >= 0) {
          runs.push({ from, to: i - 1 });
          from = -1;
        }
      });
      if (from >= 0) runs.push({ from, to: row.length - 1 });
      const bites = runs.filter(
        (r) =>
          (r.to - r.from + 1) * STEP >= LEAST_LENGTH &&
          Math.max(...row.slice(r.from, r.to + 1)) >= MARK_DEPTH,
      );
      if (bites.length === 0) return null;
      if (bites.length > 1) return 'damaged';
      const bite = bites[0] as { from: number; to: number };
      // A bite running on into the next row (higher sections are lower on the card) is damage,
      // never one row's punch.
      const below = depths[k + 1];
      const above = depths[k - 1];
      if (bite.from === 0 && below && (below[below.length - 1] ?? 0) > MIN_DEPTH) return 'damaged';
      if (bite.to === row.length - 1 && above && (above[0] ?? 0) > MIN_DEPTH) return 'damaged';
      // A bite cut short by the row's printed line is judged on its shape without its middle.
      const clipped = bite.from === 0 || bite.to === row.length - 1;
      return roundNotch(row.slice(bite.from, bite.to + 1), hole, clipped) ? 'notch' : 'damaged';
    });
  };
  const left = side(-sides.left, 1);
  const right = side(sides.right, -1);
  return plain.map((_, k) => ({ left: left[k] ?? null, right: right[k] ?? null }));
}
