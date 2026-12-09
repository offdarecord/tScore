/**
 * tScore's printable test card (#277): a VIC 16 card with its black "holes" printed in a known
 * pattern, so the Camera setup check can read a card with known marks and no punching. Printed
 * at actual size on white paper or thin card, cut out, it reads as a punched regional card: the
 * same column, row lines, rings and digits the reader's drawn blank has, and a black disc where
 * each hole would be.
 *
 * One list of shapes makes both the page that is printed (`testCardSvg`) and the picture the
 * tests read (`drawTestCard`), so the test proves the printed design reads.
 *
 * Its header carries a rider label as tScore prints one (#299): a QR code for rider
 * {@link TEST_CARD_RIDER} and the rider's number in large bold digits, so the check also shows
 * whether this camera reads labels. The page prints the number in Arial Bold, the labels' font;
 * the drawn card uses tScore's own stand-in digits (no font is copied into tScore).
 */
import { qrMatrix, qrPayload } from '@tscore/core';
import { PRINT } from './blank-reference.js';
import type { RgbaImage } from './image.js';
import { REGIONAL_16, type ReaderProfile } from './reader.js';
import { REGIONAL_EDGES, STAND_IN, standInDigit } from './synthetic.js';

/** The value marked in each section, section 1 first: every value, in no simple order. */
export const TEST_CARD_PATTERN: readonly number[] = [
  0, 1, 2, 3, 5, 3, 0, 5, 2, 1, 5, 0, 2, 3, 1, 0,
];

/** The test card's label: rider 123 of an event called TEST, day 1, lap 1. */
export const TEST_CARD_EVENT = 'TEST';
export const TEST_CARD_RIDER = 123;

/**
 * Where the label's QR code and printed number lie, in column widths above the grid's top and
 * across from the column's centre: as a label printed on Avery L7651 sits on the header (the
 * same place the bench's labelled cards have it).
 */
export const TEST_CARD_LABEL = {
  qr: { v: -1.85, top: 2.1, size: 1.33 },
  number: { u: 1.62, v: -0.35, height: 0.44 },
} as const;

/** How tall Arial Bold's digits are, as a share of its font size. */
const DIGIT_HEIGHT_EM = 0.716;

/** One column width on the printed card, in millimetres (the VIC 16 card's own). */
export const TEST_CARD_UNIT_MM = 9.307;

/** A hole's radius, in column widths: as a punched hole (and the drawn cards') is. */
const HOLE = 0.2;

/** A shape on the card, in column widths: u up from the grid's bottom, v across from the column. */
type Shape =
  | {
      readonly kind: 'rect';
      readonly u0: number;
      readonly u1: number;
      readonly v0: number;
      readonly v1: number;
      readonly grey: number;
    }
  | {
      readonly kind: 'disc';
      readonly u: number;
      readonly v: number;
      readonly r: number;
      readonly grey: number;
    }
  | {
      /** A rider's number in large bold digits: its digits' bottom, left edge and height. */
      readonly kind: 'number';
      readonly number: number;
      readonly u: number;
      readonly v: number;
      readonly height: number;
      readonly grey: number;
    }
  | {
      readonly kind: 'ring';
      readonly u: number;
      readonly v: number;
      readonly r: number;
      readonly half: number;
      readonly grey: number;
    };

/** The printed black: the column and the holes. */
const BLACK = 0;
const WHITE = 255;

