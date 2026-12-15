/**
 * Find a card with no black section column: the `card-edges` locator (#130, ADR 0003).
 *
 * The card is the light shape on the dark mat, so its outline says roughly where it lies. Then
 * each printed score is looked for near where the outline puts it, by how alike the picture is to
 * the blank card there, and the card is fitted to where most of them are found. A mark spoils its
 * own score's likeness but not the rest.
 *
 * Every row of a card prints the same scores, so a fit exactly one row out looks nearly as good as
 * the right one. The card's own ends settle it: the fit must sit in the outline, and the print
 * past the first and last rows must look like the blank's. Anything doubtful isn't found.
 *
 * What comes back is the card's four corners, so it's read as a card whose corners were marked
 * (`readCardFromCorners`).
 */
import type { CardProfile } from '@tscore/core';
import type { BlankReference } from './blank-reference.js';
import { CORNER_ORDER, project, readCardFromCorners, type CardCorners } from './corners.js';
import { otsu, sample, shrink, toGrey, type GreyImage, type RgbaImage } from './image.js';
import { outlineOf } from './layout.js';
import type { Point, ReaderProfile, ReadResult } from './reader.js';

/** Pictures of the card are compared at this many millimetres a point. */
const STEP = 0.4;
/** Half the width compared round each score, in column units of the grid; never past its neighbour. */
const HALF_ACROSS_MM = 4;
/** How far from its place each score is looked for (mm): first from the outline, then closer in. */
const SEARCH_MM = [2.8, 1.2] as const;
/** A fit is the card when the middle score is at least this like the blank's (1 = the same). */
const LIKE = 0.6;
/** Fits this close to the best one are told apart by how they sit in the outline. */
const NEARLY = 0.15;
/** The card's bottom edge is this near where the fit puts it (mm). */
const EDGE_MM = 2.5;
/** The print past the ends is at least this like the blank's... */
const ENDS_LIKE = 0.3;
/** ...and this much more like it than one row either way. */
const ENDS_CLEAR = 0.08;
/** Gaps in the card's light shape bridged (a dark strip or band), in points of the small picture. */
const BRIDGES = [0, 6, 9] as const;
/** The outline is looked for in a picture about this long. */
const SMALL = 320;

/** A printed score on the blank card: where it is (mm from the top left) and how it looks. */
interface Print {
  readonly at: Point;
  /** Its picture, evened to a mean of 0 and a length of 1. */
  readonly look: Float32Array;
}

/** What a card type looks like, learned from its blank card once, to find its cards by. */
export interface CardPrint {
  readonly width: number;
  readonly height: number;
  /** The row height (mm). */
  readonly row: number;
  /** The size compared round each score, in points either side. */
  readonly half: { readonly x: number; readonly y: number };
  readonly scores: readonly Print[];
  /** The print past each end of every column: the end two rows' height. */
  readonly ends: readonly Print[];
  readonly endHalf: number;
}

/** A card straightened: one point every {@link STEP} mm, with room round it. */
interface Straight {
  readonly w: number;
  readonly h: number;
  readonly pad: number;
  readonly data: Float32Array;
}

/** Evens a look to a mean of 0 and a length of 1, in place. */
function even(look: Float32Array): Float32Array {
  let mean = 0;
  for (const v of look) mean += v;
  mean /= look.length;
  let size = 0;
  for (let i = 0; i < look.length; i++) {
    const v = (look[i] ?? 0) - mean;
    look[i] = v;
    size += v * v;
  }
  size = Math.sqrt(size) || 1;
  for (let i = 0; i < look.length; i++) look[i] = (look[i] ?? 0) / size;
  return look;
}

