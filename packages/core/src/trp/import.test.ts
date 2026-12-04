import { describe, expect, it } from 'vitest';
import { computeResults } from '../results/compute.js';
import { classesFromSetup, scoringFromSetup } from '../results/from-setup.js';
import { eventCode, importResultsFile, publishedDifferences, ResultsFileError } from './import.js';

// Invented riders only.

type Doc = Record<string, unknown>;

/** A one-day, two-lap, three-section file with one class, built up by each test. */
function doc(over: Doc = {}, entries?: unknown[]): Doc {
  return {
    protocol: 'trials-result/0.1',
    document: { detail_level: 'sections' },
    event: { name: 'Example Test Trial', start_date: '2026-02-01' },
    parts: [
      { id: 'l1', kind: 'lap' },
      { id: 'l2', kind: 'lap' },
    ],
    classes: [{ id: 'c', name: 'Clubman' }],
    entries: entries ?? [
      {
        id: 'a',
        number: 1,
        kind: 'solo',
        people: [{ role: 'rider', person: { name: { as_printed: 'Avery Stone' } } }],
        classes: ['c'],
        grids: [
          { part: 'l1', values: [0, 1, 2] },
          { part: 'l2', values: [0, 0, 5] },
        ],
      },
    ],
    ...over,
  };
}

const problemsOf = (data: unknown): readonly string[] => {
  try {
    importResultsFile(data);
  } catch (err) {
    if (err instanceof ResultsFileError) return err.problems;
    throw err;
  }
  return [];
};

