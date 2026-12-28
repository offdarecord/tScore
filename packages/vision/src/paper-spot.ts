/**
 * Is the card read a moment ago still lying where it was? Asked of every frame while the scan desk
 * waits for the card to be lifted off, so it is quick: it only looks at how much of the card's own
 * outline still shows paper. It never reads a card, and the reader never uses it.
 */
import type { RgbaImage } from './image.js';
import type { Point } from './reader.js';

/** Where a card lay, and how its paper looked there. */
export interface PaperSpot {
  readonly points: readonly Point[];
  /** As bright as this counts as paper (grey, 0–255). */
  readonly least: number;
  /** The share of the points that were paper with the card there. */
  readonly share: number;
  /** Which of the points were paper. */
  readonly paper: readonly boolean[];
}

/** Points looked at across the card and along it. */
const ACROSS = 10;
const ALONG = 30;
/** The paper's level: this quantile of the card's points. */
const PAPER_SHARE = 0.75;
/** Paper is at least this share of that level: the mat, a hole and most of a hand are darker. */
const LEAST_PAPER = 0.6;

function lumaAt(frame: RgbaImage, { x, y }: Point): number {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || yi < 0 || xi >= frame.width || yi >= frame.height) return 0;
  const p = (yi * frame.width + xi) * 4;
  const d = frame.data;
  return ((d[p] ?? 0) * 299 + (d[p + 1] ?? 0) * 587 + (d[p + 2] ?? 0) * 114) / 1000;
}

/** Which of the card's points show paper in this frame. */
export function paperPattern(
  frame: RgbaImage,
  { points, least }: Pick<PaperSpot, 'points' | 'least'>,
): readonly boolean[] {
  return points.map((p) => lumaAt(frame, p) >= least);
}

const shareOf = (paper: readonly boolean[]) => paper.filter(Boolean).length / paper.length;

/** Where a card lies: from its outline (top left, top right, bottom right, bottom left). */
export function paperSpot(frame: RgbaImage, outline: readonly Point[]): PaperSpot | null {
  const [tl, tr, br, bl] = outline;
  if (!tl || !tr || !br || !bl) return null;
  const points: Point[] = [];
  for (let j = 0; j < ALONG; j++) {
    for (let i = 0; i < ACROSS; i++) {
      const s = (i + 0.5) / ACROSS;
      const t = (j + 0.5) / ALONG;
      points.push({
        x: (1 - t) * ((1 - s) * tl.x + s * tr.x) + t * ((1 - s) * bl.x + s * br.x),
        y: (1 - t) * ((1 - s) * tl.y + s * tr.y) + t * ((1 - s) * bl.y + s * br.y),
      });
    }
  }
  const levels = points.map((p) => lumaAt(frame, p)).sort((a, b) => a - b);
  const least = LEAST_PAPER * (levels[Math.floor(PAPER_SHARE * levels.length)] ?? 0);
  const paper = paperPattern(frame, { points, least });
  const share = shareOf(paper);
  return least > 0 && share > 0 ? { points, least, share, paper } : null;
}

/** How much of the card's paper still shows where it lay: 1 = all of it, 0 = none. */
export function paperLeft(now: readonly boolean[], spot: PaperSpot): number {
  return shareOf(now) / spot.share;
}

/** The share of the card's points that were paper and aren't, or weren't and are. */
export function paperChanged(now: readonly boolean[], was: readonly boolean[]): number {
  return now.filter((paper, i) => paper !== was[i]).length / now.length;
}