/** Learn a card type's print from its straightened blank card; null when its grid isn't placed. */
export function cardPrint(blank: GreyImage, profile: CardProfile): CardPrint | null {
  const g = profile.grid.on_card;
  if (!g) return null;
  const { width_mm: width, height_mm: height } = profile.card;
  const row = profile.grid.row_pitch * g.unit_mm;
  const across = profile.columns.map((c) => g.origin_x_mm + c.across * g.unit_mm);
  const sorted = [...across].sort((a, b) => a - b);
  const gap = Math.min(...sorted.slice(1).map((x, i) => x - (sorted[i] ?? 0)), Infinity);
  const half = {
    x: Math.max(2, Math.round(Math.min(HALF_ACROSS_MM, gap / 2) / STEP)),
    y: Math.max(2, Math.round(row / 2 / STEP)),
  };
  const endHalf = Math.round(row / STEP);
  const [sx, sy] = [blank.width / width, blank.height / height];
  const look = (at: Point, hy: number): Print => {
    const data = new Float32Array((2 * half.x + 1) * (2 * hy + 1));
    let i = 0;
    for (let y = -hy; y <= hy; y++) {
      for (let x = -half.x; x <= half.x; x++) {
        data[i++] = sample(blank, (at.x + x * STEP) * sx - 0.5, (at.y + y * STEP) * sy - 0.5);
      }
    }
    return { at, look: even(data) };
  };
  const bottom = height - g.origin_y_mm;
  const top = bottom - profile.rows * row;
  const scores: Print[] = [];
  for (let k = 0; k < profile.rows; k++) {
    for (const x of across) scores.push(look({ x, y: top + (k + 0.5) * row }, half.y));
  }
  // Each end: the last row, and as much again past it.
  const ends = across.flatMap((x) => [
    look({ x, y: top }, endHalf),
    look({ x, y: bottom }, endHalf),
  ]);
  return { width, height, row, half, scores, ends, endHalf };
}

type Map = readonly number[];

/** The perspective map that best takes `from` to `to`, each pair counting by its weight. */
function fitMap(
  from: readonly Point[],
  to: readonly Point[],
  weight: readonly number[],
): Map | null {
  // Normal equations for h0..h7 (h8 = 1), then Gaussian elimination.
  const a = Array.from({ length: 8 }, () => new Array<number>(9).fill(0));
  from.forEach((p, i) => {
    const q = to[i] ?? p;
    const w = weight[i] ?? 0;
    for (const r of [
      [p.x, p.y, 1, 0, 0, 0, -p.x * q.x, -p.y * q.x, q.x],
      [0, 0, 0, p.x, p.y, 1, -p.x * q.y, -p.y * q.y, q.y],
    ]) {
      a.forEach((line, j) => {
        for (let k = 0; k < 9; k++) line[k] = (line[k] ?? 0) + w * (r[j] ?? 0) * (r[k] ?? 0);
      });
    }
  });
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) {
      if (Math.abs(a[r]?.[c] ?? 0) > Math.abs(a[pivot]?.[c] ?? 0)) pivot = r;
    }
    const lead = a[pivot];
    if (!lead || Math.abs(lead[c] ?? 0) < 1e-12) return null;
    [a[c], a[pivot]] = [lead, a[c] ?? lead];
    for (let r = 0; r < 8; r++) {
      const line = a[r];
      if (r === c || !line) continue;
      const f = (line[c] ?? 0) / (lead[c] ?? 1);
      for (let k = c; k < 9; k++) line[k] = (line[k] ?? 0) - f * (lead[k] ?? 0);
    }
  }
  return [...a.map((line, i) => (line[8] ?? 0) / (line[i] ?? 1)), 1];
}

/** Straightens the card: the picture at every point of the card's own millimetres, and round it. */
function straighten(grey: GreyImage, map: Map, card: CardPrint): Straight {
  const pad = Math.ceil((SEARCH_MM[0] + 2 * card.row) / STEP) + 2;
  const w = Math.ceil(card.width / STEP) + 2 * pad;
  const h = Math.ceil(card.height / STEP) + 2 * pad;
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = project(map, { x: (x - pad) * STEP, y: (y - pad) * STEP });
      data[y * w + x] = sample(grey, p.x - 0.5, p.y - 0.5);
    }
  }
  return { w, h, pad, data };
}

/**
 * How alike a print is to the straightened picture with its middle at point (cx, cy): 1 = the
 * same, 0 = nothing alike, whatever the light.
 */
