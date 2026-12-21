/**
 * The main axis of a region of pixels (#342: one copy instead of four). The centre is the mean
 * pixel, the axis follows the region's second moments, and `a0`…`a1` / `b0`…`b1` are how far its
 * pixels reach along and across that axis from the centre. Pure arithmetic, no I/O.
 */
export interface BlobAxes {
  /** The centre, in pixels (a pixel's top-left corner is its whole-number position). */
  readonly cx: number;
  readonly cy: number;
  /** The main axis, radians from the x axis, in -π/2…π/2. */
  readonly angle: number;
  /** The main axis as a unit vector. */
  readonly ux: number;
  readonly uy: number;
  /** Nearest and furthest reach along the main axis, from the centre. */
  readonly a0: number;
  readonly a1: number;
  /** Nearest and furthest reach across the main axis, from the centre. */
  readonly b0: number;
  readonly b1: number;
}

/** The main axis and reach of a region given as pixel indexes (`y * w + x`) in a `w`-wide image. */
export function blobAxes(pixels: readonly number[], w: number): BlobAxes {
  let sx = 0;
  let sy = 0;
  for (const p of pixels) {
    sx += p % w;
    sy += Math.floor(p / w);
  }
  const cx = sx / pixels.length;
  const cy = sy / pixels.length;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const p of pixels) {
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
  for (const p of pixels) {
    const dx = (p % w) - cx;
    const dy = Math.floor(p / w) - cy;
    const a = dx * ux + dy * uy;
    const b = -dx * uy + dy * ux;
    if (a < a0) a0 = a;
    if (a > a1) a1 = a;
    if (b < b0) b0 = b;
    if (b > b1) b1 = b;
  }
  return { cx, cy, angle, ux, uy, a0, a1, b0, b1 };
}
