/**
 * Synthetic regional cards for tests and practice: the card drawn on a black mat at any
 * position, angle, size and lighting, with chosen punches (including inverse corrections and
 * torn holes). Geometry matches the reference photo, in column widths (see REGIONAL_16).
 *
 * Invented data only: no real card or rider is ever drawn.
 */
import { cardProfile, type CardProfile } from '@tscore/core';
import { PRINT, printedCell } from './blank-reference.js';
import type { RgbaImage } from './image.js';
import { REGIONAL_16, type ReaderProfile } from './reader.js';

/** How the scores are marked: punched, poked with a pen, or inked over the digit (#104). */
export type SyntheticMarking = 'punch' | 'pen-hole' | 'ink';

/**
 * The Canberra card's five stocks (#398), as shares of light reflected (red, green, blue). Drawn
 * from the description; real cards will set them right.
 */
export const CARD_STOCKS = {
  white: [1, 1, 1],
  green: [0.6, 0.86, 0.62],
  blue: [0.58, 0.74, 0.97],
  red: [0.97, 0.52, 0.52],
  yellow: [1, 0.94, 0.5],
} as const satisfies Record<string, readonly [number, number, number]>;
export type CardStock = keyof typeof CARD_STOCKS;

/** Ink colours, as red, green, blue (how much of each the ink lets through, 0–255). */
export const INK_COLOURS = {
  black: [40, 40, 46],
  blue: [40, 70, 165],
  red: [190, 40, 45],
} as const;
export type InkColour = keyof typeof INK_COLOURS;

