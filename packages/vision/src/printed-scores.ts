/**
 * The score columns of a blank card with no black column to go by (#445), from its print alone:
 * a score is printed the same in every row, one under the other at an even spacing. Section
 * numbers are too, but each is different, and words aren't in columns at all.
 */
import { LAYOUT_COLUMNS } from './layout-limits.js';
import type { GreyImage } from './image.js';

/** What the print shows, in the straightened card's pixels (y down from its top). */
export interface PrintedScores {
  readonly rows: number;
  /** The middle of the top row, and the even height of each row. */
  readonly firstRow: number;
  readonly rowHeight: number;
  /** The middle of each score column, left to right. */
  readonly columns: readonly number[];
}

/** A printed number's size, in millimetres. */
const TALL = { min: 1.2, max: 6 };
const WIDE = { min: 0.25, max: 5 };
/** Numbers within this much across are in one column. */
const ONE_COLUMN_MM = 0.9;
/** How much darker than the paper round it print is, as a share: clear print first, then pale. */
const DARKER = [0.22, 0.14, 0.08] as const;
/** Fewer rows than this don't show an even spacing. */
const LEAST_ROWS = 5;
/** A row off an even spacing by more than this share of it isn't in it. */
const UNEVEN = 0.2;
/** A column's numbers match each other this well (a correlation) when they're all the same. */
const SAME = 0.6;
/** A score column has its number in at least this share of the rows. */
const FULL = 0.7;

interface Mark {
  readonly x: number;
  readonly y: number;
}

const median = (xs: readonly number[]) =>
  [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

/** The paper's level round each point: the light end of a window, so shade across a card is even. */
function paperOf(img: GreyImage, px: number): Float32Array {
  const step = Math.max(2, Math.round(2 * px));
  const reach = Math.round(4 * px);
  const w = Math.ceil(img.width / step);
  const h = Math.ceil(img.height / step);
  const coarse = new Float32Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const seen: number[] = [];
      for (let y = j * step - reach; y <= j * step + reach; y += 3) {
        for (let x = i * step - reach; x <= i * step + reach; x += 3) {
          if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
          seen.push(img.data[y * img.width + x] ?? 0);
        }
      }
      seen.sort((a, b) => a - b);
      coarse[j * w + i] = seen[Math.floor(seen.length * 0.8)] ?? 255;
    }
  }
  const out = new Float32Array(img.width * img.height);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      out[y * img.width + x] = coarse[Math.floor(y / step) * w + Math.floor(x / step)] ?? 255;
    }
  }
  return out;
}

/** The number-sized marks printed on the card. */
function numbers(img: GreyImage, paper: Float32Array, px: number, darker: number): Mark[] {
  const { width: w, height: h } = img;
  const dark = (i: number) => (img.data[i] ?? 255) < (paper[i] ?? 255) * (1 - darker);
  const seen = new Uint8Array(w * h);
  const found: Mark[] = [];
  const queue: number[] = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !dark(start)) continue;
    let [x0, x1, y0, y1] = [w, 0, h, 0];
    seen[start] = 1;
    queue.push(start);
    for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
      const x = i % w;
      const y = (i - x) / w;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const n = i + dy * w + dx;
          if (x + dx < 0 || x + dx >= w || n < 0 || n >= seen.length || seen[n] || !dark(n)) {
            continue;
          }
          seen[n] = 1;
          queue.push(n);
        }
      }
    }
    const tall = (y1 - y0 + 1) / px;
    const wide = (x1 - x0 + 1) / px;
    if (tall < TALL.min || tall > TALL.max || wide < WIDE.min || wide > WIDE.max) continue;
    found.push({ x: (x0 + x1 + 1) / 2, y: (y0 + y1 + 1) / 2 });
  }
  return found;
}

/** The marks gathered into columns, one under the other. */
function inColumns(marks: readonly Mark[], px: number): Mark[][] {
  const out: Mark[][] = [];
  for (const m of [...marks].sort((a, b) => a.x - b.x)) {
    const last = out[out.length - 1];
    if (last && m.x - median(last.map((k) => k.x)) <= ONE_COLUMN_MM * px) last.push(m);
    else out.push([m]);
  }
  return out.filter((c) => c.length >= LEAST_ROWS);
}

/** An even spacing that most of a column's marks keep: its height, and where it starts. */
function spacing(column: readonly Mark[]): { height: number; first: number; kept: Mark[] } | null {
  const ys = column.map((m) => m.y).sort((a, b) => a - b);
  const height = median(ys.slice(1).map((y, i) => y - (ys[i] ?? 0)));
  if (!(height > 0)) return null;
  let best: Mark[] = [];
  let first = 0;
  for (const from of column) {
    const kept = column.filter((m) => {
      const k = (m.y - from.y) / height;
      return Math.abs(k - Math.round(k)) <= UNEVEN;
    });
    if (kept.length > best.length) {
      best = kept;
      first = from.y;
    }
  }
  return best.length >= LEAST_ROWS ? { height, first, kept: best } : null;
}

