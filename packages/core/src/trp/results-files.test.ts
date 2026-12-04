/**
 * Results files in the Trial Result Protocol (#146): each invented file in fixtures/trp/ is
 * imported, its results worked out again, checked against the schema and arithmetic, compared
 * with the places the file printed, and printed as the results PDF and CSV.
 *
 * The files are made up (no real riders) and cover shapes the desk rarely sees: laps and
 * sections that differ by class and day, a section dropped for the last lap, DNF, DNS, no award
 * and non-competitive riders, shared places, ties split by cleans or a ride-off, penalties and
 * time marks, a sidecar crew, a rider in two classes and riders with no riding number.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeResults } from '../results/compute.js';
import { resultsCsv, resultsHtml, thanksFromSetup } from '../results/output.js';
import { classesFromSetup, scoringFromSetup } from '../results/from-setup.js';
import { validateResults } from '../results-validation.js';
import type { EventInput } from '../results/model.js';
import { importResultsFile, publishedDifferences, type ResultsFileImport } from './import.js';

const DIR = new URL('../../../../fixtures/trp/', import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
const OPTIONS = {
  generator: { name: 'tScore', version: 'test' },
  generatedAt: '2026-12-01T10:00:00+10:00',
  status: 'final' as const,
  revision: 1,
};

const load = (file: string) =>
  importResultsFile(JSON.parse(readFileSync(new URL(file, DIR), 'utf8')) as unknown);

/** What the event store would hand the results engine for an imported file. */
function inputOf(imported: ResultsFileImport): EventInput {
  const s = imported.setup;
  return {
    id: 'imported',
    code: s.event.code,
    name: s.event.name,
    ...(s.event.club !== undefined && { club: s.event.club }),
    ...(s.event.venue !== undefined && { venue: s.event.venue }),
    days: s.days.map((d) => ({ day: d.day, date: d.date ?? '' })),
    scoring: scoringFromSetup(s),
    classes: classesFromSetup(s),
    entries: imported.entries,
    cards: imported.cards,
  };
}

describe.each(files)('results file %s', (file) => {
  const imported = load(file);
  const { results } = computeResults(inputOf(imported), OPTIONS);

  it('imports, and its results can be marked final', () => {
    expect(imported.entries.length).toBeGreaterThan(0);
    expect(results.status).toBe('final');
  });

  it('gives results that pass the schema and arithmetic checks', () => {
    const r = validateResults(results);
    expect(r.ok ? [] : r.issues).toEqual([]);
  });

  it('places every rider where the file printed them', () => {
    expect(imported.published.length).toBeGreaterThan(0);
    expect(publishedDifferences(results, imported.published)).toEqual([]);
  });

  it('prints as the results PDF and CSV', () => {
    const thanks = thanksFromSetup(imported.setup);
    const html = resultsHtml(results, {
      gaps: [],
      dates: imported.setup.days.map((d) => d.date).join(', '),
      footer: 'tScore test',
      ...(thanks && { thanks }),
    });
    expect(html).not.toContain('PROVISIONAL');
    for (const cls of results.classes) expect(html).toContain(`<h2>${cls.name} <span>`);
    for (const e of results.classes.flatMap((c) => c.entries)) {
      expect(html).toContain(e.riders.map((p) => p.name).join(' &amp; '));
    }
    const csv = resultsCsv(results);
    expect(csv.split('\r\n').filter(Boolean).length).toBeGreaterThan(results.classes.length);
  });
});

describe('the club trial (ties, DNF, DNS, no award, non-competitive)', () => {
  const imported = load('club-trial-ties-dnf-dns.json');
  const { results } = computeResults(inputOf(imported), OPTIONS);
  const t2 = results.classes.find((c) => c.name === 'Trial 2');
  const t4 = results.classes.find((c) => c.name === 'Trial 4');

  it('splits a tie on cleans and ones, and shares a place nothing splits', () => {
    expect(t2?.entries.slice(0, 2).map((e) => [e.number, e.position, e.total])).toEqual([
      [12, 1, 15],
      [11, 2, 15],
    ]);
    expect(t4?.entries.map((e) => [e.number, e.position, e.tied_with_previous ?? false])).toEqual([
      [21, 1, false],
      [22, 1, true],
      [23, 3, false],
    ]);
  });

  it('keeps penalties, and orders no award, non-competitive, DNF and DNS riders', () => {
    expect(t4?.entries.find((e) => e.number === 23)?.total).toBe(8);
    expect(t2?.entries.map((e) => [e.number, e.competition_status, e.status])).toEqual([
      [12, 'competitive', 'finished'],
      [11, 'competitive', 'finished'],
      [13, 'competitive', 'finished'],
      [15, 'competitive', 'dnf'],
      [16, 'competitive', 'dns'],
      [14, 'no_award', 'finished'],
      [17, 'non_competitive', 'finished'],
    ]);
  });

  it("keeps a non-competitive rider's counts, never their scores", () => {
    const nc = t2?.entries.find((e) => e.number === 17);
    expect(nc?.total).toBeNull();
    expect(nc?.days).toBeUndefined();
    expect(nc?.counts).toEqual({ '0': 18, '1': 4, '2': 1, '3': 0, '5': 1 });
  });

  it('says what it left out', () => {
    expect(imported.notes).toEqual(
      expect.arrayContaining([
        'Rider 15 stopped part-way through day 1 lap 2; that lap is left out.',
        expect.stringContaining('mark counts are kept instead (Rider 17)'),
      ]),
    );
  });

  it('keeps the event, club, machine and riders as the file has them', () => {
    expect(imported.setup.event).toEqual({
      name: 'Example Valley Club Trial',
      code: 'EVCT',
      club: 'Example Valley Motorcycle Club',
      venue: 'Example Park',
    });
    expect(imported.entries.find((e) => e.number === 12)).toMatchObject({
      riders: [{ givenName: 'Blair', familyName: 'Example' }],
      club: 'Example Valley MCC',
      machine: 'GasGas TXT 250',
    });
  });
});