export interface SyntheticCard {
  /** Per section (index 0 = section 1): the values punched. Missing = none. */
  readonly punches: readonly (readonly number[])[];
  /** Per section: values whose hole is torn, only partly open. */
  readonly torn?: readonly (readonly number[])[];
  /** How the `punches` are made (default: punched holes). */
  readonly marking?: SyntheticMarking;
  /** The ink's colour, for ink marks (default: black). */
  readonly ink?: InkColour;
  /**
   * How ink marks are drawn (#398): scribbled over the number (default), one thin stroke across
   * it, or a ring round it. A ring's radius is in column widths (default: 0.2).
   */
  readonly pen?: 'scribble' | 'stroke' | { readonly ring: number };
  /**
   * Whether a ring is printed round each score, as on the regional card (default), or only the
   * number, as on the Canberra card (#398).
   */
  readonly printedRings?: boolean;
  /**
   * Print each score as its number, from pictures of the digits 0–9 (as `digitTemplates` takes),
   * 0.3 column widths high. Unset: one stand-in shape for every score.
   */
  readonly scoreDigits?: readonly RgbaImage[];
  readonly width?: number;
  readonly height?: number;
  /** Column width in pixels. */
  readonly columnWidth?: number;
  /** Rotation in degrees, clockwise. */
  readonly angle?: number;
  /** Centre of the column, as a fraction of the frame. */
  readonly at?: { readonly x: number; readonly y: number };
  /** Brightness falls off across the frame by up to this much (0–1). */
  readonly shade?: number;
  /** A round shadow over part of the picture (#271), such as the camera head's. Unset: none. */
  readonly shadow?: SyntheticShadow;
  /** Random noise, in grey levels. */
  readonly noise?: number;
  readonly seed?: number;
  /** Paper brightness (0–255). */
  readonly paper?: number;
  /**
   * Coloured card stock (#398): how much of each colour (red, green, blue, 0–1) the paper
   * reflects, so everything printed on it takes its colour too (the Canberra card's column is a
   * dark tint of its paper). Unset: white.
   */
  readonly paperColour?: readonly [number, number, number];
  /** A label's QR modules (true = dark), stuck on the header above the grid. */
  readonly label?: readonly (readonly boolean[])[];
  /**
   * How far the label's white edge reaches down over the header (the column above the top row
   * line), in column widths. Unset: it sits wholly above the header (#206).
   */
  readonly labelOver?: number;
  /**
   * Where the label's QR lies, in column widths: its left edge across from the column's centre,
   * its top above the column's top, and its side. Unset: the drawn label's large QR, left -1.4,
   * top 2.6, side 1.9. A printed label's QR is 13 mm, about 1.33 column widths (#299).
   */
  readonly labelPlace?: { readonly v: number; readonly top: number; readonly size: number };
  /**
   * The rider's number printed on the label (#299), in tScore's own stand-in digits (never a
   * real font): its digits' bottom `u` above the column's top and left edge `v` across, in
   * column widths, and their height. Unset: none.
   */
  readonly printed?: {
    readonly number: number;
    readonly u: number;
    readonly v: number;
    readonly height: number;
    /**
     * The lap printed after the number on the same line (#408), e.g. "LAP 2" or "D1·LAP 2", this
     * share of the number's height: digits in the stand-in digits, a letter a solid block (a
     * stand-in for the label's words), "·" a small dot.
     */
    readonly lap?: { readonly text: string; readonly share: number };
  };
  /**
   * How much of the column's width the white section numbers fill (0–1). Unset: the regional
   * card's small numbers. Set: each number is drawn as large digits, as some clubs' cards have
   * (#178).
   */
  readonly digitWidth?: number;
  /**
   * Where the card's edges are, in column widths: left and right of the column's centre, below
   * the grid's bottom and above its top (the header row's top). Unset: the regional card's
   * (#186: other card sizes).
   */
  readonly edges?: CardEdges;
  /**
   * Draw single-digit section numbers as wide as each digit of a two-digit one, centred, so
   * only the two-digit numbers fill `digitWidth` (as some clubs' cards print them, #194).
   */
  readonly narrowSingles?: boolean;
  /** The header row's height (the column above the top row), in rows. Unset: a full row. */
  readonly header?: number;
  /**
   * A printed line across the card this many rows below the grid's bottom (a Total box's
   * bottom edge, #194). Unset: none.
   */
  readonly footerLine?: number;
  /**
   * A line across the card this many rows above the header's top (a printed or handwritten
   * "Grade / Lap" line, #210). Unset: none.
   */
  readonly headerLine?: number;
  /** How far each punched hole is from its cell's centre, in column widths (#206). */
  readonly holeOffset?: { readonly du: number; readonly dv: number };
  /** Cuts, tears and creases at the card's left or right edge (#317). */
  readonly edgeCuts?: readonly EdgeCut[];
  /** Per section (index 0 = section 1): its holes' offset, instead of `holeOffset` (#315). */
  readonly holeOffsets?: readonly ({ readonly du: number; readonly dv: number } | undefined)[];
  /**
   * One hole's offset, by section (from 1) and value, instead of its section's (#442): a
   * double punch with one hole hard against the column. Unset or undefined: as above.
   */
  readonly holeOffsetOf?: (
    section: number,
    value: number,
  ) => { readonly du: number; readonly dv: number } | undefined;
  /** A punched hole's radius, in column widths (default 0.2; a real VIC 16 hole is about 0.28). */
  readonly holeRadius?: number;
  /**
   * A camera that isn't square to the card (#194), leaning along the column as the reader's
   * `CardPose.lean` does: the card's scale across falls by this share per column width up the
   * picture from the grid's bottom, and its rows' heights by about twice that. Unset: square on.
   */
  readonly lean?: number;
  /**
   * What the card lies on, as red, green and blue at a point of the picture (in pixels), seen
   * round the card and through its holes (#205). Unset: the black mat.
   */
  readonly background?: (x: number, y: number) => readonly [number, number, number];
  /** The mat's grey level (default: the drawn mat's). A black mat can read near 5 on camera (#208). */
  readonly mat?: number;
  /**
   * The section column's grey level (default: the printing's black). Some cards' black column
   * reads as dark grey on camera, about 60 (#208).
   */
  readonly columnInk?: number;
  /**
   * Light falling on the card and the mat round it, as a share of full light (0–1), at a place
   * in the card's column widths: u up from the grid's bottom, v across from the column's centre
   * (#270: a shadow over part of the card). Unset: even light. See {@link roundShadow},
   * {@link shadowEdge} and {@link lightAlong}.
   */
  readonly light?: (u: number, v: number) => number;
  /**
   * The section column's grey level as a share of the paper's (#275): a camera that lifts its
   * blacks shows the column about 0.6 of the paper. Overrides `columnInk`.
   */
  readonly columnShare?: number;
  /**
   * A band of glare across the section column, as a glossy column shows under the document
   * camera's light (the VIC card): between `from` and `to` (in column widths up from the grid's
   * bottom) the column is lifted to `share` of the paper's grey, fading to its own black over
   * `fade` column widths at each end. Unset: none.
   */
  readonly columnGlare?: {
    readonly from: number;
    readonly to: number;
    readonly share: number;
    readonly fade: number;
  };
  /**
   * A fine honeycomb texture over the whole picture, as a camera's sharpening adds (#275), this
   * many grey levels either way. Unset: none.
   */
  readonly honeycomb?: number;
}

/**
 * Something at the card's left or right edge (#317), in column widths, `u` up from the grid's
 * bottom (a row's middle is `(rows - section + 0.5) * pitch`):
 * - `half-moon`: a punched hole over the edge, `depth` of it on the card (radius 0.2, as the
 *   drawn holes).
 * - `tear`: paper torn away from `from` to `to`, `depth` deep, with straight sides.
 * - `chewed`: a ragged edge from `from` to `to`, up to `depth` deep.
 * - `crease`: a fold line across the edge at `u`, `length` in from it, a darker grey.
 */
export type EdgeCut =
  | {
      readonly kind: 'half-moon';
      readonly side: 'left' | 'right';
      readonly u: number;
      readonly depth: number;
    }
  | {
      readonly kind: 'tear' | 'chewed';
      readonly side: 'left' | 'right';
      readonly from: number;
      readonly to: number;
      readonly depth: number;
    }
  | {
      readonly kind: 'crease';
      readonly side: 'left' | 'right';
      readonly u: number;
      readonly length: number;
    };

/** The drawn holes' radius, in column widths. */
const HOLE = 0.2;

