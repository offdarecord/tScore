/**
 * The hole-first reader (#445, ADR 0019): finds every punched hole in a row first, then gives each
 * one to the nearest printed number.
 *
 * The cells' reading asks of each number, "has it changed from the blank card?", so it needs a good
 * picture of the blank card, and settings that suit the size of the holes and how close the numbers
 * are. A hole is simpler: it shows the mat, it's round, and every hole on a card is the same size.
 * So this reads a card it has no settings for. The cells' reading stays as the check: the two must
 * never disagree on a score.
 *
 * Off unless `ReaderProfile.holesFirst` is set. Punched cards only: a pen mark doesn't show the mat.
 */
import type { ReaderProfile, RowReading } from './reader.js';
import { decodeRow, EDGE_DAMAGED, sumRow } from './row-decision.js';

/** Something dark in a row: where it is across the card, and its size, in column widths. */
export interface Patch {
  /** Its middle. */
  readonly across: number;
  readonly left: number;
  readonly right: number;
  /** In square column widths. */
  readonly area: number;
}

/** What is dark in one row of the card. */
export interface RowPatches {
  readonly patches: readonly Patch[];
  /** The mat showing from the card's edges inwards, the row's whole height: how far it reaches. */
  readonly open: { readonly left: number; readonly right: number };
}

export interface CardHoles {
  readonly rows: readonly RowPatches[];
  /** The area of this card's usual hole: one punch makes them all. */
  readonly usual: number;
}

/** Samples in a column width, each way. */
const FINE = 12;
/**
 * A hole shows the mat: darker than this share of the way from the mat beside the row to the row's
 * paper. Any share from 0.25 to 0.45 reads the checked cards alike, so it isn't a fine setting.
 */
const MAT_SHARE = 0.3;
/** The row's paper is lighter than this share of the row: holes and print are the rest. */
const PAPER_SHARE = 0.85;
/** How far past the outermost numbers is searched, and how far inside the card's edge it stops. */
const PAST_NUMBERS = 0.45;
const INSIDE_EDGE = 0.1;
/** The printed row lines are dark: this much of the row beside each isn't searched. */
const LINE_GAP = 0.07;
/** The section column's half width, and a little more: it's dark itself. */
const COLUMN = 0.55;
/** How far outside the card the mat beside a row is measured. */
const MAT_BESIDE = 0.4;
/** Lighter than this share of the way to the paper, what's beside the row isn't the mat. */
const MAT_MOST = 0.45;
/** Dark over this share of the row's height, in from the row's end, is the mat and not a hole. */
const MAT_TALL = 0.9;
/** The mat must be this much darker than the paper for a hole to be told from print. */
const LEAST_CONTRAST = 60;
/** Smaller than this, in square column widths, is print or a speck. */
const SPECK = 0.02;

/** Holes a card needs before its usual hole is known from them. */
const LEAST_HOLES = 4;
/** With fewer, a real punch is about this much larger than the profile's hole. */
const REAL_PUNCH = 1.6;

/** Shares of the usual hole: less than `speck` is nothing, less than `whole` is part of a hole. */
const SIZE = { speck: 0.25, whole: 0.55 };
/** Away from any hole, anything of this share of one is a mark to be looked at. */
const STRAY = 0.1;
/** How far a patch's size may be from a whole number of holes. */
const ODD_SIZE = 0.49;
/** A hole nearer one number than this share of its distance to the next is that number's. */
const CLEAR_WINNER = 0.6;
/** A sliver beside the section column narrower than this is the column's own edge. */
const COLUMN_EDGE = 0.12;
/** How near the column a patch's edge is when it touches it. */
const AT_COLUMN = 0.07;
/** A number changed from the blank card by more than this share of the mark is part-marked. */
const PART_MARKED = 0.5;
/** How far up a number's unmarked rows, lightest first, its usual change is taken. */
const UNMARKED_UPPER = 0.75;
/** A hole that broke through the card's edge: its number's cell is at least this dark. */
const BROKE_THROUGH = 0.6;

function middle(xs: readonly number[]): number {
  return [...xs].sort((a, b) => a - b)[xs.length >> 1] ?? 0;
}

/**
 * Everything dark in each row, index 0 = section 1, or null when holes can't be told from print
 * on this card. `at(u, v)` is the picture's brightness at a point on the card (u up from the
 * grid's bottom, v across from the column's centre line, in column widths).
 */
