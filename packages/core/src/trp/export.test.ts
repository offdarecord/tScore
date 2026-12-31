/**
 * The Trial Result Protocol export: what the file says, what it must never say, and that a file
 * tScore writes imports back as exactly the same results (the invented files in fixtures/trp/,
 * the anonymised golden events in fixtures/golden/, and made-up events of every shape).
 */
import { readdirSync, readFileSync } from 'node:fs';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Results } from '../generated/results.js';
import { computeResults } from '../results/compute.js';
import { classesFromSetup, scoringFromSetup } from '../results/from-setup.js';
import {
  DEFAULT_SCORING,
  type CardInput,
  type EntryInput,
  type EventInput,
  type ResultsOptions,
} from '../results/model.js';
import { gateTieBreaks } from '../scores.js';
import { resultsFile, TSCORE_TIE_BREAKS_KEY, type TrialsResultDocument } from './export.js';
import { importResultsFile, publishedDifferences, type ResultsFileImport } from './import.js';

const OPTIONS: ResultsOptions = {
  generator: { name: 'tScore', version: 'test' },
  generatedAt: '2026-12-01T10:00:00+10:00',
  status: 'provisional',
  revision: 1,
};

function inputOf(imported: ResultsFileImport): EventInput {
  const s = imported.setup;
  return {
    id: 'imported',
    code: s.event.code,
    name: s.event.name,
    days: s.days.map((d) => ({ day: d.day, date: d.date ?? '' })),
    scoring: scoringFromSetup(s),
    classes: classesFromSetup(s),
    entries: imported.entries,
    cards: imported.cards,
  };
}

/** Write the results, read the file back, and work the results out again. */
function roundTrip(results: Results): { again: Results; imported: ResultsFileImport } {
  const file = JSON.parse(JSON.stringify(resultsFile(results))) as unknown;
  const imported = importResultsFile(file);
  return { again: computeResults(inputOf(imported), OPTIONS).results, imported };
}

/**
 * What a results page shows of each class: who, in what order, on what total and status.
 *
 * Non-competitive riders' scores and penalties are never published, so a file can't give back
 * their order among themselves, nor their marks when cards were still to come (their counts
 * then don't fill the class's laps). They are compared by who they are and their status only.
 */
const placings = (r: Results) =>
  r.classes.map((c) => ({
    name: c.name,
    days: c.days.map(({ day, laps, sections, skipped }) => ({ day, laps, sections, skipped })),
    entries: c.entries.flatMap((e) =>
      e.competition_status === 'non_competitive' ? [] : [placing(e)],
    ),
    nonCompetitive: c.entries
      .filter((e) => e.competition_status === 'non_competitive')
      .map((e) => [e.number, e.status])
      .sort(([a], [b]) => Number(a) - Number(b)),
  }));

const placing = (e: Results['classes'][number]['entries'][number]) => ({
  number: e.number,
  status: e.status,
  competition: e.competition_status,
  position: e.position,
  rank: e.rank_in_competition_status,
  tied: e.tied_with_previous ?? false,
  total: e.total,
  counts: e.counts,
  // A lap with no score decided yet is the same as no card: neither is in the file.
  laps: e.days?.map((d) =>
    d.laps.flatMap((l) => (l.sections?.some((v) => v !== null) ? [l.sections] : [])),
  ),
  penalties: e.penalties?.map((p) => [p.points, p.reason]),
});

describe('results file round trip', () => {
  const trp = new URL('../../../../fixtures/trp/', import.meta.url);
  it.each(readdirSync(trp).filter((f) => f.endsWith('.json')))('fixtures/trp/%s', (file) => {
    const first = importResultsFile(JSON.parse(readFileSync(new URL(file, trp), 'utf8')));
    const { results } = computeResults(inputOf(first), OPTIONS);
    const { again, imported } = roundTrip(results);
    expect(placings(again)).toEqual(placings(results));
    expect(publishedDifferences(again, imported.published)).toEqual([]);
    expect(again.event.scoring).toEqual(results.event.scoring);
    expect(imported.notes.filter((n) => /tie-break/i.test(n))).toEqual([]);
  });

  const golden = new URL('../../../../fixtures/golden/', import.meta.url);
  it.each(readdirSync(golden).filter((f) => f.endsWith('.json')))('fixtures/golden/%s', (file) => {
    const fixture = JSON.parse(readFileSync(new URL(file, golden), 'utf8')) as {
      event: Omit<EventInput, 'scoring'>;
    };
    const { results } = computeResults({ ...fixture.event, scoring: DEFAULT_SCORING }, OPTIONS);
    const { again } = roundTrip(results);
    expect(placings(again)).toEqual(placings(results));
  });
});

