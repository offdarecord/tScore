import type { Point } from '@tscore/vision';

// The magnifier (loupe) shown while marking a card's corners (#181), and the one-pixel nudge.
// Pure maths, so it can be tested without a screen.

/** How much bigger the loupe shows the picture than the picture is shown on screen. */
export const LOUPE_ZOOM = 4;
/** The loupe's diameter, in screen pixels. */
export const LOUPE_SIZE = 140;
/** The space kept between the loupe and the point being marked, in screen pixels. */
export const LOUPE_GAP = 24;

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** How a picture is fitted, centred, into a box: its scale, and where its top-left lands. */
export interface Fit {
  readonly scale: number;
  readonly left: number;
  readonly top: number;
}

export function fitPicture(picture: Size, box: Size): Fit {
  const scale = Math.min(box.width / picture.width, box.height / picture.height);
  return {
    scale,
    left: (box.width - picture.width * scale) / 2,
    top: (box.height - picture.height * scale) / 2,
  };
}

/** A point in the box (screen pixels) as a point in the picture, or null off the picture. */
export function toPicture(at: Point, fit: Fit, picture: Size): Point | null {
  const p = { x: (at.x - fit.left) / fit.scale, y: (at.y - fit.top) / fit.scale };
  if (p.x < 0 || p.y < 0 || p.x > picture.width || p.y > picture.height) return null;
  return p;
}

/** A point in the picture as a point in the box (screen pixels). */
export function toBox(p: Point, fit: Fit): Point {
  return { x: fit.left + p.x * fit.scale, y: fit.top + p.y * fit.scale };
}

export interface LoupePlace {
  /** The loupe's top-left corner in the box, in screen pixels. */
  readonly left: number;
  readonly top: number;
  /** True when it sits left of the point, or below it, because the usual side ran off the box. */
  readonly flippedX: boolean;
  readonly flippedY: boolean;
}

/**
 * Where the loupe goes for a point in the box: above and to the right of it, a gap away, so it never
 * covers the corner being marked. Near the right edge it flips to the left; near the top, below.
 */
export function placeLoupe(
  at: Point,
  box: Size,
  size: number = LOUPE_SIZE,
  gap: number = LOUPE_GAP,
): LoupePlace {
  const flippedX = at.x + gap + size > box.width;
  const flippedY = at.y - gap - size < 0;
  const left = flippedX ? at.x - gap - size : at.x + gap;
  const top = flippedY ? at.y + gap : at.y - gap - size;
  const clamp = (v: number, most: number) => Math.max(0, Math.min(Math.max(0, most), v));
  return {
    left: clamp(left, box.width - size),
    top: clamp(top, box.height - size),
    flippedX,
    flippedY,
  };
}

/**
 * The CSS background that shows the picture in the loupe, magnified, with the point at its centre.
 * `scale` is how the picture is shown on screen (screen pixels per picture pixel).
 */
export function loupeBackground(
  at: Point,
  picture: Size,
  scale: number,
  size: number = LOUPE_SIZE,
  zoom: number = LOUPE_ZOOM,
): { size: string; position: string } {
  const k = scale * zoom;
  return {
    size: `${picture.width * k}px ${picture.height * k}px`,
    position: `${size / 2 - at.x * k}px ${size / 2 - at.y * k}px`,
  };
}

/**
 * The corners with the last one moved by (dx, dy) pixels of the picture, kept on the picture.
 * With no corner placed yet, nothing changes.
 */
export function nudgeLast(
  points: readonly Point[],
  dx: number,
  dy: number,
  picture: Size,
): Point[] {
  const last = points.at(-1);
  if (!last) return [...points];
  const moved = {
    x: Math.min(picture.width, Math.max(0, last.x + dx)),
    y: Math.min(picture.height, Math.max(0, last.y + dy)),
  };
  return [...points.slice(0, -1), moved];
}
