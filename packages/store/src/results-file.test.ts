/**
 * A results file saved as an event (#146): the event store holds what the import read, so the
 * results worked out from the saved event match those worked out from the file.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  classesFromSetup,
  computeResults,
  importResultsFile,
  scoringFromSetup,
  type ResultsOptions,
} from '@tscore/core';
import { afterEach, describe, expect, it } from 'vitest';
import { EventLibrary } from './library.js';

const DIR = new URL('../../../fixtures/trp/', import.meta.url);
const files = readdirSync(DIR).filter((f) => f.endsWith('.json'));
const OPTIONS: ResultsOptions = {
  generator: { name: 'tScore', version: 'test' },
  generatedAt: '2026-12-01T00:00:00Z',
  status: 'final',
  revision: 1,
};

const libraries: EventLibrary[] = [];
afterEach(() => {
  while (libraries.length) libraries.pop()!.close();
});

function library() {
  const root = mkdtempSync(join(tmpdir(), 'tscore-trp-'));
  const lib = new EventLibrary({
    settingsDir: join(root, 'settings'),
    eventsDir: join(root, 'Documents', 'tScore'),
    appVersion: '0.0.0-test',
  });
  libraries.push(lib);
  return lib;
}

describe.each(files)('the results file %s, saved as an event', (file) => {
  const imported = importResultsFile(JSON.parse(readFileSync(new URL(file, DIR), 'utf8')));

  it('gives the same results as the file itself', () => {
    const lib = library();
    const store = lib.createFromResults(imported, 'results file');
    expect(lib.current).toBe(store);
    expect(store.entries()).toHaveLength(imported.entries.length);
    const saved = computeResults(store.resultsInput(), OPTIONS).results;
    const s = imported.setup;
    const direct = computeResults(
      {
        id: store.eventId,
        code: s.event.code,
        name: s.event.name,
        ...(s.event.club !== undefined && { club: s.event.club }),
        ...(s.event.venue !== undefined && { venue: s.event.venue }),
        days: s.days.map((d) => ({ day: d.day, date: d.date ?? '' })),
        scoring: scoringFromSetup(s),
        classes: classesFromSetup(s),
        entries: imported.entries,
        cards: imported.cards,
      },
      OPTIONS,
    ).results;
    expect(saved).toEqual(direct);
    expect(store.cardLog().every((c) => c.source === 'import')).toBe(true);
  });
});

it('removes the new event again if anything in it is refused', () => {
  const lib = library();
  const imported = importResultsFile(
    JSON.parse(readFileSync(new URL('club-trial-ties-dnf-dns.json', DIR), 'utf8')),
  );
  const bad = {
    ...imported,
    cards: [...imported.cards, { ...imported.cards[0]!, scores: [9, 9, 9, 9, 9, 9] }],
  };
  expect(() => lib.createFromResults(bad, 'results file')).toThrow();
  expect(lib.current).toBeNull();
  expect(lib.recent()).toEqual([]);
  expect(existsSync(lib.folderFor(imported.setup))).toBe(false);
});