/** What an edge cut makes of a point on the card: cut away, a crease's grey, or nothing. */
function edgeCutAt(
  cut: EdgeCut,
  u: number,
  v: number,
  e: CardEdges,
  paper: number,
): 'cut' | number | null {
  // How far in from this side's edge the point is.
  const inside = cut.side === 'left' ? v + e.left : e.right - v;
  if (cut.kind === 'half-moon') {
    const centre = cut.depth - HOLE;
    return Math.hypot(inside - centre, u - cut.u) < HOLE ? 'cut' : null;
  }
  if (cut.kind === 'crease') {
    return Math.abs(u - cut.u) < 0.02 && inside < cut.length ? paper * 0.7 : null;
  }
  if (u < cut.from || u > cut.to) return null;
  if (cut.kind === 'tear') return inside < cut.depth ? 'cut' : null;
  // Ragged: the depth wanders along the edge.
  const wander = 0.5 + 0.3 * Math.sin(u * 37) + 0.2 * Math.sin(u * 91 + 1.3);
  return inside < cut.depth * wander ? 'cut' : null;
}

/**
 * A round shadow (the camera's head, under one overhead light), centred at (u, v) on the card in
 * column widths: inside it the light falls to `depth`, over a soft rim `soft` wide.
 */
export function roundShadow(shadow: {
  readonly u: number;
  readonly v: number;
  readonly radius: number;
  readonly depth: number;
  readonly soft?: number;
}): (u: number, v: number) => number {
  const soft = shadow.soft ?? 0;
  return (u, v) => {
    const d = Math.hypot(u - shadow.u, v - shadow.v) - shadow.radius;
    const t = soft > 0 ? Math.min(1, Math.max(0, d / soft + 0.5)) : d < 0 ? 0 : 1;
    return shadow.depth + (1 - shadow.depth) * t;
  };
}

/**
 * A hard shadow's straight edge running down the card, across from the column's centre by
 * `v` column widths (and leaning by `slope` across per column width up): beyond it, on the
 * right (or the left), the light falls to `depth`, over a soft edge `soft` wide.
 */
export function shadowEdge(edge: {
  readonly v: number;
  readonly depth: number;
  readonly side?: 'left' | 'right';
  readonly slope?: number;
  readonly soft?: number;
}): (u: number, v: number) => number {
  const soft = edge.soft ?? 0;
  const sign = edge.side === 'left' ? -1 : 1;
  return (u, v) => {
    const d = sign * (v - edge.v - (edge.slope ?? 0) * u);
    const t = soft > 0 ? Math.min(1, Math.max(0, 0.5 - d / soft)) : d > 0 ? 0 : 1;
    return edge.depth + (1 - edge.depth) * t;
  };
}

/**
 * Light changing evenly along the card from end to end: `bottom` at the grid's bottom (u = 0)
 * to `top` at u = `length` column widths up, and on beyond the ends.
 */
export function lightAlong(light: {
  readonly bottom: number;
  readonly top: number;
  readonly length: number;
}): (u: number, v: number) => number {
  return (u) => {
    const t = u / light.length;
    return Math.max(0, light.bottom + (light.top - light.bottom) * t);
  };
}

/**
 * The lean that makes the top row of a card with `rows` rows this share of the bottom row's
 * height in the picture (for example 0.93: 7% shorter), with the regional row height.
 */
export function leanFor(change: number, rows: number, pitch = REGIONAL_16.pitch): number {
  return (1 / Math.sqrt(change) - 1) / (rows * pitch);
}

/** A drawn card's edges, in column widths from its grid (see {@link SyntheticCard.edges}). */
export interface CardEdges {
  readonly left: number;
  readonly right: number;
  readonly below: number;
  readonly above: number;
}

/**
 * A round shadow (#271): its centre as a share of the picture's width and height, its radius as a
 * share of the picture's width, and how much of the light it takes away (0–1). Its edge fades over
 * `edge` of the radius (default 0.15): a hard shadow from one light overhead.
 */
export interface SyntheticShadow {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly depth: number;
  readonly edge?: number;
}

/**
 * The light at a point of the picture (1 = full): falling off across it by `shade`, and less under
 * a round `shadow`.
 */
export function lightAt(
  x: number,
  y: number,
  width: number,
  height: number,
  shade = 0,
  shadow?: SyntheticShadow,
): number {
  let light = 1 - shade * (x / width) * 0.6 - shade * (y / height) * 0.4;
  if (shadow) {
    const r = shadow.radius * width;
    const soft = Math.max(1, (shadow.edge ?? 0.15) * r);
    const d = Math.hypot(x - shadow.x * width, y - shadow.y * height);
    // 1 inside, 0 outside, a smooth step across the edge.
    const t = Math.min(1, Math.max(0, (r + soft / 2 - d) / soft));
    light *= 1 - shadow.depth * t * t * (3 - 2 * t);
  }
  return light;
}

