import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeResults } from './compute.js';
import { DEFAULT_SCORING, type CardInput, type EntryInput, type EventInput } from './model.js';

/**
 * A rider who didn't finish a day of a multi-day event (#416), for any riders, scores and days:
 * the riders who finished are placed exactly as if the DNF riders weren't there, the DNF riders
 * are never placed, and every day's scores still show.
 */

const SCORE = fc.constantFrom(0, 1, 2, 3, 5);
const SECTIONS = 3;
const LAPS = 2;
const DAYS = [1, 2] as const;

const lapScores = fc.array(SCORE, { minLength: SECTIONS, maxLength: SECTIONS });
/** One rider: their scores for every lap of both days, and the days they didn't finish (if any). */
const riderArb = fc.record({
  laps: fc.array(fc.array(lapScores, { minLength: LAPS, maxLength: LAPS }), {
    minLength: DAYS.length,
    maxLength: DAYS.length,
  }),
  dnfDays: fc.subarray([...DAYS]),
  /** On a day not finished, how many laps' cards came in before they retired. */
  lapsBeforeRetiring: fc.integer({ min: 0, max: LAPS }),
});

const events = fc.array(riderArb, { minLength: 1, maxLength: 10 }).map((riders) => {
  const entries: EntryInput[] = riders.map((r, i) => ({
    number: i + 1,
    riders: [{ givenName: 'Rider', familyName: String(i + 1) }],
    competitionStatus: 'competitive',
    status: r.dnfDays.length > 0 ? 'dnf' : 'riding',
    ...(r.dnfDays.length > 0 && { dnfDays: r.dnfDays }),
    classes: ['Open'],
  }));
  const cards: CardInput[] = riders.flatMap((r, i) =>
    DAYS.flatMap((day) =>
      (r.laps[day - 1] ?? [])
        .slice(0, r.dnfDays.includes(day) ? r.lapsBeforeRetiring : LAPS)
        .map((scores, l) => ({ number: i + 1, day, lap: l + 1, scores })),
    ),
  );
  const input: EventInput = {
    id: '00000000-0000-4000-8000-000000000000',
    code: 'PROP',
    name: 'Property test',
    days: DAYS.map((day) => ({ day, date: `2027-01-0${day}` })),
    scoring: DEFAULT_SCORING,
    classes: [
      {
        name: 'Open',
        order: 1,
        scored: true,
        days: DAYS.map((day) => ({ day, sections: SECTIONS, laps: LAPS })),
      },
    ],
    entries,
    cards,
  };
  return { input, riders };
});

const OPTIONS = {
  generator: { name: 'tScore', version: 'test' },
  generatedAt: '2027-01-01T12:00:00+11:00',
  status: 'final' as const,
  revision: 1,
};
const entriesOf = (e: EventInput) => computeResults(e, OPTIONS).results.classes[0]!.entries;

describe('DNF on one day of a multi-day event: properties (#416)', () => {
  it('never places a DNF rider, and lists them after everyone who finished', async () => {
    await fc.assert(
      fc.property(events, ({ input }) => {
        const es = entriesOf(input);
        const firstDnf = es.findIndex((e) => e.status === 'dnf');
        for (const [i, e] of es.entries()) {
          if (e.status === 'dnf') expect(e.position).toBeNull();
          else if (firstDnf >= 0) expect(i).toBeLessThan(firstDnf);
        }
      }),
    );
  });

  it("places the riders who finished exactly as if the DNF riders weren't entered", async () => {
    await fc.assert(
      fc.property(events, ({ input }) => {
        const finishers = new Set(
          input.entries.filter((e) => e.status === 'riding').map((e) => e.number),
        );
        const alone: EventInput = {
          ...input,
          entries: input.entries.filter((e) => finishers.has(e.number)),
          cards: input.cards.filter((c) => finishers.has(c.number)),
        };
        const placed = (es: ReturnType<typeof entriesOf>) =>
          es.filter((e) => e.status === 'finished').map((e) => [e.number, e.position]);
        expect(placed(entriesOf(input))).toEqual(placed(entriesOf(alone)));
      }),
    );
  });

  it('marks exactly the days not finished, and still shows every lap ridden', async () => {
    await fc.assert(
      fc.property(events, ({ input, riders }) => {
        for (const e of entriesOf(input)) {
          const r = riders[e.number - 1]!;
          expect(e.days?.filter((d) => d.dnf).map((d) => d.day)).toEqual(r.dnfDays);
          const ridden = input.cards.filter((c) => c.number === e.number).length;
          const shown = (e.days ?? []).flatMap((d) => d.laps).filter((l) => l.sections !== null);
          expect(shown.length).toBe(ridden);
        }
      }),
    );
  });
});