/**
 * How alike each of a column's numbers is to the column's own middle picture (a correlation):
 * near 1 for the same number again, less for another number or a word.
 */
function likeness(
  img: GreyImage,
  x: number,
  ys: readonly number[],
  px: number,
  height: number,
): number[] {
  const rx = Math.round(1.4 * px);
  const ry = Math.round(Math.min(2.2 * px, height * 0.4));
  const cells = ys.map((y) => {
    const cell: number[] = [];
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const i = (Math.round(y) + dy) * img.width + Math.round(x) + dx;
        cell.push(img.data[i] ?? 255);
      }
    }
    return level(cell);
  });
  const usual = level((cells[0] ?? []).map((_, i) => median(cells.map((c) => c[i] ?? 0))));
  return cells.map((c) => c.reduce((s, v, i) => s + v * (usual[i] ?? 0), 0));
}

/** A cell's levels about their own middle, to a length of 1. */
function level(cell: readonly number[]): number[] {
  const mean = cell.reduce((a, b) => a + b, 0) / Math.max(1, cell.length);
  const size = Math.sqrt(cell.reduce((s, v) => s + (v - mean) ** 2, 0)) || 1;
  return cell.map((v) => (v - mean) / size);
}

/**
 * The score columns printed on a straightened blank card, `px` pixels to the millimetre. Null when
 * there aren't 3 to 10 columns of one repeated number each, in the same rows.
 */
export function printedScores(img: GreyImage, px: number): PrintedScores | null {
  const paper = paperOf(img, px);
  let best: PrintedScores | null = null;
  for (const darker of DARKER) {
    const found = scoresIn(img, numbers(img, paper, px, darker), px);
    if (found && found.columns.length * found.rows > (best ? best.columns.length * best.rows : 0)) {
      best = found;
    }
  }
  return best;
}

/** The score columns among these marks. */
function scoresIn(img: GreyImage, marks: readonly Mark[], px: number): PrintedScores | null {
  const columns = inColumns(marks, px).flatMap((c) => {
    const s = spacing(c);
    if (!s) return [];
    const x = median(s.kept.map((m) => m.x));
    const like = likeness(
      img,
      x,
      s.kept.map((m) => m.y),
      px,
      s.height,
    );
    // Most of them the same, or they're section numbers; any odd one out is a heading or a word.
    const kept = s.kept.filter((_, i) => (like[i] ?? 0) >= SAME);
    if (kept.length < Math.max(LEAST_ROWS, FULL * s.kept.length)) return [];
    return [{ ...s, kept, x }];
  });
  if (columns.length < LAYOUT_COLUMNS.min) return null;
  // The rows most of the columns share, then a best fit of every number to them.
  const height = median(columns.map((c) => c.height));
  const lead = [...columns].sort((a, b) => b.kept.length - a.kept.length)[0];
  if (!lead) return null;
  const row = (y: number) => Math.round((y - lead.first) / height);
  const together = columns.filter(
    (c) =>
      Math.abs(c.height - height) <= UNEVEN * height &&
      median(c.kept.map((m) => Math.abs((m.y - lead.first) / height - row(m.y)))) <= UNEVEN,
  );
  const kept = together.flatMap((c) => c.kept);
  const count = new Map<number, number>();
  for (const m of kept) count.set(row(m.y), (count.get(row(m.y)) ?? 0) + 1);
  const shared = [...count].filter(([, n]) => n >= FULL * together.length).map(([k]) => k);
  if (shared.length < LEAST_ROWS) return null;
  const top = Math.min(...shared);
  const rows = Math.max(...shared) - top + 1;
  const scores = together.filter(
    (c) => new Set(c.kept.map((m) => row(m.y)).filter((k) => k >= top)).size >= FULL * rows,
  );
  if (scores.length < LAYOUT_COLUMNS.min || scores.length > LAYOUT_COLUMNS.max) return null;
  const at = scores
    .flatMap((c) => c.kept)
    .map((m) => ({ k: row(m.y) - top, y: m.y }))
    .filter((m) => m.k >= 0 && m.k < rows);
  const mk = at.reduce((s, m) => s + m.k, 0) / at.length;
  const my = at.reduce((s, m) => s + m.y, 0) / at.length;
  const rowHeight =
    at.reduce((s, m) => s + (m.k - mk) * (m.y - my), 0) /
    at.reduce((s, m) => s + (m.k - mk) ** 2, 0);
  return { rows, firstRow: my - mk * rowHeight, rowHeight, columns: scores.map((c) => c.x) };
}