/** A card's edges around its grid, in column widths, from where its profile puts the grid. */
function edgesOf(profile: CardProfile): CardEdges {
  const g = profile.grid.on_card;
  if (!g) throw new Error(`Card profile ${profile.id} doesn't say where its grid sits.`);
  const u = g.unit_mm;
  const gridTop = (profile.rows + (profile.grid.header_rows ?? 1)) * profile.grid.row_pitch;
  return {
    left: g.origin_x_mm / u,
    right: (profile.card.width_mm - g.origin_x_mm) / u,
    below: g.origin_y_mm / u,
    above: (profile.card.height_mm - g.origin_y_mm) / u - gridTop,
  };
}

/**
 * The VIC 16 card's edges around its grid, in column widths, from its profile: measured on a
 * real blank card, 43 × 147 mm with a 9.207 mm column.
 */
export const REGIONAL_EDGES: CardEdges = edgesOf(cardProfile('regional-16') as CardProfile);

const { mat: MAT, ink: INK, line: LINE } = PRINT;

/** Ink over the paper: a share (0–1) of light let through, per colour; 1 = no ink. */
type Tint = readonly [number, number, number];

/** A small, repeatable random number generator (mulberry32). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Grey level at a point on the card, in column widths: u up from the column's bottom, v across. */
function cardAt(
  u: number,
  v: number,
  card: SyntheticCard,
  profile: ReaderProfile,
  paper: number,
  tint: { value: Tint | null },
): number {
  const p = profile.pitch;
  const gridTop = (profile.rows + (card.header ?? 1)) * p; // the rows plus the header row
  // The card: from the Total box below the grid to the header area above it.
  const e = card.edges ?? REGIONAL_EDGES;
  const mat = card.mat ?? MAT;
  if (v < -e.left || v > e.right || u < -e.below || u > gridTop + e.above) return mat;
  // The rider's number printed on the label (#299).
  if (card.printed) {
    const { number, u: base, v: left, height } = card.printed;
    if (printedDigitAt(String(number), (v - left) / height, (u - gridTop - base) / height)) {
      return INK;
    }
    const lap = card.printed.lap;
    if (lap) {
      const lh = height * lap.share;
      const from =
        left + String(number).length * (STAND_IN.width + STAND_IN.gap) * height + 0.8 * lh;
      if (printedTextAt(lap.text, (v - from) / lh, (u - gridTop - base) / lh)) return INK;
    }
  }
  for (const cut of card.edgeCuts ?? []) {
    const at = edgeCutAt(cut, u, v, e, paper);
    if (at === 'cut') return mat;
    if (at !== null) return at;
  }
  // The label's QR, about 1.9 column widths square (as large as the header holds), with a white
  // quiet zone.
  const place = card.labelPlace ?? { v: -1.4, top: 2.6, size: 1.9 };
  const labelFrom =
    gridTop +
    place.top -
    place.size -
    0.3 -
    (card.labelOver === undefined ? 0 : 0.4 + card.labelOver);
  if (
    card.label &&
    u > labelFrom &&
    u < gridTop + place.top + 0.3 &&
    v > place.v - 0.3 &&
    v < place.v + place.size + 0.3
  ) {
    const n = card.label.length;
    const size = place.size;
    const mx = Math.floor(((v - place.v) / size) * n);
    const my = Math.floor(((gridTop + place.top - u) / size) * n);
    if (mx >= 0 && my >= 0 && mx < n && my < n) return card.label[my]?.[mx] ? INK : paper;
    return paper;
  }
  // Holes first: they show the mat through the card.
  for (let k = 0; k < profile.rows; k++) {
    const section = k + 1;
    const uc = (profile.rows - section + 0.5) * p;
    if (Math.abs(u - uc) > 0.3) continue;
    for (let c = 0; c < profile.values.length; c++) {
      const value = profile.values[c] ?? 0;
      const dx = v - (profile.cellOffsets[c] ?? 0);
      const dy = u - uc;
      const offset =
        card.holeOffsetOf?.(section, value) ?? card.holeOffsets?.[k] ?? card.holeOffset;
      const hx = dx - (offset?.dv ?? 0);
      const hy = dy - (offset?.du ?? 0);
      const r2 = hx * hx + hy * hy;
      const punched = card.punches[k]?.includes(value);
      const torn = card.torn?.[k]?.includes(value);
      const marking = card.marking ?? 'punch';
      const hole = card.holeRadius ?? 0.2;
      if (punched && marking === 'punch' && r2 < hole * hole) return mat;
      // A torn hole: only a sliver is open.
      if (torn && r2 < 0.2 * 0.2 && dx > 0.06) return mat;
      if (punched && marking === 'pen-hole' && penHole(dx, dy, k * 7 + c)) return mat;
      const printed = card.scoreDigits
        ? pictured(card.scoreDigits, value, dx / 0.3, dy / 0.3)
          ? PRINT.ink
          : null
        : printedCell(dx, dy, card.printedRings ?? true);
      if (punched && marking === 'ink' && penMark(card.pen ?? 'scribble', dx, dy, k * 7 + c)) {
        const [r, g, b] = INK_COLOURS[card.ink ?? 'black'];
        tint.value = [r / 255, g / 255, b / 255];
      }
      if (printed !== null) return printed;
    }
  }
  // The black section column (with the header cell), white numbers in it.
  if (Math.abs(v) <= 0.5 && u >= 0 && u <= gridTop) {
    const row = Math.floor(u / p);
    const uc = row >= profile.rows ? (profile.rows + (card.header ?? 1) / 2) * p : (row + 0.5) * p;
    if (card.digitWidth === undefined || row >= profile.rows) {
      if (Math.abs(v) < 0.16 && Math.abs(u - uc) < 0.18) return paper;
    } else if (
      sectionNumber(profile.rows - row, v, u - uc, card.digitWidth, p, card.narrowSingles)
    ) {
      return paper;
    }
    const ink = card.columnShare !== undefined ? card.columnShare * paper : (card.columnInk ?? INK);
    const glare = card.columnGlare;
    if (!glare) return ink;
    const into = Math.min(u - glare.from, glare.to - u);
    if (into <= -glare.fade) return ink;
    const t = Math.min(1, (into + glare.fade) / (2 * glare.fade));
    return ink + (glare.share * paper - ink) * t;
  }
  // Printed row lines across the card.
  if (u >= -0.02 && u <= gridTop + 0.02) {
    const j = Math.round(u / p);
    if ((j <= profile.rows && Math.abs(u - j * p) < 0.025) || Math.abs(u - gridTop) < 0.025) {
      return LINE;
    }
  }
  if (card.footerLine !== undefined && Math.abs(u + card.footerLine * p) < 0.025) return LINE;
  if (card.headerLine !== undefined && Math.abs(u - gridTop - card.headerLine * p) < 0.025) {
    return LINE;
  }
  return paper;
}