describe('importResultsFile', () => {
  it('reads a plain file: names split from the printed name, default scoring', () => {
    const r = importResultsFile(doc());
    expect(r.entries).toEqual([
      {
        number: 1,
        riders: [{ givenName: 'Avery', familyName: 'Stone' }],
        competitionStatus: 'competitive',
        status: 'riding',
        classes: ['Clubman'],
      },
    ]);
    expect(r.cards).toEqual([
      { number: 1, day: 1, lap: 1, scores: [0, 1, 2] },
      { number: 1, day: 1, lap: 2, scores: [0, 0, 5] },
    ]);
    expect(r.setup.scoring).toEqual({
      score_values: [0, 1, 2, 3, 5],
      direction: 'low_wins',
      tie_breaks: ['total', 'most_0', 'most_1', 'most_2', 'most_3', 'fewest_5', 'ride_off'],
    });
    expect(r.setup.days).toEqual([{ day: 1, date: '2026-02-01' }]);
  });

  it("refuses a file that isn't a results file", () => {
    expect(() => importResultsFile([])).toThrow(ResultsFileError);
    expect(() => importResultsFile({ protocol: 'tscore.results/1' })).toThrow(
      /isn't a Trial Result Protocol results file. It says it is "tscore.results\/1"/,
    );
    try {
      importResultsFile({});
    } catch (err) {
      expect((err as ResultsFileError).code).toBe('IMPORT_NOT_RESULTS_FILE');
    }
  });

  it('notes a later draft of the protocol, and still reads it', () => {
    const r = importResultsFile(doc({ protocol: 'trials-result/0.2' }));
    expect(r.notes).toContain(
      'The file is trials-result/0.2; tScore was checked against trials-result/0.1.',
    );
  });

  it("can't import a file of totals or placings only", () => {
    expect(problemsOf(doc({ document: { detail_level: 'totals' } }))[0]).toMatch(
      /only totals, not every section's score/,
    );
  });

  it("can't import timed events, teams, or more than two classes", () => {
    expect(problemsOf(doc({ rule_sets: [{ id: 'r', basis: 'time', direction: 'low' }] }))).toEqual([
      'The event is scored on time; tScore scores sections.',
    ]);
    expect(problemsOf(doc({}, [{ id: 't', number: 4, kind: 'team', classes: ['c'] }]))).toEqual([
      'Rider 4 is a team; tScore scores riders and sidecar crews, not teams.',
    ]);
    expect(
      problemsOf(doc({}, [{ id: 'x', number: 5, kind: 'solo', classes: ['a', 'b', 'c'] }])),
    ).toEqual(['Rider 5 is in 3 classes; tScore allows one or two.']);
  });

  it('refuses a missed section for a finisher, but drops a part lap for a DNF rider', () => {
    const grids = [
      { part: 'l1', values: [0, 'MS', 2] },
      { part: 'l2', values: [0, 0, 5] },
    ];
    const rider = (status: string) => ({
      id: 'a',
      number: 1,
      classes: ['c'],
      people: [{ role: 'rider', person: { name: { given: 'Avery', family: 'Stone' } } }],
      grids,
      totals: [{ part: null, status }],
    });
    // A second, clean finisher shows the class rode section 2.
    const other = {
      id: 'b',
      number: 2,
      classes: ['c'],
      grids: [
        { part: 'l1', values: [0, 0, 0] },
        { part: 'l2', values: [0, 0, 0] },
      ],
    };
    expect(problemsOf(doc({}, [rider('classified'), other]))).toEqual([
      'Rider 1 has no usable score for day 1 lap 1 section 2 ("MS"). tScore needs a score for every section a finisher rode.',
    ]);
    const dnf = importResultsFile(doc({}, [rider('dnf'), other]));
    expect(dnf.cards.filter((c) => c.number === 1).map((c) => c.lap)).toEqual([2]);
    expect(dnf.notes).toContain(
      'Rider 1 stopped part-way through day 1 lap 1; that lap is left out.',
    );
  });

  it("can't hold a section that comes back after being dropped", () => {
    const entries = [
      {
        id: 'a',
        number: 1,
        classes: ['c'],
        grids: [
          { part: 'l1', values: [0, 1, null] },
          { part: 'l2', values: [0, 1, 2] },
        ],
      },
    ];
    expect(problemsOf(doc({}, entries))).toContain(
      'Class "Clubman", day 1: section 3 isn\'t ridden on lap 1 but is ridden on a later lap. tScore can only drop a section from a lap onwards.',
    );
  });

  it("can't hold more sections a lap than tScore's cards, or a score it can't keep", () => {
    const long = [
      { id: 'a', number: 1, classes: ['c'], grids: [{ part: 'l1', values: Array(20).fill(0) }] },
    ];
    expect(problemsOf(doc({}, long))[0]).toMatch(/rides 20 sections a lap .* hold up to 16/);
    const odd = [
      { id: 'a', number: 1, classes: ['c'], grids: [{ part: 'l1', values: [0, 1.5, 100] }] },
    ];
    expect(problemsOf(doc({}, odd))).toEqual([
      "Scores of 1.5, 100 can't be held: tScore scores are whole numbers from 0 to 99.",
    ]);
  });

  it('allows scores outside the usual scale, and says so', () => {
    const tens = [
      { id: 'a', number: 1, classes: ['c'], grids: [{ part: 'l1', values: [0, 10, 20] }] },
    ];
    const r = importResultsFile(doc({}, tens));
    expect(r.setup.scoring?.score_values).toEqual([0, 1, 2, 3, 5, 10, 20]);
    expect(r.notes).toContain(
      'Scores of 10, 20 are in the file, so tScore allows them for this event.',
    );
  });

  it('reads high-wins scoring and its tie-breaks, and lists the ones it drops', () => {
    const r = importResultsFile(
      doc(
        {
          rule_sets: [
            {
              id: 'r',
              basis: 'points-earned',
              direction: 'high',
              section_scale: { type: 'numeric', values: [0, 10, 20, 30] },
              tie_breaks: ['most-of-each-value', 'furthest-clean', 'ride-off'],
            },
          ],
        },
        [{ id: 'a', number: 1, classes: ['c'], grids: [{ part: 'l1', values: [0, 10, 30] }] }],
      ),
    );
    expect(r.setup.scoring).toEqual({
      score_values: [0, 10, 20, 30],
      direction: 'high_wins',
      tie_breaks: ['total', 'most_0', 'most_10', 'most_20', 'ride_off'],
    });
    expect(r.notes).toContain("Tie-breaks tScore can't apply are left out: furthest-clean.");
  });

  it('needs a date and a name for the event', () => {
    expect(problemsOf(doc({ event: {} }))).toEqual([
      'The event has no name.',
      'Day 1 has no date.',
    ]);
  });

  it('refuses scores for heats or finals, which are not laps', () => {
    const parts = [{ id: 'q', kind: 'qualifying', label: 'Qualifying' }];
    const entries = [
      { id: 'a', number: 1, classes: ['c'], grids: [{ part: 'q', values: [0, 1] }] },
    ];
    expect(problemsOf(doc({ parts }, entries))).toEqual([
      'Rider 1 has scores for a qualifying ("Qualifying"); tScore holds days of laps only.',
    ]);
  });

  it('splits a printed "Family, Given" name', () => {
    const r = importResultsFile(
      doc({}, [
        {
          id: 'a',
          number: 1,
          classes: ['c'],
          people: [{ role: 'rider', person: { name: { as_printed: 'STONE, Avery' } } }],
          grids: [{ part: 'l1', values: [0] }],
        },
      ]),
    );
    expect(r.entries[0]?.riders).toEqual([{ givenName: 'Avery', familyName: 'STONE' }]);
  });

  it('gives unique class names and numbers', () => {
    const r = importResultsFile(
      doc(
        {
          classes: [
            { id: 'a', name: 'Open' },
            { id: 'b', name: 'OPEN' },
          ],
        },
        [
          { id: 'x', number: 3, classes: ['a'], grids: [{ part: 'l1', values: [0] }] },
          { id: 'y', number: 3, classes: ['b'], grids: [{ part: 'l1', values: [1] }] },
        ],
      ),
    );
    expect(r.setup.classes.map((c) => c.name)).toEqual(['Open', 'OPEN (2)']);
    expect(r.entries.map((e) => e.number)).toEqual([3, 4]);
  });
});

