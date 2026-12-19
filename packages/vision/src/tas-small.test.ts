import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cardProfile, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { toGrey, type GreyImage, type RgbaImage } from './image.js';
import { readCard, readerProfile, type ReadResult } from './reader.js';
import { blankReferenceFromStraight } from './teach.js';
import { decodePng } from './test-png.js';

// The built-in TAS small 15 sections card (0.9.14): Tasmania's smaller punched card with a black
// section column, used beside TAS 15 sections at the same event. Each card type's shipped blank
// card is laid on a drawn black mat and punched in code, with invented scores; no real card is
// used.

const SMALL = cardProfile('tas-small-15') as CardProfile;
const TAS = cardProfile('tas-15') as CardProfile;

function blankOf(profile: CardProfile): GreyImage {
  const file = join(import.meta.dirname, '../../../presets/card-profiles', profile.blank_image!);
  return toGrey(decodePng(new Uint8Array(readFileSync(file))));
}

/** A punch: section (from 1), the score punched, and how far off the cell's middle, in mm. */
interface Punch {
  readonly section: number;
  readonly score: number;
  readonly dx?: number;
  readonly dy?: number;
}

/** A hole's radius: this card's punch makes holes about as wide as a row is tall. */
const HOLE_MM = 3.1;

/** Where a cell's middle is on the card, mm from its top left. */
function cell(profile: CardProfile, section: number, score: number): { x: number; y: number } {
  const grid = profile.grid.on_card!;
  const column = profile.columns.find((c) => c.score === score)!;
  const up =
    grid.origin_y_mm + (profile.rows - section + 0.5) * profile.grid.row_pitch * grid.unit_mm;
  return { x: grid.origin_x_mm + column.across * grid.unit_mm, y: profile.card.height_mm - up };
}

interface Pose {
  readonly angle: number;
  /** Pixels a millimetre. */
  readonly mm: number;
}

/**
 * The punched card on a black mat, as the desk camera sees it: the blank's black prints dark
 * grey, its paper a little short of white.
 */
function photo(profile: CardProfile, punches: readonly Punch[], pose: Pose): RgbaImage {
  const blank = blankOf(profile);
  const width = 1280;
  const height = 960;
  const data = new Uint8ClampedArray(width * height * 4);
  const { width_mm: W, height_mm: H } = profile.card;
  const holes = punches.map((p) => {
    const c = cell(profile, p.section, p.score);
    return { x: c.x + (p.dx ?? 0), y: c.y + (p.dy ?? 0) };
  });
  const cos = Math.cos((pose.angle * Math.PI) / 180);
  const sin = Math.sin((pose.angle * Math.PI) / 180);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      const fx = (px - width / 2) / pose.mm;
      const fy = (py - height / 2) / pose.mm;
      const x = fx * cos + fy * sin + W / 2;
      const y = -fx * sin + fy * cos + H / 2;
      let v = 8;
      const onCard = x >= 0 && y >= 0 && x < W && y < H;
      if (onCard && !holes.some((h) => (h.x - x) ** 2 + (h.y - y) ** 2 < HOLE_MM ** 2)) {
        const bx = Math.min(blank.width - 1, Math.floor((x / W) * blank.width));
        const by = Math.min(blank.height - 1, Math.floor((y / H) * blank.height));
        v = 30 + ((blank.data[by * blank.width + bx] ?? 0) * 205) / 255;
      }
      const at = (py * width + px) * 4;
      data[at] = data[at + 1] = data[at + 2] = v;
      data[at + 3] = 255;
    }
  }
  return { width, height, data };
}

function readAs(profile: CardProfile, frame: RgbaImage): ReadResult {
  const reader = readerProfile(profile);
  return readCard(frame, reader, blankReferenceFromStraight(blankOf(profile), profile, reader));
}

const values = (r: ReadResult) => (r.ok ? r.card.rows.map((x) => x.value) : r.reason);
/** One punch a section, first section first; the rest not ridden. */
const card = (scores: readonly number[], off: Record<number, Partial<Punch>> = {}): Punch[] =>
  scores.map((score, i) => ({ section: i + 1, score, ...off[i + 1] }));
const unridden = (n: number) => Array.from({ length: 15 - n }, () => null);

describe('the built-in TAS small 15 sections card', () => {
  it('reads one punch a section, however the card lies', () => {
    const scores = [1, 2, 0, 1, 0, 1, 2, 1, 3, 5, 0, 3];
    const want = [...scores, ...unridden(scores.length)];
    for (const pose of [
      { angle: 0, mm: 4 },
      { angle: 6, mm: 4.4 },
      { angle: -5, mm: 3.8 },
    ]) {
      expect(values(readAs(SMALL, photo(SMALL, card(scores), pose)))).toEqual(want);
    }
  }, 120_000);

  it('reads holes punched off the middle and over the card’s edge', () => {
    const scores = [0, 1, 5, 2, 0, 3, 5, 1, 0, 2];
    const off: Record<number, Partial<Punch>> = {
      1: { dx: -1.2, dy: 0.6 },
      2: { dx: 0.8 },
      3: { dy: -0.9 },
      5: { dx: -1.5 },
      7: { dx: 1.0, dy: 0.7 },
      9: { dy: 1.0 },
    };
    expect(values(readAs(SMALL, photo(SMALL, card(scores, off), { angle: 3, mm: 4 })))).toEqual([
      ...scores,
      ...unridden(scores.length),
    ]);
  }, 60_000);

  it('reads a correction: every score punched but the right one', () => {
    const punches = [...card([2, 0, 5]), ...[0, 1, 2, 5].map((score) => ({ section: 4, score }))];
    expect(values(readAs(SMALL, photo(SMALL, punches, { angle: 2, mm: 4 })))).toEqual([
      2,
      0,
      5,
      3,
      ...unridden(4),
    ]);
  }, 60_000);

  it('is never read as TAS 15 sections, nor that card as this one, at an event taking both', () => {
    const scores = [0, 3, 0, 3, 3, 5, 3, 2];
    for (const pose of [
      { angle: 0, mm: 4 },
      { angle: -6, mm: 4.4 },
    ]) {
      const small = photo(SMALL, card(scores), pose);
      const tas = photo(TAS, card(scores), pose);
      expect(readAs(TAS, small).ok).toBe(false);
      expect(readAs(SMALL, tas).ok).toBe(false);
      expect(values(readAs(TAS, tas))).toEqual([...scores, ...unridden(scores.length)]);
    }
  }, 120_000);
});