/** Which segments each digit lights: top, top right, bottom right, bottom, bottom left, top left, middle. */
const SEGMENTS = [
  'abcdef',
  'bc',
  'abdeg',
  'abcdg',
  'bcfg',
  'acdfg',
  'acdefg',
  'abc',
  'abcdefg',
  'abcdfg',
] as const;

/** A stand-in digit's width, the gap between digits and its strokes' width, as shares of its height. */
export const STAND_IN = { width: 0.6, gap: 0.14, stroke: 0.17 } as const;

/**
 * Whether a point is on one of tScore's own stand-in digits (#299), bold seven-segment shapes
 * that stand in for a label's printed font in tests and the bench: `x` across from the digit's
 * left and `y` up from its bottom, as shares of its height.
 */
export function standInDigit(digit: number, x: number, y: number): boolean {
  const w = STAND_IN.width;
  const t = STAND_IN.stroke;
  if (x < 0 || x > w || y < 0 || y > 1) return false;
  const lit = SEGMENTS[digit] ?? '';
  const on = (s: string, hit: boolean) => hit && lit.includes(s);
  const top = y >= 0.5;
  return (
    on('a', y > 1 - t) ||
    on('d', y < t) ||
    on('g', Math.abs(y - 0.5) < t / 2) ||
    on('f', x < t && top) ||
    on('e', x < t && !top) ||
    on('b', x > w - t && top) ||
    on('c', x > w - t && !top)
  );
}

/**
 * The stand-in digits 0–9 as pictures, dark on white, `height` pixels high (#299): what the tests
 * and the bench match a label's printed number against, in place of a real font.
 */
