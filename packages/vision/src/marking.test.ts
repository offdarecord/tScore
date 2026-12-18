import {
  cardProfile,
  checkCardProfile,
  PUNCH_THRESHOLDS,
  readByCamera,
  type CardProfile,
} from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { blankReferenceFor, drawnBlankReference, paperReference } from './blank-reference.js';
import { readCard, readerProfile, REGIONAL_16, type ReaderProfile } from './reader.js';
import { CARD_STOCKS, syntheticCard, type SyntheticCard } from './synthetic.js';

// Cells are read as change from the blank card (#104). Drawn cards only: invented scores, and
// the blank regional card is drawn from its profile's geometry, never photographed.

const regional = cardProfile('regional-16') as CardProfile;

/** A card like the regional one, marked with a pen as earlier versions allowed (ADR 0019). */
function penMarked(style: 'pen-hole' | 'ink'): CardProfile {
  return checkCardProfile({
    ...regional,
    id: `regional-16-${style}`,
    marking_style: style,
    thresholds: { ...regional.thresholds, mark: 0.35, confidence_gap: 0.12 },
    trust: 'assisted',
  });
}

describe('the blank card reference', () => {
  it('is drawn for the regional card from its own geometry', () => {
    const ref = blankReferenceFor(REGIONAL_16);
    expect(ref.profile).toBe('regional-16');
    expect(ref.levels).toEqual(drawnBlankReference(REGIONAL_16).levels);
    expect(ref.levels.length).toBe(16 * 5 * ref.points.length);
    // The printed digit runs through the middle of every cell; the rest is paper.
    const centre = ref.points.findIndex((p) => Math.abs(p.du) + Math.abs(p.dv) < 1e-9);
    const edge = ref.points.findIndex((p) => p.dv > 0.14);
    expect(ref.levels[centre]).toBeLessThan(0.35);
    expect(ref.levels[edge]).toBeCloseTo(1, 5);
  });

  it('is plain paper for a card tScore has not been shown blank', () => {
    const other = readerProfile({ ...regional, id: 'other-16' });
    expect([...blankReferenceFor(other).levels].every((l) => l === 1)).toBe(true);
  });

  it('reads punched cards exactly as measuring darkness did', () => {
    const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 0, 0, 2];
    const frame = syntheticCard({ punches: scores.map((s) => [s]), angle: 7, shade: 0.3 });
    const drawn = readCard(frame);
    const paper = readCard(frame, REGIONAL_16, paperReference(REGIONAL_16));
    expect(drawn.ok && drawn.card.rows.map((r) => r.value)).toEqual(scores);
    expect(paper.ok && paper.card.rows.map((r) => r.value)).toEqual(scores);
  });
});

describe('punched cards only (ADR 0019)', () => {
  it('starts a new card type with the regional card’s tuned values', () => {
    expect(PUNCH_THRESHOLDS).toEqual({
      mark: regional.thresholds.mark,
      confidence_gap: regional.thresholds.confidence_gap,
      colour_channel: regional.thresholds.colour_channel,
    });
  });

  it('never reads a card type marked with a pen, so its cards are typed in', () => {
    for (const style of ['pen-hole', 'ink'] as const) {
      const profile = penMarked(style);
      expect(readByCamera(profile)).toBe(false);
      expect(() => readerProfile(profile)).toThrow(/aren't read/);
      expect(() => checkCardProfile({ ...profile, trust: 'trusted' })).toThrow(/can't be trusted/);
    }
    expect(readByCamera(regional)).toBe(true);
  });

  it('still opens the built-in Canberra card, which no event can scan', () => {
    const canberra = cardProfile('cbr-v1') as CardProfile;
    expect(canberra.marking_style).toBe('ink');
    expect(() => readerProfile(canberra)).toThrow(/aren't read/);
  });
});

describe('a section column with no header cell', () => {
  // The Canberra card's layout, punched: numbers printed with no ring round them, and a column
  // whose grey starts at the first row.
  const act = readerProfile({
    ...(cardProfile('cbr-v1') as CardProfile),
    id: 'no-header-10',
    marking_style: 'punch',
  });
  const reference = drawnBlankReference(act, { rings: false });

  /** Drawn cards of this layout, one score punched per row: rows read right, to a person, wrong. */
  function headless(card: Partial<SyntheticCard>, profile: ReaderProfile = act, cards = 8) {
    let found = 0;
    let right = 0;
    let flagged = 0;
    let wrong = 0;
    for (let seed = 1; seed <= cards; seed++) {
      let s = seed * 7919;
      const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
      const truth = Array.from(
        { length: act.rows },
        () => act.values[Math.floor(next() * act.values.length)] ?? 0,
      );
      const result = readCard(
        syntheticCard(
          {
            punches: truth.map((t) => [t]),
            angle: (next() - 0.5) * 40,
            columnWidth: 34 + next() * 40,
            shade: next() * 0.5,
            noise: next() * 20,
            paper: 190 + next() * 60,
            seed,
            width: 900,
            height: 1300,
            printedRings: false,
            header: 0,
            ...card,
          },
          profile,
        ),
        profile,
        reference,
      );
      if (!result.ok) continue;
      found++;
      result.card.rows.forEach((r, i) => {
        if (r.value === null) flagged++;
        else if (r.value === truth[i]) right++;
        else wrong++;
      });
    }
    const rows = Math.max(1, right + flagged + wrong);
    return { found: found / cards, right: right / rows, flagged: flagged / rows, wrong };
  }

  it('is found only with a card type that says so', () => {
    expect(act.headerRows).toBe(0);
    expect(REGIONAL_16.headerRows).toBe(1);
    const r = headless({});
    expect(r.found).toBe(1);
    expect(r.wrong).toBe(0);
    // Read as a column with a header cell, its rows would be a row out: never read.
    const asHeader = headless({}, { ...act, headerRows: 1 });
    expect(asHeader.found).toBe(0);
    expect(asHeader.wrong).toBe(0);
  }, 120_000);

  // Some clubs print each class on its own colour of card.
  it.each(Object.keys(CARD_STOCKS) as (keyof typeof CARD_STOCKS)[])(
    'reads holes punched in a %s card, with no wrong score',
    (stock) => {
      const r = headless({ paperColour: CARD_STOCKS[stock] }, act, 6);
      expect(r.found).toBe(1);
      expect(r.wrong).toBe(0);
      expect(r.right).toBeGreaterThan(0.95);
      const blank = headless({ punches: [], paperColour: CARD_STOCKS[stock] }, act, 6);
      expect(blank.wrong).toBe(0);
      expect(blank.right).toBe(0);
    },
    120_000,
  );
});