/** A small event: Expert rides 3 laps of 4, Clubman 2 laps of 3, one rider in both. */
function event(overrides: Partial<EventInput> = {}): EventInput {
  const entries: EntryInput[] = [
    rider(1, ['Expert']),
    rider(2, ['Expert'], {
      penalties: [{ points: 5, reason: 'outside_assistance', note: 'Help' }],
    }),
    rider(3, ['Expert'], { competitionStatus: 'non_competitive' }),
    rider(4, ['Clubman']),
    rider(5, ['Clubman'], { competitionStatus: 'no_award' }),
    rider(6, ['Clubman'], { status: 'dns' }),
    rider(7, ['Expert', 'Clubman']),
  ];
  const laps = (n: number, cls: string) => (cls === 'Expert' ? n <= 3 : n <= 2);
  const cards: CardInput[] = entries
    .filter((e) => e.status !== 'dns')
    .flatMap((e) =>
      [1, 2, 3]
        .filter((lap) => laps(lap, e.classes[0] ?? ''))
        .map((lap) => ({
          number: e.number,
          day: 1,
          lap,
          scores: Array.from({ length: e.classes[0] === 'Expert' ? 4 : 3 }, (_, s) =>
            (e.number + lap + s) % 3 === 0 ? 1 : 0,
          ),
        })),
    );
  return {
    id: '11111111-1111-4111-8111-111111111111',
    code: 'EXP1',
    name: 'Example Club Trial',
    club: 'Example MCC',
    venue: 'Example Park',
    days: [{ day: 1, date: '2027-02-14' }],
    scoring: DEFAULT_SCORING,
    classes: [
      { name: 'Expert', order: 1, scored: true, days: [{ day: 1, sections: 4, laps: 3 }] },
      { name: 'Clubman', order: 2, scored: true, days: [{ day: 1, sections: 3, laps: 2 }] },
    ],
    entries,
    cards,
    ...overrides,
  };
}

function rider(number: number, classes: string[], more: Partial<EntryInput> = {}): EntryInput {
  return {
    number,
    riders: [{ givenName: 'Sam', familyName: `Sample${number}`, licence: `LIC-${number}` }],
    club: 'Example MCC',
    competitionStatus: 'competitive',
    status: 'riding',
    classes,
    ...more,
  };
}

const exported = (opts: Partial<ResultsOptions> = {}, input = event()): TrialsResultDocument =>
  resultsFile(computeResults(input, { ...OPTIONS, ...opts }).results, {
    machines: new Map([[1, 'Example 300']]),
    language: 'en-AU',
  });

