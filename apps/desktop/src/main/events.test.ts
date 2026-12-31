import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventStore } from '@tscore/store';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The event handlers over a real event file, with Electron stood in for: one press of a button
// is saved whole or not at all (#603), and the log says what happened (#604).

const { logged, paths, showOpenDialog } = vi.hoisted(() => ({
  logged: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  paths: { root: '' },
  showOpenDialog: vi.fn(),
}));
vi.mock('electron', () => ({
  app: {
    getVersion: () => '0.0.0-test',
    getLocale: () => 'en',
    getPath: (name: string) => join(paths.root, name),
    isPackaged: false,
    on: vi.fn(),
  },
  BrowserWindow: vi.fn(),
  dialog: { showOpenDialog },
  shell: { openPath: vi.fn(async () => 'no app for that') },
}));
vi.mock('electron-log/main', () => ({ default: logged }));

const SETUP = {
  schema: 'tscore.event_setup/1',
  event: { name: 'Handler Test Trial', code: 'HAND' },
  days: [{ day: 1, date: '2027-02-06' }],
  classes: [
    { name: 'Trial 4', order: 40, days: { '1': { sections: 4, laps: 2 } } },
    { name: 'Trial 4 Plus', order: 35, days: { '1': { sections: 4, laps: 2 } } },
  ],
} as const;

const line = (message: string) =>
  [...logged.info.mock.calls, ...logged.warn.mock.calls].find(([m]) => m === message)?.[1];

