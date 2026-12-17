/**
 * Pen marks read against the card itself (#398): every row of a card prints the same numbers, so
 * each number is compared with the same number on the card's other rows, under the same light and
 * the same camera. What only one row has is ink. A thin stroke through a number, or a scribble
 * beside it, stands out this way where it's lost against a picture of another, blank card.
 *
 * How much of a cell's area is new ink decides the row. Little ink, or ink in two cells, goes to a
 * person, and a row is only called unmarked when it's truly quiet.
 *
 * A wide ring misses its own number's cell and shows in the next one's. So a line most of the way
 * round another number, or ink on one side of the marked number only, also goes to a person.
 *
 * A camera's grain leaves a little false ink at every printed number, which is enough to doubt a
 * row. Where one number still stands well clear of the rest, its score is suggested: shown for a
 * person to confirm, never read outright.
 */
import { decodeRow, PROBABLE } from './row-decision.js';
import type { BlankReference } from './blank-reference.js';
import type { ReaderProfile, RowReading } from './reader.js';

/** Samples in a column width, each way. */
const FINE = 24;
/** A cell reaches this far from its number's middle, in column widths, each way. */
const REACH = 0.27;
/** The printed number is looked for up to this many samples from its place. */
const SHIFT = 2;
/** The card's own print at a point: this far up its rows' levels, dark to light. */
const PRINT_RANK = 0.7;
/** Ink is darker than the card's own print there by this share of paper to black. */
const INK = 0.12;
/** In a noisy or dim picture, by this many times its grain instead. */
const GRAINS = 5;
/** New ink over this share of a cell is a mark. */
const MARK = 0.05;
/** A row whose every cell has less than this isn't marked. Between the two: a person looks. */
const QUIET = 0.015;
/** Beside a mark, a cell with this share of its ink could be a mark too. */
const RIVAL = 0.3;
/** A mark with less ink than this is weak: it's only believed in a row with no other ink. */
const WEAK = 0.07;
/**
 * A column inked on most of its rows: over this share of its print is ink the blank card hasn't,
 * and it's this much darker against the blank than the card's other columns are. Both, as either
 * alone also sees a number printed a little differently, or a darker picture.
 */
const INKED_AREA = 0.08;
const INKED_DARKER = 0.1;
/** This many rows with two marks or more, or with wide rings, and a person reads the whole card. */
const DOUBLED = 3;
/** Beside the one number the cells plainly read as marked, the others have less ink than this. */
const CLEAN = 0.008;
/** A blank card's print is looked for this far round a point, in column widths. */
const NEAR = 0.06;
/** `darkness` is kept on the cells' usual scale, where the ink profiles' mark is 0.35. */
const SCALE = 7;

/** Ink or print in a row's picture, as a share of paper to black: what a ring is made of. */
const RING_DARK = 0.25;
/** A line this far round a number could be a ring drawn round it. */
const RINGED = 0.6;
/** Beside a weak mark, this much of the way round another number is enough to doubt it. */
const HALF_RINGED = 0.35;
/** The directions a ring is looked for in, from a number's middle. */
const RAYS = 48;
/** Fewer ways than this clear of print can't show a ring. */
const FREE = 8;
/** A line met the same way in this share of the rows is printed: the number's own edge, say. */
const PRINTED_IN = 0.7;
/** Print over more of the way round a number than this is a ring. */
const PRINTED_ROUND = 0.6;
/** Ink over this share of a cell beside the marked one could be a second mark. */
const LINE = 0.03;

/** A suggested score's cell has at least this much ink, twice what makes a mark. */
const STANDS_OUT = 0.1;
/** And every other cell in its row has less than this share of it. */
const FAR_BEHIND = 0.5;

type PointAt = (u: number, v: number) => number;

interface Cell {
  /** 0 = black, 1 = this cell's own paper. */
  readonly levels: Float32Array;
  du: number;
  dv: number;
}

