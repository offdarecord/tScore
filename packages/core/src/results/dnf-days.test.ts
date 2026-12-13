/**
 * A rider who didn't finish one day of a multi-day event (#416): they can still ride the other
 * days, whose scores show as normal, but they're unplaced overall.
 */
import { describe, expect, it } from 'vitest';
import { validateResults } from '../results-validation.js';
import { computeResults } from './compute.js';
import { DEMO_EVENT, DEMO_OPTIONS } from './demo-event.test-fixture.js';
import { isDnfOn, type CardInput, type EntryInput, type EventInput } from './model.js';
import { dnfDays, dnfWords, resultsCsv, resultsHtml } from './output.js';

const provisional = { ...DEMO_OPTIONS, status: 'provisional' as const };
const rider = (number: number, extra: Partial<EntryInput> = {}): EntryInput => ({
  number,
  riders: [{ givenName: 'Rider', familyName: String(number) }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: ['Open'],
  ...extra,
});
/** A card for every lap given: `laps[day - 1]` is how many laps the rider has in that day. */
const cards = (number: number, laps: [number, number], score = 1): CardInput[] =>
  laps.flatMap((n, d) =>
    Array.from({ length: n }, (_, l) => ({
      number,
      day: d + 1,
      lap: l + 1,
      scores: [score, score, score],
    })),
  );

/** One class over two days, 3 sections × 2 laps each day. */
function twoDay(entries: EntryInput[], cardList: CardInput[]): EventInput {
  return {
    ...DEMO_EVENT,
    days: [
      { day: 1, date: '2027-03-06' },
      { day: 2, date: '2027-03-07' },
    ],
    classes: [
      {
        name: 'Open',
        order: 1,
        scored: true,
        days: [
          { day: 1, sections: 3, laps: 2 },
          { day: 2, sections: 3, laps: 2 },
        ],
      },
    ],
    entries,
    cards: cardList,
  };
}

// Rider 1 finished both days. Rider 2 retired on day 1 after one lap but rode all of day 2.
// Rider 3 finished day 1 and retired half way through day 2. Rider 4 finished both days with
// more points than rider 2 or 3 scored in total.
const EVENT = twoDay(
  [
    rider(1),
    rider(2, { status: 'dnf', dnfDays: [1] }),
    rider(3, { status: 'dnf', dnfDays: [2] }),
    rider(4),
  ],
  [...cards(1, [2, 2], 0), ...cards(2, [1, 2], 0), ...cards(3, [2, 1], 0), ...cards(4, [2, 2], 3)],
);
const report = computeResults(EVENT, provisional);
const entries = report.results.classes[0]!.entries;
const entry = (n: number) => entries.find((e) => e.number === n)!;

describe('a rider who did not finish one day of a multi-day event (#416)', () => {
  it('leaves them unplaced overall, after everyone who finished, whatever their total', () => {
    expect(entries.map((e) => [e.number, e.status, e.position])).toEqual([
      [1, 'finished', 1],
      [4, 'finished', 2],
      [2, 'dnf', null],
      [3, 'dnf', null],
    ]);
  });

  it("still shows every day's scores, with the day they didn't finish marked DNF", () => {
    expect(entry(2).days?.map((d) => [d.day, d.dnf ?? false, d.laps.length])).toEqual([
      [1, true, 2],
      [2, false, 2],
    ]);
    expect(entry(2).days?.[1]?.laps.map((l) => l.sections)).toEqual([
      [0, 0, 0],
      [0, 0, 0],
    ]);
    // Day 1 finished, day 2 not: the day-1 total still shows.
    expect(entry(3).days?.map((d) => [d.day, d.dnf ?? false, d.total])).toEqual([
      [1, false, 0],
      [2, true, 0],
    ]);
    expect(dnfDays(entry(2))).toEqual([1]);
    expect(dnfDays(entry(3))).toEqual([2]);
  });

  it('counts the scores they did ride in their total and counts', () => {
    const r = computeResults(
      twoDay(
        [rider(2, { status: 'dnf', dnfDays: [1] })],
        [...cards(2, [1, 0], 1), ...cards(2, [0, 2], 2)],
      ),
      provisional,
    );
    const e = r.results.classes[0]!.entries[0]!;
    expect(e.total).toBe(3 + 12);
    expect(e.counts).toMatchObject({ '1': 3, '2': 6 });
  });

  it('owes a card for every lap of a day they are still riding, but not of a day they retired', () => {
    expect(report.gaps).toEqual([]);
    const missing = computeResults(
      twoDay([rider(2, { status: 'dnf', dnfDays: [1] })], cards(2, [1, 1])),
      provisional,
    );
    expect(missing.gaps).toEqual([
      { kind: 'missing_card', number: 2, className: 'Open', day: 2, lap: 2 },
    ]);
    expect(() =>
      computeResults(twoDay([rider(2, { status: 'dnf', dnfDays: [1] })], cards(2, [1, 1])), {
        ...DEMO_OPTIONS,
        status: 'final',
      }),
    ).toThrow(/can't be final/);
  });

  it('goes by the cards for a rider marked DNF before #416, who has no days', () => {
    const old = computeResults(
      twoDay(
        [rider(5, { status: 'dnf' }), rider(6, { status: 'dnf' }), rider(7, { status: 'dnf' })],
        // 5 missed laps on day 2; 6 missed all of day 1; 7 has every card in.
        [...cards(5, [2, 1]), ...cards(6, [0, 2]), ...cards(7, [2, 2])],
      ),
      provisional,
    );
    const days = old.results.classes[0]!.entries.map((e) => [e.number, dnfDays(e)] as const).sort(
      (a, b) => a[0] - b[0],
    );
    expect(days).toEqual([
      [5, [2]],
      [6, [1]],
      [7, [2]],
    ]);
    expect(old.gaps).toEqual([]);
  });

  it('ignores days their class does not ride', () => {
    const r = computeResults(
      twoDay([rider(2, { status: 'dnf', dnfDays: [1, 3] })], cards(2, [1, 2])),
      provisional,
    );
    expect(dnfDays(r.results.classes[0]!.entries[0]!)).toEqual([1]);
  });

  it('makes a payload that passes the results validator', () => {
    expect(validateResults(report.results).ok).toBe(true);
  });

  it('says which days on the screen, the CSV and the PDF', () => {
    const cls = report.results.classes[0]!;
    expect(dnfWords(cls, entry(2))).toBe('DNF day 1');
    expect(
      dnfWords(cls, { ...entry(2), days: entry(2).days!.map((d) => ({ ...d, dnf: true })) }),
    ).toBe('DNF days 1, 2');
    // Scores not published (non-competitive): just "DNF".
    const unpublished = { ...entry(2) };
    delete unpublished.days;
    expect(dnfWords(cls, unpublished)).toBe('DNF');

    const csv = resultsCsv(report.results);
    expect(csv).toContain(',DNF day 1,');
    expect(csv).toContain(',DNF day 2,');

    const html = resultsHtml(report.results, { gaps: report.gaps, dates: '', footer: '' });
    // Rider 3's day 1 total shows; their day 2 total says DNF.
    const block = html.split('<tbody').find((b) => b.includes('Rider 3'))!;
    expect(block).toContain('<td class="n daytotal" rowspan="2">0</td>');
    expect(block).toContain('<td class="n daytotal" rowspan="2">DNF</td>');
    // Rider 2 on day 2 is riding, so a missing card there would read "No card in yet".
    const short = computeResults(
      twoDay([rider(2, { status: 'dnf', dnfDays: [1] })], cards(2, [1, 1])),
      provisional,
    );
    const late = resultsHtml(short.results, { gaps: short.gaps, dates: '', footer: '' });
    expect(late).toContain(
      '<td class="lap">D2 L2</td><td class="s nocard" colspan="3">No card in yet</td>',
    );
    expect(late).toContain('<td class="lap">D1 L2</td><td class="s nocard" colspan="3"></td>');
  });

  it('says just DNF on a one-day event', () => {
    const one = computeResults(
      { ...DEMO_EVENT, entries: DEMO_EVENT.entries.map((e) => ({ ...e })) },
      provisional,
    ).results.classes.flatMap((c) => c.entries.map((e) => [c, e] as const));
    for (const [cls, e] of one.filter(([, x]) => x.status === 'dnf')) {
      expect(dnfWords(cls, e)).toBe('DNF');
    }
  });
});

describe('isDnfOn', () => {
  it('is the days marked, or every day for a DNF marked before #416', () => {
    expect(isDnfOn({ status: 'dnf', dnfDays: [1] }, 1)).toBe(true);
    expect(isDnfOn({ status: 'dnf', dnfDays: [1] }, 2)).toBe(false);
    expect(isDnfOn({ status: 'dnf' }, 2)).toBe(true);
    expect(isDnfOn({ status: 'riding' }, 1)).toBe(false);
    expect(isDnfOn({ status: 'dns' }, 1)).toBe(false);
  });
});
