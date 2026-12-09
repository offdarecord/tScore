/**
 * Checks on the whole camera frame around a card that was read (#202): only one card may be in
 * view, and the label giving its identity must be on that card. A second card beside the mat, or
 * its label, must never give a reading another card's identity.
 *
 * Kept apart from the reader: these look at the frame around the card the reader found.
 */
import type { CardProfile } from '@tscore/core';
import type { RgbaImage } from './image.js';
import {
  findLabels,
  locateLabel,
  locateLabelFullSize,
  type FoundLabel,
  type LabelId,
} from './label.js';
import {
  poseAt,
  poseSpan,
  type CardPose,
  type CardReading,
  type FrameBox,
  type Point,
} from './reader.js';

/**
 * A card's edges around its grid when its card type doesn't say where its grid sits, in column
 * widths: left and right of the column's centre, below the grid's bottom and above the column's
 * top. The regional card's.
 */
const DEFAULT_EDGES = { left: 2.1, right: 2.52, below: 1.32, above: 2.79 } as const;

/**
 * The card's outline in the frame (top left, top right, bottom right, bottom left), from where
 * the reader placed its grid: from the card type's size and where its grid sits on it, or the
 * regional card's shape when the type doesn't say.
 */
export function cardOutline(
  pose: CardPose,
  type?: Pick<CardProfile, 'card' | 'grid'>,
): readonly Point[] {
  const on = type?.grid.on_card;
  let left: number = DEFAULT_EDGES.left;
  let right: number = DEFAULT_EDGES.right;
  let below: number = DEFAULT_EDGES.below;
  let top = poseSpan(pose) + DEFAULT_EDGES.above;
  if (type && on && on.unit_mm > 0) {
    left = on.origin_x_mm / on.unit_mm;
    right = (type.card.width_mm - on.origin_x_mm) / on.unit_mm;
    below = on.origin_y_mm / on.unit_mm;
    top = (type.card.height_mm - on.origin_y_mm) / on.unit_mm;
  }
  const at = poseAt(pose);
  return [at(top, -left), at(top, right), at(-below, right), at(-below, -left)];
}

/** Whether a point is inside a convex outline (its corners in order, either way round). */
export function inside(p: Point, outline: readonly Point[]): boolean {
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

/**
 * The convex outline grown (or shrunk, for a negative `by`) by `by` pixels all round: each side
 * moved `by` outward, square to itself. (Pushing the corners out from the centre instead moved a
 * tall card's long sides only a quarter as far, so a label at its edge read with the pose a
 * degree off fell outside it, #289.)
 */
function grown(outline: readonly Point[], by: number): Point[] {
  const n = outline.length;
  const cx = outline.reduce((s, p) => s + p.x, 0) / n;
  const cy = outline.reduce((s, p) => s + p.y, 0) / n;
  // Each side's outward unit normal (side i runs from corner i to corner i + 1).
  const normals = outline.map((a, i) => {
    const b = outline[(i + 1) % n] ?? a;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    let nx = (b.y - a.y) / len;
    let ny = -(b.x - a.x) / len;
    if (nx * ((a.x + b.x) / 2 - cx) + ny * ((a.y + b.y) / 2 - cy) < 0) [nx, ny] = [-nx, -ny];
    return { x: nx, y: ny };
  });
  // Each corner where its two moved sides meet.
  return outline.map((p, i) => {
    const s = normals[(i + n - 1) % n] ?? { x: 0, y: 0 };
    const t = normals[i] ?? s;
    const k = by / Math.max(1 + s.x * t.x + s.y * t.y, 1e-6);
    return { x: p.x + (s.x + t.x) * k, y: p.y + (s.y + t.y) * k };
  });
}

/** An outline's area, in square pixels. */
function area(outline: readonly Point[]): number {
  let twice = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i] ?? { x: 0, y: 0 };
    const b = outline[(i + 1) % outline.length] ?? { x: 0, y: 0 };
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

/** A smaller copy of the frame in colour, about this many pixels on its long side. */
const WORK_SIZE = 320;

export interface Small {
  readonly width: number;
  readonly height: number;
  /** How many frame pixels one of these is across. */
  readonly factor: number;
  readonly luma: Float32Array;
  /** How far from grey: the largest colour less the smallest, 0–255. */
  readonly colour: Float32Array;
}

export function smallCopy(frame: RgbaImage): Small {
  const factor = Math.max(1, Math.floor(Math.max(frame.width, frame.height) / WORK_SIZE));
  const width = Math.floor(frame.width / factor);
  const height = Math.floor(frame.height / factor);
  const luma = new Float32Array(width * height);
  const colour = new Float32Array(width * height);
  const d = frame.data;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let dy = 0; dy < factor; dy++) {
        let p = ((y * factor + dy) * frame.width + x * factor) * 4;
        for (let dx = 0; dx < factor; dx++, p += 4) {
          r += d[p] ?? 0;
          g += d[p + 1] ?? 0;
          b += d[p + 2] ?? 0;
        }
      }
      const n = factor * factor;
      r /= n;
      g /= n;
      b /= n;
      luma[y * width + x] = (r * 299 + g * 587 + b * 114) / 1000;
      colour[y * width + x] = Math.max(r, g, b) - Math.min(r, g, b);
    }
  }
  return { width, height, factor, luma, colour };
}

/** Paper, whatever the light: bright and near grey. Skin, wood and coloured things aren't. */
const PAPER_LUMA = 120;
const PAPER_COLOUR = 45;
/** A card's black column: as dark as the mat. */
const COLUMN_LUMA = 70;

