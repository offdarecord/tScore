import { cardProfile, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { cardPrint, outlined, readCardByPrint } from './card-edges.js';
import type { RgbaImage } from './image.js';
import { blankOf, photoOfPunched, type Punch } from './punched-blank.js';
import { readerProfile, type ReadResult } from './reader.js';
import { blankReferenceFromStraight } from './teach.js';

// The built-in NZ South Island card (0.9.12): a punched card with no black column, found by its
// outline and print (#130). Its shipped blank card is laid on a drawn black mat and punched in
// code, with invented scores; no real card is used.

const NZ = cardProfile('nz-south-15') as CardProfile;
const blank = blankOf(NZ);

/** A hole's radius: the NZ punch makes holes about as tall as a row. */
const HOLE_MM = 2.5;

const photo = (punches: readonly Punch[], pose: { angle: number; mm: number }): RgbaImage =>
  photoOfPunched(NZ, blank, punches, { ...pose, holeMm: HOLE_MM, width: 960, height: 1280 });

const print = cardPrint(blank, NZ);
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