describe('resultsFile', () => {
  it('says what the document is: protocol, revision as text, and its status', () => {
    const doc = exported();
    expect(doc.protocol).toBe('trials-result/0.1');
    expect(doc.document).toMatchObject({
      status: 'provisional',
      version: '1',
      distribution: 'public',
      detail_level: 'sections',
      software: 'tScore test',
      language: 'en-AU',
    });
    expect(exported({ status: 'final' }).document.status).toBe('official');
    expect(exported({ status: 'final', revision: 3 }).document).toMatchObject({
      status: 'amended',
      version: '3',
    });
  });

  it('gives the event, its day and the scoring rules', () => {
    const doc = exported();
    expect(doc.event).toEqual({
      name: 'Example Club Trial',
      organiser: 'Example MCC',
      venue: 'Example Park',
      start_date: '2027-02-14',
      end_date: '2027-02-14',
    });
    expect(doc.rule_sets[0]).toMatchObject({
      direction: 'low',
      section_scale: { type: 'numeric', values: [0, 1, 2, 3, 5] },
      tie_breaks: ['most-cleans', 'most-ones', 'most-twos', 'most-threes', 'other', 'ride-off'],
      [TSCORE_TIE_BREAKS_KEY]: DEFAULT_SCORING.tieBreaks,
    });
  });

  it('lists the laps each class rides when classes ride different numbers of laps', () => {
    const laps = exported().parts.filter((p) => p.kind === 'lap');
    expect(laps.map((p) => [p.id, p.parent, p.classes])).toEqual([
      ['d1-l1', 'd1', undefined],
      ['d1-l2', 'd1', undefined],
      ['d1-l3', 'd1', ['c1']],
    ]);
  });

  it('writes a rider in two classes once, in both classes', () => {
    const doc = exported();
    expect(doc.entries.filter((e) => e.number === 7)).toHaveLength(1);
    expect(doc.entries.find((e) => e.number === 7)?.classes).toEqual(['c1', 'c2']);
    for (const k of doc.classifications) {
      expect(k.rows.map((r) => r.entry)).toContain('n7');
    }
  });

  it("leaves non-competitive riders' scores out of the file, keeping only their counts", () => {
    const nc = exported().entries.find((e) => e.number === 3);
    expect(nc?.standing).toEqual({ basis: 'non-competitive', scores_public: false });
    expect(nc?.grids).toBeUndefined();
    expect(nc?.totals).toHaveLength(1);
    expect(nc?.totals[0]).toMatchObject({ part: null, total: null, status: 'classified' });
    expect(nc?.totals[0]?.counts).toBeDefined();
  });

  it('never writes licence numbers', () => {
    expect(JSON.stringify(exported())).not.toMatch(/LIC-|licence|identifiers/i);
  });

  it('keeps junior surnames as the payload gives them', () => {
    const doc = exported({ privacy: { juniorSurnameInitialClasses: ['Clubman'] } });
    const four = doc.entries.find((e) => e.number === 4)?.people[0]?.person.name;
    expect(four).toEqual({ given: 'Sam', family: 'S.', display: 'Sam S.', as_printed: 'Sam S.' });
  });

  it('gives penalties with their reason, and the machine as printed', () => {
    const doc = exported();
    const two = doc.entries.find((e) => e.number === 2);
    const total = two?.totals.find((t) => t.part === null);
    expect(total?.penalties).toEqual([
      { code: 'outside_assistance', value: 5, unit: 'marks', reason: 'Help' },
    ]);
    expect(total?.observation).toBe((total?.total ?? 0) - 5);
    expect(doc.entries.find((e) => e.number === 1)?.machine).toEqual({ as_printed: 'Example 300' });
  });

  it('in a gate trial, the observation is the total plus the penalties it lost (ADR 0018)', () => {
    const doc = exported(
      {},
      event({
        scoring: {
          scoreValues: [0, 1, 2, 3, 5],
          direction: 'high_wins',
          tieBreaks: gateTieBreaks([0, 1, 2, 3, 5]),
          sectionRule: 'sum_of_gates',
        },
      }),
    );
    const total = doc.entries.find((e) => e.number === 2)?.totals.find((t) => t.part === null);
    expect(total?.penalties).toEqual([
      { code: 'outside_assistance', value: 5, unit: 'points', reason: 'Help' },
    ]);
    expect(total?.observation).toBe((total?.total ?? 0) + 5);
  });

  it('marks No Award riders "NA" and did-not-start riders "dns"', () => {
    const rows = exported().classifications[1]?.rows ?? [];
    expect(rows.find((r) => r.entry === 'n5')).toMatchObject({ rank: null, rank_as_printed: 'NA' });
    expect(rows.find((r) => r.entry === 'n6')).toMatchObject({ rank: null, status: 'dns' });
  });

  it('says why riders level on total were split, and marks shared places', () => {
    const level = event({
      classes: [{ name: 'Open', order: 1, scored: true, days: [{ day: 1, sections: 2, laps: 1 }] }],
      entries: [rider(1, ['Open']), rider(2, ['Open']), rider(3, ['Open'])],
      cards: [
        { number: 1, day: 1, lap: 1, scores: [2, 0] },
        { number: 2, day: 1, lap: 1, scores: [1, 1] },
        { number: 3, day: 1, lap: 1, scores: [1, 1] },
      ],
    });
    const rows = exported({}, level).classifications[0]?.rows ?? [];
    expect(rows.map((r) => [r.entry, r.rank, r.tied ?? false])).toEqual([
      ['n1', 1, false],
      ['n2', 2, true],
      ['n3', 2, true],
    ]);
    expect(rows[0]?.tie_break).toEqual({ rule: 'most-cleans', label: '1 cleans' });
    expect(rows[1]?.tie_break).toEqual({ rule: 'most-cleans', label: '0 cleans' });
  });
});

