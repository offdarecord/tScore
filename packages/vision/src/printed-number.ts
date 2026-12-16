/**
 * The rider's number printed on the card's label (#299), read when the label's QR code isn't.
 * The label prints the number large and bold beside its QR code (17 pt, architecture §7), so it
 * is the tallest text on the label. The card's header is straightened from its pose, the dark
 * shapes on it found, and those of about a digit's size that stand in a row are each matched
 * against the digits 0–9 drawn in the label's font.
 *
 * The digits' pictures are passed in (`DigitTemplate`): the app draws them from the computer's
 * own Arial at start-up, and tests and the bench use tScore's own stand-in digits, so nothing
 * drawn from a font is kept in tScore. A number read this way is only ever suggested: the desk
 * asks before it's used, and a number that isn't a rider's is never suggested.
 */
import type { RgbaImage } from './image.js';
import { poseAt, poseSpan, type CardPose, type FrameBox } from './reader.js';

/** A digit's picture, its ink as 0–1 in a TEMPLATE_W × TEMPLATE_H box. */
export interface DigitTemplate {
  readonly digit: number;
  readonly cells: Float32Array;
  /** Its ink's width ÷ height. */
  readonly aspect: number;
}

/** The box every digit is matched in, in cells. */
export const TEMPLATE_W = 16;
export const TEMPLATE_H = 24;

/** The header looked at: from a column width below the column's top to 5.5 above, across the card. */
const HEADER = { below: 1, above: 5.5, left: -2.4, right: 2.9 } as const;
/** Pixels per column width the header is straightened at: the frame's own, within these. */
const LEAST_SCALE = 48;
const MOST_SCALE = 90;
/** A printed digit's height, in column widths: 17 pt on a 9.8 mm column is about 0.44. */
const LEAST_HEIGHT = 0.2;
const MOST_HEIGHT = 0.8;
/** Ink is this much darker than the paper about it (as a share of the paper), at least. */
const INK_SHARE = 0.62;
const INK_LEVELS = 35;
/** How far about a point the paper's level is looked for, in column widths. */
const PAPER_REACH = 0.3;
/** A digit matches its picture this well at least (correlation, −1 to 1)… */
const LEAST_MATCH = 0.72;
/** …and better than any other digit's by this much… */
const LEAST_MARGIN = 0.06;
/**
 * …or, for a digit no other comes near (a 1, by its narrow shape), less well: a narrow 1's few
 * cells correlate weakly even with its own picture.
 */
const LEAST_MATCH_ALONE = 0.5;
const ALONE_MARGIN = 0.5;
/** A digit is read only when it's this many of the camera's pixels high, at least… */
const LEAST_PIXELS = 11;
/** …the paper about it is evenly lit (its darkest at least this share of its lightest)… */
const EVEN_PAPER = 0.8;
/** …and its ink is this dark on average, as a share of the paper about it. */
const LEAST_DARKNESS = 0.45;
/**
 * A shape at least this share of the digits' height beside a number, up to these many heights to
 * its left (the QR code is a little further) and right, may be a digit of it not read.
 */
const BESIDE_HEIGHT = 0.7;
const BESIDE_LEFT = 0.25;
const BESIDE_RIGHT = 1.2;
/** Glyphs in a row: their heights within this share of each other, gaps under this many heights. */
const SAME_HEIGHT = 0.2;
const MOST_GAP = 1;
/** The number's digits are the tallest text: rows of digits shorter than this share are other text. */
const TALLEST_SHARE = 0.8;
/**
 * The lap printed after the number ("LAP 2", "D1·LAP 2"), on the same line, in 6 to 8.5 pt
 * (`LAP_PT`): its digits about 0.35–0.5 of the number's height. Looked for up to this many of
 * the number's heights to its right, its glyphs' bottoms within this share of the number's
 * height of the number's bottom; a gap wider than this share of its height starts a new word.
 */
const LAP_HEIGHT = { least: 0.25, most: 0.8 } as const;
const LAP_REACH = 6;
const LAP_LINE = 0.25;
const WORD_GAP = 0.3;
/** The lap's digits are read down to this height, in column widths (6 pt is about 0.15). */
const LAP_LEAST_HEIGHT = 0.12;

