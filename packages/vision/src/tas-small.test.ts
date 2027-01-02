import { cardProfile, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import type { RgbaImage } from './image.js';
import { blankOf, photoOfPunched, type PhotoOptions, type Punch } from './punched-blank.js';
import { readCard, readerProfile, type ReadResult } from './reader.js';
import { blankReferenceFromStraight } from './teach.js';

// The built-in TAS small 15 sections card (0.9.14): Tasmania's smaller punched card with a black
// section column, used beside TAS 15 sections at the same event. Each card type's shipped blank
// card is laid on a drawn black mat and punched in code, with invented scores; no real card is
// used.

const SMALL = cardProfile('tas-small-15') as CardProfile;
const TAS = cardProfile('tas-15') as CardProfile;

/** A hole's radius: this card's punch makes holes about as wide as a row is tall. */
const HOLE_MM = 3.1;

/** The blank's black prints dark grey, its paper a little short of white. */
const ink = (grey: number) => 30 + (grey * 205) / 255;

const photo = (
  profile: CardProfile,
  punches: readonly Punch[],
  pose: Pick<PhotoOptions, 'angle' | 'mm'>,
): RgbaImage =>
  photoOfPunched(profile, blankOf(profile), punches, { ...pose, holeMm: HOLE_MM, ink });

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
