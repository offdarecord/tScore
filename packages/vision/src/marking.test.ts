import {
  cardProfile,
  checkCardProfile,
  MARKING_STYLE_THRESHOLDS,
  type CardProfile,
  type MarkingStyle,
} from '@tscore/core';
import { describe, expect, it } from 'vitest';
import {
  blankReferenceFor,
  drawnBlankReference,
  paperReference,
  type BlankReference,
} from './blank-reference.js';
import type { Channel } from './image.js';
import { readCard, readerProfile, REGIONAL_16, type ReaderProfile } from './reader.js';
import { CARD_STOCKS, syntheticCard, type InkColour, type SyntheticCard } from './synthetic.js';

// Cells are read as change from the blank card (#104). Drawn cards only: invented scores, and
// the blank regional card is drawn from its profile's geometry, never photographed.

const regional = cardProfile('regional-16') as CardProfile;
const VALUES = REGIONAL_16.values;

/** A card like the regional one, marked another way, with that style's starting thresholds. */
function marked(style: MarkingStyle, channel?: Channel): CardProfile {
  const defaults = MARKING_STYLE_THRESHOLDS[style];
  return checkCardProfile({
    ...regional,
    id: `regional-16-${style}`,
    marking_style: style,
    // A pen-hole card measures a pen-hole-sized area.
    grid: { ...regional.grid, cell_radius: style === 'pen-hole' ? 0.1 : regional.grid.cell_radius },
    thresholds: {
      ...regional.thresholds,
      ...defaults,
      colour_channel: channel ?? defaults.colour_channel,
      // Never tuned on real pen or ink cards, whatever the punched card was tuned on.
      tuned_from: {
        source: 'synthetic',
        cards: 29,
        rows: 464,
        rows_read: 1,
        wrong_auto_accepts: 0,
      },
    },
    trust: 'assisted',
  });
}

/** Random cards (angle, size, light, noise, paper), read: how many rows were wrong or flagged. */
function bench(
  profile: ReaderProfile,
  reference: BlankReference,
  card: Partial<SyntheticCard>,
  cards = 12,
) {
  let wrong = 0;
  let flagged = 0;
  let rows = 0;
  let refused = 0;
  for (let seed = 1; seed <= cards; seed++) {
    let s = seed * 7919;
    const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const truth = Array.from({ length: 16 }, () => VALUES[Math.floor(next() * VALUES.length)]!);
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
          ...card,
        },
        profile,
      ),
      profile,
      reference,
    );
    if (!result.ok) {
      refused++;
      continue;
    }
    result.card.rows.forEach((r, i) => {
      rows++;
      if (r.value === null) flagged++;
      else if (r.value !== truth[i]) wrong++;
    });
  }
  return { wrong, flagged: flagged / Math.max(1, rows), refused };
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
    const other = readerProfile(marked('ink'));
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

describe('starting thresholds for each marking style', () => {
  it('keeps the regional card’s tuned values for punched cards', () => {
    expect(MARKING_STYLE_THRESHOLDS.punch).toEqual({
      mark: regional.thresholds.mark,
      confidence_gap: regional.thresholds.confidence_gap,
      colour_channel: regional.thresholds.colour_channel,
    });
  });

  it('keeps pen and ink cards assisted until they are tuned on real cards (#129)', () => {
    expect(() => checkCardProfile({ ...marked('ink'), trust: 'trusted' })).toThrow(/assisted/);
    expect(() => checkCardProfile({ ...marked('pen-hole'), trust: 'trusted' })).toThrow(/assisted/);
    const real = {
      ...marked('ink'),
      trust: 'trusted' as const,
      thresholds: {
        ...marked('ink').thresholds,
        tuned_from: { ...regional.thresholds.tuned_from, source: 'real' as const },
      },
    };
    expect(() => checkCardProfile(real)).not.toThrow();
  });
});

