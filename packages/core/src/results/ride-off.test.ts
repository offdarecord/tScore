import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeResults } from './compute.js';
import { DEMO_EVENT, DEMO_OPTIONS } from './demo-event.test-fixture.js';
import { DEFAULT_SCORING, type EntryInput, type EventInput } from './model.js';
import { countBackWords } from './output.js';
import {
  rideOffsInForce,
  rideOffsNeeded,
  rideOffTies,
  withRideOffs,
  type RideOffDecision,
} from './ride-off.js';

const rider = (number: number, extra: Partial<EntryInput> = {}): EntryInput => ({
  number,
  riders: [{ givenName: 'Rider', familyName: String(number) }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: ['Open'],
  ...extra,
});

/** One class, one day, 4 sections × 1 lap. */
function event(scores: Record<number, (number | null)[]>, entries?: EntryInput[]): EventInput {
  return {
    ...DEMO_EVENT,
    classes: [{ name: 'Open', order: 1, scored: true, days: [{ day: 1, sections: 4, laps: 1 }] }],
    entries: entries ?? Object.keys(scores).map((n) => rider(Number(n))),
    cards: Object.entries(scores).map(([n, s]) => ({
      number: Number(n),
      day: 1,
      lap: 1,
      scores: s,
    })),
  };
}
const results = (e: EventInput) => computeResults(e, DEMO_OPTIONS).results;
const decision = (
  numbers: number[],
  order: number[] | null,
  className = 'Open',
): RideOffDecision => ({
  className,
  numbers,
  order,
  reason: 'Ride-off on section 3',
  at: '2027-02-06T14:47:00+11:00',
});

/** The same total and the same count of every score: level after every count-back. */
const LEVEL = [0, 1, 2, 3];

describe('ride-offs needed (#437)', () => {
  it('finds a podium place shared after every count-back', () => {
    const r = results(event({ 1: [0, 0, 0, 0], 21: LEVEL, 24: [3, 2, 1, 0], 30: [5, 5, 5, 5] }));
    expect(rideOffTies(r)).toEqual([{ className: 'Open', place: 2, total: 6, numbers: [21, 24] }]);
  });

  it('needs none when count-back splits riders on the same total', () => {
    // Both on 6; No. 7 has more 0s.
    expect(rideOffTies(results(event({ 7: [0, 0, 3, 3], 8: [0, 1, 2, 3] })))).toEqual([]);
  });

  it('needs none below the podium: 4th and lower share the place', () => {
    const r = results(
      event({ 1: [0, 0, 0, 0], 2: [0, 0, 0, 1], 3: [0, 0, 0, 2], 4: LEVEL, 5: LEVEL }),
    );
    expect(r.classes[0]!.entries.map((e) => e.position)).toEqual([1, 2, 3, 4, 4]);
    expect(rideOffTies(r)).toEqual([]);
  });

  it('counts a three-way tie for 3rd, and a tie for 1st', () => {
    const third = results(
      event({ 1: [0, 0, 0, 0], 2: [0, 0, 0, 1], 3: LEVEL, 4: LEVEL, 5: LEVEL }),
    );
    expect(rideOffTies(third)).toMatchObject([{ place: 3, numbers: [3, 4, 5] }]);
    const first = results(event({ 1: LEVEL, 2: LEVEL }));
    expect(rideOffTies(first)).toMatchObject([{ place: 1, numbers: [1, 2] }]);
  });

  it('leaves out No award riders and riders with a score still to decide', () => {
    const na = results(
      event({ 1: LEVEL, 2: LEVEL }, [
        rider(1, { competitionStatus: 'no_award' }),
        rider(2, { competitionStatus: 'no_award' }),
      ]),
    );
    expect(rideOffTies(na)).toEqual([]);
    const open = computeResults(event({ 1: LEVEL, 2: [0, 1, 2, null] }), {
      ...DEMO_OPTIONS,
      status: 'provisional',
    }).results;
    expect(rideOffTies(open)).toEqual([]);
  });

  it('a recorded ride-off splits the riders and the PDF says so', () => {
    const input = event({ 21: LEVEL, 24: LEVEL });
    const ties = rideOffTies(results(input));
    const inForce = rideOffsInForce(ties, [decision([21, 24], [24, 21])]);
    expect(rideOffsNeeded(ties, inForce)).toEqual([]);
    const r = results(withRideOffs(input, inForce));
    const cls = r.classes[0]!;
    expect(cls.entries.map((e) => [e.number, e.position, e.ride_off])).toEqual([
      [24, 1, 1],
      [21, 2, 2],
    ]);
    expect(rideOffTies(r)).toEqual([]);
    expect(countBackWords(cls, r)).toEqual([
      '1st and 2nd were level on 6: 1st placed higher in the ride-off.',
    ]);
  });

  it('a place left shared needs no ride-off and stays shared', () => {
    const input = event({ 21: LEVEL, 24: LEVEL });
    const ties = rideOffTies(results(input));
    const inForce = rideOffsInForce(ties, [decision([24, 21], null)]);
    expect(inForce).toHaveLength(1);
    expect(rideOffsNeeded(ties, inForce)).toEqual([]);
    const r = results(withRideOffs(input, inForce));
    expect(r.classes[0]!.entries.map((e) => e.position)).toEqual([1, 1]);
    expect(r.classes[0]!.entries.some((e) => e.ride_off !== undefined)).toBe(false);
  });

  it('a decision for riders who are no longer level has no effect', () => {
    // No. 24's score was corrected: no longer level with No. 21, now level with No. 30.
    const input = event({ 21: LEVEL, 24: [0, 1, 2, 5], 30: [0, 1, 2, 5] });
    const ties = rideOffTies(results(input));
    expect(ties).toMatchObject([{ place: 2, numbers: [24, 30] }]);
    const stale = [decision([21, 24], [24, 21])];
    expect(rideOffsInForce(ties, stale)).toEqual([]);
    expect(rideOffsNeeded(ties, rideOffsInForce(ties, stale))).toHaveLength(1);
  });

  it('keeps each class to itself', () => {
    const input: EventInput = {
      ...event({ 1: LEVEL, 2: LEVEL }),
      classes: [
        { name: 'Open', order: 1, scored: true, days: [{ day: 1, sections: 4, laps: 1 }] },
        { name: 'Clubman', order: 2, scored: true, days: [{ day: 1, sections: 4, laps: 1 }] },
      ],
    };
    const ties = rideOffTies(results(input));
    expect(rideOffsInForce(ties, [decision([1, 2], [2, 1], 'Clubman')])).toEqual([]);
  });
});

describe('ride-off properties', () => {
  const SCORE = fc.constantFrom(0, 1, 2, 3, 5);
  const events = fc
    .array(fc.array(SCORE, { minLength: 3, maxLength: 3 }), { minLength: 2, maxLength: 10 })
    .map((rows): EventInput => ({
      ...DEMO_EVENT,
      scoring: DEFAULT_SCORING,
      classes: [{ name: 'Open', order: 1, scored: true, days: [{ day: 1, sections: 3, laps: 1 }] }],
      entries: rows.map((_, i) => rider(i + 1)),
      cards: rows.map((scores, i) => ({ number: i + 1, day: 1, lap: 1, scores })),
    }));

  it('recording every ride-off leaves none needed and moves nobody else', async () => {
    await fc.assert(
      fc.property(events, (input) => {
        const before = results(input);
        const ties = rideOffTies(before);
        for (const t of ties) expect(t.place).toBeLessThanOrEqual(3);
        // Each ride-off won in number order.
        const decisions = ties.map((t) => decision([...t.numbers], [...t.numbers]));
        const after = results(withRideOffs(input, rideOffsInForce(ties, decisions)));
        expect(rideOffTies(after)).toEqual([]);
        const tied = new Set(ties.flatMap((t) => t.numbers));
        const place = (r: typeof before) =>
          new Map(r.classes[0]!.entries.map((e) => [e.number, e.position]));
        const was = place(before);
        const now = place(after);
        for (const [number, p] of was) if (!tied.has(number)) expect(now.get(number)).toBe(p);
        for (const t of ties) {
          expect(t.numbers.map((n) => now.get(n))).toEqual(t.numbers.map((_, i) => t.place + i));
        }
      }),
    );
  });
});
