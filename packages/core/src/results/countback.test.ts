import { describe, expect, it } from 'vitest';
import { computeResults } from './compute.js';
import { countBackRiders, countBacks } from './countback.js';
import { DEMO_EVENT, DEMO_OPTIONS } from './demo-event.test-fixture.js';
import type { EntryInput, EventInput } from './model.js';
import { countBackWords, resultsHtml } from './output.js';
import { gateTieBreaks } from '../scores.js';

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
const final = (e: EventInput) => computeResults(e, DEMO_OPTIONS).results;
const provisional = (e: EventInput) =>
  computeResults(e, { ...DEMO_OPTIONS, status: 'provisional' }).results;
const tieBreaks = DEMO_EVENT.scoring.tieBreaks;

describe('count-backs (#417)', () => {
  it('names the tie-break that split two riders on the same total', () => {
    // Both on 6. No. 7 has two 0s, No. 8 one 0.
    const r = final(event({ 7: [0, 0, 3, 3], 8: [0, 1, 2, 3] }));
    const cls = r.classes[0]!;
    expect(countBacks(cls, tieBreaks)).toEqual([
      { ahead: 7, behind: 8, total: 6, decidedBy: 'most_0', aheadValue: 2, behindValue: 1 },
    ]);
    expect([...countBackRiders(cls)].sort()).toEqual([7, 8]);
    expect(countBackWords(cls, r)).toEqual([
      '1st and 2nd were level on 6: 1st had more 0s (2 to 1).',
    ]);
  });

  it('goes on to later steps: more 1s, then fewer 5s', () => {
    // Level on 0s; No. 3 has more 1s.
    const ones = final(event({ 3: [0, 1, 1, 5], 4: [0, 1, 3, 3] })).classes[0]!;
    expect(countBacks(ones, tieBreaks)[0]).toMatchObject({ ahead: 3, decidedBy: 'most_1' });
    // Level on 0s, 1s, 2s and 3s; only the 5s differ (custom rule with no 3s step).
    const r = final({
      ...event({ 5: [0, 5, 5, 5], 6: [5, 5, 5, 0] }),
      scoring: { ...DEMO_EVENT.scoring, tieBreaks: ['total', 'fewest_5'] },
    });
    expect(countBacks(r.classes[0]!, ['total', 'fewest_5'])).toEqual([]); // truly level: shared
  });

  it('explains fewer 5s in words', () => {
    const r = final({
      ...event({ 1: [1, 1, 1, 5], 2: [3, 3, 2, 0] }),
      scoring: { ...DEMO_EVENT.scoring, tieBreaks: ['total', 'fewest_5'] },
    });
    expect(countBackWords(r.classes[0]!, r)).toEqual([
      '1st and 2nd were level on 8: 1st had fewer 5s (0 to 1).',
    ]);
  });

  it('uses a recorded ride-off when everything else is level', () => {
    const r = final(
      event({ 1: [0, 1, 2, 3], 2: [0, 1, 2, 3] }, [
        rider(1, { rideOff: { Open: 2 } }),
        rider(2, { rideOff: { Open: 1 } }),
      ]),
    );
    const cls = r.classes[0]!;
    expect(countBacks(cls, tieBreaks)).toMatchObject([
      { ahead: 2, behind: 1, decidedBy: 'ride_off' },
    ]);
    expect(countBackWords(cls, r)).toEqual([
      '1st and 2nd were level on 6: 1st placed higher in the ride-off.',
    ]);
  });

  it('a shared place is not a count-back; a three-way tie marks everyone placed apart', () => {
    const shared = final(event({ 1: [0, 1, 2, 3], 2: [3, 2, 1, 0] })).classes[0]!;
    expect(countBacks(shared, tieBreaks)).toEqual([]);
    expect(countBackRiders(shared).size).toBe(0);

    // Nos. 1 and 2 share 1st on every count-back; No. 3 is 3rd on 0s. All three are marked.
    const three = final(event({ 1: [0, 0, 3, 3], 2: [0, 0, 3, 3], 3: [0, 1, 2, 3] })).classes[0]!;
    expect(countBacks(three, tieBreaks)).toMatchObject([
      { ahead: 2, behind: 3, decidedBy: 'most_0' },
    ]);
    expect([...countBackRiders(three)].sort()).toEqual([1, 2, 3]);
  });

  it('leaves out No award riders and riders with a card still to come', () => {
    const na = final(
      event({ 1: [0, 0, 3, 3], 2: [0, 1, 2, 3] }, [
        rider(1, { competitionStatus: 'no_award' }),
        rider(2, { competitionStatus: 'no_award' }),
      ]),
    ).classes[0]!;
    expect(countBacks(na, tieBreaks)).toEqual([]);
    expect(countBackRiders(na).size).toBe(0);

    // No. 2 has a score undecided: placed after No. 1 by laps in, not by count-back.
    const open = provisional(event({ 1: [0, 0, 3, 0], 2: [0, 0, null, 3] })).classes[0]!;
    expect(open.entries.map((e) => [e.number, e.total, e.position])).toEqual([
      [1, 3, 1],
      [2, 3, 2],
    ]);
    expect(countBacks(open, tieBreaks)).toEqual([]);
    expect(countBackRiders(open).size).toBe(0);
  });

  it('still counts riders whose only blanks are cancelled sections', () => {
    const e = event({ 7: [0, 0, 3, 3], 8: [0, 1, 2, 3] });
    const skipped: EventInput = {
      ...e,
      classes: [
        {
          name: 'Open',
          order: 1,
          scored: true,
          days: [{ day: 1, sections: 4, laps: 1, skipped: [{ section: 4, fromLap: 1 }] }],
        },
      ],
    };
    const cls = final(skipped).classes[0]!;
    expect(countBacks(cls, tieBreaks)).toMatchObject([
      { ahead: 7, behind: 8, decidedBy: 'most_0' },
    ]);
  });

  it('works the same for a gate trial (highest total wins)', () => {
    const r = final({
      ...event({ 1: [5, 5, 0, 0], 2: [5, 5, 5, 0], 3: [5, 5, 3, 1] }),
      scoring: { ...DEMO_EVENT.scoring, direction: 'high_wins' },
    });
    const cls = r.classes[0]!;
    expect(cls.entries.map((e) => e.number)).toEqual([2, 3, 1]);
    expect(countBacks(cls, tieBreaks)).toEqual([]);
    const tie = final({
      ...event({ 1: [5, 5, 3, 0], 2: [5, 5, 2, 1] }),
      scoring: { ...DEMO_EVENT.scoring, direction: 'high_wins' },
    }).classes[0]!;
    expect(countBacks(tie, tieBreaks)).toMatchObject([
      { ahead: 1, behind: 2, decidedBy: 'most_0' },
    ]);
  });

  describe('results PDF', () => {
    const e = event({ 7: [0, 0, 3, 3], 8: [0, 1, 2, 3], 9: [3, 3, 3, 3] });
    const opts = { gaps: [], dates: '', footer: '' };

    it('marks count-back places and explains each one under the class', () => {
      const html = resultsHtml(final(e), opts);
      expect(html).toContain('<td class="place">1st*</td>');
      expect(html).toContain('<td class="place">2nd*</td>');
      expect(html).toContain('<td class="place">3rd</td>');
      expect(html).toContain(
        '* Placed on count-back. 1st and 2nd were level on 6: 1st had more 0s (2 to 1).',
      );
    });

    it('marks them while provisional too, once every rider in the tie is in', () => {
      const html = resultsHtml(provisional(e), {
        ...opts,
        gaps: [{ kind: 'missing_card', number: 9, className: 'Open', day: 1, lap: 2 }],
      });
      expect(html).toContain('PROVISIONAL');
      expect(html).toContain('<td class="place">1st*</td>');
      expect(html).toContain('<td class="place">2nd*</td>');
      expect(html).toContain(
        '* Placed on count-back. 1st and 2nd were level on 6: 1st had more 0s (2 to 1).',
      );
    });

    it('a gate trial says who had more 11s', () => {
      const gate: EventInput = {
        ...event({ 7: [11, 11, 0, 0], 8: [11, 10, 1, 0], 9: [5, 5, 5, 5] }),
        scoring: {
          ...DEMO_EVENT.scoring,
          direction: 'high_wins',
          sectionRule: 'sum_of_gates',
          tieBreaks: ['total', ...gateTieBreaks([0, 1, 2, 3, 5]), 'ride_off'],
        },
      };
      const html = resultsHtml(provisional(gate), opts);
      expect(html).toContain('<td class="place">1st*</td>');
      expect(html).toContain('1st and 2nd were level on 22: 1st had more 11s (2 to 1).');
    });

    it('no mark while a rider in the tie still has a score to decide', () => {
      const open = event({ 7: [0, 0, 3, 3], 8: [0, 1, 2, null], 9: [3, 3, 3, 3] });
      const html = resultsHtml(provisional(open), opts);
      expect(html).not.toContain('1st*');
      expect(html).not.toContain('Placed on count-back');
    });
  });
});