/** A picture of ink (0–1) cut to its ink's box and drawn into the template's box, centred. */
export function toCells(
  ink: (x: number, y: number) => number,
  box: { x: number; y: number; width: number; height: number },
): { cells: Float32Array; aspect: number } {
  const cells = new Float32Array(TEMPLATE_W * TEMPLATE_H);
  const scale = box.height / TEMPLATE_H; // source pixels per cell
  const drawnW = box.width / scale;
  const offset = (TEMPLATE_W - drawnW) / 2;
  const sub = 3;
  for (let cy = 0; cy < TEMPLATE_H; cy++) {
    for (let cx = 0; cx < TEMPLATE_W; cx++) {
      let sum = 0;
      for (let j = 0; j < sub; j++) {
        for (let i = 0; i < sub; i++) {
          const sx = (cx + (i + 0.5) / sub - offset) * scale;
          const sy = (cy + (j + 0.5) / sub) * scale;
          if (sx < 0 || sx >= box.width) continue;
          sum += ink(box.x + sx, box.y + sy);
        }
      }
      cells[cy * TEMPLATE_W + cx] = sum / (sub * sub);
    }
  }
  return { cells, aspect: box.width / box.height };
}

/** Bilinear sample of a grey picture, 0 outside it. */
function sampler(grey: Float32Array, w: number, h: number): (x: number, y: number) => number {
  return (x, y) => {
    const fx = x - 0.5;
    const fy = y - 0.5;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const ax = fx - x0;
    const ay = fy - y0;
    const at = (xx: number, yy: number) =>
      xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : (grey[yy * w + xx] ?? 0);
    return (
      (1 - ay) * ((1 - ax) * at(x0, y0) + ax * at(x0 + 1, y0)) +
      ay * ((1 - ax) * at(x0, y0 + 1) + ax * at(x0 + 1, y0 + 1))
    );
  };
}

function luma(img: RgbaImage): Float32Array {
  const out = new Float32Array(img.width * img.height);
  const d = img.data;
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = 0.299 * (d[p] ?? 0) + 0.587 * (d[p + 1] ?? 0) + 0.114 * (d[p + 2] ?? 0);
  }
  return out;
}

/**
 * The digits' templates from their pictures (index = digit, 0–9): each dark on light, large
 * (60 pixels high or more), one digit to a picture.
 */
export function digitTemplates(glyphs: readonly RgbaImage[]): DigitTemplate[] {
  return glyphs.flatMap((img, digit) => {
    const grey = luma(img);
    const { width: w, height: h } = img;
    let x0 = w;
    let y0 = h;
    let x1 = -1;
    let y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((grey[y * w + x] ?? 255) < 128) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
      }
    }
    if (x1 < 0) return [];
    const at = sampler(grey, w, h);
    const ink = (x: number, y: number) => Math.min(1, Math.max(0, (255 - at(x, y)) / 255));
    const box = { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
    return [{ digit, ...toCells(ink, box) }];
  });
}

/** Pearson correlation of two cell boxes. */
function correlation(a: Float32Array, b: Float32Array): number {
  const n = a.length;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < n; i++) {
    ma += a[i] ?? 0;
    mb += b[i] ?? 0;
  }
  ma /= n;
  mb /= n;
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < n; i++) {
    const da = (a[i] ?? 0) - ma;
    const db = (b[i] ?? 0) - mb;
    sab += da * db;
    saa += da * da;
    sbb += db * db;
  }
  return saa > 0 && sbb > 0 ? sab / Math.sqrt(saa * sbb) : 0;
}

/** The best-matching digit for a glyph, and how much better it is than the next. */
export function matchDigit(
  glyph: { cells: Float32Array; aspect: number },
  templates: readonly DigitTemplate[],
): { digit: number; match: number; margin: number } | null {
  const scored = templates
    .map((t) => ({
      digit: t.digit,
      // A glyph much wider or narrower than the digit is a worse match: a 1 is narrow.
      match:
        correlation(glyph.cells, t.cells) -
        0.5 * Math.abs(Math.log(Math.max(0.05, glyph.aspect) / Math.max(0.05, t.aspect))),
    }))
    .sort((a, b) => b.match - a.match);
  const best = scored[0];
  if (!best) return null;
  // The next digit, not the same one in another font.
  const next = scored.find((s) => s.digit !== best.digit);
  return { digit: best.digit, match: best.match, margin: best.match - (next?.match ?? -1) };
}