/** The test card's shapes, back to front: paper, row lines, rings and digits, column, holes. */
export function testCardShapes(
  pattern: readonly number[] = TEST_CARD_PATTERN,
  profile: ReaderProfile = REGIONAL_16,
): Shape[] {
  const p = profile.pitch;
  const e = REGIONAL_EDGES;
  const gridTop = (profile.rows + 1) * p;
  const shapes: Shape[] = [
    { kind: 'rect', u0: -e.below, u1: gridTop + e.above, v0: -e.left, v1: e.right, grey: WHITE },
  ];
  // Row lines across the card, and the line along the header's top.
  for (let j = 0; j <= profile.rows; j++) {
    shapes.push({
      kind: 'rect',
      u0: j * p - 0.025,
      u1: j * p + 0.025,
      v0: -e.left,
      v1: e.right,
      grey: PRINT.line,
    });
  }
  shapes.push({
    kind: 'rect',
    u0: gridTop - 0.025,
    u1: gridTop + 0.025,
    v0: -e.left,
    v1: e.right,
    grey: PRINT.line,
  });
  // Each value cell's printed ring and digit (a bar, as the drawn blank has).
  for (let k = 0; k < profile.rows; k++) {
    const u = (profile.rows - (k + 1) + 0.5) * p;
    for (const v of profile.cellOffsets) {
      shapes.push({ kind: 'ring', u, v, r: 0.27, half: 0.025, grey: PRINT.ring });
      shapes.push({
        kind: 'rect',
        u0: u - 0.12,
        u1: u + 0.12,
        v0: v - 0.035,
        v1: v + 0.035,
        grey: PRINT.glyph,
      });
    }
  }
  // The black section column, with its header cell, and a white mark in each row.
  shapes.push({ kind: 'rect', u0: 0, u1: gridTop, v0: -0.5, v1: 0.5, grey: BLACK });
  for (let row = 0; row <= profile.rows; row++) {
    const uc = (row + 0.5) * p;
    shapes.push({ kind: 'rect', u0: uc - 0.18, u1: uc + 0.18, v0: -0.16, v1: 0.16, grey: WHITE });
  }
  // The "holes": black discs in the pattern.
  pattern.forEach((value, k) => {
    const c = profile.values.indexOf(value);
    if (c < 0 || k >= profile.rows) return;
    const u = (profile.rows - (k + 1) + 0.5) * p;
    shapes.push({ kind: 'disc', u, v: profile.cellOffsets[c] ?? 0, r: HOLE, grey: BLACK });
  });
  // The label (#299): its QR code, one square per dark module, and the rider's number.
  const { qr, number } = TEST_CARD_LABEL;
  const modules = qrMatrix(qrPayload(TEST_CARD_EVENT, TEST_CARD_RIDER, 1, 1));
  const side = qr.size / modules.length;
  modules.forEach((line, my) =>
    line.forEach((dark, mx) => {
      if (!dark) return;
      const u1 = gridTop + qr.top - my * side;
      shapes.push({
        kind: 'rect',
        u0: u1 - side,
        u1,
        v0: qr.v + mx * side,
        v1: qr.v + (mx + 1) * side,
        grey: BLACK,
      });
    }),
  );
  shapes.push({
    kind: 'number',
    number: TEST_CARD_RIDER,
    u: gridTop + number.u,
    v: number.v,
    height: number.height,
    grey: BLACK,
  });
  return shapes;
}

/** Whether a point is on a number drawn in stand-in digits, from its left edge and bottom. */
function onNumber(s: Extract<Shape, { kind: 'number' }>, u: number, v: number): boolean {
  const x = (v - s.v) / s.height;
  const y = (u - s.u) / s.height;
  const digits = String(s.number);
  const step = STAND_IN.width + STAND_IN.gap;
  const i = Math.floor(x / step);
  if (i < 0 || i >= digits.length) return false;
  return standInDigit(Number(digits[i]), x - i * step, y);
}

/** The grey a shape gives at a point, or null where it doesn't reach. */
function greyOf(s: Shape, u: number, v: number): number | null {
  if (s.kind === 'rect') return u >= s.u0 && u <= s.u1 && v >= s.v0 && v <= s.v1 ? s.grey : null;
  if (s.kind === 'number') return onNumber(s, u, v) ? s.grey : null;
  const d = Math.hypot(u - s.u, v - s.v);
  if (s.kind === 'disc') return d <= s.r ? s.grey : null;
  return Math.abs(d - s.r) <= s.half ? s.grey : null;
}

