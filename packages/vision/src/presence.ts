/**
 * Is a card lying on the mat, when the reader can't place it? (#272) A frame the reader fails on
 * is kept as a card not read only when something card-shaped lies there: a light area about a
 * scoring card's proportions, filling most of its outline and clear of the picture's edge. The
 * empty mat with a shadow or a mesh texture isn't, nor is a card half in view. A hand in view (a
 * skin-coloured area reaching the picture's edge or touching something light) is said apart, so
 * the desk can ask for it to be taken away rather than keep a photo of it.
 *
 * Kept apart from the reader: this looks at the whole frame, coarsely, every frame.
 */
import { regions, type Small } from './frame-checks.js';
import type { RgbaImage } from './image.js';
import type { Point } from './reader.js';

/** A card-shaped light area, in frame pixels. */
export interface CardShape {
  readonly centre: Point;
  /** Its long side and short side. */
  readonly length: number;
  readonly width: number;
  /** Its long side's direction, in radians (from the picture's x axis; 0 to π). */
  readonly angle: number;
}

/** What lies on the mat. */
export interface MatView {
  /** A card-shaped light area, or null for none. */
  readonly card: CardShape | null;
  /** A hand (or arm) in view. */
  readonly hand: boolean;
}

/** About this many pixels on the frame's long side are looked at. */
const WORK_SIZE = 200;
/** Light, as paper is: at least this bright... */
const LIGHT_LUMA = 110;
/** ...and this much brighter than the mat (the frame's middle grey). */
const ABOVE_MAT = 60;
/** A card covers at least this share of the picture (one fills about a fifth of it)... */
const CARD_LEAST = 0.03;
/** ...and at most this share: more is a sheet of paper or a light table, not a card. */
const CARD_MOST = 0.6;
/** A card is long and narrow: its long side this many times its short side (cards are 3.4–4). */
const CARD_RATIO = { least: 2, most: 5.5 } as const;
/**
 * A card, its holes and black column counted in, fills most of its outline: a round patch of
 * light or glare (π/4 ≈ 0.79) doesn't.
 */
const CARD_FILL = 0.85;
/**
 * Skin: reddish, and not dark. Red above green and above blue by these levels and these shares
 * of red: the black mat is grey, and paper (even in warm light) is near grey.
 */
const SKIN = { red: 70, overGreen: 10, overBlue: 25, greenShare: 0.08, blueShare: 0.2 } as const;
/** A hand covers at least this share of the picture. */
const HAND_LEAST = 0.005;
/**
 * A skin-coloured area along more than this share of a side of the picture is a table or floor
 * beyond the mat, not an arm.
 */
const ALONG_SIDE = 0.6;
/** A light area this big (a share of the picture) is something a hand could be touching. */
const LIGHT_LEAST = 0.01;

interface Look extends Small {
  readonly skin: Uint8Array;
}

function look(frame: RgbaImage): Look {
  const factor = Math.max(1, Math.round(Math.max(frame.width, frame.height) / WORK_SIZE));
  const width = Math.floor(frame.width / factor);
  const height = Math.floor(frame.height / factor);
  const luma = new Float32Array(width * height);
  const colour = new Float32Array(width * height);
  const skin = new Uint8Array(width * height);
  const d = frame.data;
  const n = factor * factor;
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
      r /= n;
      g /= n;
      b /= n;
      const i = y * width + x;
      luma[i] = (r * 299 + g * 587 + b * 114) / 1000;
      colour[i] = Math.max(r, g, b) - Math.min(r, g, b);
      skin[i] =
        r >= SKIN.red &&
        g >= b &&
        r - g >= Math.max(SKIN.overGreen, SKIN.greenShare * r) &&
        r - b >= Math.max(SKIN.overBlue, SKIN.blueShare * r)
          ? 1
          : 0;
    }
  }
  return { width, height, factor, luma, colour, skin };
}

/** Whether a region reaches the picture's edge. */
function atEdge(pixels: readonly number[], w: number, h: number): boolean {
  return pixels.some((p) => {
    const x = p % w;
    const y = (p - x) / w;
    return x === 0 || y === 0 || x === w - 1 || y === h - 1;
  });
}

/** A region with what it encloses (a card's black column, its holes, a label's print). */
function filled(pixels: readonly number[], w: number): number[] {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const p of pixels) {
    const x = p % w;
    const y = (p - x) / w;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  // The box round it, one pixel bigger all round, flooded from outside.
  const bw = x1 - x0 + 3;
  const bh = y1 - y0 + 3;
  const state = new Uint8Array(bw * bh); // 1 = the region, 2 = outside it
  for (const p of pixels) {
    const x = p % w;
    const y = (p - x) / w;
    state[(y - y0 + 1) * bw + (x - x0 + 1)] = 1;
  }
  const stack = [0];
  state[0] = 2;
  while (stack.length) {
    const q = stack.pop() ?? 0;
    const qx = q % bw;
    for (const n of [qx > 0 ? q - 1 : -1, qx < bw - 1 ? q + 1 : -1, q - bw, q + bw]) {
      if (n < 0 || n >= bw * bh || state[n]) continue;
      state[n] = 2;
      stack.push(n);
    }
  }
  const out: number[] = [];
  for (let q = 0; q < bw * bh; q++) {
    if (state[q] === 2) continue;
    const x = (q % bw) - 1 + x0;
    const y = Math.floor(q / bw) - 1 + y0;
    out.push(y * w + x);
  }
  return out;
}