export function standInDigitPictures(height = 96): RgbaImage[] {
  const pad = Math.round(height * 0.2);
  const width = Math.round(height * STAND_IN.width) + 2 * pad;
  const tall = height + 2 * pad;
  return Array.from({ length: 10 }, (_, digit) => {
    const data = new Uint8ClampedArray(width * tall * 4).fill(255);
    for (let y = 0; y < tall; y++) {
      for (let x = 0; x < width; x++) {
        let ink = 0;
        for (const [ox, oy] of [
          [0.25, 0.25],
          [0.75, 0.25],
          [0.25, 0.75],
          [0.75, 0.75],
        ] as const) {
          if (standInDigit(digit, (x + ox - pad) / height, (tall - pad - (y + oy)) / height)) ink++;
        }
        const g = 255 - (ink / 4) * 235;
        const i = (y * width + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = g;
      }
    }
    return { width, height: tall, data };
  });
}

/**
 * Whether a point is on a number drawn from pictures of its digits: `x` across and `y` up from its
 * middle, as shares of its height.
 */
function pictured(digits: readonly RgbaImage[], value: number, x: number, y: number): boolean {
  if (Math.abs(x) > 2 || Math.abs(y) > 0.8) return false;
  const text = String(value);
  // The digits' pictures have a margin: about this much of their height is the digit.
  const tall = 0.6;
  const step = 0.7;
  const i = Math.round(x / step + (text.length - 1) / 2);
  const img = digits[Number(text[i])];
  if (!img) return false;
  const px = Math.floor(
    img.width / 2 + (x - (i - (text.length - 1) / 2) * step) * tall * img.height,
  );
  const py = Math.floor(img.height / 2 - y * tall * img.height);
  if (px < 0 || py < 0 || px >= img.width || py >= img.height) return false;
  return (img.data[(py * img.width + px) * 4] ?? 255) < 128;
}

/** Whether a point is on a number in stand-in digits: as {@link standInDigit}, from its left. */
function printedDigitAt(digits: string, x: number, y: number): boolean {
  const step = STAND_IN.width + STAND_IN.gap;
  const i = Math.floor(x / step);
  if (i < 0 || i >= digits.length) return false;
  return standInDigit(Number(digits[i]), x - i * step, y);
}

/**
 * Whether a point is on a line of label text (#408), from its left, as shares of its height:
 * digits in the stand-in digits, a space 0.4 wide, "·" a small dot, any other letter a solid
 * block as wide as a digit.
 */
function printedTextAt(text: string, x: number, y: number): boolean {
  let at = 0;
  for (const ch of text) {
    const w = ch === ' ' ? 0.4 : ch === '·' ? 0.2 : STAND_IN.width;
    const dx = x - at;
    if (dx >= 0 && dx <= w) {
      if (/[0-9]/.test(ch)) return standInDigit(Number(ch), dx, y);
      if (ch === '·') return Math.abs(dx - 0.1) < 0.07 && Math.abs(y - 0.5) < 0.07;
      if (ch === ' ') return false;
      return y >= 0 && y <= 1;
    }
    at += w + (ch === ' ' ? 0 : STAND_IN.gap);
  }
  return false;
}

/**
 * Whether a point (in column widths from the row's centre) is on a large section number: one
 * or two bold seven-segment digits that together fill `fill` of the column's width.
 */
function sectionNumber(
  section: number,
  v: number,
  du: number,
  fill: number,
  pitch: number,
  narrowSingles = false,
) {
  const digits = String(section);
  const gap = 0.08;
  const w = narrowSingles ? (fill - gap) / 2 : (fill - (digits.length - 1) * gap) / digits.length;
  const h = pitch * 0.8;
  const t = 0.1;
  const y = du + h / 2;
  if (y < 0 || y > h) return false;
  const start = -(digits.length * w + (digits.length - 1) * gap) / 2;
  for (let i = 0; i < digits.length; i++) {
    const x = v - (start + i * (w + gap));
    if (x < 0 || x > w) continue;
    const lit = SEGMENTS[Number(digits[i])] ?? '';
    const on = (s: string, hit: boolean) => hit && lit.includes(s);
    const top = y >= h / 2;
    if (
      on('a', y > h - t) ||
      on('d', y < t) ||
      on('g', Math.abs(y - h / 2) < t / 2) ||
      on('f', x < t && top) ||
      on('e', x < t && !top) ||
      on('b', x > w - t && top) ||
      on('c', x > w - t && !top)
    )
      return true;
  }
  return false;
}

/** A pen poked through the digit: a small ragged hole, a little off the cell's centre. */
function penHole(dx: number, dy: number, cell: number): boolean {
  const cx = Math.sin(cell * 12.9898) * 0.04;
  const cy = Math.cos(cell * 78.233) * 0.04;
  const x = dx - cx;
  const y = dy - cy;
  const angle = Math.atan2(y, x);
  const ragged = 0.085 + 0.015 * Math.sin(angle * 5 + cell);
  return x * x + y * y < ragged * ragged;
}

/** Ink scribbled over the digit: slanted strokes across a rough disc. */
function inked(dx: number, dy: number, cell: number): boolean {
  const r = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx);
  if (r > 0.18 + 0.02 * Math.sin(angle * 3 + cell)) return false;
  const stroke = (dx + dy * 0.6 + cell * 0.013) / 0.05;
  return stroke - Math.floor(stroke) < 0.75;
}

/** An ink mark drawn the given way (#398). */
function penMark(pen: NonNullable<SyntheticCard['pen']>, dx: number, dy: number, cell: number) {
  if (pen === 'scribble') return inked(dx, dy, cell);
  if (pen === 'stroke') return stroke(dx, dy, cell);
  return ring(dx, dy, cell, pen.ring);
}

/** One thin pen line across the number, slanting a different way in each cell. */
function stroke(dx: number, dy: number, cell: number): boolean {
  const angle = 0.6 + 0.5 * Math.sin(cell * 3.7);
  const along = dx * Math.cos(angle) + dy * Math.sin(angle);
  const across = -dx * Math.sin(angle) + dy * Math.cos(angle);
  return Math.abs(along) < 0.2 && Math.abs(across) < 0.018;
}

/**
 * A ring drawn round the number by hand: a little off round and off centre, its ends not quite
 * meeting.
 */
function ring(dx: number, dy: number, cell: number, radius: number): boolean {
  const x = dx - 0.015 * Math.sin(cell * 5.1);
  const y = dy - 0.015 * Math.cos(cell * 2.3);
  const a = Math.atan2(y, x);
  const gapAt = cell * 1.9;
  const fromGap = Math.abs(Math.atan2(Math.sin(a - gapAt), Math.cos(a - gapAt)));
  if (fromGap < 0.35) return false;
  const r = radius * (1 + 0.06 * Math.sin(a * 2 + cell));
  return Math.abs(Math.hypot(x, y) - r) < 0.016;
}

