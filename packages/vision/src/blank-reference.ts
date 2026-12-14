/**
 * What each cell of a card looks like blank (#104), so a cell is read as change from its blank
 * self instead of plain darkness. The printed digit, ring or box is in the reference, so it
 * never counts as a mark; that makes ink readable, and small pen holes stand out.
 *
 * A reference holds, for each cell, the blank card's brightness at the points the reader
 * measures, on a 0–1 scale: 0 = as dark as the card's reference black, 1 = the card's paper.
 * Being relative to the paper, it suits any paper colour and lighting.
 *
 * Where a reference comes from:
 * - the regional card: drawn from its profile's own geometry ({@link drawnBlankReference}),
 *   the same printing the practice cards and test cards carry. Never a photo of a real card.
 * - other cards: from a blank card the desk shows the camera (the Teach a card wizard, #107)
 *   through {@link blankReferenceFrom}.
 * - none known: plain paper ({@link paperReference}), which measures darkness as before.
 */
import type { ReaderProfile } from './reader.js';

/** A point measured in a cell, in column widths from the cell's centre. */
export interface CellPoint {
  /** Up the card. */
  readonly du: number;
  /** Across the card, to the right. */
  readonly dv: number;
}

export interface BlankReference {
  /** The profile it was made for. */
  readonly profile: string;
  /** Where the reader measures in every cell. */
  readonly points: readonly CellPoint[];
  /**
   * Blank brightness (0 = black, 1 = paper) at each point, cell by cell:
   * index `(row * columns + column) * points.length + point`, row 0 = section 1.
   */
  readonly levels: Float32Array;
  /**
   * Blank brightness at each point of the disc moved towards the section column by
   * {@link besideShift} (#VICFIX), indexed as `levels`; for a cell that isn't looked beside, its own
   * `levels`. Unset: the profile doesn't look beside the column.
   */
  readonly besideLevels?: Float32Array;
  /**
   * For pen-marked cards (#398): a finer grid over each cell's disc, where a thin stroke across
   * the number is looked for, and the band round each cell, where a ring drawn round it lies, with
   * the blank card's brightness at each point, indexed as `levels`. Unset: neither is read.
   */
  readonly pen?: {
    readonly fine: readonly CellPoint[];
    readonly fineLevels: Float32Array;
    /** 1 where a fine point is clear paper on the blank card, with no print near it. */
    readonly fineClear: Uint8Array;
    readonly ring: readonly RingPoint[];
    readonly ringLevels: Float32Array;
    /** 1 where a band point is clear paper on the blank card, with no print near it. */
    readonly ringClear: Uint8Array;
  };
  /** Plain paper, not a blank card: the printed digit isn't in it ({@link paperReference}). */
  readonly plain?: boolean;
}

/** A point in the band round a cell: its place, as a {@link CellPoint}, and which sector it's in. */
export interface RingPoint extends CellPoint {
  /** Which of {@link RING_SECTORS} equal slices of the band, going round from the right. */
  readonly sector: number;
}

/** How many slices the band round a cell is cut into: a ring shows in most, a stray stroke in few. */
export const RING_SECTORS = 12;

/**
 * The band round a cell where a ring drawn round its number lies (#398), in column widths from
 * the cell's centre: from just outside the measured disc to a little short of halfway to the
 * nearest cell, across or up and down, so a ring is never measured in its neighbour's band all
 * round.
 */
export function ringBand(profile: Pick<ReaderProfile, 'cellOffsets' | 'cellRadius' | 'pitch'>): {
  inner: number;
  outer: number;
} {
  const offsets = [...profile.cellOffsets].sort((a, b) => a - b);
  let gap = profile.pitch;
  for (let i = 1; i < offsets.length; i++) {
    gap = Math.min(gap, (offsets[i] ?? 0) - (offsets[i - 1] ?? 0));
  }
  const inner = profile.cellRadius * 1.15;
  return { inner, outer: Math.max(inner + 0.02, gap * 0.45) };
}

/** The points measured in the band round a cell: three circles, four points to each sector. */
export function ringPoints(
  profile: Pick<ReaderProfile, 'cellOffsets' | 'cellRadius' | 'pitch'>,
): RingPoint[] {
  const { inner, outer } = ringBand(profile);
  const steps = RING_SECTORS * 4;
  const points: RingPoint[] = [];
  for (const r of [inner, (inner + outer) / 2, outer]) {
    for (let k = 0; k < steps; k++) {
      const a = ((k + 0.5) / steps) * 2 * Math.PI;
      points.push({ du: r * Math.sin(a), dv: r * Math.cos(a), sector: Math.floor(k / 4) });
    }
  }
  return points;
}

/**
 * The points measured in a cell: a disc of the profile's cell radius, on a 7 × 7 grid, or a finer
 * one with more `steps` either side of the centre.
 */
