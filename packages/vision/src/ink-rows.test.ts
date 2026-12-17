import { cardProfile, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { drawnBlankReference } from './blank-reference.js';
import { readCard, readerProfile, type RowReading } from './reader.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';

describe('reading pen marks against the card itself (#398)', () => {
  const act = readerProfile(cardProfile('cbr-v1') as CardProfile);
  const blank = drawnBlankReference(act, { rings: false });

  /** A drawn Canberra-shaped card's rows, with these scores marked in pen. */
  function read(punches: number[][], card: Partial<SyntheticCard> = {}): readonly RowReading[] {
    const result = readCard(
      syntheticCard(
        {
          punches,
          columnWidth: 60,
          noise: 6,
          width: 900,
          height: 1300,
          marking: 'ink',
          printedRings: false,
          header: 0,
          ...card,
        },
        act,
      ),
      act,
      blank,
    );
    if (!result.ok) throw new Error(result.reason);
    return result.card.rows;
  }

  const single = [0, 1, 2, 3, 5, 0, 1, 2, 3, 5].map((v) => [v]);

  it('reads one thin stroke a row', () => {
    const rows = read(single, { pen: 'stroke' });
    rows.forEach((r, i) => expect([single[i]?.[0], null]).toContain(r.value));
    expect(rows.filter((r) => r.value !== null).length).toBeGreaterThanOrEqual(7);
  });

  it('never picks one of two thin strokes in a row', () => {
    for (const ink of ['black', 'blue', 'red'] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        const punches = single.map((p, i) => (i === 4 ? [1, 3] : i === 7 ? [0, 5] : p));
        const rows = read(punches, { pen: 'stroke', ink, seed, noise: seed * 3 });
        expect(rows[4]?.value).toBeNull();
        expect(rows[7]?.value).toBeNull();
        expect(rows[4]?.flag).not.toBe('NO_PUNCH');
        expect(rows[7]?.flag).not.toBe('NO_PUNCH');
      }
    }
  }, 60_000);

  it('calls a row with no mark unmarked or unsure, never a score', () => {
    const rows = read(single.map((p, i) => (i === 3 || i === 9 ? [] : p)));
    expect(rows[3]?.value).toBeNull();
    expect(rows[9]?.value).toBeNull();
  });

  it('never calls a marked row unmarked when the same number is marked in every row', () => {
    for (const pen of ['scribble', 'stroke', { ring: 0.24 }] as const) {
      const rows = read(
        single.map(() => [0]),
        { pen },
      );
      for (const row of rows) {
        expect(row.flag).not.toBe('NO_PUNCH');
        expect([0, null]).toContain(row.value);
      }
    }
  });

  it('sends the one unmarked row to a person when every other row has the same number', () => {
    const rows = read(single.map((_, i) => (i === 6 ? [] : [0])));
    expect(rows[6]?.value).toBeNull();
  });

  it('suggests the same number marked in most rows, for a person to confirm', () => {
    // A clean ride: one 5, the rest 0s, and the last two sections not ridden.
    const ride = [0, 0, 0, 5, 0, 0, 0, 0].map((v) => [v]);
    let suggested = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const card = { pen: 'scribble', seed, noise: seed * 4, columnWidth: 40 + seed * 8 } as const;
      const rows = read([...ride, [], []], card);
      ride.forEach((p, i) => expect([p[0], null]).toContain(rows[i]?.value));
      expect(rows.slice(8).map((r) => r.value)).toEqual([null, null]);
      suggested += rows.filter((r) => r.flag === 'PROBABLE').length;
    }
    expect(suggested).toBeGreaterThan(0);
  });

  it('reads a correction: every number marked but one', () => {
    const rows = read(single.map((p, i) => (i === 2 ? [0, 1, 3, 5] : p)));
    expect(rows[2]).toMatchObject({ value: 2, inverse: true });
  });

  it('sends the whole card to a person when several rows have two marks', () => {
    const rows = read(single.map((p, i) => (i < 4 ? [0, 3] : p)));
    expect(rows.every((r) => r.value === null)).toBe(true);
  });

  it('never reads a ring as wide as the gap between two numbers as another number', () => {
    for (const radius of [0.33, 0.36, 0.4, 0.44]) {
      for (let seed = 1; seed <= 4; seed++) {
        const card = { pen: { ring: radius }, seed, noise: seed * 3, columnWidth: 40 + seed * 7 };
        read(single, card).forEach((r, i) => expect([single[i]?.[0], null]).toContain(r.value));
        // The same number in most rows, so its rings could pass for the card's own print.
        const same = single.map((p, i) => (i % 5 === 2 ? p : [1]));
        read(same, card).forEach((r, i) => expect([same[i]?.[0], null]).toContain(r.value));
      }
    }
  }, 60_000);

  it('still reads pen marks on a card with rings printed round its numbers', () => {
    const rows = read(single, { printedRings: true });
    rows.forEach((r, i) => expect([single[i]?.[0], null]).toContain(r.value));
    expect(rows.filter((r) => r.value !== null).length).toBeGreaterThanOrEqual(9);
  });
});