describe('event handlers', () => {
  let folder: string;
  let handlers: typeof import('./events').eventHandlers;

  beforeEach(async () => {
    vi.resetModules();
    vi.clearAllMocks();
    paths.root = mkdtempSync(join(tmpdir(), 'tscore-handlers-'));
    folder = join(paths.root, 'event');
    const store = EventStore.create(folder, SETUP, {
      stationId: '00000000-0000-4000-8000-00000000a001',
      appVersion: '0.0.0-test',
      operator: 'Desk 1',
      now: () => new Date(),
    });
    store.addEntry({
      number: 7,
      riders: [{ givenName: 'Sam', familyName: 'Example' }],
      club: 'Old Club',
      competitionStatus: 'competitive',
      status: 'riding',
      classes: ['Trial 4'],
    });
    store.recordCard({ number: 7, day: 1, lap: 2, scores: [0, null, null, 1], source: 'scan' });
    store.close();
    handlers = (await import('./events')).eventHandlers;
    expect(handlers.open(folder)).toMatchObject({ ok: true });
  });
  afterEach(() => {
    handlers.close();
    rmSync(paths.root, { recursive: true, force: true });
  });

  const toReview = () => {
    const r = handlers.reviewQueue();
    if (!r.ok) throw new Error(r.error.message);
    return r.value.flatMap((c) => c.sections.map((s) => s.section));
  };

  describe('one press, one save (#603)', () => {
    it('saves none of a reviewed card when one of its scores is refused', () => {
      const r = handlers.decideScores({
        number: 7,
        day: 1,
        lap: 2,
        scores: [
          { section: 2, value: 3 },
          { section: 9, value: 1 },
        ],
      });
      expect(r.ok).toBe(false);
      expect(toReview()).toEqual([2, 3]);
    });

    it('saves every score of a reviewed card together, and logs its day and lap', () => {
      const r = handlers.decideScores({
        number: 7,
        day: 1,
        lap: 2,
        scores: [
          { section: 2, value: 3 },
          { section: 3, value: 1 },
        ],
      });
      expect(r.ok).toBe(true);
      expect(toReview()).toEqual([]);
      expect(line('scan reviewed')).toMatchObject({ number: 7, day: 1, lap: 2, sections: 2 });
    });

    it('lists a reviewed card to look over again, and logs a change to it as one (#634)', () => {
      const card = { number: 7, day: 1, lap: 2 };
      const decide = (section: number, value: number) =>
        handlers.decideScores({ ...card, scores: [{ section, value }] });
      decide(2, 3);
      expect(handlers.reviewedCards()).toMatchObject({ ok: true, value: [] });
      decide(3, 1);
      expect(handlers.reviewedCards()).toMatchObject({
        ok: true,
        value: [{ ...card, scores: [0, 3, 1, 1], sections: [{ section: 2 }, { section: 3 }] }],
      });
      expect(line('reviewed card changed')).toBeUndefined();
      expect(decide(2, 2).ok).toBe(true);
      expect(line('reviewed card changed')).toMatchObject({ ...card, sections: 1 });
      expect(handlers.undoReview({ ...card, action: 'changed', sections: [2] }).ok).toBe(true);
      expect(handlers.reviewedCards()).toMatchObject({ value: [{ scores: [0, 3, 1, 1] }] });
    });

    it.each([
      ['a class the event does not have', { classes: ['No such class'] }],
      ['a day the event does not have', { status: 'dnf' as const, dnfDays: [5] }],
      ['a status tScore does not know', { status: 'asleep' as never }],
    ])("saves none of a rider's changes when a later one is refused: %s", (_what, bad) => {
      const r = handlers.updateRider(7, {
        riders: [{ givenName: 'Kim', familyName: 'Changed' }],
        club: 'New Club',
        ...bad,
      });
      expect(r.ok).toBe(false);
      expect(handlers.riders()[0]).toMatchObject({
        riders: [{ givenName: 'Sam', familyName: 'Example' }],
        club: 'Old Club',
      });
      expect(line('rider changed')).toBeUndefined();
    });

    it("saves all of a rider's changes together", () => {
      const r = handlers.updateRider(7, { club: 'New Club', classes: ['Trial 4 Plus'] });
      expect(r.ok).toBe(true);
      expect(handlers.riders()[0]).toMatchObject({ club: 'New Club', classes: ['Trial 4 Plus'] });
    });
  });

  describe('the log says what happened (#604)', () => {
    it('names the rider, points, day and lap of a penalty added and removed', () => {
      const r = handlers.addPenalty({ number: 7, points: 5, reason: 'time', day: 1, lap: 2 });
      if (!r.ok) throw new Error(r.error.message);
      const penalty = { number: 7, points: 5, reason: 'time', day: 1, lap: 2 };
      expect(line('penalty added')).toMatchObject(penalty);
      expect(handlers.removePenalty(r.value.penalties[0]!.id).ok).toBe(true);
      expect(line('penalty removed')).toMatchObject(penalty);
    });

    it.each([
      ['not-json', 'hello'],
      ['empty', ''],
    ])('says why a results file was not read: %s', async (_what, text) => {
      const file = join(paths.root, 'Sam Example.json');
      writeFileSync(file, text);
      showOpenDialog.mockResolvedValue({ canceled: false, filePaths: [file] });
      expect((await handlers.importResultsFile(null)).ok).toBe(false);
      expect(line('results file not read')).toEqual({ bytes: text.length, cause: 'not JSON' });
    });

    it('says a results file was too big', async () => {
      const file = join(paths.root, 'big.json');
      writeFileSync(file, Buffer.alloc(30_000_000));
      showOpenDialog.mockResolvedValue({ canceled: false, filePaths: [file] });
      expect((await handlers.importResultsFile(null)).ok).toBe(false);
      expect(line('results file not read')).toMatchObject({ cause: 'too big' });
    });

    it('says which backup copy failed, and why, but never where', () => {
      // A file where the second place's folder should be: the copy can't be made.
      const usb = join(paths.root, 'usb');
      writeFileSync(join(paths.root, 'userData', 'backup.json'), JSON.stringify({ folder: usb }));
      expect(handlers.backupNow().ok).toBe(true);
      expect(line('backup made, but not copied everywhere')).toMatchObject({
        eventId: expect.any(String),
        failed: [{ place: 'second', reason: 'BACKUP_PLACE_MISSING' }],
      });

      writeFileSync(usb, 'not a folder');
      logged.warn.mockClear();
      expect(handlers.backupNow().ok).toBe(true);
      const said = line('backup made, but not copied everywhere');
      expect(said.failed).toEqual([
        { place: 'second', reason: 'BACKUP_COPY_FAILED', code: expect.stringMatching(/^E[A-Z]+$/) },
      ]);
      expect(JSON.stringify(said)).not.toContain('usb');
    });
  });
});