const HALF = Math.round(REACH * FINE);
const SIDE = 2 * HALF + 1;
const WIDE = SIDE + 2 * SHIFT;

/** A cell's place in its picture, moved by its shift. */
const place = (y: number, x: number, cell: Cell) =>
  (y + SHIFT + cell.du) * WIDE + x + SHIFT + cell.dv;

function cellAt(at: PointAt, u: number, v: number, black: number): Cell {
  const levels = new Float32Array(WIDE * WIDE);
  for (let y = 0; y < WIDE; y++) {
    for (let x = 0; x < WIDE; x++) {
      levels[y * WIDE + x] = at(u + (y - HALF - SHIFT) / FINE, v + (x - HALF - SHIFT) / FINE);
    }
  }
  const sorted = Float32Array.from(levels).sort();
  const paper = sorted[Math.floor(sorted.length * 0.8)] ?? 255;
  for (let i = 0; i < levels.length; i++) {
    levels[i] = Math.min(1, ((levels[i] ?? 0) - black) / Math.max(1, paper - black));
  }
  return { levels, du: 0, dv: 0 };
}

/** What a column's rows all print: at each point, a level most of them are at least as dark as. */
function printOf(cells: readonly Cell[]): Float32Array {
  const print = new Float32Array(SIDE * SIDE);
  const seen = new Float32Array(cells.length);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      cells.forEach((c, k) => (seen[k] = c.levels[place(y, x, c)] ?? 1));
      seen.sort();
      print[y * SIDE + x] = seen[Math.floor((seen.length - 1) * PRINT_RANK)] ?? 1;
    }
  }
  return print;
}

/** Moves each cell to where its printed number fits the column's best. */
function align(cells: readonly Cell[], print: Float32Array) {
  for (const cell of cells) {
    let best = { du: 0, dv: 0 };
    let least = Infinity;
    for (let du = -SHIFT; du <= SHIFT; du++) {
      for (let dv = -SHIFT; dv <= SHIFT; dv++) {
        const moved = { levels: cell.levels, du, dv };
        // No shift, when it fits as well.
        let miss = (Math.abs(du) + Math.abs(dv)) * 1e-3;
        for (let y = 0; y < SIDE; y++) {
          for (let x = 0; x < SIDE; x++) {
            const seen = cell.levels[place(y, x, moved)] ?? 1;
            miss += Math.abs((print[y * SIDE + x] ?? 1) - seen);
          }
        }
        if (miss < least) {
          least = miss;
          best = { du, dv };
        }
      }
    }
    cell.du = best.du;
    cell.dv = best.dv;
  }
}

/** Each point's darkest print within one sample, so a number's edge never reads as ink. */
function widened(print: Float32Array): Float32Array {
  const out = new Float32Array(print.length);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      let dark = print[y * SIDE + x] ?? 1;
      if (y > 0) dark = Math.min(dark, print[(y - 1) * SIDE + x] ?? 1);
      if (y < SIDE - 1) dark = Math.min(dark, print[(y + 1) * SIDE + x] ?? 1);
      if (x > 0) dark = Math.min(dark, print[y * SIDE + x - 1] ?? 1);
      if (x < SIDE - 1) dark = Math.min(dark, print[y * SIDE + x + 1] ?? 1);
      out[y * SIDE + x] = dark;
    }
  }
  return out;
}

/** A column's grain: how far its cells' points usually lie from its print (a standard deviation). */
function grainOf(cells: readonly Cell[], print: Float32Array): number {
  const off: number[] = [];
  for (const cell of cells) {
    for (let y = 0; y < SIDE; y += 2) {
      for (let x = 0; x < SIDE; x += 2) {
        off.push(Math.abs((print[y * SIDE + x] ?? 1) - (cell.levels[place(y, x, cell)] ?? 1)));
      }
    }
  }
  off.sort((a, b) => a - b);
  return (off[Math.floor(off.length / 2)] ?? 0) * 1.48;
}