export function findHoles(
  at: (u: number, v: number) => number,
  profile: Pick<ReaderProfile, 'rows' | 'cellOffsets' | 'sides' | 'penMarks'>,
  pitch: number,
  levels: { readonly paper: number; readonly mat: number },
  radius: number,
): CardHoles | null {
  const { rows, cellOffsets, sides } = profile;
  if (profile.penMarks || levels.paper - levels.mat < LEAST_CONTRAST) return null;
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
  const edges = { left: sides ? -sides.left : from, right: sides ? sides.right : to };
  const mats = {
    left: matBeside(at, rows, pitch, edges.left - MAT_BESIDE),
    right: matBeside(at, rows, pitch, edges.right + MAT_BESIDE),
  };
  const most = levels.mat + MAT_MOST * (levels.paper - levels.mat);
  const picture = new Float32Array(w * h);
  const dark = new Uint8Array(w * h);
  const found: RowPatches[] = [];
  for (let k = 0; k < rows; k++) {
    const low = (rows - 1 - k) * pitch + LINE_GAP;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        picture[y * w + x] = at(low + (y + 0.5) / FINE, from + (x + 0.5) / FINE);
      }
    }
    const paper = Float32Array.from(picture).sort()[Math.floor(w * h * PAPER_SHARE)] ?? 0;
    // The mat each side of this row: light falls across the desk unevenly. A label, a finger or
    // another card beside the row isn't the mat, so then the other side's, or the card's, is.
    const beside = [mats.left[k] ?? most, mats.right[k] ?? most];
    const real = beside.filter((m) => m < most);
    const left = (beside[0] ?? most) < most ? beside[0] : real[0];
    const right = (beside[1] ?? most) < most ? beside[1] : real[0];
    const cuts = Array.from({ length: w }, (_, x) => {
      const v = from + (x + 0.5) / FINE;
      if (Math.abs(v) < COLUMN) return -Infinity;
      const share = (v - edges.left) / (edges.right - edges.left);
      const here = (left ?? levels.mat) + share * ((right ?? levels.mat) - (left ?? levels.mat));
      const mat = Math.max(levels.mat, here);
      return mat + MAT_SHARE * (paper - mat);
    });
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        dark[y * w + x] = softened(picture, w, h, x, y) < (cuts[x] ?? 0) ? 1 : 0;
      }
    }
    const open = matAtEnds(dark, w, h);
    found.push({
      patches: patchesOf(dark, w)
        .map((p) => ({
          across: from + (p.middle + 0.5) / FINE,
          left: from + p.first / FINE,
          right: from + (p.last + 1) / FINE,
          area: p.area / FINE ** 2,
        }))
        .filter((p) => p.area >= SPECK),
      open: {
        left: open.first > 0 ? from + open.first / FINE : -Infinity,
        right: open.last < w ? from + open.last / FINE : Infinity,
      },
    });
  }
  const want = Math.PI * radius ** 2;
  const areas = found
    .flatMap((row) => row.patches.map((p) => p.area))
    .filter((a) => a > 0.7 * want);
  return {
    rows: found,
    usual: areas.length >= LEAST_HOLES ? middle(areas) : want * REAL_PUNCH,
  };
}

/** The mat's level beside each row at `v`, each the middle of its five nearest rows. */
function matBeside(
  at: (u: number, v: number) => number,
  rows: number,
  pitch: number,
  v: number,
): number[] {
  const each = Array.from({ length: rows }, (_, k) => {
    const u = (rows - 1 - k + 0.5) * pitch;
    return (at(u - 0.2, v) + at(u, v) + at(u + 0.2, v)) / 3;
  });
  return each.map((_, k) => middle(each.slice(Math.max(0, k - 2), k + 3)));
}

/** The picture's level at a sample, averaged with the ones round it: thin print fades. */
function softened(picture: Float32Array, w: number, h: number, x: number, y: number): number {
  let sum = 0;
  let n = 0;
  for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) {
    for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) {
      sum += picture[j * w + i] ?? 0;
      n++;
    }
  }
  return sum / n;
}

/**
 * Clears the mat from the ends of a row's picture: the outermost columns that are dark nearly all
 * the way down the row. Returns the first and last columns of the card that are left.
 */