/** Connected regions (4-connected) of the pixels `take` picks, outside `skip`. */
export function regions(s: Small, take: (i: number) => boolean, skip: Uint8Array): number[][] {
  const { width: w, height: h } = s;
  const seen = new Uint8Array(w * h);
  const out: number[][] = [];
  const stack: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || skip[start] || !take(start)) continue;
    const pixels: number[] = [];
    seen[start] = 1;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop() ?? 0;
      pixels.push(p);
      const x = p % w;
      for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (n < 0 || n >= w * h || seen[n] || skip[n] || !take(n)) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    out.push(pixels);
  }
  return out;
}

/** A region's length and width along and across its main axis, in its own pixels. */
export function extent(pixels: readonly number[], w: number): { length: number; width: number } {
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
    a0 = Math.min(a0, a);
    a1 = Math.max(a1, a);
    b0 = Math.min(b0, b);
    b1 = Math.max(b1, b);
  }
  return { length: a1 - a0 + 1, width: b1 - b0 + 1 };
}

/**
 * Whether the frame shows another card besides the one read: a large piece of paper outside the
 * card's outline, or another black column (#202). A card cut off by the frame's edge counts, and
 * so does one touching the card read. A light table or wall right round the card is too large to
 * be a card: that is the mat's problem, not a second card.
 */
export function otherCardInView(frame: RgbaImage, outline: readonly Point[], pose: CardPose) {
  const s = smallCopy(frame);
  const { width: w, height: h, factor } = s;
  const scaled = outline.map((p) => ({ x: p.x / factor, y: p.y / factor }));
  const column = pose.width / factor;
  // The card read, with room for the grid not being placed quite on its edges.
  const card = grown(scaled, Math.max(2, 0.4 * column));
  const skip = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) if (inside({ x, y }, card)) skip[y * w + x] = 1;
  }
  const cardArea = area(scaled);
  const paper = (i: number) => (s.luma[i] ?? 0) >= PAPER_LUMA && (s.colour[i] ?? 0) <= PAPER_COLOUR;
  for (const r of regions(s, paper, skip)) {
    if (r.length < 0.2 * cardArea || r.length > 2.5 * cardArea) continue;
    // A light surface along a whole side of the picture, corner to corner: the table beyond a
    // small mat, as a 4:3 picture shows it (#271), not a card.
    if (acrossASide(r, w, h)) continue;
    // Paper in a card's shape: it fills most of the box around it, as a card does.
    const { length, width } = extent(r, w);
    if (r.length >= 0.55 * length * width) return true;
  }
  // Another black column, with paper round it: as wide as the one read, and long.
  const span = pose.length / factor;
  const dark = (i: number) => (s.luma[i] ?? 255) <= COLUMN_LUMA;
  for (const r of regions(s, dark, skip)) {
    if (r.length < 0.3 * column * span || r.length > 2 * column * span) continue;
    const { length, width } = extent(r, w);
    if (width >= 0.5 * column && width <= 2 * column && length >= 0.5 * span) return true;
  }
  return false;
}

/** Whether a region reaches both ends of one side of the picture (both its corners). */
function acrossASide(pixels: readonly number[], w: number, h: number): boolean {
  const at = new Set(pixels);
  const reach = (a: number, b: number) => at.has(a) && at.has(b);
  return (
    reach(0, w - 1) ||
    reach((h - 1) * w, h * w - 1) ||
    reach(0, (h - 1) * w) ||
    reach(w - 1, h * w - 1)
  );
}

/** What the frame around a card read says about it. */
export type FrameCheck =
  /**
   * One card, and its label (if any) on it: `label` is the card's identity, or null for none.
   * `fullSize`: the label was only read from the camera's full-size picture (#299), or (false)
   * that was tried and it wasn't.
   */
  | { readonly ok: true; readonly label: LabelId | null; readonly fullSize?: boolean }
  /**
   * More than one card in view, more than one label, or the label not on the card read: refuse,
   * and say "One card at a time".
   */
  | { readonly ok: false; readonly reason: 'MANY_CARDS' | 'MANY_LABELS' | 'LABEL_OFF_CARD' };

/**
 * Check the frame round a card that was read (#202), and find its label. The card is refused
 * when another card is in view, when there are two labels, or when the label isn't inside the
 * card's outline: a reading never takes its identity from another card.
 */
export function checkFrame(
  frame: RgbaImage,
  card: CardReading,
  type?: Pick<CardProfile, 'card' | 'grid'>,
  /** The camera's full-size picture, cut to a box in `frame` (#206), to look for a label in. */
  fullResolution?: (box: FrameBox) => RgbaImage | null,
): FrameCheck {
  const outline = cardOutline(card.pose, type);
  if (otherCardInView(frame, outline, card.pose)) return { ok: false, reason: 'MANY_CARDS' };
  const labels: FoundLabel[] = findLabels(frame);
  if (labels.length > 1) return { ok: false, reason: 'MANY_LABELS' };
  // The whole frame can miss a small label the card's own header shows clearly.
  let label = labels[0] ?? locateLabel(frame, card.pose);
  // …and the reading frame one the full-size picture shows clearly (#299).
  let fullSize: boolean | undefined;
  if (!label && fullResolution) {
    label = locateLabelFullSize(frame, card.pose, fullResolution).found;
    fullSize = !!label;
  }
  const more = fullSize === undefined ? {} : { fullSize };
  if (!label) return { ok: true, label: null, ...more };
  // Its corners inside the card, with a little room for the grid not being placed exactly.
  const room = grown(outline, 0.3 * card.pose.width);
  if (!label.corners.every((c) => inside(c, room))) return { ok: false, reason: 'LABEL_OFF_CARD' };
  return { ok: true, label: label.id, ...more };
}