function likeness(
  s: Straight,
  look: Float32Array,
  half: CardPrint['half'],
  cx: number,
  cy: number,
) {
  let sum = 0;
  let squares = 0;
  let like = 0;
  let i = 0;
  const { data, w } = s;
  for (let y = cy - half.y; y <= cy + half.y; y++) {
    for (let at = y * w + cx - half.x, end = at + 2 * half.x; at <= end; at++) {
      const v = data[at] ?? 0;
      sum += v;
      squares += v * v;
      like += v * (look[i++] ?? 0);
    }
  }
  const spread = squares - (sum * sum) / look.length;
  return spread > look.length ? like / Math.sqrt(spread) : 0;
}

/**
 * How alike a print is to the picture exactly where the fit puts it, `down` mm further down the
 * card: the straightened card's points are too coarse to judge fine print by.
 */
function likenessAt(
  grey: GreyImage,
  map: Map,
  p: Print,
  half: CardPrint['half'],
  down = 0,
): number {
  const [w, h] = [2 * half.x + 1, 2 * half.y + 1];
  const data = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const q = project(map, {
        x: p.at.x + (x - half.x) * STEP,
        y: p.at.y + (y - half.y) * STEP + down,
      });
      data[i++] = sample(grey, q.x - 0.5, q.y - 0.5);
    }
  }
  return likeness({ w, h, pad: 0, data }, p.look, half, half.x, half.y);
}