describe('the two-day championship (laps and sections by class and day)', () => {
  const imported = load('two-day-championship.json');
  const { results } = computeResults(inputOf(imported), OPTIONS);

  it('gives each class its own laps and sections on each day', () => {
    const days = Object.fromEntries(imported.setup.classes.map((c) => [c.name, c.days]));
    expect(days).toEqual({
      Expert: { '1': { sections: 5, laps: 3 }, '2': { sections: 4, laps: 2 } },
      'Junior Lites': { '1': { sections: 5, laps: 2 }, '2': { sections: 4, laps: 2 } },
      Sidecar: { '1': { sections: 5, laps: 2 } },
    });
    expect(imported.setup.days).toEqual([
      { day: 1, date: '2026-05-02' },
      { day: 2, date: '2026-05-03' },
    ]);
  });

  it('counts a late-start penalty as time, and a tie it makes is split on cleans', () => {
    expect(imported.entries.find((e) => e.number === 2)?.penalties).toEqual([
      { points: 5, reason: 'time', note: 'Late start' },
    ]);
    const expert = results.classes.find((c) => c.name === 'Expert');
    expect(expert?.entries.map((e) => [e.number, e.position, e.total, e.status])).toEqual([
      [2, 1, 9, 'finished'],
      [1, 2, 9, 'finished'],
      [3, null, 39, 'dnf'],
    ]);
  });

  it('keeps a sidecar crew, driver first', () => {
    expect(imported.entries.find((e) => e.number === 41)?.riders).toEqual([
      { givenName: 'Pat', familyName: 'Driver' },
      { givenName: 'Quinn', familyName: 'Passenger' },
    ]);
  });

  it('says what it left out', () => {
    expect(imported.notes).toEqual(
      expect.arrayContaining([
        "Championship points aren't kept.",
        "Series details aren't kept; add the event to a series in tScore instead.",
        expect.stringContaining('other ranked list'),
      ]),
    );
  });
});

describe('the winter trial (a section dropped, a ride-off, two classes)', () => {
  const imported = load('dropped-section-ride-off.json');
  const { results } = computeResults(inputOf(imported), OPTIONS);

  it('drops section 5 from lap 3 for both classes', () => {
    expect(imported.setup.skipped_sections).toEqual([
      { day: 1, section: 5, from_lap: 3, classes: ['Clubman'] },
      { day: 1, section: 5, from_lap: 3, classes: ['Over 40'] },
    ]);
  });

  it('decides a full tie by the ride-off, and adds time marks', () => {
    const clubman = results.classes.find((c) => c.name === 'Clubman');
    expect(clubman?.entries.map((e) => [e.number, e.position, e.total])).toEqual([
      [8, 1, 3],
      [7, 2, 3],
      [9, 3, 16],
    ]);
    expect(clubman?.entries[0]?.also_in).toEqual(['Over 40']);
  });

  it('numbers riders without a riding number after the highest, and shows over time as DNF', () => {
    expect(imported.entries.map((e) => [e.number, e.status])).toEqual([
      [7, 'riding'],
      [8, 'riding'],
      [9, 'riding'],
      [10, 'dnf'],
    ]);
    expect(imported.notes).toEqual(
      expect.arrayContaining([
        expect.stringContaining('numbered them from 9'),
        'Uma Fiction is "over-time" in the file; tScore shows that as DNF.',
      ]),
    );
  });

  it('keeps section names, observers and officials for the thank-you list', () => {
    expect(imported.setup.days[0]?.section_details?.[0]).toEqual({
      section: 1,
      name: 'The Creek',
      observer: 'Wren Sample',
    });
    expect(imported.setup.officials).toEqual([{ role: 'Clerk of course', name: 'Vic Example' }]);
  });
});
