/**
 * Is the card on the black mat? (#205) tScore reads a hole as the mat showing through, and finds
 * the card against a dark background. On a light, coloured or patterned surface the holes don't
 * read black and the card's edges are faint, so the area round the card must be dark and even.
 *
 * The mat is judged against the card's own paper where the card is found (#392, architecture
 * §5.6), not a fixed darkness: a camera on auto-exposure brightens a dark scene, lifting the mat
 * to grey while it lies plainly under the card.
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
/**
 * The mat with nothing brighter to judge it by: darker than this, whatever the light (the empty
 * mat, or a frame where the card wasn't found)...
 */
const MAT_LUMA = 95;
/**
 * ...or than the view's darkest large area (the mat, as §5.6 finds it) and this much, as a
 * camera on auto-exposure lifts an empty mat's black to grey (#392)...
 */
const MAT_LIFT = 30;
/** ...but never above this: a grey or wooden table filling the view isn't a mat. */
const MAT_LIFTED_MAX = 115;
/**
 * With the card found, mat is much darker than the card's own paper (#392): below this share of
 * the paper's level. A table or a light cloth is near the paper's level and fails; a black mat
 * lifted to grey under a bright card passes. Never below {@link MAT_LUMA}, so a dim card asks
 * no more of the mat than before.
 */
const MAT_OF_PAPER = 0.5;
/**
 * Once the warning is up, the mat must be darker again by this share to clear it (#392), so a
 * mat close to the limit doesn't flip the warning on and off from frame to frame.
 */
const CLEAR_SHARE = 0.9;
/** The darkest large area: this share of the view's cells, darkest first... */
const DARK_AREA = 0.2;
/** ...with the view cut into this many cells across its long side. */
const AREA_CELLS = 12;
/** The card's paper level: this share of the way up its pixels, so ink, holes and print fall below. */
const PAPER_QUANTILE = 0.9;
/** The paper is looked at this far inside the card's outline, as a share of its shorter side. */
const PAPER_INSET = 0.15;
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

/** The outline grown by `by` pixels all round its centre (shrunk when `by` is negative). */
function grown(outline: readonly Point[], by: number): Point[] {
  const cx = outline.reduce((s, p) => s + p.x, 0) / outline.length;
  const cy = outline.reduce((s, p) => s + p.y, 0) / outline.length;
  return outline.map((p) => {
    const d = Math.hypot(p.x - cx, p.y - cy) || 1;
    return { x: p.x + ((p.x - cx) / d) * by, y: p.y + ((p.y - cy) / d) * by };
  });
}

/** The outline's shortest side. */
function shortSide(outline: readonly Point[]): number {
  const sides = outline.map((p, i) => {
    const q = outline[(i + 1) % outline.length] ?? p;
    return Math.hypot(q.x - p.x, q.y - p.y);
  });
  return Math.min(...sides);
}

/** A card's outline (its corners in the frame, in order), when it has one. */
type Outline = readonly Point[] | null;

function hasOutline(outline: Outline): outline is readonly Point[] {
  return !!outline && outline.length >= 3;
}

/** The frame on a small copy: each pixel's level, and whether it's coloured. */
interface Small {
  readonly w: number;
  readonly h: number;
  /** Frame pixels per small pixel, each way. */
  readonly f: number;
  readonly luma: Float32Array;
  readonly coloured: Uint8Array;
}

function small(frame: RgbaImage): Small {
  const f = Math.max(1, Math.floor(Math.max(frame.width, frame.height) / WORK_SIZE));
  const w = Math.floor(frame.width / f);
  const h = Math.floor(frame.height / f);
  const d = frame.data;
  const luma = new Float32Array(w * h);
  const coloured = new Uint8Array(w * h);
  const n = f * f;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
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
      luma[y * w + x] = (r * 299 + g * 587 + b * 114) / 1000 / n;
      coloured[y * w + x] = matColoured(r / n, g / n, b / n) ? 1 : 0;
    }
  }
  return { w, h, f, luma, coloured };
}

/** The paper's level inside the card's outline (shrunk clear of its edges), or null. */
function paperLevel(s: Small, outline: readonly Point[]): number | null {
  const card = grown(outline, -PAPER_INSET * shortSide(outline));
  const seen: number[] = [];
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      if (inside({ x: (x + 0.5) * s.f, y: (y + 0.5) * s.f }, card))
        seen.push(s.luma[y * s.w + x] ?? 0);
    }
  }
  if (seen.length < 16) return null;
  seen.sort((a, b) => a - b);
  return seen[Math.floor(PAPER_QUANTILE * (seen.length - 1))] ?? null;
}

/** The level of the view's darkest large area: the mat, where there is one (§5.6 step 1). */
function darkestArea(s: Small): number {
  const long = Math.max(s.w, s.h);
  const across = Math.max(2, Math.round((AREA_CELLS * s.w) / long));
  const down = Math.max(2, Math.round((AREA_CELLS * s.h) / long));
  const sums = new Float64Array(across * down);
  const counts = new Uint32Array(across * down);
  for (let y = 0; y < s.h; y++) {
    const cy = Math.min(down - 1, Math.floor((y * down) / s.h));
    for (let x = 0; x < s.w; x++) {
      const c = cy * across + Math.min(across - 1, Math.floor((x * across) / s.w));
      sums[c] = (sums[c] ?? 0) + (s.luma[y * s.w + x] ?? 0);
      counts[c] = (counts[c] ?? 0) + 1;
    }
  }
  const cells = Array.from(sums, (v, c) => v / Math.max(1, counts[c] ?? 1)).sort((a, b) => a - b);
  return cells[Math.floor(DARK_AREA * (cells.length - 1))] ?? 0;
}