const median = (xs: readonly number[]) =>
  [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

/** A place tried for the card, and how well it fits. */
interface Fit {
  readonly map: Map;
  readonly like: number;
  /** How far the outline's top and bottom edges are from where the fit puts them (mm). */
  readonly off: { readonly top: number; readonly bottom: number };
}

const point = (s: Straight, mm: number) => Math.round(mm / STEP) + s.pad;

/** Looks for every score near its place, `shift` mm down the card, and fits the card to them. */
function fitOnce(
  s: Straight,
  map: Map,
  card: CardPrint,
  shift: number,
  search: number,
): Map | null {
  const n = Math.round(search / STEP);
  const to: Point[] = [];
  const found: number[] = [];
  for (const p of card.scores) {
    const cx = point(s, p.at.x);
    const cy = point(s, p.at.y + shift);
    let best = { like: -1, x: cx, y: cy };
    for (let y = cy - n; y <= cy + n; y++) {
      for (let x = cx - n; x <= cx + n; x++) {
        const like = likeness(s, p.look, card.half, x, y);
        if (like > best.like) best = { like, x, y };
      }
    }
    to.push(project(map, { x: (best.x - s.pad) * STEP, y: (best.y - s.pad) * STEP }));
    found.push(best.like);
  }
  const from = card.scores.map((p) => p.at);
  const sure = found.map((like) => Math.max(0, like - LIKE / 2) ** 2 + 1e-6);
  const [o, across] = [project(map, { x: 0, y: 0 }), project(map, { x: card.width, y: 0 })];
  const pxPerMm = Math.hypot(across.x - o.x, across.y - o.y) / card.width;
  // Fitted again and again with scores far from the fit counting less, so a few found in the
  // wrong place (a marked one, glare) don't pull it.
  let weight = sure;
  let fitted: Map | null = null;
  for (let pass = 0; pass < 12; pass++) {
    const next = fitMap(from, to, weight);
    if (!next) return fitted;
    fitted = next;
    weight = sure.map((w, i) => {
      const [p, q] = [project(next, from[i] ?? o), to[i] ?? o];
      return w / (1 + (Math.hypot(p.x - q.x, p.y - q.y) / pxPerMm / STEP) ** 2);
    });
  }
  return fitted;
}

/** Where the outline's ends are from where the fit puts the card's, along the card (mm). */
function endsOff(outline: readonly Point[], map: Map, card: CardPrint): Fit['off'] {
  const mid = (i: number, j: number) => {
    const [a, b] = [outline[i], outline[j]];
    return { x: ((a?.x ?? 0) + (b?.x ?? 0)) / 2, y: ((a?.y ?? 0) + (b?.y ?? 0)) / 2 };
  };
  const top = project(map, { x: card.width / 2, y: 0 });
  const bottom = project(map, { x: card.width / 2, y: card.height });
  const length = Math.hypot(bottom.x - top.x, bottom.y - top.y);
  const along = (p: Point, q: Point) =>
    (((p.x - q.x) * (bottom.x - top.x) + (p.y - q.y) * (bottom.y - top.y)) / length / length) *
    card.height;
  return { top: along(mid(0, 1), top), bottom: along(mid(2, 3), bottom) };
}

/** Every way the card could lie in an outline: each way up, and a row either way, each fitted. */
function fitsIn(grey: GreyImage, outline: CardCorners, card: CardPrint): Fit[] {
  const pts = CORNER_ORDER.map((n) => outline[n]);
  const side = (i: number, j: number) =>
    Math.hypot((pts[i]?.x ?? 0) - (pts[j]?.x ?? 0), (pts[i]?.y ?? 0) - (pts[j]?.y ?? 0));
  const asItLies = side(0, 3) > side(0, 1) === card.height > card.width;
  const corners = [
    { x: 0, y: 0 },
    { x: card.width, y: 0 },
    { x: card.width, y: card.height },
    { x: 0, y: card.height },
  ];
  const fits: Fit[] = [];
  for (const turn of asItLies ? [0, 2] : [1, 3]) {
    const turned = pts.map((_, i) => pts[(i + turn) % 4] ?? { x: 0, y: 0 });
    const start = fitMap(corners, turned, [1, 1, 1, 1]);
    if (!start) continue;
    const s = straighten(grey, start, card);
    for (const rows of [0, -1, 1]) {
      const near = fitOnce(s, start, card, rows * card.row, SEARCH_MM[0]);
      if (!near) continue;
      const map = fitOnce(straighten(grey, near, card), near, card, 0, SEARCH_MM[1]);
      if (!map) continue;
      const like = median(card.scores.map((p) => likenessAt(grey, map, p, card.half)));
      fits.push({ map, like, off: endsOff(turned, map, card) });
    }
  }
  return fits;
}

/** Whether the print past the card's ends is where the fit puts it, and not a row either way. */
function endsRight(grey: GreyImage, map: Map, card: CardPrint): boolean {
  const half = { x: card.half.x, y: card.endHalf };
  const [before, here, after] = [-1, 0, 1].map((rows) => {
    const like = card.ends.map((p) => likenessAt(grey, map, p, half, rows * card.row));
    return like.reduce((a, b) => a + b, 0) / like.length;
  }) as [number, number, number];
  return here >= ENDS_LIKE && here - Math.max(before, after) >= ENDS_CLEAR;
}

/** Grows (1) or shrinks (0) the light shapes by `r` points, across and then down. */
function spread(mask: GreyImage, r: number, light: boolean): GreyImage {
  const { width: w, height: h } = mask;
  const want = light ? 255 : 0;
  const pass = (from: Uint8Array, step: number, length: number, lines: number, next: number) => {
    const to = new Uint8Array(from.length);
    for (let line = 0; line < lines; line++) {
      // How many wanted points are within reach, kept up to date along the line.
      let near = 0;
      const is = (i: number) =>
        i >= 0 && i < length && from[line * next + i * step] === want ? 1 : 0;
      for (let i = 0; i < r; i++) near += is(i);
      for (let i = 0; i < length; i++) {
        near += is(i + r) - is(i - r - 1);
        to[line * next + i * step] = near > 0 ? want : 255 - want;
      }
    }
    return to;
  };
  return { width: w, height: h, data: pass(pass(mask.data, 1, w, h, w), w, h, w, 1) };
}

/** Paints out light shapes touching the picture's edge: they aren't a whole card on the mat. */
function dropCutOff(mask: GreyImage): GreyImage {
  const { width: w, height: h } = mask;
  const data = Uint8Array.from(mask.data);
  const stack: number[] = [];
  const take = (i: number) => {
    if (data[i] !== 255) return;
    data[i] = 0;
    stack.push(i);
  };
  for (let x = 0; x < w; x++) [x, (h - 1) * w + x].forEach(take);
  for (let y = 0; y < h; y++) [y * w, y * w + w - 1].forEach(take);
  for (let i = stack.pop(); i !== undefined; i = stack.pop()) {
    const x = i % w;
    if (x > 0) take(i - 1);
    if (x < w - 1) take(i + 1);
    if (i >= w) take(i - w);
    if (i < (h - 1) * w) take(i + w);
  }
  return { width: w, height: h, data };
}

/** A picture's brightest colour at each point: a coloured card is light in one of them. */
function brightest(frame: RgbaImage): GreyImage {
  const data = new Uint8Array(frame.width * frame.height);
  const d = frame.data;
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    data[i] = Math.max(d[p] ?? 0, d[p + 1] ?? 0, d[p + 2] ?? 0);
  }
  return { width: frame.width, height: frame.height, data };
}