export function cellPoints(radius: number, steps = 3): CellPoint[] {
  const points: CellPoint[] = [];
  for (let i = -steps; i <= steps; i++) {
    for (let j = -steps; j <= steps; j++) {
      if (i * i + j * j > steps * steps) continue;
      points.push({ du: (i * radius) / steps, dv: (j * radius) / steps });
    }
  }
  return points;
}

/** Steps either side of a cell's centre on the fine grid a thin stroke is looked for on (#398). */
export const FINE_STEPS = 7;

/**
 * How far from any print, in column widths, a point must be to count as clear paper for pen
 * marks (#398): a picture a little off, or more blurred than the blank card's, never shows the
 * edge of a printed number or line as ink.
 */
export const CLEAR_OF_PRINT = 0.06;

/** Blank brightness at or above which a point is paper. */
const PAPER = 0.85;

/** The centre of a cell, in column widths up from the grid's bottom and across from its column. */
export function cellCentre(
  profile: Pick<ReaderProfile, 'rows' | 'cellOffsets'>,
  pitch: number,
  section: number,
  column: number,
): { u: number; v: number } {
  return { u: (profile.rows - section + 0.5) * pitch, v: profile.cellOffsets[column] ?? 0 };
}

/**
 * A reference from any picture of a blank card: `blankAt(u, v)` gives its brightness (0 = black,
 * 1 = paper) at a point in column widths, u up from the grid's bottom, v across.
 */
export function blankReferenceFrom(
  profile: ReaderProfile,
  blankAt: (u: number, v: number) => number,
): BlankReference {
  const points = cellPoints(profile.cellRadius);
  const fine = cellPoints(profile.cellRadius, FINE_STEPS);
  const ring = ringPoints(profile);
  const columns = profile.cellOffsets.length;
  const cells = profile.rows * columns;
  const levels = new Float32Array(cells * points.length);
  const fineLevels = new Float32Array(cells * fine.length);
  const ringLevels = new Float32Array(cells * ring.length);
  const fineClear = new Uint8Array(cells * fine.length);
  const beside = profile.besideColumn ? new Float32Array(cells * points.length) : null;
  const ringClear = new Uint8Array(cells * ring.length);
  const around: CellPoint[] = [{ du: 0, dv: 0 }];
  for (const r of [CLEAR_OF_PRINT / 2, CLEAR_OF_PRINT]) {
    for (let k = 0; k < 8; k++) {
      around.push({ du: r * Math.sin((k * Math.PI) / 4), dv: r * Math.cos((k * Math.PI) / 4) });
    }
  }
  for (let row = 0; row < profile.rows; row++) {
    for (let c = 0; c < columns; c++) {
      const { u, v } = cellCentre(profile, profile.pitch, row + 1, c);
      const cell = row * columns + c;
      const fill = (at: readonly CellPoint[], into: Float32Array, clear?: Uint8Array) =>
        at.forEach((p, k) => {
          into[cell * at.length + k] = Math.min(1, Math.max(0, blankAt(u + p.du, v + p.dv)));
          if (clear) {
            const paper = around.every((q) => blankAt(u + p.du + q.du, v + p.dv + q.dv) >= PAPER);
            clear[cell * at.length + k] = paper ? 1 : 0;
          }
        });
      fill(points, levels);
      if (beside) {
        const shift = besideShift(profile, c);
        points.forEach((p, k) => {
          beside[cell * points.length + k] = Math.min(
            1,
            Math.max(0, blankAt(u + p.du, v + shift + p.dv)),
          );
        });
      }
      fill(fine, fineLevels, fineClear);
      fill(ring, ringLevels, ringClear);
    }
  }
  // Every row prints the same numbers: a blank card's picture with a glare band over some rows
  // shows their print fainter, and a real card's crisp print there would read as part-marked. So
  // on a card that prints evenly (#VICFIX), or is pen-marked (#398), each point takes the darker
  // rows' print.
  if ((profile.penMarks || profile.evenPrint) && profile.rows >= 4) {
    const sets: [number, Float32Array, Uint8Array | null][] = [[points.length, levels, null]];
    if (beside) sets.push([points.length, beside, null]);
    if (profile.penMarks) {
      sets.push([fine.length, fineLevels, fineClear], [ring.length, ringLevels, ringClear]);
    }
    for (const [n, into, clear] of sets) sameDownColumns(into, clear, profile.rows, columns, n);
  }
  return {
    profile: profile.id,
    points,
    levels,
    ...(beside && { besideLevels: beside }),
    pen: { fine, fineLevels, fineClear, ring, ringLevels, ringClear },
  };
}

/**
 * How far across, in column widths, the disc of value cell `column` is moved to look for a hole
 * punched hard against the section column (#VICFIX): towards the column for the cell nearest it on
 * each side, by the profile's `besideColumn`; 0 for every other cell, or a profile that doesn't
 * look there.
 */
