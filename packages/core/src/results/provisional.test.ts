import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeResults } from './compute.js';
import { DEMO_OPTIONS } from './demo-event.test-fixture.js';
import { DEFAULT_SCORING, type CardInput, type EntryInput, type EventInput } from './model.js';
import { noCardYet, placeLabels, resultsCsv, resultsHtml } from './output.js';

// Provisional ranking (#161). Invented riders only.
const provisional = { ...DEMO_OPTIONS, status: 'provisional' as const };
const LAPS = 4;
const SECTIONS = 2;

const rider = (number: number, extra: Partial<EntryInput> = {}): EntryInput => ({
  number,
  riders: [{ givenName: 'Rider', familyName: String(number) }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: ['Open'],
  ...extra,
});

/** Laps per rider, each lap's two section scores. */
function event(laps: Record<number, (number | null)[][]>, entries?: EntryInput[]): EventInput {
  return {
    id: '00000000-0000-4000-8000-000000000000',
    code: 'PROV',
    name: 'Provisional test',
    days: [{ day: 1, date: '2027-01-01' }],
    scoring: DEFAULT_SCORING,
    classes: [
      { name: 'Open', order: 1, scored: true, days: [{ day: 1, sections: SECTIONS, laps: LAPS }] },
    ],
    entries: entries ?? Object.keys(laps).map((n) => rider(Number(n))),
    cards: Object.entries(laps).flatMap(([n, ls]) =>
      ls.map((scores, i) => ({ number: Number(n), day: 1, lap: i + 1, scores })),
    ),
  };
}

const entries = (input: EventInput) =>
  computeResults(input, provisional).results.classes[0]!.entries;
const order = (input: EventInput) => entries(input).map((e) => [e.number, e.position]);
/** n laps each scoring `per` in each section. */
const laps = (n: number, per = 0) => Array.from({ length: n }, () => [per, per]);

describe('provisional ranking (#161)', () => {
  it('riders with no cards in take no places, and come after riders with scores', () => {
    // As in the issue: two riders with 3 of 4 laps in (30 and 6 points), two with nothing in.
    const input = event({ 3: laps(3, 5), 4: laps(3, 1) }, [rider(1), rider(2), rider(3), rider(4)]);
    expect(order(input)).toEqual([
      [4, 1],
      [3, 2],
      [1, null],
      [2, null],
    ]);
    expect(entries(input).map(noCardYet)).toEqual([false, false, true, true]);
  });

  it('the first rider with scores is position 1', () => {
    const r = entries(event({ 5: [[1, 1]], 9: [] }, [rider(9), rider(5)]));
    expect(r[0]).toMatchObject({ number: 5, position: 1 });
    expect(r[1]).toMatchObject({ number: 9, position: null, rank_in_competition_status: null });
  });

  it('ranks more laps in ahead of fewer, whatever the totals', () => {
    // Rider 1: 1 lap for 5. Rider 2: 4 laps for 10. Rider 3: 2 laps for 0.
    const input = event({
      1: [[5, 0]],
      2: [
        [5, 5],
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      3: [
        [0, 0],
        [0, 0],
      ],
    });
    // Rider 2 has every card in: complete, so first anyway. Make rider 2 incomplete too.
    expect(order(input)).toEqual([
      [2, 1],
      [3, 2],
      [1, 3],
    ]);
    const partial = event({
      1: [[5, 0]],
      2: [
        [5, 5],
        [0, 0],
        [0, 0],
      ],
      3: [
        [0, 0],
        [0, 0],
      ],
    });
    expect(order(partial)).toEqual([
      [2, 1], // 3 laps, 10
      [3, 2], // 2 laps, 0
      [1, 3], // 1 lap, 5
    ]);
  });

  it('with the same laps in, ranks by total then the usual tie-breaks', () => {
    const input = event({
      1: [
        [3, 0],
        [0, 0],
      ], // 3, cleans 3
      2: [
        [1, 1],
        [1, 0],
      ], // 3, cleans 1
      3: [
        [0, 0],
        [1, 0],
      ], // 1
      4: [
        [0, 0],
        [0, 0],
      ], // 0
    });
    expect(order(input)).toEqual([
      [4, 1],
      [3, 2],
      [1, 3],
      [2, 4],
    ]);
  });

  it('shares a placing on an exact tie with the same laps in, but not across laps', () => {
    const input = event({
      1: [
        [1, 0],
        [0, 0],
      ],
      2: [
        [0, 1],
        [0, 0],
      ],
      3: [[1, 0]], // same total and counts, fewer laps
    });
    const r = entries(input);
    expect(r.map((e) => [e.number, e.position, e.tied_with_previous ?? false])).toEqual([
      [1, 1, false],
      [2, 1, true],
      [3, 3, false],
    ]);
  });

  it('every card in still ranks ahead of any rider with a card missing', () => {
    const input = event({ 1: laps(4, 5), 2: laps(3, 0) });
    expect(order(input)).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it('a card in with a score undecided counts as a lap in', () => {
    const input = event({
      1: [
        [0, null],
        [0, 0],
      ],
      2: [[0, 0]],
    });
    expect(order(input)).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });

  it('a class where nobody has started: no positions, in number order', () => {
    const input = event({}, [rider(7), rider(3), rider(5)]);
    const r = entries(input);
    expect(r.map((e) => [e.number, e.position])).toEqual([
      [3, null],
      [5, null],
      [7, null],
    ]);
    expect(r.every(noCardYet)).toBe(true);
    expect(placeLabels(r)).toEqual(['', '', '']);
  });

  it('a class where everyone has finished is ranked as final results are', () => {
    const input = event({ 1: laps(4, 1), 2: laps(4, 0), 3: laps(4, 3) });
    const prov = computeResults(input, provisional).results.classes;
    const fin = computeResults(input, DEMO_OPTIONS).results.classes;
    expect(prov).toEqual(fin);
    expect(order(input)).toEqual([
      [2, 1],
      [1, 2],
      [3, 3],
    ]);
  });

  it('keeps no-card riders before DNF and DNS riders, and each competition status apart', () => {
    const input = event({ 1: [], 2: [[0, 0]], 3: [[1, 1]], 4: [], 5: [], 6: [[0, 0]] }, [
      rider(1),
      rider(2),
      rider(3, { status: 'dnf' }),
      rider(4, { status: 'dns' }),
      rider(5, { competitionStatus: 'no_award' }),
      rider(6, { competitionStatus: 'no_award' }),
    ]);
    const r = entries(input);
    expect(r.map((e) => [e.number, e.status, e.position, e.rank_in_competition_status])).toEqual([
      [2, 'finished', 1, null],
      [1, 'finished', null, null],
      [3, 'dnf', null, null],
      [4, 'dns', null, null],
      [6, 'finished', null, 1],
      [5, 'finished', null, null],
    ]);
    expect(placeLabels(r)).toEqual(['1st', '', 'DNF', 'DNS', 'NA', 'NA']);
  });

  it('never gives a non-competitive rider with no cards a rank', () => {
    const input = event({ 1: [[0, 0]], 2: [] }, [
      rider(1, { competitionStatus: 'non_competitive' }),
      rider(2, { competitionStatus: 'non_competitive' }),
    ]);
    expect(entries(input).map((e) => [e.number, e.rank_in_competition_status])).toEqual([
      [1, 1],
      [2, null],
    ]);
  });

  it('shows "No card in yet" on the PDF and the CSV, with no total', () => {
    const input = event({ 1: [[0, 1]] }, [rider(1), rider(2)]);
    const { results, gaps } = computeResults(input, provisional);
    const csv = resultsCsv(results).trimEnd().split('\r\n');
    // Place blank, status "No card in yet", 4 laps, penalties and total all blank.
    expect(csv[2]).toBe('Open,,Rider 2,,No card in yet,,,,,,,0,0,0,0,0');
    expect(csv[1]).toMatch(/^Open,1st,Rider 1,/);
    const html = resultsHtml(results, { gaps, dates: '', footer: '' });
    expect(html).toContain('No card in yet');
    expect(html).toContain('<td class="n total" rowspan="4"></td>');
  });
});

describe('provisional ranking properties (#161)', () => {
  const SCORE = fc.constantFrom(0, 1, 2, 3, 5);
  const lapsArb = fc.array(fc.array(SCORE, { minLength: SECTIONS, maxLength: SECTIONS }), {
    minLength: 0,
    maxLength: LAPS,
  });
  const events = fc
    .array(lapsArb, { minLength: 1, maxLength: 10 })
    .map((riders) => event(Object.fromEntries(riders.map((ls, i) => [i + 1, ls]))));
  const lapsIn = (input: EventInput, n: number) =>
    input.cards.filter((c: CardInput) => c.number === n).length;

  it('no-card riders never hold a place and always follow riders with cards', async () => {
    await fc.assert(
      fc.property(events, (input) => {
        const r = entries(input);
        const firstNoCard = r.findIndex((e) => lapsIn(input, e.number) === 0);
        if (firstNoCard < 0) return;
        r.slice(firstNoCard).forEach((e) => {
          expect(lapsIn(input, e.number)).toBe(0);
          expect(e.position).toBeNull();
        });
      }),
    );
  });

  it('positions start at 1 and never go down; laps in never go up', async () => {
    await fc.assert(
      fc.property(events, (input) => {
        const placed = entries(input).filter((e) => e.position !== null);
        placed.forEach((e, i) => {
          if (i === 0) expect(e.position).toBe(1);
          else {
            const prev = placed[i - 1]!;
            expect(e.position).toBeGreaterThanOrEqual(prev.position!);
            expect(lapsIn(input, e.number)).toBeLessThanOrEqual(lapsIn(input, prev.number));
            if (lapsIn(input, e.number) === lapsIn(input, prev.number)) {
              expect(e.total!).toBeGreaterThanOrEqual(prev.total!);
            }
          }
        });
      }),
    );
  });
});
