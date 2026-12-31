import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  asksLap2Start,
  cardFirstLap,
  cardsOfDay,
  lapFirstRows,
  lapsOfCard,
  lapsOnCard,
  rowsForTwoLaps,
  setupAsksLap2Start,
} from './card-laps.js';
import type { EventSetup } from './generated/event-setup.js';

// Two laps on one card (#513). Invented classes only.
describe('laps on one card', () => {
  it('is one lap a card unless the event says two', () => {
    expect(lapsOnCard({})).toBe(1);
    expect(lapsOnCard({ laps_on_card: 1 })).toBe(1);
    expect(lapsOnCard({ laps_on_card: 2 })).toBe(2);
  });

  it('groups laps two at a time from lap 1, per class', () => {
    // Everyone rides 4 laps but Trial 1 rides 3 (David, 18 Dec 2026).
    expect(cardsOfDay(4, 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(cardsOfDay(3, 2)).toEqual([[1, 2], [3]]);
    expect(cardsOfDay(1, 2)).toEqual([[1]]);
    expect(cardsOfDay(3, 1)).toEqual([[1], [2], [3]]);
    expect(cardsOfDay(0, 2)).toEqual([]);
  });

  it("finds a lap's card", () => {
    expect(cardFirstLap(2, 2)).toBe(1);
    expect(cardFirstLap(3, 2)).toBe(3);
    expect(cardFirstLap(4, 2)).toBe(3);
    expect(cardFirstLap(4, 1)).toBe(4);
    expect(lapsOfCard(3, 3, 2)).toEqual([3]);
    expect(lapsOfCard(2, 4, 2)).toEqual([1, 2]);
  });

  it('starts lap 2 straight after lap 1 on a card it fills half of', () => {
    expect(lapFirstRows(2, 10, 20)).toEqual([0, 10]);
    expect(lapFirstRows(2, 10, 20, 'half_card')).toEqual([0, 10]);
    expect(asksLap2Start(10, 20)).toBe(false);
    expect(rowsForTwoLaps(10, 20)).toBe(20);
  });

  it('starts lap 2 on the row the event chose when a lap is shorter than half the card', () => {
    expect(asksLap2Start(8, 20)).toBe(true);
    // Row 9, straight after lap 1, or row 11, the second half.
    expect(lapFirstRows(2, 8, 20, 'next_row')).toEqual([0, 8]);
    expect(lapFirstRows(2, 8, 20, 'half_card')).toEqual([0, 10]);
    expect(rowsForTwoLaps(8, 20, 'half_card')).toBe(18);
    // An odd card: 7 sections on 15 rows is half, nothing to ask.
    expect(asksLap2Start(7, 15)).toBe(false);
  });

  it('needs more rows than the card has when two laps are too long', () => {
    expect(rowsForTwoLaps(10, 16)).toBe(20);
  });

  it('asks where lap 2 starts only for a class riding two laps or more', () => {
    const setup = (laps: number, sections: number): EventSetup => ({
      schema: 'tscore.event_setup/1',
      event: { name: 'Example', code: 'DEMO1', laps_on_card: 2 },
      days: [{ day: 1 }],
      classes: [{ name: 'Trial 1', days: { '1': { sections, laps } } }],
    });
    expect(setupAsksLap2Start(setup(2, 8), 20)).toBe(true);
    expect(setupAsksLap2Start(setup(1, 8), 20)).toBe(false);
    expect(setupAsksLap2Start(setup(2, 10), 20)).toBe(false);
  });

  it('puts every lap on exactly one card, in order, at most two a card', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 10 }), fc.integer({ min: 1, max: 2 }), (laps, per) => {
        const cards = cardsOfDay(laps, per);
        expect(cards.flat()).toEqual(Array.from({ length: laps }, (_, i) => i + 1));
        for (const c of cards) {
          expect(c.length).toBeLessThanOrEqual(per);
          for (const lap of c) expect(lapsOfCard(lap, laps, per)).toEqual(c);
        }
      }),
    );
  });

  it("never puts lap 2's rows over lap 1's, and keeps them on the card", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 30 }),
        fc.integer({ min: 2, max: 40 }),
        fc.constantFrom('next_row' as const, 'half_card' as const, undefined),
        (sections, rows, start) => {
          const [first, second] = lapFirstRows(2, sections, rows, start);
          expect(first).toBe(0);
          expect(second).toBeGreaterThanOrEqual(sections);
          if (rowsForTwoLaps(sections, rows, start) <= rows) {
            expect((second ?? 0) + sections).toBeLessThanOrEqual(rows);
          }
        },
      ),
    );
  });
});