describe('reading pen holes and ink', () => {
  it('never counts a printed digit as a mark', () => {
    for (const style of ['pen-hole', 'ink'] as const) {
      const profile = readerProfile(marked(style));
      const frame = syntheticCard({ punches: [], marking: style }, profile);
      const drawn = readCard(frame, profile, drawnBlankReference(profile));
      expect(drawn.ok).toBe(true);
      if (!drawn.ok) continue;
      expect(drawn.card.rows.every((r) => r.flag === 'NO_PUNCH')).toBe(true);
      expect(Math.max(...drawn.card.rows.flatMap((r) => r.darkness))).toBeLessThan(0.1);
      // Measured as plain darkness, the digit alone would look an eighth marked or more.
      const plain = readCard(frame, profile, paperReference(profile));
      expect(plain.ok && Math.min(...plain.card.rows.flatMap((r) => r.darkness))).toBeGreaterThan(
        0.1,
      );
    }
  });

  it.each(['black', 'blue', 'red'] as const)(
    'reads %s ink, with no wrong scores',
    (ink) => {
      const profile = readerProfile(marked('ink'));
      const r = bench(profile, drawnBlankReference(profile), { marking: 'ink', ink });
      expect(r.wrong).toBe(0);
      expect(r.refused).toBeLessThanOrEqual(1);
      expect(r.flagged).toBeLessThan(0.1);
    },
    120_000,
  );

  it('reads blue ink in the red channel, and red ink there is never a wrong score', () => {
    const profile = readerProfile(marked('ink', 'red'));
    const reference = drawnBlankReference(profile);
    const blue = bench(profile, reference, { marking: 'ink', ink: 'blue' as InkColour }, 6);
    expect(blue.wrong).toBe(0);
    expect(blue.flagged).toBeLessThan(0.1);
    // Red ink barely shows in red: what can't be seen goes to a person, never to a wrong score.
    const red = bench(profile, reference, { marking: 'ink', ink: 'red' as InkColour }, 6);
    expect(red.wrong).toBe(0);
  }, 120_000);

  it('reads pen holes, with no wrong scores', () => {
    const profile = readerProfile(marked('pen-hole'));
    const r = bench(profile, drawnBlankReference(profile), { marking: 'pen-hole' }, 20);
    expect(r.wrong).toBe(0);
    expect(r.refused).toBeLessThanOrEqual(1);
    // Small, ragged holes are less clear than punches: more go to a person.
    expect(r.flagged).toBeLessThan(0.25);
  }, 120_000);
});

