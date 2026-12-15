/**
 * Holes looked for across a whole row, not only at its numbers: a safety check on the reading.
 *
 * A value cell is read as its change from the blank card, so white paper where the blank has its
 * printed number counts against a hole. A clean hole a little to one side of the number can come
 * out as no mark at all, and the desk then offers to score the section as missed. So each row is
 * also searched for anything hole-sized that shows the mat. A hole the reading lost sends the row
 * to a person, and one whole hole plainly at one number settles a row the reading was unsure of.
 */
import type { ReaderProfile, RowReading } from './reader.js';

/** A hole found in a row: where its middle is across the card, in column widths. */
export interface RowHole {
  readonly across: number;
  /** Its area, in square column widths. */
  readonly area?: number;
  /** Anything else dark in the row that isn't a hole, but isn't a speck either: its area. */
  readonly partial?: boolean;
}

/** Samples in a column width, each way. */
const FINE = 16;
/** A hole shows the mat: darker than this share of the way from the mat's level to the paper's. */
const MAT_SHARE = 0.25;
/** The least area of a hole, in the area of a hole of the profile's radius. */
const LEAST_AREA = 0.95;
/** Anything dark of at least this share of that isn't a speck: part of a hole, or a torn one. */
const LEAST_PARTIAL = 0.3;
/** How far past the outermost numbers is searched, and how far inside the card's edge it stops. */
const PAST_NUMBERS = 0.45;
const INSIDE_EDGE = 0.1;
/** The printed row lines are dark: this much of the row beside each isn't searched. */
const LINE_GAP = 0.07;
/** Dark over this share of the row's height, at the row's end, is the mat and not a hole. */
const MAT_TALL = 0.9;
/** The section column's half width, and a little more: it's dark itself. */
const COLUMN = 0.55;
/** The mat must be this much darker than the paper for a hole to be told from print. */
const LEAST_CONTRAST = 60;

/**
 * The holes in each row, index 0 = section 1. `at(u, v)` is the picture's brightness at a point
 * on the card (u up from the grid's bottom, v across from the column's centre line, in column
 * widths). Empty rows when the mat can't be told from the card's print, and for pen-marked cards,
 * whose marks don't show the mat.
 */
export function rowHoles(
  at: (u: number, v: number) => number,
  profile: Pick<ReaderProfile, 'rows' | 'cellOffsets' | 'sides' | 'penMarks'>,
  pitch: number,
  levels: { readonly paper: number; readonly mat: number },
  radius: number,
): RowHole[][] {
  const { rows, cellOffsets, sides } = profile;
  const none = Array.from({ length: rows }, (): RowHole[] => []);
  if (profile.penMarks || levels.paper - levels.mat < LEAST_CONTRAST) return none;
  const cut = levels.mat + MAT_SHARE * (levels.paper - levels.mat);
  const from = Math.max(
    Math.min(...cellOffsets) - PAST_NUMBERS,
    sides ? INSIDE_EDGE - sides.left : -Infinity,
  );
  const to = Math.min(
    Math.max(...cellOffsets) + PAST_NUMBERS,
    sides ? sides.right - INSIDE_EDGE : Infinity,
  );
  const w = Math.max(1, Math.round((to - from) * FINE));
  const h = Math.max(1, Math.round((pitch - 2 * LINE_GAP) * FINE));
  const least = LEAST_AREA * Math.PI * radius ** 2 * FINE ** 2;
  return none.map((_, k) => {
    const low = (rows - 1 - k) * pitch + LINE_GAP;
    const dark = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = from + (x + 0.5) / FINE;
        if (Math.abs(v) >= COLUMN && at(low + (y + 0.5) / FINE, v) < cut) dark[y * w + x] = 1;
      }
    }
    peelMat(dark, w, h);
    return darkPatches(dark, w)
      .filter((p) => p.area >= least * LEAST_PARTIAL)
      .map((p) => ({
        across: from + (p.middle + 0.5) / FINE,
        area: p.area / FINE ** 2,
        ...(p.area < least && { partial: true }),
      }));
  });
}

/**
 * Clears the mat beside the card from a row's picture, where the card's edge is a little further
 * in than its profile says: the outermost columns that are dark nearly all the way down the row.
 * A hole is never as tall as its row.
 */
function peelMat(dark: Uint8Array, w: number, h: number) {
  for (const [start, step] of [
    [0, 1],
    [w - 1, -1],
  ] as const) {
    for (let x = start; x >= 0 && x < w; x += step) {
      let n = 0;
      for (let y = 0; y < h; y++) n += dark[y * w + x] ?? 0;
      if (n < MAT_TALL * h) break;
      for (let y = 0; y < h; y++) dark[y * w + x] = 0;
    }
  }
}