export function besideShift(
  profile: Pick<ReaderProfile, 'cellOffsets' | 'besideColumn'>,
  column: number,
): number {
  const shift = profile.besideColumn ?? 0;
  const v = profile.cellOffsets[column];
  if (!(shift > 0) || v === undefined || v === 0) return 0;
  const sameSide = profile.cellOffsets.filter((o) => Math.sign(o) === Math.sign(v));
  const nearest = Math.sign(v) * Math.min(...sameSide.map(Math.abs));
  return v === nearest ? -Math.sign(v) * shift : 0;
}

/**
 * Every row of a card prints the same numbers, but a blank card's picture can show some
 * rows' print fainter than others (worn print, glare): a real card's bold number in such a row
 * would read as ink (#398). So each point takes the print of the darker rows at that point down
 * its column, and counts as clear paper only where it is in most rows.
 */
function sameDownColumns(
  into: Float32Array,
  clear: Uint8Array | null,
  rows: number,
  columns: number,
  n: number,
): void {
  const darker = Math.floor(rows * DARKER_ROWS);
  const clearIn = Math.ceil(rows * CLEAR_IN_ROWS);
  for (let c = 0; c < columns; c++) {
    for (let k = 0; k < n; k++) {
      const at = (row: number) => (row * columns + c) * n + k;
      const level = Array.from({ length: rows }, (_, row) => into[at(row)] ?? 1).sort(
        (a, b) => a - b,
      )[darker];
      let clearRows = 0;
      for (let row = 0; row < rows; row++) clearRows += clear?.[at(row)] ?? 0;
      for (let row = 0; row < rows; row++) {
        into[at(row)] = level ?? 1;
        if (clear) clear[at(row)] = clearRows >= clearIn ? 1 : 0;
      }
    }
  }
}

/** The share of a column's rows darker than the level each point takes ({@link sameDownColumns}). */
const DARKER_ROWS = 0.25;
/** The share of a column's rows a point must be clear paper in to count as clear. */
const CLEAR_IN_ROWS = 0.75;

/** Plain paper everywhere: reading against it measures darkness, as the reader always did. */
export function paperReference(profile: ReaderProfile): BlankReference {
  return { ...blankReferenceFrom(profile, () => 1), plain: true };
}

/** Grey levels of the regional card's printing, as drawn on test and practice cards. */
export const PRINT = { mat: 22, ink: 18, line: 90, ring: 105, glyph: 70, paper: 235 } as const;

/**
 * The regional card's printing around a value cell, as a grey level on paper of `paper`
 * brightness, or null where it's plain paper: a ring round the hole and the printed digit.
 * `dv`, `du` are column widths from the cell's centre.
 */
export function printedCell(dv: number, du: number, rings = true): number | null {
  const r = Math.sqrt(dv * dv + du * du);
  if (rings && Math.abs(r - 0.27) < 0.025) return PRINT.ring;
  if (Math.abs(dv) < 0.035 && Math.abs(du) < 0.12) return PRINT.glyph;
  return null;
}

/**
 * The regional card blank, drawn from its profile's geometry: each cell's ring and digit, the
 * row lines, and the section column. Smoothed over about a pixel, as a camera sees print.
 */
export function drawnBlankReference(
  profile: ReaderProfile,
  {
    rings = true,
    faint = () => 1,
  }: {
    readonly rings?: boolean;
    /** How strongly each row's print shows (1 = as printed), by section: a worn or glared blank. */
    readonly faint?: (section: number) => number;
  } = {},
): BlankReference {
  const span = PRINT.paper - PRINT.ink;
  const grey = (u: number, v: number): number => {
    for (let c = 0; c < profile.cellOffsets.length; c++) {
      const dv = v - (profile.cellOffsets[c] ?? 0);
      const row = Math.round(u / profile.pitch - 0.5);
      const du = u - (row + 0.5) * profile.pitch;
      if (Math.abs(dv) > 0.3 || Math.abs(du) > 0.3) continue;
      const g = printedCell(dv, du, rings);
      if (g !== null) return PRINT.paper - (PRINT.paper - g) * faint(profile.rows - row);
    }
    if (Math.abs(v) <= 0.5) return PRINT.ink;
    const j = Math.round(u / profile.pitch);
    if (Math.abs(u - j * profile.pitch) < 0.025) return PRINT.line;
    return PRINT.paper;
  };
  // Average a small neighbourhood (about a pixel at the smallest readable card).
  const blur = 0.02;
  return blankReferenceFrom(profile, (u, v) => {
    let sum = 0;
    for (const du of [-blur, 0, blur])
      for (const dv of [-blur, 0, blur]) sum += grey(u + du, v + dv);
    return (sum / 9 - PRINT.ink) / span;
  });
}

const references = new WeakMap<ReaderProfile, BlankReference>();

/**
 * The reference a profile reads against when none is given: the regional card is drawn from
 * its geometry; a card tScore hasn't been shown blank reads against plain paper.
 */
export function blankReferenceFor(profile: ReaderProfile): BlankReference {
  let ref = references.get(profile);
  if (!ref) {
    ref = profile.id === 'regional-16' ? drawnBlankReference(profile) : paperReference(profile);
    references.set(profile, ref);
  }
  return ref;
}