/** Where a cell has ink the column's print doesn't have. */
function inkOf(cell: Cell, print: Float32Array, least: number): Uint8Array {
  const ink = new Uint8Array(SIDE * SIDE);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      const i = y * SIDE + x;
      if ((print[i] ?? 1) - (cell.levels[place(y, x, cell)] ?? 1) > least) ink[i] = 1;
    }
  }
  return ink;
}

/** The share of a cell that's ink. */
const shareOf = (ink: Uint8Array) => ink.reduce((n, x) => n + x, 0) / ink.length;

/**
 * Looks out from each number of a row, every way, for a line close round it: true where one is
 * met, false where none is, null where a printed row line comes first, so it can't be told.
 */
function lookRound(
  at: PointAt,
  u: number,
  offsets: readonly number[],
  pitch: number,
  black: number,
): (boolean | null)[][] {
  const tall = 2 * Math.round(0.8 * pitch * FINE) + 1;
  const mid = (tall - 1) / 2;
  const v0 = Math.min(...offsets) - 0.6;
  const wide = Math.round((Math.max(...offsets) - v0 + 0.6) * FINE) + 1;
  const levels = new Float32Array(tall * wide);
  for (let y = 0; y < tall; y++) {
    for (let x = 0; x < wide; x++) {
      levels[y * wide + x] = at(u + (y - mid) / FINE, v0 + x / FINE);
    }
  }
  const paper = Float32Array.from(levels).sort()[Math.floor(levels.length * 0.75)] ?? 255;
  const dark = (i: number) =>
    (paper - (levels[i] ?? paper)) / Math.max(1, paper - black) > RING_DARK;
  const onLine = (y: number) => Math.abs(Math.abs(y - mid) / FINE - pitch / 2) < NEAR;
  return offsets.map((v) =>
    Array.from({ length: RAYS }, (_, k) => {
      const a = (2 * Math.PI * k) / RAYS;
      let crossed = false;
      for (let r = 0.2 * FINE; r <= 0.48 * FINE; r += 0.5) {
        const y = Math.round(mid + r * Math.sin(a));
        const x = Math.round((v - v0) * FINE + r * Math.cos(a));
        if (y < 0 || y >= tall) break;
        if (onLine(y)) crossed = true;
        else if (dark(y * wide + x)) return true;
      }
      return crossed ? null : false;
    }),
  );
}

/**
 * The ways from each number where most rows meet a line: its own edge, the section column, or a
 * ring that's printed. One number's alone being nearly all round is a ring drawn in most of the
 * rows instead, and then none of its ways count as print.
 */
function printedWays(looks: readonly (readonly (readonly (boolean | null)[])[])[]): boolean[][] {
  const columns = looks[0]?.length ?? 0;
  const ways = Array.from({ length: columns }, (_, c) =>
    Array.from(
      { length: RAYS },
      (_, way) => looks.filter((row) => row[c]?.[way]).length >= PRINTED_IN * looks.length,
    ),
  );
  const round = ways.map((printed, c) => {
    const told = (looks[0]?.[c] ?? []).filter((w) => w !== null).length;
    return printed.filter(Boolean).length > PRINTED_ROUND * told;
  });
  const drawn = round.filter(Boolean).length === 1;
  return ways.map((printed, c) => (drawn && round[c] ? printed.map(() => false) : printed));
}

/** Whether there could be a ring drawn round a number. */
function couldBeRinged(
  ways: readonly (boolean | null)[],
  printed: readonly boolean[],
  share: number,
): boolean {
  const asked = ways.filter((w, k) => w !== null && !printed[k]);
  return asked.length >= FREE && asked.filter(Boolean).length > share * asked.length;
}

/** The share of a cell that's ink on the far side of its number's middle, or within `NEAR`. */
function inkBeyond(ink: Uint8Array, of: (y: number, x: number) => number): number {
  let n = 0;
  ink.forEach((x, i) => {
    if (x && of(Math.floor(i / SIDE) - HALF, (i % SIDE) - HALF) > -NEAR * FINE) n++;
  });
  return n / ink.length;
}