export function matAtEnds(dark: Uint8Array, w: number, h: number): { first: number; last: number } {
  const clear = (x: number) => {
    let n = 0;
    for (let y = 0; y < h; y++) n += dark[y * w + x] ?? 0;
    if (n < MAT_TALL * h) return false;
    for (let y = 0; y < h; y++) dark[y * w + x] = 0;
    return true;
  };
  let first = 0;
  while (first < w && clear(first)) first++;
  let last = w;
  while (last > first && clear(last - 1)) last--;
  return { first, last };
}

/** The joined-up dark patches of a picture `w` wide, in samples. Clears the picture. */
export function patchesOf(
  dark: Uint8Array,
  w: number,
): { area: number; middle: number; first: number; last: number }[] {
  const patches: { area: number; middle: number; first: number; last: number }[] = [];
  for (let start = 0; start < dark.length; start++) {
    if (!dark[start]) continue;
    dark[start] = 0;
    const open = [start];
    let area = 0;
    let sum = 0;
    let first = w;
    let last = 0;
    for (let i = open.pop(); i !== undefined; i = open.pop()) {
      const x = i % w;
      area++;
      sum += x;
      first = Math.min(first, x);
      last = Math.max(last, x);
      for (const next of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (!dark[next]) continue;
        dark[next] = 0;
        open.push(next);
      }
    }
    patches.push({ area, middle: sum / area, first, last });
  }
  return patches;
}

/** The number a hole is plainly at, or null when it's between two. */
function numberAt(across: number, offsets: readonly number[]): number | null {
  const [first, second] = offsets
    .map((offset, cell) => ({ cell, away: Math.abs(offset - across) }))
    .sort((a, b) => a.away - b.away);
  if (!first) return null;
  return second && first.away > CLEAR_WINNER * second.away ? null : first.cell;
}

/**
 * The numbers punched in a row, going by its holes alone, or null when they don't make sense: part
 * of a hole, a hole between two numbers, or one of an odd size.
 */
export function punchedNumbers(
  row: RowPatches,
  usual: number,
  offsets: readonly number[],
  darkness: readonly number[],
): readonly boolean[] | null {
  const radius = Math.sqrt(usual / Math.PI);
  // A hole that broke through the card's edge joins the mat outside: its number is gone.
  const punched = offsets.map(
    (offset, cell) =>
      (darkness[cell] ?? 0) >= BROKE_THROUGH &&
      (offset < 0 ? row.open.left >= offset - radius / 2 : row.open.right <= offset + radius / 2),
  );
  for (const p of row.patches) {
    // What's left of a hole that broke through.
    const rest = offsets.some(
      (offset, cell) =>
        punched[cell] &&
        Math.abs(p.across - offset) < 2 * radius &&
        (offset < 0
          ? p.left <= row.open.left + INSIDE_EDGE
          : p.right >= row.open.right - INSIDE_EDGE),
    );
    if (rest) continue;
    const width = p.right - p.left;
    const beside = Math.min(Math.abs(p.left), Math.abs(p.right)) < COLUMN + AT_COLUMN;
    if (beside && width < COLUMN_EDGE) continue;
    const size = p.area / usual;
    if (size < SIZE.speck) continue;
    const holes = Math.max(1, Math.round(size));
    if (size < SIZE.whole || Math.abs(size - holes) > ODD_SIZE * holes) return null;
    for (let i = 0; i < holes; i++) {
      // Holes run together: one at each end, and any others evenly between.
      const across =
        holes === 1 ? p.across : p.left + radius + (i * (width - 2 * radius)) / (holes - 1);
      const cell = numberAt(across, offsets);
      if (cell === null) return null;
      punched[cell] = true;
    }
  }
  return punched;
}

/**
 * Whether another number is marked, or part-marked by anything but the edge of a hole beside it: a
 * torn hole may not show the mat. `usually` is how much each number has changed on this card's
 * other rows, so a poor picture of the blank card isn't taken for marks.
 */
function marksElsewhere(
  darkness: readonly number[],
  punched: readonly boolean[],
  patches: readonly Patch[],
  usual: number,
  usually: readonly number[],
  profile: Pick<ReaderProfile, 'cellOffsets' | 'cellRadius' | 'markThreshold'>,
): boolean {
  const { cellRadius, markThreshold } = profile;
  return profile.cellOffsets.some((offset, i) => {
    const d = darkness[i] ?? 0;
    const print = Math.min(usually[i] ?? 0, PART_MARKED * markThreshold);
    if (punched[i] || d - print <= PART_MARKED * markThreshold) return false;
    const reached = patches.some(
      (p) =>
        p.area >= SIZE.whole * usual &&
        p.left < offset + cellRadius &&
        p.right > offset - cellRadius,
    );
    return d >= markThreshold || !reached;
  });
}

