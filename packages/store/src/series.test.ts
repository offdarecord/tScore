import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import {
  DEFAULT_SERIES_POINTS,
  newEventSetup,
  withUsualClasses,
  type EntryInput,
} from '@tscore/core';
import { afterEach, describe, expect, it } from 'vitest';
import { EventLibrary } from './library.js';
import { deleteSeries, listSeries, readSeriesRound, saveSeries, SERIES_FORMAT } from './series.js';

// Invented riders only.

const libraries: EventLibrary[] = [];
afterEach(() => {
  while (libraries.length) libraries.pop()!.close();
});

function laptop() {
  const root = mkdtempSync(join(tmpdir(), 'tscore-series-'));
  const lib = new EventLibrary({
    settingsDir: join(root, 'settings'),
    eventsDir: join(root, 'Documents', 'tScore'),
    appVersion: '0.0.0-test',
  });
  libraries.push(lib);
  return lib;
}

describe('series on this laptop', () => {
  it('reads a round read-only: provisional until final, then its final results', () => {
    const lib = laptop();
    const store = lib.create({
      ...withUsualClasses(newEventSetup('2027-02-06')),
      event: { name: 'Winter Round 1', code: 'WR1' },
    });
    const before = readFileSync(join(store.folder, 'event.sqlite'));
    expect(readSeriesRound(store.folder)).toMatchObject({
      name: 'Winter Round 1',
      code: 'WR1',
      date: '2027-02-06',
      state: 'provisional',
    });
    expect(readFileSync(join(store.folder, 'event.sqlite'))).toEqual(before);
    expect(readSeriesRound(join(store.folder, 'gone')).state).toBe('missing');

    const results = { schema: 'tscore.results/1', classes: [] };
    store.markFinal(1, results);
    expect(readSeriesRound(store.folder)).toMatchObject({ state: 'final', revision: 1, results });
    store.reopenResults('A protest was upheld');
    expect(readSeriesRound(store.folder)).toMatchObject({ state: 'reopened', revision: 1 });
    expect(readSeriesRound(store.folder).results).toBeUndefined();
  });

  it('saves, lists and deletes series files, never their events', () => {
    const lib = laptop();
    const store = lib.create({
      ...withUsualClasses(newEventSetup('2027-02-06')),
      event: { name: 'R1', code: 'R1' },
    });
    const setup = {
      schema: SERIES_FORMAT,
      name: 'Winter Series 2027',
      rounds: [store.folder],
      rules: { points: DEFAULT_SERIES_POINTS, ties: 'share' as const },
    };
    const file = saveSeries(lib.eventsDir, setup);
    const second = saveSeries(lib.eventsDir, setup);
    expect(second).not.toBe(file);
    expect(listSeries(lib.eventsDir).map((s) => s.setup.name)).toEqual([
      'Winter Series 2027',
      'Winter Series 2027',
    ]);
    saveSeries(lib.eventsDir, { ...setup, name: 'Renamed' }, file);
    expect(listSeries(lib.eventsDir).map((s) => s.setup.name)).toContain('Renamed');
    deleteSeries(lib.eventsDir, file);
    deleteSeries(lib.eventsDir, join(store.folder, 'event.sqlite'));
    expect(existsSync(file)).toBe(false);
    expect(existsSync(join(store.folder, 'event.sqlite'))).toBe(true);
    // Only files in the Series folder are series, however the path is written.
    const other = join(lib.eventsDir, 'notes.json');
    writeFileSync(other, '{}');
    const roundabout = `${join(lib.eventsDir, 'Series')}${sep}..${sep}notes.json`;
    deleteSeries(lib.eventsDir, roundabout);
    saveSeries(lib.eventsDir, setup, roundabout);
    expect(readFileSync(other, 'utf8')).toBe('{}');
    expect(() => saveSeries(lib.eventsDir, { ...setup, name: '  ' })).toThrow(
      expect.objectContaining({ code: 'STORE_SERIES_NAME' }),
    );
  });
});