/** The outlines in a picture that could be a card lying on the mat. */
export function cardOutlines(frame: RgbaImage): CardCorners[] {
  const scale = Math.max(1, Math.floor(Math.max(frame.width, frame.height) / SMALL));
  const small = shrink(brightest(frame), scale);
  const cut = otsu(small);
  const mask = { ...small, data: small.data.map((v) => (v > cut ? 255 : 0)) };
  const out: CardCorners[] = [];
  for (const r of BRIDGES) {
    const c = outlineOf(dropCutOff(spread(spread(mask, r, true), r, false)), scale, 128);
    const same = (o: CardCorners) =>
      c && CORNER_ORDER.every((n) => Math.hypot(o[n].x - c[n].x, o[n].y - c[n].y) < scale);
    if (c && !out.some(same)) out.push(c);
  }
  return out;
}

/**
 * Find this card type's card in the picture by its outline and print: its corners, named as the
 * card reads (top left is by its header), whichever way up it lies. Null when it isn't there, or
 * there's any doubt which row is which.
 */
export function findCardByPrint(
  grey: GreyImage,
  outlines: readonly CardCorners[],
  card: CardPrint,
): CardCorners | null {
  const fits = outlines.flatMap((o) => fitsIn(grey, o, card));
  const top = Math.max(...fits.map((f) => f.like), 0);
  if (top < LIKE) return null;
  const off = (f: Fit) => Math.abs(f.off.bottom) + 0.3 * Math.abs(f.off.top);
  const best = fits.filter((f) => f.like > top - NEARLY).sort((a, b) => off(a) - off(b))[0];
  if (!best || best.like < LIKE || Math.abs(best.off.bottom) >= EDGE_MM) return null;
  if (!endsRight(grey, best.map, card)) return null;
  const at = (x: number, y: number) => project(best.map, { x, y });
  return {
    topLeft: at(0, 0),
    topRight: at(card.width, 0),
    bottomRight: at(card.width, card.height),
    bottomLeft: at(0, card.height),
  };
}

/** What was found out about a picture, shared by every card type looked for in it. */
export interface Outlined {
  readonly frame: RgbaImage;
  readonly grey: GreyImage;
  readonly outlines: readonly CardCorners[];
}

/** A picture ready to look for cards in by their print. */
export function outlined(frame: RgbaImage): Outlined {
  const outlines = cardOutlines(frame);
  return { frame, grey: toGrey(frame), outlines };
}

/** Read a card with no black column: found by its outline and print, then read from its corners. */
export function readCardByPrint(
  picture: Outlined,
  print: CardPrint,
  profile: CardProfile,
  reader: ReaderProfile,
  reference: BlankReference,
): ReadResult {
  const corners = findCardByPrint(picture.grey, picture.outlines, print);
  if (!corners) return { ok: false, reason: 'NO_CARD' };
  const { width, height } = picture.frame;
  const off = (p: Point) => p.x < 0 || p.y < 0 || p.x >= width || p.y >= height;
  if (CORNER_ORDER.some((n) => off(corners[n]))) return { ok: false, reason: 'CARD_CUT_OFF' };
  return readCardFromCorners(picture.frame, corners, profile, reader, reference);
}