/** A region's centre, and its length and width along and across its main axis. */
function shape(pixels: readonly number[], w: number): CardShape {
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
  return {
    centre: { x: cx, y: cy },
    length: a1 - a0 + 1,
    width: b1 - b0 + 1,
    angle: angle < 0 ? angle + Math.PI : angle,
  };
}

/** The largest card-shaped area among the light regions, in the small copy's pixels. */
function cardAmong(light: readonly number[][], s: Look): CardShape | null {
  const { width: w, height: h } = s;
  let best: CardShape | null = null;
  let bestSize = 0;
  for (const r of light) {
    if (r.length < CARD_LEAST * w * h || atEdge(r, w, h)) continue;
    const all = filled(r, w);
    if (all.length > CARD_MOST * w * h || all.length <= bestSize) continue;
    const it = shape(all, w);
    const ratio = it.length / it.width;
    if (ratio < CARD_RATIO.least || ratio > CARD_RATIO.most) continue;
    if (all.length < CARD_FILL * it.length * it.width) continue;
    best = it;
    bestSize = all.length;
  }
  return best;
}

/** Whether a skin-coloured region lies along most of one side of the picture. */
function alongSide(pixels: readonly number[], w: number, h: number): boolean {
  let top = 0;
  let bottom = 0;
  let left = 0;
  let right = 0;
  for (const p of pixels) {
    const x = p % w;
    const y = (p - x) / w;
    if (y === 0) top++;
    if (y === h - 1) bottom++;
    if (x === 0) left++;
    if (x === w - 1) right++;
  }
  return Math.max(top, bottom) > ALONG_SIDE * w || Math.max(left, right) > ALONG_SIDE * h;
}

/**
 * A hand in view: a skin-coloured area, big enough, that reaches the picture's edge (an arm
 * comes in from the side) or touches something light and isn't wholly inside it (so a card's
 * coloured printing isn't one).
 */
function handAmong(light: readonly number[][], s: Look): boolean {
  const { width: w, height: h } = s;
  // Which large light region each pixel belongs to (0 = none).
  const owner = new Int32Array(w * h);
  const boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
  for (const r of light) {
    if (r.length < LIGHT_LEAST * w * h) continue;
    const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const p of r) {
      const x = p % w;
      const y = (p - x) / w;
      owner[p] = boxes.length + 1;
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y);
    }
    boxes.push(box);
  }
  const none = new Uint8Array(w * h);
  for (const r of regions(s, (i) => s.skin[i] === 1, none)) {
    if (r.length < HAND_LEAST * w * h) continue;
    if (atEdge(r, w, h)) {
      if (!alongSide(r, w, h)) return true;
      continue;
    }
    // Touching a light area (within two pixels), and reaching outside its box.
    const touched = new Set<number>();
    for (const p of r) {
      const x = p % w;
      const y = (p - x) / w;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const o = owner[ny * w + nx] ?? 0;
          if (o) touched.add(o);
        }
      }
    }
    for (const o of touched) {
      const box = boxes[o - 1];
      if (!box) continue;
      const outside = r.some((p) => {
        const x = p % w;
        const y = (p - x) / w;
        return x < box.x0 || x > box.x1 || y < box.y0 || y > box.y1;
      });
      if (outside) return true;
    }
  }
  return false;
}

/**
 * What lies on the mat (#272): a card-shaped light area, if any, and whether a hand is in view.
 * Light is well above the mat's own level (the frame's middle grey) and bright in itself, so an
 * evenly lit or shadowed empty mat has none; a mesh texture that catches the light is joined up
 * to the picture's edge, or is in pieces too small, so it isn't a card either.
 */
export function lookOnMat(frame: RgbaImage): MatView {
  const s = look(frame);
  const { width: w, height: h, factor } = s;
  if (w === 0 || h === 0) return { card: null, hand: false };
  const mat = [...s.luma].sort((a, b) => a - b)[Math.floor(s.luma.length / 2)] ?? 0;
  const least = Math.max(LIGHT_LUMA, mat + ABOVE_MAT);
  const none = new Uint8Array(w * h);
  const light = regions(s, (i) => (s.luma[i] ?? 0) >= least && s.skin[i] !== 1, none);
  const card = cardAmong(light, s);
  return {
    card: card && {
      // The middle of the small copy's pixel, in the frame's pixels.
      centre: { x: (card.centre.x + 0.5) * factor, y: (card.centre.y + 0.5) * factor },
      length: card.length * factor,
      width: card.width * factor,
      angle: card.angle,
    },
    hand: handAmong(light, s),
  };
}