/** A shape found on the straightened header. */
interface Glyph {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly digit: number | null;
  /** Smaller than a rider number's digits can be: only ever read as the lap (#408). */
  readonly small?: boolean;
}

/** What the look for a printed number found (#299). */
export interface PrintedNumber {
  /** The number, when one rider's number was read clearly; otherwise null. */
  readonly number: number | null;
  /** Numbers read clearly that aren't a rider's, or more than one that is (for the log). */
  readonly others: readonly number[];
  /**
   * The lap printed after the number ("LAP 2"), when `number` is read and the lap's digits read
   * clearly as the label's last word; otherwise null (#408).
   */
  readonly lap: number | null;
}

/**
 * Read the rider's number printed on the card's label (#299): null unless exactly one number
 * among `riders` reads clearly in the largest digits on the card's header. `fullResolution`, when
 * given, is the camera's full-size picture cut to a box in `frame`, read in its place for more
 * detail.
 */
export function readPrintedNumber(
  frame: RgbaImage,
  pose: CardPose,
  templates: readonly DigitTemplate[],
  riders: ReadonlySet<number>,
  fullResolution?: (box: FrameBox) => RgbaImage | null,
): PrintedNumber {
  const none: PrintedNumber = { number: null, others: [], lap: null };
  if (templates.length < 10) return none;
  const toFrame = poseAt(pose);
  const span = poseSpan(pose);
  // Where the picture comes from: the full-size picture of the header, or the frame.
  let source = frame;
  let k = 1;
  let origin = { x: 0, y: 0 };
  if (fullResolution) {
    const corners = [HEADER.left, HEADER.right].flatMap((v) =>
      [span - HEADER.below, span + HEADER.above].map((u) => toFrame(u, v)),
    );
    const x0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.x))));
    const y0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.y))));
    const x1 = Math.min(frame.width, Math.ceil(Math.max(...corners.map((c) => c.x))));
    const y1 = Math.min(frame.height, Math.ceil(Math.max(...corners.map((c) => c.y))));
    const box = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
    const big = box.width > 20 && box.height > 20 ? fullResolution(box) : null;
    if (big && big.width > box.width) {
      source = big;
      k = big.width / box.width;
      origin = { x: x0, y: y0 };
    }
  }
  const at = sampler(luma(source), source.width, source.height);
  // The header straightened: R pixels to the column width, upright.
  const R = Math.round(Math.min(MOST_SCALE, Math.max(LEAST_SCALE, pose.width * k)));
  const W = Math.round((HEADER.right - HEADER.left) * R);
  const H = Math.round((HEADER.above + HEADER.below) * R);
  const img = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const u = span + HEADER.above - (y + 0.5) / R;
    for (let x = 0; x < W; x++) {
      const p = toFrame(u, HEADER.left + (x + 0.5) / R);
      img[y * W + x] = at((p.x - origin.x) * k, (p.y - origin.y) * k);
    }
  }
  // The paper's level about each point: the lightest within reach (rows, then columns).
  const r = Math.max(2, Math.round(PAPER_REACH * R));
  const rows = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let m = 0;
      for (let i = Math.max(0, x - r); i <= Math.min(W - 1, x + r); i++) {
        m = Math.max(m, img[y * W + i] ?? 0);
      }
      rows[y * W + x] = m;
    }
  }
  const paper = new Float32Array(W * H);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      let m = 0;
      for (let j = Math.max(0, y - r); j <= Math.min(H - 1, y + r); j++) {
        m = Math.max(m, rows[j * W + x] ?? 0);
      }
      paper[y * W + x] = m;
    }
  }
  const dark = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const g = img[i] ?? 0;
    const p = paper[i] ?? 0;
    dark[i] = g < p * INK_SHARE && p - g > INK_LEVELS ? 1 : 0;
  }
  // The dark shapes (8-connected), each read as a digit if it's a digit's size.
  const label = new Int32Array(W * H);
  const glyphs: Glyph[] = [];
  const stack: number[] = [];
  let next = 0;
  for (let start = 0; start < W * H; start++) {
    if (!dark[start] || label[start]) continue;
    next++;
    label[start] = next;
    stack.push(start);
    let x0 = W;
    let y0 = H;
    let x1 = 0;
    let y1 = 0;
    let count = 0;
    while (stack.length) {
      const i = stack.pop() as number;
      const x = i % W;
      const y = (i - x) / W;
      count++;
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (dark[j] && !label[j]) {
            label[j] = next;
            stack.push(j);
          }
        }
      }
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    if (x0 === 0 || y0 === 0 || x1 === W - 1 || y1 === H - 1) continue;
    // Shapes near a digit's size that aren't one are kept, unread: one beside a number means
    // part of it may be lost (a digit broken by noise or a shadow), and it isn't read.
    if (h < Math.min(0.6 * LEAST_HEIGHT, LAP_LEAST_HEIGHT) * R || h > 1.5 * MOST_HEIGHT * R) {
      continue;
    }
    // A shape smaller than a number's digit may be the lap's (#408): read, but only as the lap.
    const small = h < LEAST_HEIGHT * R;
    if (h < LAP_LEAST_HEIGHT * R || h > MOST_HEIGHT * R || w > 0.9 * h || count < h) {
      glyphs.push({ x0, y0, x1, y1, digit: null, ...(small && { small }) });
      continue;
    }
    // Its ink, from the paper about it to the darkest of it, and only its own.
    const id = next;
    const ink = (x: number, y: number) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) return 0;
      const j = yi * W + xi;
      if (label[j] !== id) return 0;
      const p = paper[j] ?? 0;
      return p > 0 ? Math.min(1, Math.max(0, (p - (img[j] ?? 0)) / (0.7 * p))) : 0;
    };
    // Only a digit seen large enough, evenly lit and darkly printed is read: a shadow's edge
    // through a digit, or a digit a few pixels high, can look like another digit.
    let least = Infinity;
    let most = 0;
    let darkness = 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const j = y * W + x;
        const p = paper[j] ?? 0;
        least = Math.min(least, p);
        most = Math.max(most, p);
        if (label[j] === id && p > 0) darkness += (p - (img[j] ?? 0)) / p;
      }
    }
    const seen =
      (h * pose.width * k) / R >= LEAST_PIXELS &&
      least >= EVEN_PAPER * most &&
      darkness / count >= LEAST_DARKNESS;
    const m = seen
      ? matchDigit(toCells(ink, { x: x0, y: y0, width: w, height: h }), templates)
      : null;
    const clear =
      m &&
      ((m.match >= LEAST_MATCH && m.margin >= LEAST_MARGIN) ||
        (m.match >= LEAST_MATCH_ALONE && m.margin >= ALONE_MARGIN));
    glyphs.push({ x0, y0, x1, y1, digit: clear ? m.digit : null, ...(small && { small }) });
  }
  // Glyphs in rows: about the same height, side by side, close together.
  glyphs.sort((a, b) => a.x0 - b.x0);
  const used = new Set<Glyph>();
  const groups: Glyph[][] = [];
  for (const g of glyphs) {
    if (used.has(g)) continue;
    const group = [g];
    used.add(g);
    let last = g;
    for (const n of glyphs) {
      if (used.has(n)) continue;
      const h = last.y1 - last.y0 + 1;
      const nh = n.y1 - n.y0 + 1;
      const sameRow =
        Math.abs(nh - h) <= SAME_HEIGHT * h &&
        Math.abs(n.y1 - last.y1) <= SAME_HEIGHT * h &&
        n.x0 > last.x1 &&
        n.x0 - last.x1 <= MOST_GAP * h;
      if (sameRow) {
        group.push(n);
        used.add(n);
        last = n;
      }
    }
    groups.push(group);
  }
  // A number is whole: no other shape about its digits' size just beside it, in line (an
  // unclear digit), and the light even along its line (a shadow's edge near it can hide part).
  const whole = (group: Glyph[]) => {
    const first = group[0] as Glyph;
    const last = group[group.length - 1] as Glyph;
    const h = first.y1 - first.y0 + 1;
    const beside = glyphs.some(
      (g) =>
        !group.includes(g) &&
        g.y1 - g.y0 + 1 >= BESIDE_HEIGHT * h &&
        g.y0 <= first.y1 &&
        g.y1 >= first.y0 &&
        g.x1 >= first.x0 - BESIDE_LEFT * h &&
        g.x0 <= last.x1 + BESIDE_RIGHT * h,
    );
    if (beside) return false;
    let least = Infinity;
    let most = 0;
    const ys = [
      Math.max(0, first.y0 - Math.round(h / 2)),
      Math.min(H - 1, first.y1 + Math.round(h / 2)),
    ];
    for (let y = ys[0] ?? 0; y <= (ys[1] ?? 0); y++) {
      for (
        let x = Math.max(0, first.x0 - Math.round(1.5 * h));
        x <= Math.min(W - 1, last.x1 + Math.round(1.5 * h));
        x++
      ) {
        const p = paper[y * W + x] ?? 0;
        least = Math.min(least, p);
        most = Math.max(most, p);
      }
    }
    return least >= EVEN_PAPER * most;
  };
  const height = (group: Glyph[]) => group.reduce((a, g) => a + g.y1 - g.y0 + 1, 0) / group.length;
  const digits = groups.filter(
    (group) =>
      group.length <= 5 && group.every((g) => g.digit !== null && !g.small) && whole(group),
  );
  const tallest = Math.max(0, ...digits.map(height));
  const read = digits
    .filter((group) => height(group) >= TALLEST_SHARE * tallest)
    .map((group) => ({ group, number: Number(group.map((g) => g.digit).join('')) }));
  const numbers = read.map((r) => r.number);
  const riders_ = [...new Set(numbers.filter((n) => riders.has(n)))];
  const others = [...new Set(numbers.filter((n) => !riders.has(n)))];
  if (riders_.length !== 1) return { number: null, others: [...riders_, ...others], lap: null };
  const number = riders_[0] ?? null;
  const groupsOf = read.filter((r) => r.number === number).map((r) => r.group);
  // The lap only when the rider's number stands once on the header, so it's beside that one.
  const lap = groupsOf.length === 1 && groupsOf[0] ? lapAfter(groupsOf[0], glyphs) : null;
  return { number, others, lap };
}

