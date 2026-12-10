import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newEventSetup, withUsualClasses } from '@tscore/core';
import { afterEach, describe, expect, it } from 'vitest';
import { copyBackup } from './backup-copy.js';
import { EVENT_FILE } from './event-store.js';
import { EventLibrary } from './library.js';
import { listSeries, saveSeries, SERIES_FORMAT } from './series.js';

// Invented riders only, in temporary folders: a pretend synced Documents and a home folder.

const libraries: EventLibrary[] = [];
afterEach(() => {
  while (libraries.length) libraries.pop()!.close();
});

function laptop() {
  const root = mkdtempSync(join(tmpdir(), 'tscore-relocate-'));
  const settingsDir = join(root, 'settings');
  const oldDir = join(root, 'OneDrive', 'Documents', 'tScore');
  const newDir = join(root, 'home', 'tScore');
  let t = Date.parse('2027-02-01T09:00:00Z');
  const now = () => new Date((t += 60_000));
  /** The app before #168: events made in Documents\tScore. */
  const before = new EventLibrary({ settingsDir, eventsDir: oldDir, appVersion: '0.0.0', now });
  /** The app after: events made in the home folder, older ones still in Documents. */
  const after = new EventLibrary({
    settingsDir,
    eventsDir: newDir,
    oldEventsDir: oldDir,
    appVersion: '0.0.0',
    now,
  });
  libraries.push(before, after);
  return { root, settingsDir, oldDir, newDir, before, after };
}

function makeEvent(lib: EventLibrary, code: string, date: string) {
  const store = lib.create({
    ...withUsualClasses(newEventSetup(date)),
    event: { name: `${code} Trial`, code },
  });
  store.addEntry({
    number: 7,
    riders: [{ givenName: 'Avery', familyName: 'Stone' }],
    competitionStatus: 'competitive',
    status: 'riding',
    classes: ['Trial 1'],
  });
  writeFileSync(join(store.folder, 'cards', '7-1-1.jpg'), 'photo');
  store.backup('manual');
  const folder = store.folder;
  lib.close();
  return folder;
}

const trash = async (path: string) => rmSync(path, { recursive: true, force: true });