/** The test card's grey at a point (white paper = 255), or null off the card. */
export function testCardAt(shapes: readonly Shape[], u: number, v: number): number | null {
  let g: number | null = null;
  for (const s of shapes) g = greyOf(s, u, v) ?? g;
  return g;
}

/** The shapes, sorted into bands along the card, so a point need only look at a few. */
function banded(shapes: readonly Shape[]): (u: number, v: number) => number | null {
  const BAND = 0.25;
  const reach = (s: Shape): [number, number] =>
    s.kind === 'rect'
      ? [s.u0, s.u1]
      : s.kind === 'number'
        ? [s.u, s.u + s.height]
        : [s.u - s.r - 0.05, s.u + s.r + 0.05];
  let lo = Infinity;
  let hi = -Infinity;
  for (const s of shapes) {
    const [a, b] = reach(s);
    lo = Math.min(lo, a);
    hi = Math.max(hi, b);
  }
  const bands: Shape[][] = Array.from({ length: Math.ceil((hi - lo) / BAND) + 1 }, () => []);
  for (const s of shapes) {
    const [a, b] = reach(s);
    for (let i = Math.floor((a - lo) / BAND); i <= Math.floor((b - lo) / BAND); i++) {
      bands[i]?.push(s);
    }
  }
  return (u, v) => {
    const band = bands[Math.floor((u - lo) / BAND)];
    return band && u >= lo && u <= hi ? testCardAt(band, u, v) : null;
  };
}

/** How the drawn test card lies in the picture, and how the light and ink come out. */
export interface DrawnTestCard {
  readonly width?: number;
  readonly height?: number;
  /** Column width in pixels. */
  readonly columnWidth?: number;
  /** Rotation in degrees, clockwise. */
  readonly angle?: number;
  /** The column's middle, as a fraction of the frame. */
  readonly at?: { readonly x: number; readonly y: number };
  /** The mat's grey level. */
  readonly mat?: number;
  /** White paper's grey level, as the camera shows it. */
  readonly paper?: number;
  /** Printed black's grey level (ink on paper still reflects a little light). */
  readonly ink?: number;
  readonly pattern?: readonly number[];
}