describe('publishedDifferences', () => {
  it('lists where the places tScore works out differ from the sheet', () => {
    const r = importResultsFile(
      doc(
        {
          classifications: [
            {
              id: 'k',
              kind: 'class',
              classes: ['c'],
              rows: [
                { entry: 'b', rank: 1, value: 0 },
                { entry: 'a', rank: 2, value: 7 },
              ],
            },
          ],
        },
        [
          { id: 'a', number: 1, classes: ['c'], grids: [{ part: 'l1', values: [0, 1] }] },
          { id: 'b', number: 2, classes: ['c'], grids: [{ part: 'l1', values: [0, 2] }] },
        ],
      ),
    );
    const s = r.setup;
    const { results } = computeResults(
      {
        id: 'x',
        code: s.event.code,
        name: s.event.name,
        days: [{ day: 1, date: '2026-02-01' }],
        scoring: scoringFromSetup(s),
        classes: classesFromSetup(s),
        entries: r.entries,
        cards: r.cards,
      },
      {
        generator: { name: 'tScore', version: 't' },
        generatedAt: '',
        status: 'final',
        revision: 1,
      },
    );
    expect(publishedDifferences(results, r.published)).toEqual([
      'Clubman, rider 2: total 2 here, 0 on the sheet.',
      'Clubman, rider 2: placed 2 here, 1 on the sheet.',
      'Clubman, rider 1: total 1 here, 7 on the sheet.',
      'Clubman, rider 1: placed 1 here, 2 on the sheet.',
    ]);
  });
});

describe('eventCode', () => {
  it('makes a short code from the name', () => {
    expect(eventCode('Tasmanian Classic Trial')).toBe('TCT');
    expect(eventCode('2026 Example Round 3')).toBe('2026ER3');
    expect(eventCode('X')).toBe('XRESULTS');
    expect(eventCode('Über-Trial 1a')).toBe('UT1');
  });
});