/**
 * Whether a patch is dark, isn't a hole, and isn't beside one: a second hole that's mostly closed.
 * Beside a hole, it's a hanging chad or the hole's own ragged edge.
 */
function isStray(
  p: Patch,
  punched: readonly boolean[],
  usual: number,
  offsets: readonly number[],
): boolean {
  const size = p.area / usual;
  if (size < STRAY || size >= SIZE.whole) return false;
  // A narrow strip is the mat along a card lying a little crooked.
  if (p.right - p.left < COLUMN_EDGE) return false;
  if (Math.min(Math.abs(p.left), Math.abs(p.right)) < COLUMN + AT_COLUMN) return false;
  const reach = 2 * Math.sqrt(usual / Math.PI);
  return !offsets.some((offset, i) => punched[i] && Math.abs(p.across - offset) < reach);
}

/**
 * Each row's score from its holes, with the cells' reading of the same row as the check.
 *
 * - The holes make a score: that is the row's, unless the cells read another one clearly, or
 *   weren't sure and have another number marked, or there's part of a second hole. Then a person
 *   reads it.
 * - The holes don't make sense, but the cells read the row clearly: the cells' score stands.
 * - Neither: a person reads it. "No mark" only when both see nothing at all.
 *
 * A half-moon over the card's edge, and damage there, are left as they were read.
 */
export function readByHoles(
  rows: readonly RowReading[],
  holes: CardHoles,
  profile: Pick<
    ReaderProfile,
    'values' | 'cellOffsets' | 'cellRadius' | 'markThreshold' | 'inverseCorrections' | 'sumMarks'
  >,
): RowReading[] {
  // Each number's change on the rows where it isn't marked: the upper of them, as a glare band on
  // the blank card's picture covers only some rows, and a torn hole is rarer than that.
  const usually = profile.cellOffsets.map((_, i) => {
    const unmarked = rows
      .map((row) => row.darkness[i] ?? 0)
      .filter((d) => d < profile.markThreshold)
      .sort((a, b) => a - b);
    return unmarked[Math.floor((unmarked.length - 1) * UNMARKED_UPPER)] ?? 0;
  });
  return rows.map((row, k) => {
    const found = holes.rows[k];
    if (!found || row.edge || row.flag === EDGE_DAMAGED) return row;
    const { section, darkness, margin, threshold } = row;
    const unclear = (flag: NonNullable<RowReading['flag']>): RowReading => ({
      section,
      darkness,
      punched: row.punched,
      value: null,
      inverse: false,
      flag,
      margin,
      ...(threshold && { threshold }),
    });
    // Anything dark at all, such as a half-torn hole or one mostly under the section column, and
    // it isn't a missed section.
    const asRead = row.flag === 'NO_PUNCH' && found.patches.length > 0 ? unclear('LOW_CONF') : row;
    const punched = punchedNumbers(found, holes.usual, profile.cellOffsets, darkness);
    if (!punched) return asRead;
    const decision = profile.sumMarks
      ? sumRow(profile.values, punched)
      : decodeRow(profile.values, punched, { inverse: profile.inverseCorrections });
    if (decision.kind === 'flag') {
      if (decision.flag !== 'NO_PUNCH') return unclear(decision.flag);
      // No hole seen: the cells may still have read a torn one, or have a probable score.
      return asRead;
    }
    // Read clearly by both: they must agree. The cells unsure: nothing else may be marked.
    const stray = found.patches.some((p) => isStray(p, punched, holes.usual, profile.cellOffsets));
    const disputed = row.flag
      ? marksElsewhere(darkness, punched, found.patches, holes.usual, usually, profile)
      : row.value !== decision.value;
    if (disputed || stray) {
      return unclear('LOW_CONF');
    }
    return {
      section,
      darkness,
      punched,
      value: decision.value,
      inverse: decision.inverse,
      margin,
      ...(threshold && {
        threshold: row.flag ? { ...threshold, source: 'hole' as const } : threshold,
      }),
    };
  });
}
