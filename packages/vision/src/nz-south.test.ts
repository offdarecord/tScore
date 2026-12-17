import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cardProfile, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { cardPrint, outlined, readCardByPrint } from './card-edges.js';
import { toGrey, type GreyImage, type RgbaImage } from './image.js';
import { readerProfile, type ReadResult } from './reader.js';
import { blankReferenceFromStraight } from './teach.js';
import { decodePng } from './test-png.js';

// The built-in NZ South Island card (0.9.12): a punched card with no black column, found by its
// outline and print (#130). Its shipped blank card is laid on a drawn black mat and punched in
// code, with invented scores; no real card is used.

const NZ = cardProfile('nz-south-15') as CardProfile;
const blank = toGrey(
  decodePng(
    new Uint8Array(
      readFileSync(
        join(import.meta.dirname, '../../../presets/card-profiles', NZ.blank_image as string),
      ),
    ),
  ),
);

/** A punch: section (from 1), the score punched, and how far off the cell's middle, in mm. */
interface Punch {
  readonly section: number;
  readonly score: number;
  readonly dx?: number;
  readonly dy?: number;
}

/** A hole's radius: the NZ punch makes holes about as tall as a row. */
const HOLE_MM = 2.5;

/** Where a cell's middle is on the card, mm from its top left. */
function cell(section: number, score: number): { x: number; y: number } {
  const grid = NZ.grid.on_card!;
  const column = NZ.columns.find((c) => c.score === score)!;
  const up = grid.origin_y_mm + (NZ.rows - section + 0.5) * NZ.grid.row_pitch * grid.unit_mm;
  return { x: grid.origin_x_mm + column.across * grid.unit_mm, y: NZ.card.height_mm - up };
}

/** The punched card on a black mat, as the desk camera sees it: `mm` pixels a millimetre. */
function photo(punches: readonly Punch[], pose: { angle: number; mm: number }): RgbaImage {
  const width = 960;
  const height = 1280;
  const data = new Uint8ClampedArray(width * height * 4);
  const { width_mm: W, height_mm: H } = NZ.card;
  const holes = punches.map((p) => {
    const c = cell(p.section, p.score);
    return { x: c.x + (p.dx ?? 0), y: c.y + (p.dy ?? 0) };
  });
  const cos = Math.cos((pose.angle * Math.PI) / 180);
  const sin = Math.sin((pose.angle * Math.PI) / 180);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      // The frame's pixel on the card, in mm from its top left (the card in the middle, turned).
      const fx = (px - width / 2) / pose.mm;
      const fy = (py - height / 2) / pose.mm;
      const x = fx * cos + fy * sin + W / 2;
      const y = -fx * sin + fy * cos + H / 2;
      let v = 8;
      const onCard = x >= 0 && y >= 0 && x < W && y < H;
      if (onCard && !holes.some((h) => (h.x - x) ** 2 + (h.y - y) ** 2 < HOLE_MM ** 2)) {
        const bx = Math.min(blank.width - 1, Math.floor((x / W) * blank.width));
        const by = Math.min(blank.height - 1, Math.floor((y / H) * blank.height));
        v = blank.data[by * blank.width + bx] ?? 0;
      }
      const at = (py * width + px) * 4;
      data[at] = data[at + 1] = data[at + 2] = v;
      data[at + 3] = 255;
    }
  }
  return { width, height, data };
}

const print = cardPrint(blank as GreyImage, NZ);
const reader = readerProfile(NZ);
const reference = blankReferenceFromStraight(blank, NZ, reader);

function read(punches: readonly Punch[], pose = { angle: 0, mm: 6.5 }): ReadResult {
  if (!print) throw new Error('no print');
  return readCardByPrint(outlined(photo(punches, pose)), print, NZ, reader, reference);
}
const values = (r: ReadResult) => (r.ok ? r.card.rows.map((x) => x.value) : r.reason);
/** One punch a section, first section first; the rest not ridden. */
const card = (scores: readonly number[], off: Record<number, Partial<Punch>> = {}): Punch[] =>
  scores.map((score, i) => ({ section: i + 1, score, ...off[i + 1] }));
const unridden = (n: number) => Array.from({ length: NZ.rows - n }, () => null);

describe('the built-in NZ South Island card', () => {
  it('finds the card by its print and reads one punch a section', () => {
    const scores = [0, 1, 3, 1, 2, 0, 1, 1, 2, 5];
    const want = [...scores, ...unridden(scores.length)];
    expect(values(read(card(scores)))).toEqual(want);
    expect(values(read(card(scores), { angle: 5, mm: 7 }))).toEqual(want);
    expect(values(read(card(scores), { angle: -4, mm: 6 }))).toEqual(want);
  }, 60_000);

  it('reads holes punched off the middle, across a row line or over the card’s edge', () => {
    // As observers punch: holes about as tall as a row, rarely in the middle of the box.
    const scores = [1, 1, 1, 5, 3, 5, 0, 0, 2, 0];
    const off: Record<number, Partial<Punch>> = {
      1: { dx: 0.6, dy: 0.8 },
      3: { dy: -0.9 },
      4: { dx: 1.2 },
      7: { dy: 1.0 },
      8: { dy: -1.0 },
      10: { dx: -1.4 },
    };
    expect(values(read(card(scores, off), { angle: 3, mm: 6.5 }))).toEqual([
      ...scores,
      ...unridden(scores.length),
    ]);
  }, 60_000);

  it('reads a correction: every score punched but the right one', () => {
    const punches = [...card([2, 0, 5]), ...[0, 1, 2, 5].map((score) => ({ section: 4, score }))];
    expect(values(read(punches))).toEqual([2, 0, 5, 3, ...unridden(4)]);
  }, 60_000);
});