/**
 * How dark the mat must be (grey level): against the card's paper when the card is found, or
 * else against the view's darkest large area. Stricter by {@link CLEAR_SHARE} while the
 * warning is up (`warned`), so it clears only once the mat is clearly dark.
 */
function matLimit(s: Small, outline: Outline, warned: boolean): number {
  const paper = hasOutline(outline) ? paperLevel(s, outline) : null;
  const limit =
    paper !== null
      ? Math.max(MAT_LUMA, MAT_OF_PAPER * paper)
      : Math.max(MAT_LUMA, Math.min(MAT_LIFTED_MAX, darkestArea(s) + MAT_LIFT));
  return warned ? CLEAR_SHARE * limit : limit;
}

/** Measure the small copy's pixels that `look` picks (in frame pixels) against the mat's limit. */
function measure(s: Small, limit: number, look: (x: number, y: number) => boolean): MatCheck {
  let seen = 0;
  let off = 0;
  let light = 0;
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      if (!look((x + 0.5) * s.f, (y + 0.5) * s.f)) continue;
      const i = y * s.w + x;
      const luma = s.luma[i] ?? 0;
      seen++;
      if (luma > limit || s.coloured[i]) off++;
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

/** Outside the card's outline, grown for a shadow by its edge and the outline being a little off. */
function outsideCard(outline: readonly Point[]): (x: number, y: number) => boolean {
  const card = grown(outline, 0.12 * shortSide(outline));
  return (x, y) => !inside({ x, y }, card);
}

/** The frame's outer edge, which a card in the middle doesn't reach. */
function frameEdge(frame: RgbaImage): (x: number, y: number) => boolean {
  const bx = 0.08 * frame.width;
  const by = 0.08 * frame.height;
  return (x, y) => x < bx || y < by || x > frame.width - bx || y > frame.height - by;
}

/** How `matAround` and `offMatSides` judge: `warned` while the warning is up (#392). */
export interface MatOptions {
  readonly warned?: boolean;
}

/**
 * The area round a card, outside its outline (its corners in the frame, in order) and inside the
 * frame: is it the black mat? With no outline (the card wasn't found), the frame's outer edge is
 * looked at instead, which a card in the middle doesn't reach.
 */
export function matAround(
  frame: RgbaImage,
  outline: readonly Point[] | null,
  options: MatOptions = {},
): MatCheck {
  const s = small(frame);
  const limit = matLimit(s, outline, !!options.warned);
  return measure(s, limit, hasOutline(outline) ? outsideCard(outline) : frameEdge(frame));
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
  const s = small(frame);
  const limit = matLimit(s, null, false);
  const all = measure(s, limit, () => true);
  const band = bands(frame);
  const short = SIDES.filter((side) => measure(s, limit, band[side]).offMat > EMPTY);
  return { ...all, onMat: all.offMat <= EMPTY, short };
}

/**
 * Which sides of the view see something other than the mat round a card (#271): a 4:3 picture
 * can show the table below the mat. Each side's band is looked at outside the card's outline
 * (grown as `matAround` grows it), judged as `matAround` judges; none when the card wasn't found.
 */
export function offMatSides(
  frame: RgbaImage,
  outline: readonly Point[] | null,
  options: MatOptions = {},
): readonly ViewSide[] {
  const s = small(frame);
  const limit = matLimit(s, outline, !!options.warned);
  const out = hasOutline(outline) ? outsideCard(outline) : () => true;
  const band = bands(frame);
  return SIDES.filter(
    (side) => measure(s, limit, (x, y) => band[side](x, y) && out(x, y)).offMat > AROUND_CARD,
  );
}

/** A warning is raised, or cleared, after this many frames running say so. */
const RUN_FRAMES = 3;

/**
 * The desk's "Put the card on the black mat" warning, frame by frame (#205, #392): raised after a
 * few frames running off the mat, so a passing hand doesn't raise it, and cleared after a few
 * running on it, judged by the stricter limit while it's up, so a mat close to the limit doesn't
 * flip it on and off.
 */
export class MatWatch {
  private warned = false;
  private run = 0;

  /** Whether the warning is up. */
  get warning(): boolean {
    return this.warned;
  }

  /** The next frame, with the card's outline when it was found: the warning, and what was seen. */
  push(frame: RgbaImage, outline: readonly Point[] | null): { warn: boolean; check: MatCheck } {
    const check = matAround(frame, outline, { warned: this.warned });
    // A frame that disagrees with the warning counts towards changing it; one that agrees resets.
    this.run = check.onMat === this.warned ? this.run + 1 : 0;
    if (this.run >= RUN_FRAMES) {
      this.warned = !this.warned;
      this.run = 0;
    }
    return { warn: this.warned, check };
  }

  reset(): void {
    this.warned = false;
    this.run = 0;
  }
}