describe('moving events out of a synced Documents folder', () => {
  it('has nothing to move when there is no old folder', async () => {
    const { after } = laptop();
    expect(after.eventsToMove()).toEqual({ events: 0, series: 0 });
    expect(await after.moveOldEvents(trash)).toEqual({ moved: [], series: 0, leftBehind: [] });
  });

  it('copies each event, checks it, points the lists at it, then removes the original', async () => {
    const { before, after, oldDir, newDir, settingsDir } = laptop();
    const a = makeEvent(before, 'AAA', '2027-02-06');
    const b = makeEvent(before, 'BBB', '2027-03-06');
    const series = saveSeries(oldDir, {
      schema: SERIES_FORMAT,
      name: 'Club Championship',
      rounds: [a, b],
      rules: { points: [20, 17], ties: 'share' },
    });
    before.keepEvent(a);
    writeFileSync(join(oldDir, 'notes.txt'), 'not an event');
    expect(after.eventsToMove()).toEqual({ events: 2, series: 1 });
    // Manage events lists the old ones until they're moved.
    expect(after.manageList().map((e) => e.code)).toEqual(['BBB', 'AAA']);

    const removed: string[] = [];
    const report = await after.moveOldEvents(async (p) => {
      removed.push(p);
      await trash(p);
    });

    const newA = join(newDir, '2027-02-06 AAA');
    const newB = join(newDir, '2027-03-06 BBB');
    expect(report).toEqual({
      moved: [
        { from: a, to: newA },
        { from: b, to: newB },
      ],
      series: 1,
      leftBehind: [],
    });
    expect(removed).toEqual([a, b, series]);
    // Everything in the folder came too; the event file holds what was in the -wal.
    expect(readFileSync(join(newA, 'cards', '7-1-1.jpg'), 'utf8')).toBe('photo');
    expect(readdirSync(join(newA, 'backups'))).toHaveLength(1);
    const opened = after.open(newA);
    expect(opened.entries().map((e) => e.number)).toEqual([7]);
    after.close();
    // The lists point at the new folders (A first now: it was just opened).
    expect(after.recent().map((r) => [r.folder, r.missing])).toEqual([
      [newA, false],
      [newB, false],
    ]);
    expect(after.tidyPrefs().keep).toEqual([newA]);
    const moved = listSeries(newDir);
    expect(moved.map((s) => s.setup.rounds)).toEqual([[newA, newB]]);
    expect(JSON.parse(readFileSync(join(settingsDir, 'recent-events.json'), 'utf8'))).toBeTruthy();
    // The originals are gone; anything else in the old folder is left alone.
    expect(existsSync(a)).toBe(false);
    expect(existsSync(b)).toBe(false);
    expect(readdirSync(oldDir)).toEqual(['notes.txt']);
    expect(after.eventsToMove()).toEqual({ events: 0, series: 0 });
  });

  it('gives a moved event a new name if that name is already taken', async () => {
    const { before, after, newDir } = laptop();
    makeEvent(before, 'AAA', '2027-02-06');
    mkdirSync(join(newDir, '2027-02-06 AAA'), { recursive: true });
    const report = await after.moveOldEvents(trash);
    expect(report.moved[0]?.to).toBe(join(newDir, '2027-02-06 AAA (2)'));
  });

  it('leaves everything where it was if an event fails halfway through', async () => {
    const { before, after, oldDir, newDir, settingsDir } = laptop();
    const a = makeEvent(before, 'AAA', '2027-02-06');
    const b = makeEvent(before, 'BBB', '2027-03-06');
    saveSeries(oldDir, {
      schema: SERIES_FORMAT,
      name: 'Club Championship',
      rounds: [a, b],
      rules: { points: [20, 17], ties: 'share' },
    });
    // The second event's file is damaged: the first copies fine, then this one fails.
    writeFileSync(join(b, EVENT_FILE), 'this is not an event file '.repeat(200));
    rmSync(join(b, `${EVENT_FILE}-wal`), { force: true });
    rmSync(join(b, `${EVENT_FILE}-shm`), { force: true });
    const recentBefore = readFileSync(join(settingsDir, 'recent-events.json'), 'utf8');
    const removed: string[] = [];

    const failed = after.moveOldEvents(async (p) => {
      removed.push(p);
      await trash(p);
    });
    await expect(failed).rejects.toMatchObject({ code: 'STORE_EVENTS_NOT_MOVED' });
    await expect(failed).rejects.toThrow(/2027-03-06 BBB/);
    await expect(failed).rejects.toThrow(`Nothing was changed: they're all still in ${oldDir}.`);

    // Nothing removed, no copies left behind, lists untouched.
    expect(removed).toEqual([]);
    expect(existsSync(join(a, EVENT_FILE))).toBe(true);
    expect(readdirSync(newDir)).toEqual([]);
    expect(readFileSync(join(settingsDir, 'recent-events.json'), 'utf8')).toBe(recentBefore);
    expect(listSeries(oldDir).map((s) => s.setup.rounds)).toEqual([[a, b]]);
    expect(after.eventsToMove()).toEqual({ events: 2, series: 1 });
    // And the first event still opens where it was.
    expect(after.open(a).entries()).toHaveLength(1);
  });

  it('refuses while an event is open', async () => {
    const { before, after } = laptop();
    const a = makeEvent(before, 'AAA', '2027-02-06');
    after.open(a);
    await expect(after.moveOldEvents(trash)).rejects.toMatchObject({
      code: 'STORE_MOVE_WHILE_OPEN',
    });
    expect(existsSync(join(a, EVENT_FILE))).toBe(true);
  });

  it("reports an original it couldn't remove, once its copy is in use", async () => {
    const { before, after, newDir } = laptop();
    const a = makeEvent(before, 'AAA', '2027-02-06');
    const report = await after.moveOldEvents(async () => {
      throw new Error('in use');
    });
    expect(report.leftBehind).toEqual([a]);
    expect(existsSync(join(a, EVENT_FILE))).toBe(true);
    expect(existsSync(join(newDir, '2027-02-06 AAA', EVENT_FILE))).toBe(true);
    expect(after.recent()[0]?.folder).toBe(join(newDir, '2027-02-06 AAA'));
  });
});

describe('copying backups to another place', () => {
  it('copies each backup to <place>\\<event>, keeping the newest automatic ones', () => {
    const { before, root } = laptop();
    const store = before.create({
      ...withUsualClasses(newEventSetup('2027-02-06')),
      event: { name: 'Club Trial', code: 'CPY' },
    });
    writeFileSync(join(store.folder, 'cards', '7-1-1.jpg'), 'photo');
    const place = join(root, 'OneDrive', 'Documents', 'tScore backups');
    const files = [1, 2, 3].map(() => store.backup('auto'));
    for (const f of files) copyBackup(place, store.folder, f, { keep: 2 });
    const named = store.backup('manual');
    copyBackup(place, store.folder, named, { keep: 2 });
    const dir = join(place, '2027-02-06 CPY');
    expect(readdirSync(dir).sort()).toEqual(
      [...files.slice(1), named].map((f) => f.split(/[\\/]/).pop()).sort(),
    );
    // Card photos only when asked.
    expect(existsSync(join(dir, 'cards'))).toBe(false);
    copyBackup(place, store.folder, named, { keep: 2, photos: true });
    expect(readFileSync(join(dir, 'cards', '7-1-1.jpg'), 'utf8')).toBe('photo');
    expect(readdirSync(dir).some((f) => f.endsWith('.tmp'))).toBe(false);
  });
});