/** Ink on one side of a number only is the edge of something drawn round another number. */
const oneSided = (ink: Uint8Array): boolean =>
  [
    (_: number, x: number) => x,
    (_: number, x: number) => -x,
    (y: number) => y,
    (y: number) => -y,
  ].some((of) => inkBeyond(ink, of) < CLEAN);

/**
 * The share of a column's number where its own print is darker than the blank card's: ink on most
 * of its rows, which then passes for print. Each point is held against the blank's darkest within
 * a little of it, so a number printed or placed a little differently isn't taken for ink.
 */
function inkInPrint(
  print: Float32Array,
  reference: BlankReference,
  column: number,
  columns: number,
  least: number,
): { area: number; darker: number } {
  const { points, levels } = reference;
  const rows = levels.length / points.length / columns;
  const blank = points.map((_, i) => {
    let sum = 0;
    for (let k = 0; k < rows; k++) sum += levels[(k * columns + column) * points.length + i] ?? 1;
    return sum / rows;
  });
  let ink = 0;
  let darker = 0;
  points.forEach((p, i) => {
    const near = points.flatMap((q, n) =>
      Math.hypot(q.du - p.du, q.dv - p.dv) <= NEAR ? [blank[n] ?? 1] : [],
    );
    const here =
      print[(Math.round(p.du * FINE) + HALF) * SIDE + Math.round(p.dv * FINE) + HALF] ?? 1;
    if (Math.min(...near) - here > least) ink++;
    darker += (blank[i] ?? 1) - here;
  });
  return { area: ink / points.length, darker: darker / points.length };
}

/**
 * The number that stands well clear of the rest of its row, or -1. Ink in most of a column's rows
 * passes for its print, so there the comparison with the blank card names it instead, as long as
 * no other number has a mark's worth of ink.
 */
function standsOut(cells: readonly number[], hidden: readonly boolean[], clear: number): number {
  const most = Math.max(...cells);
  const mark = cells.indexOf(most);
  const behind = cells.every((x, i) => i === mark || x < FAR_BEHIND * most);
  if (most >= STANDS_OUT && behind) return clear === -1 || clear === mark ? mark : -1;
  return hidden[clear] && cells.every((x, i) => i === clear || x < STANDS_OUT) ? clear : -1;
}