/** The printed test card lying on the mat, as a camera sees it square on. */
export function drawTestCard(card: DrawnTestCard = {}, profile = REGIONAL_16): RgbaImage {
  const width = card.width ?? 720;
  const height = card.height ?? 960;
  const W = card.columnWidth ?? 44;
  const angle = ((card.angle ?? 0) * Math.PI) / 180;
  const mat = card.mat ?? PRINT.mat;
  const paper = card.paper ?? PRINT.paper;
  const ink = card.ink ?? PRINT.ink;
  const at = banded(testCardShapes(card.pattern, profile));
  const top = (profile.rows + 1) * profile.pitch;
  const mid = { x: (card.at?.x ?? 0.5) * width, y: (card.at?.y ?? 0.55) * height };
  const up = { x: Math.sin(angle), y: -Math.cos(angle) };
  const right = { x: -up.y, y: up.x };
  const bottom = { x: mid.x - (up.x * top * W) / 2, y: mid.y - (up.y * top * W) / 2 };
  // Printed grey (0 black … 255 white) as the camera shows it: between the ink and the paper.
  const shown = (g: number) => ink + ((paper - ink) * g) / 255;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (const [ox, oy] of [
        [0.25, 0.25],
        [0.75, 0.25],
        [0.25, 0.75],
        [0.75, 0.75],
      ] as const) {
        const dx = x + ox - bottom.x;
        const dy = y + oy - bottom.y;
        const u = (dx * up.x + dy * up.y) / W;
        const v = (dx * right.x + dy * right.y) / W;
        const g = at(u, v);
        sum += g === null ? mat : shown(g);
      }
      const i = (y * width + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = sum / 4;
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

const mm = (x: number) => Math.round(x * 1000) / 1000;
const hex = (g: number) => {
  const h = Math.round(g).toString(16).padStart(2, '0');
  return `#${h}${h}${h}`;
};

/** Words printed on the test card's page, outside the card. */
export interface TestCardWords {
  readonly title: string;
  /** Lines of instructions beside the card. */
  readonly lines: readonly string[];
}

/**
 * The test card on an A4 page, at actual size, as SVG: the card (white, with crop marks at its
 * corners to cut it out by) and the words beside it. Print at 100% ("Actual size").
 */
export function testCardSvg(
  words: TestCardWords,
  pattern: readonly number[] = TEST_CARD_PATTERN,
  profile: ReaderProfile = REGIONAL_16,
): string {
  const unit = TEST_CARD_UNIT_MM;
  const e = REGIONAL_EDGES;
  const top = (profile.rows + 1) * profile.pitch + e.above;
  const cardW = (e.left + e.right) * unit;
  const cardH = (e.below + top) * unit;
  // The card's top left on the page, in mm.
  const ox = 25;
  const oy = (297 - cardH) / 2;
  // A point of the card in page mm.
  const X = (v: number) => mm(ox + (v + e.left) * unit);
  const Y = (u: number) => mm(oy + (top - u) * unit);
  const parts: string[] = [];
  for (const s of testCardShapes(pattern, profile)) {
    if (s.grey === WHITE && s.kind === 'rect' && s.u0 === -e.below) continue;
    const fill = hex(s.grey);
    if (s.kind === 'rect') {
      parts.push(
        `<rect x="${X(s.v0)}" y="${Y(s.u1)}" width="${mm((s.v1 - s.v0) * unit)}" height="${mm((s.u1 - s.u0) * unit)}" fill="${fill}"/>`,
      );
    } else if (s.kind === 'number') {
      // Arial Bold, the labels' own font, sized so its digits stand this tall.
      const size = mm((s.height * unit) / DIGIT_HEIGHT_EM);
      parts.push(
        `<text x="${X(s.v)}" y="${Y(s.u)}" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${size}" fill="${fill}">${s.number}</text>`,
      );
    } else if (s.kind === 'disc') {
      parts.push(`<circle cx="${X(s.v)}" cy="${Y(s.u)}" r="${mm(s.r * unit)}" fill="${fill}"/>`);
    } else {
      parts.push(
        `<circle cx="${X(s.v)}" cy="${Y(s.u)}" r="${mm(s.r * unit)}" fill="none" stroke="${fill}" stroke-width="${mm(2 * s.half * unit)}"/>`,
      );
    }
  }
  // Crop marks just outside each corner, clear of the card itself.
  const marks: string[] = [];
  const gap = 2;
  const len = 6;
  for (const [cx, cy, sx, sy] of [
    [ox, oy, -1, -1],
    [ox + cardW, oy, 1, -1],
    [ox, oy + cardH, -1, 1],
    [ox + cardW, oy + cardH, 1, 1],
  ] as const) {
    marks.push(
      `<line x1="${mm(cx + sx * gap)}" y1="${mm(cy)}" x2="${mm(cx + sx * (gap + len))}" y2="${mm(cy)}"/>`,
      `<line x1="${mm(cx)}" y1="${mm(cy + sy * gap)}" x2="${mm(cx)}" y2="${mm(cy + sy * (gap + len))}"/>`,
    );
  }
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const textX = mm(ox + cardW + 15);
  const text = [
    `<text x="${textX}" y="${mm(oy + 8)}" font-size="6" font-weight="700">${escape(words.title)}</text>`,
    ...words.lines.map(
      (line, i) =>
        `<text x="${textX}" y="${mm(oy + 18 + i * 6)}" font-size="3.6">${escape(line)}</text>`,
    ),
  ];
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">',
    '<rect width="210" height="297" fill="#ffffff"/>',
    `<g>${parts.join('')}</g>`,
    `<g stroke="#000000" stroke-width="0.2">${marks.join('')}</g>`,
    `<g font-family="Arial, Helvetica, sans-serif" fill="#000000">${text.join('')}</g>`,
    '</svg>',
    '',
  ].join('\n');
}