describe('results file round trip, any event', () => {
  const SCORE = fc.constantFrom(0, 1, 2, 3, 5);
  const classArb = fc.record({
    sections: fc.integer({ min: 1, max: 6 }),
    laps: fc.integer({ min: 1, max: 3 }),
  });
  const riderArb = fc.record({
    cls: fc.nat(),
    second: fc.boolean(),
    competition: fc.constantFrom('competitive', 'no_award', 'non_competitive' as const),
    dns: fc.boolean(),
    seed: fc.array(SCORE, { minLength: 60, maxLength: 60 }),
    penalty: fc.option(fc.integer({ min: 1, max: 20 }), { nil: undefined }),
  });
  const eventArb = fc.record({
    classes: fc.array(classArb, { minLength: 1, maxLength: 3 }),
    riders: fc.array(riderArb, { minLength: 1, maxLength: 12 }),
    final: fc.boolean(),
  });

  it('imports back as the same results', async () => {
    await fc.assert(
      fc.property(eventArb, ({ classes, riders, final }) => {
        const names = classes.map((_, i) => `Class ${i + 1}`);
        const entries: EntryInput[] = riders.map((r, i) => {
          const own = r.cls % classes.length;
          // A second class only where it rides the same laps and sections.
          const twin = classes.findIndex(
            (c, k) =>
              k !== own && c.laps === classes[own]?.laps && c.sections === classes[own]?.sections,
          );
          return {
            number: i + 1,
            riders: [{ givenName: 'Rider', familyName: String(i + 1) }],
            competitionStatus: r.competition,
            status: r.dns ? 'dns' : 'riding',
            classes: [
              names[own] ?? 'Class 1',
              ...(r.second && twin >= 0 ? [names[twin] ?? ''] : []),
            ],
            ...(r.penalty !== undefined &&
              !r.dns && { penalties: [{ points: r.penalty, reason: 'other' as const }] }),
          };
        });
        const cards: CardInput[] = riders.flatMap((r, i) => {
          const c = classes[r.cls % classes.length];
          if (r.dns || !c) return [];
          return Array.from({ length: c.laps }, (_, l) => ({
            number: i + 1,
            day: 1,
            lap: l + 1,
            scores: r.seed.slice(l * c.sections, (l + 1) * c.sections),
          }));
        });
        const input: EventInput = {
          id: '22222222-2222-4222-8222-222222222222',
          code: 'PROP',
          name: 'Property test',
          days: [{ day: 1, date: '2027-03-01' }],
          scoring: DEFAULT_SCORING,
          classes: classes.map((c, i) => ({
            name: names[i] ?? '',
            order: i + 1,
            scored: true,
            days: [{ day: 1, sections: c.sections, laps: c.laps }],
          })),
          entries,
          cards,
        };
        const { results } = computeResults(input, {
          ...OPTIONS,
          status: final ? 'final' : 'provisional',
        });
        const { again } = roundTrip(results);
        // Classes nobody rides aren't in the file; compare the classes that are.
        const ridden = placings(results).filter((c) => c.entries.some((e) => e.status !== 'dns'));
        const back = placings(again).filter((c) => ridden.some((r) => r.name === c.name));
        expect(back).toEqual(ridden);
      }),
      { numRuns: 150 },
    );
  });
});