/** Every row's reading of a pen-marked card, index 0 = section 1. `at` as for the cells. */
export function inkRows(
  at: PointAt,
  profile: ReaderProfile,
  reference: BlankReference,
  pitch: number,
  black: number,
  plain: readonly RowReading[],
): RowReading[] {
  const { rows, cellOffsets, values } = profile;
  const ink = Array.from({ length: rows }, (): number[] => []);
  const maps = ink.map((): Uint8Array[] => []);
  const prints: { area: number; darker: number }[] = [];
  cellOffsets.forEach((v, column) => {
    const cells = ink.map((_, k) => cellAt(at, (rows - k - 0.5) * pitch, v, black));
    let print = printOf(cells);
    for (let again = 0; again < 2; again++) {
      align(cells, print);
      print = printOf(cells);
    }
    const wide = widened(print);
    const least = Math.max(INK, GRAINS * grainOf(cells, print));
    prints.push(inkInPrint(print, reference, column, cellOffsets.length, least));
    cells.forEach((cell, k) => {
      const map = inkOf(cell, wide, least);
      maps[k]?.push(map);
      ink[k]?.push(shareOf(map));
    });
  });
  const usual = prints.map((p) => p.darker).sort((a, b) => a - b)[1] ?? 0;
  const hidden = prints.map((p) => p.area > INKED_AREA && p.darker - usual > INKED_DARKER);
  const looks = ink.map((_, k) =>
    lookRound(at, (rows - k - 0.5) * pitch, cellOffsets, pitch, black),
  );
  const printed = printedWays(looks);
  let wideRings = 0;
  /** Whether a row's mark could be the edge of a ring round another number, or in the next row. */
  const couldBeAnothers = (k: number, mark: number, share: number) =>
    looks[k]?.some((w, i) => i !== mark && couldBeRinged(w, printed[i] ?? [], share)) === true;
  const read = ink.map((cells, k): RowReading => {
    const drawn = maps[k] ?? [];
    const marked = cells.map((x) => x >= MARK);
    const marks = cells.filter((x) => x >= MARK);
    const most = Math.max(...cells);
    const rest = Math.max(0, ...cells.filter((x) => x < MARK));
    const base = {
      section: k + 1,
      darkness: cells.map((x) => Math.min(1, x * SCALE)),
      punched: marked,
      margin: marks.length
        ? Math.max(0, 1 - rest / Math.min(...marks))
        : Math.max(0, 1 - most / MARK),
      threshold: { source: 'fixed' as const, value: MARK * SCALE },
    };
    const other = plain[k];
    const clear = other && !other.flag && other.value !== null ? other : null;
    const person = (flag: NonNullable<RowReading['flag']>): RowReading => {
      const unread = { ...base, value: null, inverse: false, flag };
      if (clear?.inverse || other?.flag === 'MULTI_PUNCH') return unread;
      const mark = standsOut(cells, hidden, clear ? values.indexOf(clear.value as number) : -1);
      if (mark === -1 || couldBeAnothers(k, mark, HALF_RINGED)) return unread;
      // Where its ink passes for print, what's left of the mark can't show which side it's on.
      if (!hidden[mark] && oneSided(drawn[mark] ?? new Uint8Array(1))) return unread;
      return { ...unread, value: values[mark] ?? null, flag: PROBABLE };
    };
    if (marks.length === 0) {
      const at = clear && !clear.inverse ? values.indexOf(clear.value as number) : -1;
      if (clear && at >= 0 && cells.every((x, i) => i === at || (x < CLEAN && !hidden[i])))
        return { ...base, value: clear.value, inverse: false };
      const quiet = most < QUIET && !hidden.includes(true) && other?.flag === 'NO_PUNCH';
      return person(quiet ? 'NO_PUNCH' : 'LOW_CONF');
    }
    const least = Math.min(...marks);
    if (rest >= RIVAL * least || (least < WEAK && rest >= CLEAN)) return person('LOW_CONF');
    // A column inked on most of its rows can't show which of them aren't.
    if (hidden.some((h, i) => h && !marked[i])) return person('LOW_CONF');
    // A gate card's pen marks (ADR 0018): one mark is that gate; more go to a person, since a
    // stroke and a ring round its neighbour can't be told apart well enough to add them up.
    const d = decodeRow(values, marked, {
      inverse: profile.inverseCorrections && !profile.sumMarks,
    });
    if (d.kind === 'flag') return person(d.flag);
    if (clear && clear.value !== d.value) return person('LOW_CONF');
    if (!d.inverse) {
      const mark = values.indexOf(d.value);
      if (cells.some((x, i) => i !== mark && x >= LINE)) return person('LOW_CONF');
      // The mark could be the edge of a ring round another number, or in the row above or below.
      const share = (cells[mark] ?? 0) < WEAK ? HALF_RINGED : RINGED;
      if (couldBeAnothers(k, mark, share) || oneSided(drawn[mark] ?? new Uint8Array(1))) {
        wideRings++;
        return person('LOW_CONF');
      }
    }
    return { ...base, value: d.value, inverse: d.inverse };
  });
  // Two marks in row after row: their ink is taken for print, so no row of the card is sure. Nor is
  // one on a card of rings as wide as the gap between two numbers: only their edges are in a cell.
  const doubled = read.filter((row) => row.flag === 'MULTI_PUNCH').length;
  if (doubled < DOUBLED && wideRings < DOUBLED) return read;
  return read.map((row) =>
    row.flag && row.flag !== PROBABLE
      ? row
      : { ...row, value: null, inverse: false, flag: 'LOW_CONF' },
  );
}
