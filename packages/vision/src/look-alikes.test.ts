import {
  CARD_PROFILES,
  cardProfile,
  isRetiredCardType,
  looksAlike,
  type CardProfile,
} from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { cardPrint, outlined, readCardByPrint } from './card-edges.js';
import type { GreyImage, RgbaImage } from './image.js';
import { blankOf, photoOfPunched } from './punched-blank.js';
import { readCard, readerProfile, type ReadResult } from './reader.js';
import { blankReferenceFromStraight } from './teach.js';

// Card types the camera could take for each other (#658): the rule in packages/core against what
// the reader does. Each card type's shipped blank is punched in code, all one score at a time: a
// card using only some of its boxes is where another design's boxes can fit every hole.

/** A reader for a card type, with its blank card. */
function readerOf(profile: CardProfile, blank: GreyImage) {
  const reader = readerProfile(profile);
  const reference = blankReferenceFromStraight(blank, profile, reader);
  const print = profile.locator === 'card-edges' ? cardPrint(blank, profile) : null;
  return (frame: RgbaImage): ReadResult =>
    print
      ? readCardByPrint(outlined(frame), print, profile, reader, reference)
      : readCard(frame, reader, reference);
}

/** The card with the same score punched on every row. */
function allOf(profile: CardProfile, blank: GreyImage, score: number): RgbaImage {
  const row = profile.grid.row_pitch * (profile.grid.on_card?.unit_mm ?? 9);
  return photoOfPunched(
    profile,
    blank,
    Array.from({ length: profile.rows }, (_, i) => ({ section: i + 1, score })),
    { angle: 2, mm: 5, holeMm: Math.min(3, row / 2), ink: (g) => 30 + (g * 205) / 255 },
  );
}

/** Whether a reading has a score that isn't the one punched, without saying it's in doubt. */
const wrong = (r: ReadResult, score: number) =>
  r.ok && r.card.rows.some((x) => x.value !== null && !x.flag && x.value !== score);

/**
 * The VIC card redrawn with its 2, 3 and 5 further out: the picture of its blank is pulled apart
 * just right of the section column.
 */
function pulledOut(by: number): { profile: CardProfile; blank: GreyImage } {
  const vic = cardProfile('regional-16') as CardProfile;
  const on = vic.grid.on_card as NonNullable<CardProfile['grid']['on_card']>;
  const blank = blankOf(vic);
  const px = blank.width / vic.card.width_mm;
  const add = Math.round(by * on.unit_mm * px);
  const cut = Math.round((on.origin_x_mm + 0.56 * on.unit_mm) * px);
  const width = blank.width + add;
  const data = new Uint8Array(width * blank.height);
  for (let y = 0; y < blank.height; y++) {
    for (let x = 0; x < width; x++) {
      const from = x < cut ? x : Math.max(cut, x - add);
      data[y * width + x] = blank.data[y * blank.width + from] ?? 0;
    }
  }
  const mm = add / px;
  return {
    blank: { width, height: blank.height, data },
    profile: {
      ...vic,
      id: 'pulled-out',
      card: { ...vic.card, width_mm: vic.card.width_mm + mm },
      columns: vic.columns.map((c) => ({
        ...c,
        across: c.across > 0 ? c.across + mm / on.unit_mm : c.across,
      })),
    },
  };
}

const READ = CARD_PROFILES.filter((p) => !isRetiredCardType(p.id));
const PAIRS = READ.flatMap((card) => READ.filter((p) => p !== card).map((as) => ({ card, as })));

describe('card types the camera could take for each other (#658)', () => {
  it.each(PAIRS)(
    'never reads a $card.name card wrong as $as.name',
    ({ card, as }) => {
      expect(looksAlike(card, as)).toBe(false);
      const blank = blankOf(card);
      const read = readerOf(as, blankOf(as));
      for (const { score } of card.columns) {
        expect(wrong(read(allOf(card, blank, score)), score), `all ${score}s`).toBe(false);
      }
    },
    60_000,
  );

  it('the rule finds every card design the reader gets wrong, and not one it gets right', () => {
    const vic = cardProfile('regional-16') as CardProfile;
    const asVic = readerOf(vic, blankOf(vic));
    const misread = (by: number) => {
      const { profile, blank } = pulledOut(by);
      const any = [2, 3, 5].some((score) => wrong(asVic(allOf(profile, blank, score)), score));
      return { any, rule: looksAlike(profile, vic) };
    };
    // A different design, its boxes a step out: read wrong, every row clear.
    for (const by of [0.3, 0.52, 0.8, 1]) expect(misread(by).rule, `out by ${by}`).toBe(true);
    expect(misread(0.52).any).toBe(true);
    // The same design measured a little differently: nothing wrong.
    expect(misread(0.05)).toEqual({ any: false, rule: false });
  }, 60_000);
});