/** A honeycomb pattern about 4 pixels across, from -1 to 1. */
function cells(x: number, y: number): number {
  const k = (2 * Math.PI) / 4;
  const a = Math.cos(k * x);
  const b = Math.cos(k * (-0.5 * x + 0.866 * y));
  const c = Math.cos(k * (-0.5 * x - 0.866 * y));
  return (a + b + c) / 3;
}

/** Draw the card. */
export function syntheticCard(
  card: SyntheticCard,
  profile: ReaderProfile = REGIONAL_16,
): RgbaImage {
  const width = card.width ?? 720;
  const height = card.height ?? 960;
  const W = card.columnWidth ?? 44;
  const angle = ((card.angle ?? 0) * Math.PI) / 180;
  const paper = card.paper ?? 235;
  const rand = random(card.seed ?? 1);
  // Column bottom-centre position: the column's middle sits at `at`.
  const mid = { x: (card.at?.x ?? 0.5) * width, y: (card.at?.y ?? 0.55) * height };
  // The column's length in the picture: its top is nearer the bottom with a lean.
  const lean = card.lean ?? 0;
  const top = (profile.rows + (card.header ?? 1)) * profile.pitch;
  const half = ((top / (1 + lean * top)) * W) / 2;
  const up = { x: Math.sin(angle), y: -Math.cos(angle) };
  const right = { x: -up.y, y: up.x };
  const bottom = { x: mid.x - up.x * half, y: mid.y - up.y * half };
  const data = new Uint8ClampedArray(width * height * 4);
  const shade = card.shade ?? 0;
  const noise = card.noise ?? 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // 2 × 2 supersampling for smooth edges.
      const sum = [0, 0, 0];
      for (const [ox, oy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ] as const) {
        const dx = x + ox - bottom.x;
        const dy = y + oy - bottom.y;
        // The picture's place, then the card's (allowing for the camera's lean).
        const along = (dx * up.x + dy * up.y) / W;
        const scale = 1 - lean * along;
        const u = along / scale;
        const v = (dx * right.x + dy * right.y) / W / scale;
        const tint: { value: Tint | null } = { value: null };
        const mat = card.mat ?? MAT;
        const g = scale > 0 ? cardAt(u, v, card, profile, paper, tint) : mat;
        const under = g === mat && card.background ? card.background(x + ox, y + oy) : null;
        const lit = card.light ? card.light(u, v) : 1;
        const stock = g === mat ? undefined : card.paperColour;
        for (let ch = 0; ch < 3; ch++) {
          const seen = g * (tint.value?.[ch] ?? 1) * (stock?.[ch] ?? 1);
          sum[ch] = (sum[ch] ?? 0) + lit * (under ? (under[ch] ?? 0) : seen);
        }
      }
      const light = card.shadow
        ? lightAt(x, y, width, height, shade, card.shadow)
        : 1 - shade * (x / width) * 0.6 - shade * (y / height) * 0.4;
      const grain =
        (rand() - 0.5) * 2 * noise + (card.honeycomb ? card.honeycomb * cells(x, y) : 0);
      const i = (y * width + x) * 4;
      for (let ch = 0; ch < 3; ch++) data[i + ch] = ((sum[ch] ?? 0) / 4) * light + grain;
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

/** The empty mat for the lighting checks (#271), as the camera sees it before the event. */
export interface SyntheticLitMat {
  readonly width?: number;
  readonly height?: number;
  /** The mat's grey level, evenly lit (default 30). */
  readonly mat?: number;
  /** Brightness falls off across the picture by up to this much (0–1), as on a card. */
  readonly shade?: number;
  /** A round shadow over part of the mat. */
  readonly shadow?: SyntheticShadow;
  /**
   * A mesh mat's honeycomb texture, as the camera sees it once it's close: how far the grey goes
   * up and down (grey levels) and how many pixels from one cell to the next. Unset: plain.
   */
  readonly mesh?: { readonly depth: number; readonly pitch: number };
  /** Random noise, in grey levels. */
  readonly noise?: number;
  readonly seed?: number;
  /** What shows where the mat stops (red, green, blue), when `onMat` says a point is off it. */
  readonly beyond?: readonly [number, number, number];
  /** Whether a point of the picture is on the mat (default: all of it). */
  readonly onMat?: (x: number, y: number) => boolean;
}

/** Draw the empty mat for the lighting checks (#271). */
export function syntheticLitMat(m: SyntheticLitMat = {}): RgbaImage {
  const width = m.width ?? 960;
  const height = m.height ?? 720;
  const level = m.mat ?? 30;
  const rand = random(m.seed ?? 1);
  const noise = m.noise ?? 0;
  const data = new Uint8ClampedArray(width * height * 4);
  const k = m.mesh ? (2 * Math.PI) / m.mesh.pitch : 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const light = lightAt(x + 0.5, y + 0.5, width, height, m.shade, m.shadow);
      const i = (y * width + x) * 4;
      if (m.onMat && !m.onMat(x, y)) {
        const b = m.beyond ?? [200, 190, 175];
        for (let ch = 0; ch < 3; ch++) data[i + ch] = (b[ch] ?? 0) * light;
      } else {
        // Three waves 60 degrees apart make a honeycomb.
        const mesh = m.mesh
          ? (m.mesh.depth *
              (Math.cos(k * x) +
                Math.cos(k * (x / 2 + (y * Math.sqrt(3)) / 2)) +
                Math.cos(k * (x / 2 - (y * Math.sqrt(3)) / 2)))) /
            3
          : 0;
        const g = (level + mesh) * light + (rand() - 0.5) * 2 * noise;
        data[i] = g;
        data[i + 1] = g;
        data[i + 2] = g + 2;
      }
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

/** An empty mat drawn for tests (#272): evenly lit, or with the camera's shadow, or a mesh. */
export interface SyntheticMat {
  readonly width?: number;
  readonly height?: number;
  /** The mat's grey level (default: the drawn mat's). */
  readonly mat?: number;
  /**
   * A round shadow (the camera's own, under an overhead light): its centre as a share of the
   * picture, its radius as a share of the picture's width, and its grey level. The mat round it
   * is lit, at `mat`.
   */
  readonly shadow?: {
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly grey: number;
  };
  /**
   * A fine mesh (a honeycomb mat close to the camera): cells this many pixels across, their
   * threads catching the light at this grey level, this many pixels thick (default 1.5).
   */
  readonly mesh?: { readonly cell: number; readonly grey: number; readonly thread?: number };
  /** Random noise, in grey levels. */
  readonly noise?: number;
  readonly seed?: number;
}

/** How far a point is from a honeycomb's nearest thread, in pixels (cells `cell` across). */
function fromThread(x: number, y: number, cell: number): number {
  const s = cell / Math.sqrt(3);
  // The nearest cell centres: round to the lattice, then look round it.
  const q = ((Math.sqrt(3) / 3) * x - y / 3) / s;
  const r = ((2 / 3) * y) / s;
  const rq = Math.round(q);
  const rr = Math.round(r);
  let first = Infinity;
  let second = Infinity;
  for (let dq = -1; dq <= 1; dq++) {
    for (let dr = -1; dr <= 1; dr++) {
      const cq = rq + dq;
      const cr = rr + dr;
      const d = Math.hypot(x - s * Math.sqrt(3) * (cq + cr / 2), y - s * 1.5 * cr);
      if (d < first) [first, second] = [d, first];
      else if (d < second) second = d;
    }
  }
  // A thread runs where the two nearest centres are about as near.
  return (second - first) / 2;
}

/** Draw an empty mat. */
export function syntheticMat(m: SyntheticMat = {}): RgbaImage {
  const width = m.width ?? 720;
  const height = m.height ?? 960;
  const base = m.mat ?? MAT;
  const rand = random(m.seed ?? 1);
  const noise = m.noise ?? 0;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let g = base;
      if (m.mesh) {
        const near = fromThread(x, y, m.mesh.cell);
        const half = (m.mesh.thread ?? 1.5) / 2;
        // The thread, with a soft edge.
        const on = Math.max(0, Math.min(1, half + 0.5 - near));
        g = g + (m.mesh.grey - g) * on;
      }
      if (m.shadow) {
        const d = Math.hypot(x - m.shadow.x * width, y - m.shadow.y * height);
        const r = m.shadow.radius * width;
        // A hard shadow with a short soft edge.
        const inShadow = Math.max(0, Math.min(1, (r - d) / (0.04 * r) + 0.5));
        g = g + (m.shadow.grey - base) * inShadow;
      }
      const v = g + (rand() - 0.5) * 2 * noise;
      data.set([v, v, v, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

/** A hand drawn over a picture for tests (#272): an arm in from one side, a palm at its end. */
export interface SyntheticHand {
  /** The side of the picture the arm comes in from. */
  readonly from: 'top' | 'bottom' | 'left' | 'right';
  /** Where along that side, as a share of it. */
  readonly at: number;
  /** How far in the palm's centre reaches, as a share of the picture across from that side. */
  readonly reach: number;
  /** The arm's width in pixels (default: a tenth of the picture's width). */
  readonly width?: number;
  /** Skin colour, red, green and blue (default: a light skin tone). */
  readonly skin?: readonly [number, number, number];
}

/** A copy of the frame with a hand over it. */
export function withHand(frame: RgbaImage, hand: SyntheticHand): RgbaImage {
  const { width, height } = frame;
  const data = new Uint8ClampedArray(frame.data);
  const arm = hand.width ?? width / 10;
  const skin = hand.skin ?? [222, 170, 138];
  const across = hand.from === 'top' || hand.from === 'bottom';
  // The palm's centre.
  const px = across
    ? hand.at * width
    : hand.from === 'left'
      ? hand.reach * width
      : (1 - hand.reach) * width;
  const py = across
    ? hand.from === 'top'
      ? hand.reach * height
      : (1 - hand.reach) * height
    : hand.at * height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const onArm = across
        ? Math.abs(x - px) <= arm / 2 && (hand.from === 'top' ? y <= py : y >= py)
        : Math.abs(y - py) <= arm / 2 && (hand.from === 'left' ? x <= px : x >= px);
      const onPalm = Math.hypot(x - px, y - py) <= arm * 0.8;
      if (onArm || onPalm) data.set([skin[0], skin[1], skin[2], 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}