/** The joined-up dark patches of a picture `w` wide: each one's area and middle across. */
function darkPatches(dark: Uint8Array, w: number): { area: number; middle: number }[] {
  const patches: { area: number; middle: number }[] = [];
  for (let start = 0; start < dark.length; start++) {
    if (!dark[start]) continue;
    dark[start] = 0;
    const open = [start];
    let area = 0;
    let sum = 0;
    for (let i = open.pop(); i !== undefined; i = open.pop()) {
      const x = i % w;
      area++;
      sum += x;
      for (const next of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (!dark[next]) continue;
        dark[next] = 0;
        open.push(next);
      }
    }
    patches.push({ area, middle: sum / area });
  }
  return patches;
}

/**
 * The rows with their holes checked against them. A row read as having no mark, but with a hole
 * in it, is unclear, so it's never offered as missed. A row with a score, but with a hole nearest
 * a number the reading takes as unpunched, is unclear too: a hole the reading lost.
 */
export function withHolesChecked(
  rows: readonly RowReading[],
  holes: readonly (readonly RowHole[])[],
  cellOffsets: readonly number[],
): RowReading[] {
  const nearest = (v: number) =>
    cellOffsets.reduce((best, o, i) => {
      return Math.abs(o - v) < Math.abs((cellOffsets[best] ?? 0) - v) ? i : best;
    }, 0);
  return rows.map((row, k) => {
    const found = (holes[k] ?? []).filter((hole) => !hole.partial);
    const lost =
      row.flag === 'NO_PUNCH'
        ? found.length > 0
        : row.value !== null && found.some((hole) => !row.punched[nearest(hole.across)]);
    if (!lost) return row;
    return {
      section: row.section,
      darkness: row.darkness,
      punched: row.punched,
      value: null,
      inverse: false,
      flag: 'LOW_CONF',
      margin: row.margin,
      ...(row.threshold && { threshold: row.threshold }),
    };
  });
}

/** A hole nearer one number than this share of its distance to the next is that number's. */
const CLEAR_WINNER = 0.6;
/** A whole hole's area, as a share of the card's usual hole: smaller is torn, larger is two. */
const WHOLE = { least: 0.7, most: 1.3 };
/** Holes a card needs before its usual hole is known. */
const LEAST_HOLES = 5;

/**
 * Rows the cells' reading wasn't sure of, settled by the hole itself (#445). A hole punched off
 * its number marks that number's cell only in part, but it's still one whole hole, the size of
 * the card's others and plainly nearest one number. Then that is the score. Anything else in the
 * row (a second hole, part of one, a hole between two numbers) leaves it to a person, and so do a
 * row read as several marks, a damaged edge and a half-moon over the edge.
 */
export function settledByHoles(
  rows: readonly RowReading[],
  holes: readonly (readonly RowHole[])[],
  profile: Pick<ReaderProfile, 'values' | 'cellOffsets'>,
): RowReading[] {
  const areas = holes
    .flat()
    .filter((hole) => !hole.partial)
    .map((hole) => hole.area ?? 0)
    .sort((a, b) => a - b);
  const usual = areas[Math.floor(areas.length / 2)] ?? 0;
  if (areas.length < LEAST_HOLES || usual <= 0) return [...rows];
  return rows.map((row, k) => {
    if ((row.flag !== 'LOW_CONF' && row.flag !== 'PROBABLE') || row.edge) return row;
    const found = holes[k] ?? [];
    const hole = found[0];
    if (!hole || found.length !== 1 || hole.partial) return row;
    const size = (hole.area ?? 0) / usual;
    if (size < WHOLE.least || size > WHOLE.most) return row;
    const near = profile.cellOffsets
      .map((offset, cell) => ({ cell, away: Math.abs(offset - hole.across) }))
      .sort((a, b) => a.away - b.away);
    const [first, second] = near;
    if (!first || !second || first.away > CLEAR_WINNER * second.away) return row;
    const value = profile.values[first.cell];
    // A cell the reading has as punched must be this one.
    if (value === undefined || row.punched.some((p, i) => p && i !== first.cell)) return row;
    return {
      section: row.section,
      darkness: row.darkness,
      punched: row.punched.map((_, i) => i === first.cell),
      value,
      inverse: false,
      margin: row.margin,
      ...(row.threshold && { threshold: { ...row.threshold, source: 'hole' as const } }),
    };
  });
}