describe('reading rings and thin strokes on a pen-marked card (#398)', () => {
  // A card shaped like the Canberra one: numbers printed with no ring round them.
  const act = readerProfile(cardProfile('cbr-v1') as CardProfile);
  const reference = drawnBlankReference(act, { rings: false });

  /** Drawn Canberra-shaped cards, one score marked per row: rows read right, to a person, wrong. */
  function penBench(
    card: Partial<SyntheticCard>,
    profile: ReaderProfile = act,
    cards = 8,
    blank: BlankReference = reference,
  ) {
    let found = 0;
    let right = 0;
    let flagged = 0;
    let wrong = 0;
    let quiet = 0;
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
            marking: 'ink',
            printedRings: false,
            // The Canberra column has no header cell: its grey starts at the first row.
            header: 0,
            ...card,
          },
          profile,
        ),
        profile,
        blank,
      );
      if (!result.ok) continue;
      found++;
      result.card.rows.forEach((r, i) => {
        const at = act.values.indexOf(truth[i] ?? 0);
        quiet = Math.max(quiet, ...r.darkness.filter((_, j) => j !== at));
        if (r.value === null) flagged++;
        else if (r.value === truth[i]) right++;
        else wrong++;
      });
    }
    const rows = Math.max(1, right + flagged + wrong);
    return { found: found / cards, right: right / rows, flagged: flagged / rows, wrong, quiet };
  }

  it('looks for them on pen-marked cards only', () => {
    expect(act.penMarks).toBe(true);
    expect(REGIONAL_16.penMarks).toBe(false);
  });

  it('never reads a blank card as marked', () => {
    const blank = penBench({ punches: [] });
    expect(blank.wrong).toBe(0);
    expect(blank.right).toBe(0);
    expect(blank.quiet).toBeLessThan(0.15);
  }, 120_000);

  it.each([0.22, 0.25])(
    'reads a ring of radius %s drawn round the score',
    (radius) => {
      const r = penBench({ pen: { ring: radius } });
      expect(r.wrong).toBe(0);
      expect(r.right).toBeGreaterThan(0.95);
      // An unmarked number, even on a small, noisy picture, stays under the mark (0.35).
      expect(r.quiet).toBeLessThan(0.35);
      // Before rings were read, every row went to a person.
      expect(penBench({ pen: { ring: radius } }, { ...act, penMarks: false }).right).toBe(0);
    },
    120_000,
  );

  it('reads rings in blue ink too', () => {
    const r = penBench({ pen: { ring: 0.24 }, ink: 'blue' });
    expect(r.wrong).toBe(0);
    expect(r.right).toBeGreaterThan(0.95);
  }, 120_000);

  it.each(['black', 'blue', 'red'] as const)(
    'reads most thin %s strokes across a number, sending the rest to a person',
    (ink) => {
      const r = penBench({ pen: 'stroke', ink });
      expect(r.wrong).toBe(0);
      expect(r.right).toBeGreaterThan(0.7);
      expect(penBench({ pen: 'stroke', ink }, { ...act, penMarks: false }).right).toBe(0);
    },
    120_000,
  );

  it('never gives a wrong score for a ring too big for its cell', () => {
    // A ring this big runs through the next score's band on one side.
    const r = penBench({ pen: { ring: 0.36 } });
    expect(r.wrong).toBe(0);
  }, 120_000);

  it('still reads ink scribbled over the number', () => {
    const r = penBench({});
    expect(r.wrong).toBe(0);
    expect(r.right).toBeGreaterThan(0.95);
  }, 120_000);

  it('finds a column with no header cell, only with a card type that says so', () => {
    expect(act.headerRows).toBe(0);
    expect(REGIONAL_16.headerRows).toBe(1);
    expect(penBench({}).found).toBe(1);
    // Read as a column with a header cell, its rows would be a row out: never read.
    const asHeader = penBench({}, { ...act, headerRows: 1 });
    expect(asHeader.found).toBe(0);
    expect(asHeader.wrong).toBe(0);
  }, 120_000);

  it('reads against a blank card whose top rows are printed faintly', () => {
    // The Canberra blank's picture shows the top rows' numbers faint (#398); a real card's bold
    // numbers there would read as ink, unless each row takes its column's print.
    const faint = drawnBlankReference(act, {
      rings: false,
      faint: (section) => (section <= 4 ? 0.1 : 1),
    });
    const blank = penBench({ punches: [] }, act, 8, faint);
    expect(blank.wrong).toBe(0);
    expect(blank.right).toBe(0);
    expect(blank.quiet).toBeLessThan(0.15);
    const marked = penBench({}, act, 8, faint);
    expect(marked.wrong).toBe(0);
    expect(marked.right).toBeGreaterThan(0.95);
  }, 120_000);

  // The same card on five colours of stock (#398). Read in ordinary brightness (luma), dark ink
  // stands out on every one. Reading each card in the colour its paper is brightest in was
  // tried: it read no more, and sent blue ink on blue and red ink on red or yellow to a person.
  it.each(Object.keys(CARD_STOCKS) as (keyof typeof CARD_STOCKS)[])(
    'reads black, blue and red ink scribbled over the number on a %s card, with no wrong score',
    (stock) => {
      for (const ink of ['black', 'blue', 'red'] as const) {
        const scribbles = penBench({ paperColour: CARD_STOCKS[stock], ink }, act, 6);
        expect(scribbles.found, ink).toBe(1);
        expect(scribbles.wrong, ink).toBe(0);
        expect(scribbles.right, ink).toBeGreaterThan(0.95);
      }
      const blank = penBench({ punches: [], paperColour: CARD_STOCKS[stock] }, act, 6);
      expect(blank.wrong).toBe(0);
      expect(blank.right).toBe(0);
    },
    120_000,
  );

  it('never gives a wrong score for a thin stroke on coloured stock', () => {
    for (const stock of ['green', 'red'] as const) {
      const r = penBench({ paperColour: CARD_STOCKS[stock], pen: 'stroke' }, act, 6);
      expect(r.found).toBe(1);
      expect(r.wrong).toBe(0);
      expect(r.right).toBeGreaterThan(0.6);
    }
  }, 120_000);

  it('looks for neither against plain paper, where the printed number would look like ink', () => {
    const frame = syntheticCard(
      { punches: [], marking: 'ink', printedRings: false, header: 0, width: 900, height: 1300 },
      act,
    );
    const plain = readCard(frame, act, paperReference(act));
    const before = readCard(frame, { ...act, penMarks: false }, paperReference(act));
    expect(plain.ok).toBe(true);
    expect(plain.ok && plain.card.rows.map((r) => r.darkness)).toEqual(
      before.ok && before.card.rows.map((r) => r.darkness),
    );
  });
});