/**
 * The lap printed after a rider's number (#408): the last word on the number's line, to its
 * right ("LAP 2" → 2, "D1·LAP 12" → 12), if it is one or two digits read clearly and some word
 * stands before it. Null otherwise: a lap not read is left to the desk.
 */
function lapAfter(number: readonly Glyph[], glyphs: readonly Glyph[]): number | null {
  const first = number[0];
  const last = number[number.length - 1];
  if (!first || !last) return null;
  const h = number.reduce((a, g) => a + g.y1 - g.y0 + 1, 0) / number.length;
  const line = glyphs
    .filter((g) => {
      const gh = g.y1 - g.y0 + 1;
      return (
        !number.includes(g) &&
        g.x0 > last.x1 &&
        g.x0 <= last.x1 + LAP_REACH * h &&
        gh >= LAP_HEIGHT.least * h &&
        gh <= LAP_HEIGHT.most * h &&
        Math.abs(g.y1 - last.y1) <= LAP_LINE * h
      );
    })
    .sort((a, b) => a.x0 - b.x0);
  // Words: glyphs split where the gap is wider than a letter's.
  const words: Glyph[][] = [];
  for (const g of line) {
    const word = words[words.length - 1];
    const prev = word?.[word.length - 1];
    if (word && prev && g.x0 - prev.x1 <= WORD_GAP * (g.y1 - g.y0 + 1)) word.push(g);
    else words.push([g]);
  }
  const lap = words[words.length - 1];
  if (words.length < 2 || !lap || lap.length > 2) return null;
  if (!lap.every((g) => g.digit !== null)) return null;
  const lh = lap.map((g) => g.y1 - g.y0 + 1);
  if (Math.max(...lh) - Math.min(...lh) > SAME_HEIGHT * Math.max(...lh)) return null;
  const n = Number(lap.map((g) => g.digit).join(''));
  return n >= 1 ? n : null;
}