describe('the series class map (#383)', () => {
  it('saves "counts as" in the series file, and still opens files from before it', () => {
    const eventsDir = laptop().eventsDir;
    const rules = { points: DEFAULT_SERIES_POINTS, ties: 'share' } as const;
    const file = saveSeries(eventsDir, {
      schema: SERIES_FORMAT,
      name: 'Winter Series',
      rounds: [],
      rules,
      classMap: { 'Masters 35+': 'Masters' },
    });
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({
      classMap: { 'Masters 35+': 'Masters' },
    });
    expect(listSeries(eventsDir)[0]?.setup.classMap).toEqual({ 'Masters 35+': 'Masters' });

    // A file saved before 0.9.5 has no class map: it opens as before.
    const old = { schema: SERIES_FORMAT, name: 'Summer Series', rounds: [], rules };
    writeFileSync(join(eventsDir, 'Series', 'Summer Series.json'), JSON.stringify(old));
    const summer = listSeries(eventsDir).find((s) => s.setup.name === 'Summer Series');
    expect(summer?.setup).toEqual(old);
  });

  it('drops a class map it cannot use, keeping the rest of the series', () => {
    const eventsDir = laptop().eventsDir;
    const rules = { points: DEFAULT_SERIES_POINTS, ties: 'share' } as const;
    saveSeries(eventsDir, { schema: SERIES_FORMAT, name: 'Spring Series', rounds: [], rules });
    const file = join(eventsDir, 'Series', 'Spring Series.json');
    const bad = { 'Masters 35+': 3, Clubman: 'Clubman', Juniors: '', 'Twinshock B': 'Twinshock A' };
    writeFileSync(
      file,
      JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), classMap: bad }),
    );
    expect(listSeries(eventsDir)[0]?.setup.classMap).toEqual({ 'Twinshock B': 'Twinshock A' });
    writeFileSync(
      file,
      JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), classMap: [] }),
    );
    expect(listSeries(eventsDir)[0]?.setup).not.toHaveProperty('classMap');
  });
});

describe('the series "Same rider?" answers (#126)', () => {
  it('saves answers in the series file, keeps well-formed ones, and the latest for each pair', () => {
    const eventsDir = laptop().eventsDir;
    const rules = { points: DEFAULT_SERIES_POINTS, ties: 'share' } as const;
    const file = saveSeries(eventsDir, {
      schema: SERIES_FORMAT,
      name: 'Winter Series',
      rounds: [],
      rules,
      riders: [{ class: 'Clubman', riders: ['sam stone', 'samuel stone'], same: true }],
    });
    expect(listSeries(eventsDir)[0]?.setup.riders).toEqual([
      { class: 'Clubman', riders: ['sam stone', 'samuel stone'], same: true },
    ]);
    const riders = [
      { class: 'Clubman', riders: ['sam stone', 'samuel stone'], same: true },
      { class: 'Clubman', riders: ['samuel stone', 'sam stone'], same: false },
      { class: 'Clubman', riders: ['kai dale', 'kai dale'], same: true },
      { class: 'Clubman', riders: ['kai dale'], same: true },
      { class: 'Clubman', riders: ['jo park', 'joe park'], same: 'yes' },
      { class: 3, riders: ['jo park', 'joe park'], same: true },
      'Clubman',
    ];
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), riders }));
    // The later answer for Sam / Samuel wins (in either order); the malformed ones are dropped.
    expect(listSeries(eventsDir)[0]?.setup.riders).toEqual([
      { class: 'Clubman', riders: ['sam stone', 'samuel stone'], same: false },
    ]);
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), riders: {} }));
    expect(listSeries(eventsDir)[0]?.setup).not.toHaveProperty('riders');
  });
});

describe('a round file with licence numbers (#125)', () => {
  it('reads rider number → licences from the entry list, only with final results', () => {
    const lib = laptop();
    const store = lib.create({
      ...withUsualClasses(newEventSetup('2027-03-06')),
      event: { name: 'R2', code: 'R2' },
    });
    const entry = (number: number, riders: EntryInput['riders']): EntryInput => ({
      number,
      riders,
      competitionStatus: 'competitive',
      status: 'riding',
      classes: ['Trial 4'],
    });
    store.addEntry(entry(4, [{ givenName: 'Sam', familyName: 'Stone', licence: 'VT-10442' }]));
    store.addEntry(entry(5, [{ givenName: 'Jo', familyName: 'Park' }]));
    store.addEntry(
      entry(6, [
        { givenName: 'Ash', familyName: 'Moor', licence: 'A1' },
        { givenName: 'Bo', familyName: 'Lake' },
      ]),
    );
    expect(readSeriesRound(store.folder).licences).toBeUndefined();

    const results = { schema: 'tscore.results/1', classes: [] };
    store.markFinal(1, results);
    const round = readSeriesRound(store.folder);
    expect(round.licences).toEqual(
      new Map([
        [4, ['VT-10442']],
        [5, [null]],
        [6, ['A1', null]],
      ]),
    );
    // The final results it read still hold no licence numbers.
    expect(JSON.stringify(round.results)).not.toContain('10442');
  });
});
