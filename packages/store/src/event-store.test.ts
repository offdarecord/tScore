import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { computeResults, DEFAULT_SCORING, type EntryInput, type EventInput } from '@tscore/core';
import { afterEach, describe, expect, it } from 'vitest';
import { NewerFileError, SetupError, StoreError } from './errors.js';
import {
  DISCARDED_REASON,
  EVENT_FILE,
  EventStore,
  MISSED_REASON,
  type ScoreSource,
  UNREAD_REASON,
} from './event-store.js';
import { SCHEMA_VERSION } from './migrations.js';
import { SETUP, tempFolder, testContext } from './test-support.js';

const open: EventStore[] = [];
afterEach(() => {
  while (open.length) open.pop()!.close();
});
const track = (s: EventStore) => (open.push(s), s);
const newEvent = () => track(EventStore.create(tempFolder(), SETUP, testContext()));

const rider = (number: number, extra: Partial<EntryInput> = {}): EntryInput => ({
  number,
  riders: [{ givenName: 'Rider', familyName: String(number) }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: ['Trial 4'],
  ...extra,
});
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    return (err as StoreError).code;
  }
  return 'no error';
};

describe('creating and opening an event', () => {
  it('makes the event folder and reopens it with the same setup', () => {
    const store = newEvent();
    const { folder, eventId } = store;
    store.close();
    open.pop();
    expect(readdirSync(folder).sort()).toEqual(['backups', 'cards', EVENT_FILE, 'exports'].sort());
    const again = track(EventStore.open(folder, testContext()));
    expect(again.eventId).toBe(eventId);
    expect(again.setup.event).toMatchObject({
      name: 'Store Test Trial',
      code: 'STORE',
      id: eventId,
    });
  });

  it('saves in WAL mode, so a committed change survives a crash', () => {
    const store = newEvent();
    const db = new DatabaseSync(join(store.folder, EVENT_FILE));
    expect(db.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' });
    expect(db.prepare('PRAGMA user_version').get()).toEqual({ user_version: SCHEMA_VERSION });
    db.close();
  });

  it('refuses a folder that already has files in it', () => {
    const folder = newEvent().folder;
    expect(code(() => EventStore.create(folder, SETUP, testContext()))).toBe(
      'STORE_FOLDER_NOT_EMPTY',
    );
  });

  it('refuses an invalid setup, saying what is wrong', () => {
    expect(() => EventStore.create(tempFolder(), { ...SETUP, classes: [] }, testContext())).toThrow(
      /event setup isn't valid/,
    );
  });

  it('refuses a folder with no event in it', () => {
    expect(code(() => EventStore.open(tempFolder(), testContext()))).toBe('STORE_NOT_AN_EVENT');
  });

  it('refuses a file saved by a newer tScore, and leaves it untouched', () => {
    const store = newEvent();
    const folder = store.folder;
    store.close();
    open.pop();
    const db = new DatabaseSync(join(folder, EVENT_FILE));
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
    db.close();
    expect(() => EventStore.open(folder, testContext())).toThrow(NewerFileError);
    const check = new DatabaseSync(join(folder, EVENT_FILE));
    expect(check.prepare('PRAGMA user_version').get()).toEqual({
      user_version: SCHEMA_VERSION + 1,
    });
    check.close();
  });

  it('refuses a file that is not a tScore event', () => {
    const folder = tempFolder();
    EventStore.create(folder, SETUP, testContext()).close();
    writeFileSync(join(folder, EVENT_FILE), 'not a database at all, just some text '.repeat(200));
    expect(() => EventStore.open(folder, testContext())).toThrow();
  });
});

describe('changing the setup', () => {
  const withRider = () => {
    const store = newEvent();
    store.addEntry(rider(7));
    return store;
  };
  const setupWith = (trial4: { sections: number; laps: number } | null) => ({
    ...SETUP,
    classes: [
      ...(trial4 ? [{ name: 'Trial 4', order: 40, days: { '1': trial4 } }] : []),
      SETUP.classes[1],
    ],
  });

  it('allows changes after riders and cards exist, and logs them', () => {
    const store = withRider();
    store.recordCard({ number: 7, day: 1, lap: 1, scores: [0, 1, 2, 3], source: 'scan' });
    store.updateSetup(setupWith({ sections: 6, laps: 3 }));
    expect(store.setup.classes[0]!.days['1']).toEqual({ sections: 6, laps: 3 });
    expect(store.auditLog().at(-1)!.kind).toBe('setup.update');
  });

  it('refuses to remove a class that has riders', () => {
    const store = withRider();
    expect(code(() => store.updateSetup(setupWith(null)))).toBe('STORE_CLASS_IN_USE');
  });

  it('refuses to remove sections that already have scores', () => {
    const store = withRider();
    store.recordCard({ number: 7, day: 1, lap: 2, scores: [0, 1, 2, 3], source: 'scan' });
    expect(code(() => store.updateSetup(setupWith({ sections: 3, laps: 2 })))).toBe(
      'STORE_CARD_IN_USE',
    );
    expect(store.setup.classes[0]!.days['1']).toEqual({ sections: 4, laps: 2 });
  });

  it('asks why before lowering laps that already have cards (#164)', () => {
    const store = withRider();
    store.recordCard({ number: 7, day: 1, lap: 2, scores: [0, 1, 2, 3], source: 'scan' });
    expect(code(() => store.updateSetup(setupWith({ sections: 4, laps: 1 })))).toBe(
      'STORE_SHORTEN_UNCONFIRMED',
    );
    expect(store.setup.classes[0]!.days['1']).toEqual({ sections: 4, laps: 2 });
  });

  it('lists every problem with an invalid setup', () => {
    const store = newEvent();
    try {
      store.updateSetup({ ...SETUP, event: { name: '', code: 'x' } });
      expect.unreachable();
    } catch (err) {
      expect((err as SetupError).issues.map((i) => i.path)).toEqual(['event.name', 'event.code']);
    }
  });
});

describe('riders', () => {
  it('adds riders, and refuses a duplicate number or an unknown class', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.addEntry(rider(2, { club: 'Example MCC', competitionStatus: 'no_award' }));
    expect(store.entries().map((e) => [e.number, e.competitionStatus, e.club ?? null])).toEqual([
      [1, 'competitive', null],
      [2, 'no_award', 'Example MCC'],
    ]);
    expect(code(() => store.addEntry(rider(1)))).toBe('STORE_DUPLICATE_RIDER');
    expect(code(() => store.addEntry(rider(3, { classes: ['Nope'] })))).toBe('STORE_NO_CLASS');
  });

  it('moves a rider to another class and marks DNF, recording both in the audit log', () => {
    const store = newEvent();
    store.addEntry(rider(7, { classes: ['Trial 4 Plus'] }));
    store.changeClasses(7, ['Trial 4']);
    store.setStatus(7, 'dnf');
    expect(store.entry(7)).toMatchObject({ classes: ['Trial 4'], status: 'dnf' });
    const log = store.auditLog().filter((a) => a.subject === 'rider 7');
    expect(log.map((a) => [a.kind, a.detail])).toEqual([
      ['entry.add', expect.objectContaining({ number: 7 })],
      ['entry.classes', { from: ['Trial 4 Plus'], to: ['Trial 4'] }],
      ['entry.status', { from: 'riding', to: 'dnf', days: [1] }],
    ]);
    expect(log.every((a) => a.operator === 'Desk 1')).toBe(true);
  });

  it('keeps the days a DNF rider did not finish on a multi-day event, and logs them (#416)', () => {
    const store = track(
      EventStore.create(
        tempFolder(),
        {
          ...SETUP,
          days: [
            { day: 1, date: '2027-02-06' },
            { day: 2, date: '2027-02-07' },
          ],
          classes: [
            {
              name: 'Trial 4',
              order: 40,
              days: { '1': { sections: 4, laps: 2 }, '2': { sections: 4, laps: 2 } },
            },
          ],
        },
        testContext(),
      ),
    );
    store.addEntry(rider(7, { classes: ['Trial 4'] }));
    store.setStatus(7, 'dnf', [1]);
    expect(store.entry(7)).toMatchObject({ status: 'dnf', dnfDays: [1] });
    store.setStatus(7, 'dnf', [2, 1, 2]);
    expect(store.entry(7).dnfDays).toEqual([1, 2]);
    // Left out: every day of the event.
    store.setStatus(7, 'riding');
    expect(store.entry(7).dnfDays).toBeUndefined();
    store.setStatus(7, 'dnf');
    expect(store.entry(7).dnfDays).toEqual([1, 2]);
    expect(code(() => store.setStatus(7, 'dnf', []))).toBe('STORE_BAD_DNF_DAYS');
    expect(code(() => store.setStatus(7, 'dnf', [3]))).toBe('STORE_BAD_DNF_DAYS');
    // Another status clears the days.
    store.setStatus(7, 'dns', [1]);
    expect(store.entry(7)).toMatchObject({ status: 'dns' });
    expect(store.entry(7).dnfDays).toBeUndefined();
    const log = store.auditLog().filter((a) => a.kind === 'entry.status');
    expect(log.map((a) => a.detail)).toEqual([
      { from: 'riding', to: 'dnf', days: [1] },
      { from: 'dnf', to: 'dnf', fromDays: [1], days: [1, 2] },
      { from: 'dnf', to: 'riding', fromDays: [1, 2] },
      { from: 'riding', to: 'dnf', days: [1, 2] },
      { from: 'dnf', to: 'dns', fromDays: [1, 2] },
    ]);
    // A rider entered with their DNF days (an imported event) keeps them.
    store.addEntry(rider(8, { classes: ['Trial 4'], status: 'dnf', dnfDays: [2] }));
    expect(store.entry(8).dnfDays).toEqual([2]);
  });

  it('corrects a name, club and machine, keeping the number, licence and cards', () => {
    const store = newEvent();
    store.addEntry(
      rider(14, {
        riders: [{ givenName: 'Avrey', familyName: 'stone', licence: '123456' }],
        machine: 'Beta Evo 300',
      }),
    );
    store.recordCard({ number: 14, day: 1, lap: 1, scores: [0, 1, 2, 3], source: 'scan' });
    store.renameRiders(14, [{ givenName: ' Avery ', familyName: 'Stone' }]);
    store.setClub(14, 'Example  MCC');
    store.setMachine(14, 'Montesa 4Ride');
    expect(store.entry(14)).toMatchObject({
      number: 14,
      riders: [{ givenName: 'Avery', familyName: 'Stone', licence: '123456' }],
      club: 'Example MCC',
      machine: 'Montesa 4Ride',
    });
    expect(store.cardLog().map((c) => c.number)).toEqual([14]);
    const log = store.auditLog().filter((a) => a.subject === 'rider 14');
    expect(log.slice(-3).map((a) => [a.kind, a.detail])).toEqual([
      [
        'entry.names',
        {
          from: [{ givenName: 'Avrey', familyName: 'stone' }],
          to: [{ givenName: 'Avery', familyName: 'Stone' }],
        },
      ],
      ['entry.club', { from: null, to: 'Example MCC' }],
      ['entry.machine', { from: 'Beta Evo 300', to: 'Montesa 4Ride' }],
    ]);
  });

  it('clears a club or machine, and refuses an empty name or the wrong number of names', () => {
    const store = newEvent();
    store.addEntry(rider(3, { club: 'Example MCC', machine: 'Beta Evo 300' }));
    store.setClub(3, '  ');
    store.setMachine(3, null);
    expect(store.entry(3).club).toBeUndefined();
    expect(store.entry(3).machine).toBeUndefined();
    expect(code(() => store.renameRiders(3, [{ givenName: ' ', familyName: '' }]))).toBe(
      'STORE_BAD_NAME',
    );
    expect(
      code(() =>
        store.renameRiders(3, [
          { givenName: 'A', familyName: 'B' },
          { givenName: 'C', familyName: 'D' },
        ]),
      ),
    ).toBe('STORE_BAD_NAME');
    expect(code(() => store.setMachine(3, 'x'.repeat(61)))).toBe('STORE_BAD_MACHINE');
    expect(code(() => store.renameRiders(99, [{ givenName: 'A', familyName: 'B' }]))).toBe(
      'STORE_NO_RIDER',
    );
  });

  it('renames a sidecar driver and passenger together', () => {
    const store = newEvent();
    store.addEntry(
      rider(50, {
        riders: [
          { givenName: 'Drew', familyName: 'Driver' },
          { givenName: 'Pat', familyName: 'Pasenger' },
        ],
      }),
    );
    store.renameRiders(50, [
      { givenName: 'Drew', familyName: 'Driver' },
      { givenName: 'Pat', familyName: 'Passenger' },
    ]);
    expect(store.entry(50).riders.map((p) => p.familyName)).toEqual(['Driver', 'Passenger']);
  });
});

describe('cards and scores', () => {
  const withRider = () => {
    const store = newEvent();
    store.addEntry(rider(1));
    return store;
  };

  it('records a card and reads it back', () => {
    const store = withRider();
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 1, 5, null], source: 'scan' });
    expect(store.cards()).toEqual([{ number: 1, day: 1, lap: 1, scores: [0, 1, 5, null] }]);
  });

  it('refuses a card that does not fit the event', () => {
    const store = withRider();
    const card = { number: 1, day: 1, lap: 1, scores: [0, 0, 0, 0], source: 'scan' } as const;
    expect(code(() => store.recordCard({ ...card, scores: [0, 0, 0] }))).toBe(
      'STORE_WRONG_SECTION_COUNT',
    );
    expect(code(() => store.recordCard({ ...card, scores: [0, 4, 0, 0] }))).toBe('STORE_BAD_SCORE');
    expect(code(() => store.recordCard({ ...card, lap: 3 }))).toBe('STORE_NO_LAP');
    expect(code(() => store.recordCard({ ...card, day: 2 }))).toBe('STORE_NO_DAY');
    expect(code(() => store.recordCard({ ...card, number: 99 }))).toBe('STORE_NO_RIDER');
    store.recordCard(card);
    expect(code(() => store.recordCard(card))).toBe('STORE_DUPLICATE_CARD');
    expect(store.cards()).toHaveLength(1);
  });

  it('saves the laps of one card together, or none of them (#513)', () => {
    const store = withRider();
    const lap = (n: number, scores: number[]) =>
      ({ number: 1, day: 1, lap: n, scores, source: 'scan' }) as const;
    // Lap 2's score isn't one the event allows: lap 1 isn't kept either.
    expect(
      code(() =>
        store.together(() => {
          store.recordCard(lap(1, [0, 1, 2, 3]));
          store.recordCard(lap(2, [0, 4, 0, 0]));
        }),
      ),
    ).toBe('STORE_BAD_SCORE');
    expect(store.cards()).toEqual([]);
    store.together(() => {
      store.recordCard(lap(1, [0, 1, 2, 3]));
      store.recordCard(lap(2, [5, 0, 0, 1]));
    });
    expect(store.cards().map((c) => c.lap)).toEqual([1, 2]);
  });

  it('takes a gate trial section as any sum of its gates, 0 to 11 (ADR 0018)', () => {
    const gates = { direction: 'high_wins', section_rule: 'sum_of_gates' } as const;
    const store = track(
      EventStore.create(tempFolder(), { ...SETUP, scoring: gates }, testContext()),
    );
    store.addEntry(rider(1));
    const card = { number: 1, day: 1, lap: 1, scores: [9, 4, 11, 0], source: 'scan' } as const;
    expect(code(() => store.recordCard({ ...card, scores: [9, 12, 11, 0] }))).toBe(
      'STORE_BAD_SCORE',
    );
    store.recordCard(card);
    expect(store.cards()[0]?.scores).toEqual([9, 4, 11, 0]);
  });

  it('keeps every version of a corrected score, with no reason required', () => {
    const store = withRider();
    store.recordCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [0, 3, 0, 0],
      source: 'scan',
      confidence: [0.99, 0.41, 0.98, 0.97],
    });
    store.correctScore({ number: 1, day: 1, lap: 1, section: 2, value: 2, source: 'review' });
    store.correctScore({
      number: 1,
      day: 1,
      lap: 1,
      section: 2,
      value: 5,
      source: 'amend',
      reason: 'Observer confirmed',
    });
    expect(store.cards()[0]!.scores).toEqual([0, 5, 0, 0]);
    const history = store.scoreHistory(1, 1, 1, 2);
    expect(history.map((v) => [v.value, v.source, v.confidence, v.reason])).toEqual([
      [3, 'scan', 0.41, null],
      [2, 'review', null, null],
      [5, 'amend', null, 'Observer confirmed'],
    ]);
    expect(history[0]!.supersededBy).toBe(history[1]!.id);
    expect(history[1]!.supersededBy).toBe(history[2]!.id);
    expect(history[2]!.supersededBy).toBeNull();
    expect(
      store
        .auditLog()
        .filter((a) => a.kind === 'score.correct')
        .map((a) => a.detail),
    ).toEqual([
      { from: 3, to: 2, source: 'review' },
      { from: 2, to: 5, source: 'amend', reason: 'Observer confirmed' },
    ]);
  });

  it('counts how the scan desk is doing (#230)', () => {
    const store = withRider();
    for (const n of [2, 3, 4]) store.addEntry(rider(n));
    expect(store.scanStats()).toMatchObject({ cards: 0, scanned: 0, manual: 0 });
    // Read by itself; later one section changed by a person.
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 1, 0, 0], source: 'scan' });
    store.correctScore({ number: 1, day: 1, lap: 1, section: 2, value: 2, source: 'amend' });
    // Two sections sent to review, then decided there.
    store.recordCard({
      number: 2,
      day: 1,
      lap: 1,
      scores: [0, null, 0, null],
      source: 'scan',
      reasons: [null, 'LOW_CONF', null, 'MULTI_PUNCH'],
      // The desk saw a shadow on it (#271).
      shadow: true,
    });
    store.correctScore({ number: 2, day: 1, lap: 1, section: 2, value: 1, source: 'review' });
    // Not read at all.
    store.recordCard({
      number: 3,
      day: 1,
      lap: 1,
      scores: [null, null, null, null],
      source: 'scan',
      reasons: Array(4).fill(UNREAD_REASON),
    });
    store.recordCard({ number: 4, day: 1, lap: 1, scores: [5, 5, 5, 5], source: 'manual' });
    expect(store.scanStats()).toEqual({
      cards: 4,
      scanned: 3,
      unaided: 1,
      notRead: 1,
      manual: 1,
      reasons: { LOW_CONF: 1, MULTI_PUNCH: 1 },
      sectionsRead: 6,
      sectionsChanged: 1,
      shadowed: 1,
      riderFound: { qr: 0, printedNumber: 0, printedChanged: 0, typed: 0, notRecorded: 3 },
      probable: 0,
      probableChanged: 0,
    });
  });

  it('counts sections confirmed from a probable reading (#315), and those changed later', () => {
    const store = withRider();
    store.addEntry(rider(2));
    store.recordCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [1, 5, 0, 0],
      source: 'scan',
      reasons: ['PROBABLE', 'PROBABLE', null, null],
    });
    store.recordCard({
      number: 2,
      day: 1,
      lap: 1,
      scores: [0, 0, 2, 0],
      source: 'scan',
      reasons: [null, null, 'PROBABLE', null],
    });
    // A person found the second card's section 3 was a 3.
    store.correctScore({ number: 2, day: 1, lap: 1, section: 3, value: 3, source: 'amend' });
    expect(store.scoreHistory(1, 1, 1, 1)).toMatchObject([{ value: 1, reason: 'PROBABLE' }]);
    expect(store.scanStats()).toMatchObject({
      scanned: 2,
      // Not read clearly: confirmed by a person.
      unaided: 0,
      sectionsRead: 5,
      probable: 3,
      probableChanged: 1,
      reasons: {},
    });
  });

  it('counts a score read from a half-moon over the card edge (#317) as probable', () => {
    const store = withRider();
    store.recordCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [0, 1, 5, 0],
      source: 'scan',
      reasons: ['EDGE_NOTCH', null, 'EDGE_NOTCH', null],
    });
    expect(store.scoreHistory(1, 1, 1, 1)).toMatchObject([{ value: 0, reason: 'EDGE_NOTCH' }]);
    expect(store.scanStats()).toMatchObject({
      unaided: 0,
      sectionsRead: 2,
      probable: 2,
      probableChanged: 0,
      reasons: {},
    });
  });

  it('keeps how the scan desk found the rider of each card (#313), and counts them', () => {
    const store = withRider();
    for (const n of [2, 3, 4, 5]) store.addEntry(rider(n));
    const scan = { day: 1, lap: 1, scores: [0, 1, 0, 0], source: 'scan' as const };
    store.recordCard({ ...scan, number: 1, rider: { by: 'qr' } });
    store.recordCard({ ...scan, number: 2, rider: { by: 'qr' } });
    store.recordCard({
      ...scan,
      number: 3,
      rider: { by: 'printed-number', suggested: 3, accepted: true },
    });
    store.recordCard({
      ...scan,
      number: 4,
      rider: { by: 'printed-number', suggested: 41, accepted: false },
    });
    store.recordCard({ ...scan, number: 5, rider: { by: 'typed' } });
    expect(store.scanStats().riderFound).toEqual({
      qr: 2,
      printedNumber: 2,
      printedChanged: 1,
      typed: 1,
      notRecorded: 0,
    });
    // In the audit log with the card, and on the card log.
    expect(store.auditLog().at(-2)?.detail).toMatchObject({
      rider: 'printed-number',
      suggested: 41,
      accepted: false,
    });
    expect(store.auditLog().at(-1)?.detail).toMatchObject({ rider: 'typed' });
    expect(
      store
        .cardLog()
        .toSorted((a, b) => a.number - b.number)
        .map((c) => c.rider),
    ).toEqual([
      { by: 'qr' },
      { by: 'qr' },
      { by: 'printed-number', suggested: 3, accepted: true },
      { by: 'printed-number', suggested: 41, accepted: false },
      { by: 'typed' },
    ]);
  });

  it('counts a card scanned again by how its rider was found the last time (#313)', () => {
    const store = withRider();
    store.recordCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [null, null, null, null],
      source: 'scan',
      reasons: Array(4).fill(UNREAD_REASON),
      rider: { by: 'typed' },
    });
    expect(store.reviewCards()[0]?.rider).toEqual({ by: 'typed' });
    store.rescanCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [0, 1, 0, 0],
      source: 'scan',
      rider: { by: 'qr' },
    });
    expect(store.scanStats().riderFound).toMatchObject({ qr: 1, typed: 0 });
    expect(store.cardLog()[0]?.rider).toEqual({ by: 'qr' });
  });

  it('records sections the desk scored as missed (#291), and counts them as not read', () => {
    const store = withRider();
    store.addEntry(rider(2));
    // At the scan desk: sections 2 and 3 had no punch, and the desk scored them as missed.
    store.recordCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [0, 5, 5, 1],
      source: 'scan',
      reasons: [null, MISSED_REASON, MISSED_REASON, null],
    });
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'card.record',
      detail: { scores: [0, 5, 5, 1], missed: [2, 3] },
    });
    expect(store.scoreHistory(1, 1, 1, 2)).toMatchObject([{ value: 5, reason: MISSED_REASON }]);
    // In the Review queue: section 4 had no punch, scored as missed there.
    store.recordCard({
      number: 2,
      day: 1,
      lap: 1,
      scores: [0, 0, 0, null],
      source: 'scan',
      reasons: [null, null, null, 'NO_PUNCH'],
    });
    store.correctScore({
      number: 2,
      day: 1,
      lap: 1,
      section: 4,
      value: 5,
      source: 'review',
      reason: MISSED_REASON,
    });
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'score.correct',
      detail: { from: null, to: 5, reason: MISSED_REASON },
    });
    expect(store.reviewCards()).toEqual([]);
    // Neither card read by itself: the reader found no punch in those sections.
    expect(store.scanStats()).toMatchObject({
      scanned: 2,
      unaided: 0,
      reasons: { NO_PUNCH: 3 },
      sectionsRead: 5,
    });
  });

  it('undoes a card as the scan desk saved it, keeping both in the history (#292)', () => {
    const store = withRider();
    store.addEntry(rider(2));
    store.addEntry(rider(3));
    const scan = { day: 1, lap: 1, source: 'scan' as const, imagePath: 'cards/a.jpg' };
    // Saved by itself; sent to review; and with sections scored as missed (#291).
    store.recordCard({ ...scan, number: 1, scores: [0, 1, 0, 0] });
    store.recordCard({
      ...scan,
      number: 2,
      scores: [0, null, 0, 0],
      reasons: [null, 'LOW_CONF', null, null],
    });
    store.recordCard({
      ...scan,
      number: 3,
      scores: [0, 5, 0, 0],
      reasons: [null, MISSED_REASON, null, null],
    });
    expect(store.cardLog().every((c) => c.asScanned)).toBe(true);

    for (const n of [3, 2, 1]) store.undoScan(n, 1, 1);
    expect(store.cardLog()).toEqual([]);
    expect(store.reviewCards()).toEqual([]);
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'card.undo',
      subject: 'rider 1 day 1 lap 1',
      detail: { scores: [0, 1, 0, 0], imagePath: 'cards/a.jpg' },
    });
    expect(store.scoreHistory(1, 1, 1, 2).map((v) => v.value)).toEqual([1, null]);
    // Undone twice: there's nothing to undo.
    expect(code(() => store.undoScan(1, 1, 1))).toBe('STORE_NO_CARD');

    // Scanned again: in as usual, no "already in", and it can be undone again.
    store.recordCard({ ...scan, number: 1, scores: [0, 2, 0, 0] });
    expect(store.cardLog()).toMatchObject([{ number: 1, scores: [0, 2, 0, 0], asScanned: true }]);
    expect(store.auditLog().at(-1)).toMatchObject({ kind: 'card.rescan' });

    // Changed since on another screen: not undone.
    store.correctScore({ number: 1, day: 1, lap: 1, section: 2, value: 3, source: 'amend' });
    expect(store.cardLog()[0]?.asScanned).toBeUndefined();
    expect(code(() => store.undoScan(1, 1, 1))).toBe('STORE_NOT_AS_SCANNED');
    store.recordCard({ number: 2, day: 1, lap: 1, scores: [1, 1, 1, 1], source: 'manual' });
    expect(code(() => store.undoScan(2, 1, 1))).toBe('STORE_NOT_AS_SCANNED');
  });

  it('undoes a card just typed in, keeping both in the history and the penalties', () => {
    const store = withRider();
    const typed = { number: 1, day: 1, lap: 1, source: 'manual' as const };
    store.addPenalty(1, { points: 5, reason: 'time', day: 1, lap: 1 });
    store.recordCard({ ...typed, scores: [0, 1, 0, 3] });
    // The scan desk's Undo doesn't take a typed card.
    expect(code(() => store.undoScan(1, 1, 1))).toBe('STORE_NOT_AS_SCANNED');

    store.undoTyped(1, 1, 1);
    expect(store.cardLog()).toEqual([]);
    expect(store.reviewCards()).toEqual([]);
    expect(store.scoreHistory(1, 1, 1, 4).map((v) => v.value)).toEqual([3, null]);
    expect(store.penaltyList().map((p) => p.points)).toEqual([5]);
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'card.undo',
      subject: 'rider 1 day 1 lap 1',
      detail: { source: 'manual', scores: [0, 1, 0, 3] },
    });
    // It was undone, not removed: nothing to put back, and nothing to undo twice.
    expect(store.removedCards()).toEqual([]);
    expect(code(() => store.undoTyped(1, 1, 1))).toBe('STORE_NO_CARD');

    // Typed again, removed, typed again and undone: the card removed before stays out.
    store.recordCard({ ...typed, scores: [1, 1, 1, 1] });
    store.removeCard(1, 1, 1, 'wrong_rider');
    store.recordCard({ ...typed, scores: [2, 2, 2, 2] });
    store.undoTyped(1, 1, 1);
    expect(store.removedCards()).toEqual([]);
    expect(code(() => store.restoreCard(1, 1, 1))).toBe('STORE_NOT_REMOVED');

    // Changed since, or scanned: not undone.
    store.recordCard({ ...typed, scores: [0, 0, 0, 0] });
    store.amendCard({ number: 1, day: 1, lap: 1, scores: [0, 0, 0, 1], source: 'amend' });
    expect(code(() => store.undoTyped(1, 1, 1))).toBe('STORE_NOT_AS_TYPED');
    store.recordCard({ ...typed, lap: 2, source: 'scan', scores: [0, 0, 0, 0] });
    expect(code(() => store.undoTyped(1, 1, 2))).toBe('STORE_NOT_AS_TYPED');
  });

  it('removes a card entered against the wrong rider, with its penalties, and puts it back', () => {
    const store = withRider();
    store.addEntry(rider(2));
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 1, 0, 3], source: 'manual' });
    store.recordCard({ number: 2, day: 1, lap: 1, scores: [0, 0, 0, 0], source: 'manual' });
    const onLap = store.addPenalty(1, { points: 5, reason: 'time', day: 1, lap: 1 });
    store.addPenalty(1, { points: 2, reason: 'dissent' });

    // A reason is needed, and "something else" needs words.
    expect(code(() => store.removeCard(1, 1, 1, 'other'))).toBe('STORE_NEED_REMOVE_REASON');
    expect(code(() => store.removeCard(1, 1, 1, 'bad' as 'other', 'x'))).toBe(
      'STORE_NEED_REMOVE_REASON',
    );

    expect(store.removeCard(1, 1, 1, 'wrong_rider')).toEqual({ penalties: 1 });
    // The lap is not in; the other rider's card and the penalty on no lap stay.
    expect(store.cardLog().map((c) => c.number)).toEqual([2]);
    expect(store.penaltyList().map((p) => p.points)).toEqual([2]);
    expect(store.scoreHistory(1, 1, 1, 4).map((v) => v.value)).toEqual([3, null]);
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'card.remove',
      subject: 'rider 1 day 1 lap 1',
      detail: { reason: 'wrong_rider', scores: [0, 1, 0, 3], penalties: [onLap] },
    });
    expect(store.removedCards()).toMatchObject([
      { number: 1, day: 1, lap: 1, scores: [0, 1, 0, 3], reason: 'wrong_rider', penalties: 1 },
    ]);
    // Out already: it can't be removed again.
    expect(code(() => store.removeCard(1, 1, 1, 'twice'))).toBe('STORE_NO_CARD');

    // Put back: scores and the penalty return, as new versions.
    store.restoreCard(1, 1, 1);
    expect(store.cardLog().find((c) => c.number === 1)).toMatchObject({
      scores: [0, 1, 0, 3],
      source: 'manual',
    });
    expect(store.penaltyList().map((p) => [p.points, p.lap])).toEqual([
      [5, 1],
      [2, undefined],
    ]);
    expect(store.removedCards()).toEqual([]);
    expect(store.auditLog().at(-1)).toMatchObject({ kind: 'card.restore' });
    expect(code(() => store.restoreCard(1, 1, 1))).toBe('STORE_NOT_REMOVED');

    // Removed, then the real card typed in: the removed one can't come back over it.
    store.removeCard(1, 1, 1, 'other', 'Typed the 5 into the number box');
    expect(store.removedCards()[0]?.note).toBe('Typed the 5 into the number box');
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [1, 1, 1, 1], source: 'manual' });
    expect(store.removedCards()).toEqual([]);
    expect(code(() => store.restoreCard(1, 1, 1))).toBe('STORE_NOT_REMOVED');
    expect(store.cardLog().find((c) => c.number === 1)?.scores).toEqual([1, 1, 1, 1]);
  });

  it('removes a scanned card, which the scan desk then takes as a new card', () => {
    const store = withRider();
    store.recordCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [0, 0, 0, 0],
      source: 'scan',
      imagePath: 'cards/a.jpg',
    });
    store.removeCard(1, 1, 1, 'twice');
    expect(store.auditLog().at(-1)?.detail).toMatchObject({ imagePath: 'cards/a.jpg' });
    // A removed card isn't a Review queue discard: that Undo doesn't touch it.
    expect(code(() => store.undoDiscard(1, 1, 1))).toBe('STORE_NOT_AS_REVIEWED');
    store.restoreCard(1, 1, 1);
    expect(store.cardLog()[0]).toMatchObject({ source: 'scan', scores: [0, 0, 0, 0] });
  });

  it('does nothing when a correction does not change the score', () => {
    const store = withRider();
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 0, 0, 0], source: 'scan' });
    store.correctScore({ number: 1, day: 1, lap: 1, section: 1, value: 0, source: 'review' });
    expect(store.scoreHistory(1, 1, 1, 1)).toHaveLength(1);
  });

  it('records when the card was handed in, and lists cards newest first', () => {
    const store = withRider();
    store.addEntry(rider(2));
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 1, 0, 0], source: 'scan' });
    store.recordCard({
      number: 2,
      day: 1,
      lap: 1,
      scores: [5, 0, 0, 0],
      source: 'manual',
      receivedAt: '2027-02-06T08:30:00+10:00',
    });
    const log = store.cardLog();
    expect(log.map((c) => [c.number, c.source, c.edited, c.scores])).toEqual([
      [2, 'manual', false, [5, 0, 0, 0]],
      [1, 'scan', false, [0, 1, 0, 0]],
    ]);
    expect(log[0]!.receivedAt).toBe('2027-02-05T22:30:00.000Z');
    expect(log[1]!.receivedAt).toMatch(/^2027-02-06T09:00:\d\d\.000Z$/);
    expect(
      code(() =>
        store.recordCard({
          number: 1,
          day: 1,
          lap: 2,
          scores: [0, 0, 0, 0],
          source: 'manual',
          receivedAt: 'half past ten',
        }),
      ),
    ).toBe('STORE_BAD_TIME');
  });

  it('edits a whole card at once, versioning only the sections that change', () => {
    const store = withRider();
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 1, 0, 0], source: 'manual' });
    const card = { number: 1, day: 1, lap: 1, source: 'amend' } as const;
    expect(store.amendCard({ ...card, scores: [0, 1, 0, 0] })).toBe(0);
    expect(store.amendCard({ ...card, scores: [0, 2, 0, 5] })).toBe(2);
    expect(store.cards()[0]!.scores).toEqual([0, 2, 0, 5]);
    expect(store.scoreHistory(1, 1, 1, 1)).toHaveLength(1);
    expect(store.scoreHistory(1, 1, 1, 2).map((v) => [v.value, v.source])).toEqual([
      [1, 'manual'],
      [2, 'amend'],
    ]);
    expect(store.cardLog()[0]).toMatchObject({ source: 'manual', edited: true });
    expect(store.auditLog().find((a) => a.kind === 'card.amend')?.detail).toEqual({
      changes: [
        { section: 2, from: 1, to: 2 },
        { section: 4, from: 0, to: 5 },
      ],
      source: 'amend',
    });
    expect(code(() => store.amendCard({ ...card, scores: [0, 0, 0] }))).toBe(
      'STORE_WRONG_SECTION_COUNT',
    );
    expect(code(() => store.amendCard({ ...card, scores: [0, 4, 0, 0] }))).toBe('STORE_BAD_SCORE');
    expect(code(() => store.amendCard({ ...card, lap: 2, scores: [0, 0, 0, 0] }))).toBe(
      'STORE_NO_CARD',
    );
    // A scanned card keeps "scan" as how it came in, however its sections change after (#289).
    store.recordCard({ number: 1, day: 1, lap: 2, scores: [0, 0, 3, 0], source: 'scan' });
    store.amendCard({ ...card, lap: 2, scores: [5, 0, 3, 0] });
    store.correctScore({ number: 1, day: 1, lap: 2, section: 1, value: 2, source: 'review' });
    expect(store.cardLog()[0]).toMatchObject({
      lap: 2,
      scores: [2, 0, 3, 0],
      source: 'scan',
      edited: true,
    });
  });

  it('opens a file saved before hand-in times were kept, using when each card was saved', () => {
    const first = EventStore.create(tempFolder(), SETUP, testContext());
    first.addEntry(rider(1));
    first.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 0, 0, 0], source: 'scan' });
    const saved = first.cardLog()[0]!.receivedAt;
    const folder = first.folder;
    first.close();
    const db = new DatabaseSync(join(folder, EVENT_FILE));
    db.exec(
      'DROP TABLE ride_off; ALTER TABLE entry DROP COLUMN dnf_days_json; DROP TABLE class_shortening; DROP TABLE class_note; DROP TABLE logo; DROP TABLE results_final; ALTER TABLE entry DROP COLUMN machine; ALTER TABLE entry RENAME COLUMN competition_status TO tier; DROP TABLE label_print; ALTER TABLE card DROP COLUMN received_at; ALTER TABLE card DROP COLUMN card_profile; PRAGMA user_version = 1',
    );
    db.close();
    const store = track(EventStore.open(folder, testContext()));
    expect(store.cardLog()[0]!.receivedAt).toBe(saved);
    expect(store.entries()[0]!.competitionStatus).toBe('competitive');
    expect(
      readdirSync(join(folder, 'backups')).some((f) => f.includes('before-upgrade-from-v1')),
    ).toBe(true);
  });

  it('cannot change or delete score history or the audit log, even with SQL', () => {
    const store = withRider();
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 0, 0, 0], source: 'scan' });
    const db = new DatabaseSync(join(store.folder, EVENT_FILE));
    expect(() => db.exec('UPDATE score_version SET value = 5')).toThrow(/append-only/);
    expect(() => db.exec('DELETE FROM score_version')).toThrow(/append-only/);
    expect(() => db.exec("UPDATE audit_event SET kind = 'x'")).toThrow(/append-only/);
    expect(() => db.exec('DELETE FROM audit_event')).toThrow(/append-only/);
    db.close();
  });
});

describe('penalties', () => {
  it('adds and removes penalties, which reach the results input', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    const id = store.addPenalty(1, { points: 5, reason: 'time', note: '6 min late' });
    expect(store.entry(1).penalties).toEqual([{ points: 5, reason: 'time', note: '6 min late' }]);
    expect(store.penaltyList()).toEqual([
      expect.objectContaining({ id, number: 1, points: 5, reason: 'time', note: '6 min late' }),
    ]);
    store.removePenalty(id);
    expect(store.penaltyList()).toEqual([]);
    expect(store.entry(1).penalties).toBeUndefined();
    expect(code(() => store.removePenalty(id))).toBe('STORE_NO_PENALTY');
    expect(store.auditLog().map((a) => a.kind)).toContain('penalty.remove');
  });
});

describe('automatic saving at the scan desk (#314)', () => {
  it('is off for a new event, kept with the event when changed, and every change is audited', () => {
    const folder = tempFolder();
    const store = track(EventStore.create(folder, SETUP, testContext()));
    expect(store.autoSaving()).toEqual({ on: false, delaySeconds: 3 });
    expect(store.setAutoSaving({ on: true, delaySeconds: 3 })).toEqual({
      on: true,
      delaySeconds: 3,
    });
    store.setAutoSaving({ on: true, delaySeconds: 5 });
    // The same again changes nothing and isn't logged twice.
    store.setAutoSaving({ on: true, delaySeconds: 5 });
    const changes = store.auditLog().filter((a) => a.kind === 'scan.auto_saving');
    expect(changes.map((a) => a.detail)).toEqual([
      { on: true, delaySeconds: 3, was: { on: false, delaySeconds: 3 } },
      { on: true, delaySeconds: 5, was: { on: true, delaySeconds: 3 } },
    ]);
    store.close();
    open.pop();
    const again = track(EventStore.open(folder, testContext()));
    expect(again.autoSaving()).toEqual({ on: true, delaySeconds: 5 });
  });

  it('is read, and can be changed, while results are final', () => {
    const store = newEvent();
    store.markFinal(1, { status: 'final', revision: 1 });
    expect(store.autoSaving()).toEqual({ on: false, delaySeconds: 3 });
    expect(store.setAutoSaving({ on: true, delaySeconds: 2 })).toEqual({
      on: true,
      delaySeconds: 2,
    });
  });

  it('refuses a delay outside 0 to 10 whole seconds', () => {
    const store = newEvent();
    for (const delaySeconds of [-1, 11, 2.5, Number.NaN]) {
      expect(code(() => store.setAutoSaving({ on: true, delaySeconds }))).toBe(
        'STORE_BAD_AUTO_SAVING',
      );
    }
    expect(store.setAutoSaving({ on: true, delaySeconds: 0 })).toEqual({
      on: true,
      delaySeconds: 0,
    });
    expect(store.autoSaving()).toEqual({ on: true, delaySeconds: 0 });
  });
});

describe('results', () => {
  it('gives the results engine exactly what it would get from the cards directly (golden event)', () => {
    // A real club event (anonymised), loaded into the store the way the app will: setup,
    // riders, then every card.
    const fixture = JSON.parse(
      readFileSync(new URL('../../../fixtures/golden/G9.json', import.meta.url), 'utf8'),
    ) as { event: Omit<EventInput, 'scoring'> };
    const ev = fixture.event;
    const setup = {
      schema: 'tscore.event_setup/1',
      event: { id: ev.id, name: ev.name, code: ev.code },
      days: ev.days,
      classes: ev.classes.map((c) => ({
        name: c.name,
        order: c.order,
        scored: c.scored,
        days: Object.fromEntries(
          c.days.map((d) => [String(d.day), { sections: d.sections, laps: d.laps }]),
        ),
      })),
      // Line colours come from setup, not the cards: left off so the two inputs compare exactly.
      line_colours_on_results: false,
    };
    const store = track(EventStore.create(tempFolder(), setup, testContext()));
    for (const e of ev.entries) store.addEntry(e);
    for (const c of ev.cards) store.recordCard({ ...c, source: 'import' });

    const options = {
      generator: { name: 'tScore', version: 'test' },
      generatedAt: '2027-02-06T17:00:00+11:00',
      status: 'provisional' as const,
      revision: 1,
    };
    const direct = computeResults({ ...ev, scoring: DEFAULT_SCORING }, options);
    const viaStore = computeResults(store.resultsInput(), options);
    expect(viaStore).toEqual(direct);
    // Every card is saved in its own transaction, as at the desk, so a slow CI disk can take
    // several seconds (6.9 s seen on 24 Nov 2026, against the 5 s default).
  }, 30_000);

  it('asks for the date of each day before working out results', () => {
    const store = track(
      EventStore.create(tempFolder(), { ...SETUP, days: [{ day: 1 }] }, testContext()),
    );
    expect(code(() => store.resultsInput())).toBe('STORE_NO_DATE');
  });
});

describe('backups', () => {
  it('saves a consistent copy that opens as the same event', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 1, 2, 3], source: 'scan' });
    const path = store.backup('before-results');
    expect(existsSync(path)).toBe(true);
    const copy = new DatabaseSync(path);
    expect(copy.prepare('SELECT count(*) AS n FROM score_version').get()).toEqual({ n: 4 });
    expect(copy.prepare('PRAGMA quick_check').get()).toEqual({ quick_check: 'ok' });
    copy.close();
  });

  it('keeps only the newest automatic backups', () => {
    const store = newEvent();
    for (let i = 0; i < 5; i++) store.backup('auto', 3);
    store.backup('named');
    const files = readdirSync(join(store.folder, 'backups'));
    expect(files.filter((f) => f.endsWith('-auto.sqlite'))).toHaveLength(3);
    expect(files.filter((f) => f.endsWith('-named.sqlite'))).toHaveLength(1);
  }, 30_000);
});

describe('card labels', () => {
  it('remembers which labels were printed, and logs each print', () => {
    const store = newEvent();
    expect(store.printedLabels()).toEqual([]);
    store.recordLabelsPrinted(
      [
        { number: 2, day: 1, lap: 1 },
        { number: 1, day: 1, lap: 2 },
        { number: 1, day: 1, lap: 1 },
      ],
      'all',
    );
    store.recordLabelsPrinted([{ number: 1, day: 1, lap: 1 }], 'rider 1');
    store.recordLabelsPrinted([], 'nothing');
    expect(store.printedLabels()).toEqual([
      { number: 1, day: 1, lap: 1 },
      { number: 1, day: 1, lap: 2 },
      { number: 2, day: 1, lap: 1 },
    ]);
    const prints = store.auditLog().filter((a) => a.kind === 'labels.print');
    expect(prints.map((a) => a.detail)).toEqual([
      { what: 'all', labels: 3, riders: 2 },
      { what: 'rider 1', labels: 1, riders: 1 },
    ]);
  });
});

describe('Save results… choice (#551)', () => {
  it('is null until a save, then keeps what was saved, with the save in the audit log', () => {
    const store = newEvent();
    expect(store.saveResultsChoice()).toBeNull();
    store.noteResultsSaved({ items: ['csv', 'pdf'], files: 3, stopped: false });
    expect(store.saveResultsChoice()).toEqual(['csv', 'pdf']);
    const saved = store.auditLog().at(-1)!;
    expect(saved.kind).toBe('results.saved');
    expect(saved.detail).toMatchObject({ items: ['csv', 'pdf'], files: 3, stopped: false });
  });
});

describe('message on the live big screen (#567)', () => {
  it('is kept with the event until cleared, one line, with every change in the audit log', () => {
    const folder = tempFolder();
    const store = track(EventStore.create(folder, SETUP, testContext()));
    expect(store.liveMessage()).toBeNull();
    expect(store.setLiveMessage(' Lunch at\n12:30 ')).toBe('Lunch at 12:30');
    // The same again changes nothing and isn't logged twice.
    store.setLiveMessage('Lunch at 12:30');
    store.close();
    open.pop();
    const again = track(EventStore.open(folder, testContext()));
    expect(again.liveMessage()).toBe('Lunch at 12:30');
    expect(again.setLiveMessage(null)).toBeNull();
    expect(again.liveMessage()).toBeNull();
    const changes = again.auditLog().filter((a) => a.kind === 'live.message');
    expect(changes.map((a) => a.detail)).toEqual([
      { from: null, to: 'Lunch at 12:30' },
      { from: 'Lunch at 12:30', to: null },
    ]);
  });

  it('can be up to 90 characters', () => {
    const store = newEvent();
    expect(store.setLiveMessage('a'.repeat(90))).toHaveLength(90);
    expect(code(() => store.setLiveMessage('a'.repeat(91)))).toBe('STORE_LIVE_MESSAGE_TOO_LONG');
    expect(store.liveMessage()).toHaveLength(90);
  });

  it('can be changed while results are final', () => {
    const store = newEvent();
    store.markFinal(1, { status: 'final', revision: 1 });
    expect(store.setLiveMessage('Presentation at 3:30 pm')).toBe('Presentation at 3:30 pm');
  });
});

describe('results marked final', () => {
  const finalEvent = () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard({ number: 1, day: 1, lap: 1, scores: [0, 0, 0, 0], source: 'scan' });
    return store;
  };

  it('keeps each revision as declared, and refuses changes until reopened with a reason', () => {
    const store = finalEvent();
    expect(store.finalState()).toBeNull();
    expect(store.nextRevision()).toBe(1);
    store.markFinal(1, { status: 'final', revision: 1, marker: 'first' });
    expect(store.finalState()).toMatchObject({ revision: 1, reopened: false });

    // Nothing that affects results can change while they're final.
    expect(
      code(() =>
        store.recordCard({ number: 1, day: 1, lap: 2, scores: [0, 0, 0, 0], source: 'scan' }),
      ),
    ).toBe('STORE_RESULTS_FINAL');
    expect(code(() => store.addPenalty(1, { points: 5, reason: 'time' }))).toBe(
      'STORE_RESULTS_FINAL',
    );
    expect(code(() => store.setStatus(1, 'dnf'))).toBe('STORE_RESULTS_FINAL');
    expect(code(() => store.addEntry(rider(2)))).toBe('STORE_RESULTS_FINAL');
    expect(code(() => store.markFinal(2, {}))).toBe('STORE_RESULTS_FINAL');
    // The machine and card labels don't affect results.
    store.setMachine(1, 'Example 250');
    store.recordLabelsPrinted([{ number: 1, day: 1, lap: 1 }], 'rider 1');

    expect(code(() => store.reopenResults('  '))).toBe('STORE_NEED_REASON');
    store.reopenResults('Rider 1, section 2 lap 1 misread');
    expect(store.finalState()).toMatchObject({
      revision: 1,
      reopened: true,
      reopenReason: 'Rider 1, section 2 lap 1 misread',
    });
    store.setStatus(1, 'dnf');
    expect(code(() => store.markFinal(3, {}))).toBe('STORE_REVISION_CHANGED');
    store.markFinal(2, { status: 'final', revision: 2 });
    expect(store.finalHistory().map((f) => [f.revision, f.reopened])).toEqual([
      [1, true],
      [2, false],
    ]);
    expect(store.finalResults(1)).toEqual({ status: 'final', revision: 1, marker: 'first' });
    expect(store.auditLog().map((a) => a.kind)).toEqual(
      expect.arrayContaining(['results.final', 'results.reopen']),
    );
  });

  it('keeps final results across closing and reopening the event file', () => {
    const store = finalEvent();
    store.markFinal(1, { revision: 1 });
    const folder = store.folder;
    store.close();
    open.splice(open.indexOf(store), 1);
    const again = track(EventStore.open(folder, testContext()));
    expect(again.finalState()?.revision).toBe(1);
    expect(code(() => again.setStatus(1, 'dns'))).toBe('STORE_RESULTS_FINAL');
  });
});

describe('the review queue', () => {
  it('lists scanned cards with undecided sections, with why, until a person decides them', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [0, null, 1, null],
      source: 'scan',
      confidence: [0.9, 0.1, 0.8, 0],
      reasons: [null, 'LOW_CONF', null, 'NO_PUNCH'],
      imagePath: 'cards/1-1-1-x.jpg',
    });
    expect(store.reviewCards()).toEqual([
      expect.objectContaining({
        number: 1,
        lap: 1,
        imagePath: 'cards/1-1-1-x.jpg',
        sections: [
          { section: 2, reason: 'LOW_CONF' },
          { section: 4, reason: 'NO_PUNCH' },
        ],
      }),
    ]);
    store.correctScore({ number: 1, day: 1, lap: 1, section: 2, value: 1, source: 'review' });
    store.correctScore({ number: 1, day: 1, lap: 1, section: 4, value: 0, source: 'review' });
    expect(store.reviewCards()).toEqual([]);
    expect(store.cardLog()[0]?.scores).toEqual([0, 1, 1, 0]);
  });
});

describe('a card the scan desk could not read (#207)', () => {
  const unread = {
    number: 1,
    day: 1,
    lap: 1,
    scores: [null, null, null, null],
    source: 'scan' as const,
    reasons: Array(4).fill(UNREAD_REASON),
    imagePath: 'cards/1-1-1-a.jpg',
  };

  it('is in, unscored, and waits in the review queue until its scores are typed', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(unread);
    expect(store.isUnreadCard(1, 1, 1)).toBe(true);
    expect(store.cardLog()[0]).toMatchObject({ unread: true, scores: [null, null, null, null] });
    expect(store.reviewCards()).toMatchObject([
      { number: 1, imagePath: 'cards/1-1-1-a.jpg', sections: Array(4).fill(expect.anything()) },
    ]);
    store.amendCard({ number: 1, day: 1, lap: 1, scores: [0, 1, 2, 3], source: 'amend' });
    expect(store.isUnreadCard(1, 1, 1)).toBe(false);
    expect(store.cardLog()[0]).not.toHaveProperty('unread');
    expect(store.reviewCards()).toEqual([]);
  });

  it('is replaced by the card scanned again and read, with its photo and card type', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(unread);
    store.rescanCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [0, null, 2, 3],
      source: 'scan',
      confidence: [0.9, 0.1, 0.8, 0.9],
      reasons: [null, 'LOW_CONF', null, null],
      imagePath: 'cards/1-1-1-b.jpg',
      cardProfile: 'regional-16',
    });
    expect(store.cardLog()[0]).toMatchObject({
      scores: [0, null, 2, 3],
      cardProfile: 'regional-16',
    });
    expect(store.reviewCards()).toMatchObject([
      { imagePath: 'cards/1-1-1-b.jpg', sections: [{ section: 2, reason: 'LOW_CONF' }] },
    ]);
    // The old versions are kept.
    expect(store.scoreHistory(1, 1, 1, 1)).toHaveLength(2);
    // A card already read is never replaced: the usual duplicate rule.
    expect(code(() => store.rescanCard({ ...unread }))).toBe('STORE_DUPLICATE_CARD');
  });
});

describe('a review-queue card discarded to be scanned again (#228)', () => {
  const partial = {
    number: 1,
    day: 1,
    lap: 1,
    scores: [0, null, 1, 3],
    source: 'scan' as const,
    confidence: [0.9, 0.1, 0.8, 0.9],
    reasons: [null, 'MULTI_PUNCH', null, null],
    imagePath: 'cards/1-1-1-a.jpg',
  };

  it('leaves the queue and is not in, keeping its history and an audit record', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(partial);
    store.discardCard(1, 1, 1);
    expect(store.isDiscardedCard(1, 1, 1)).toBe(true);
    expect(store.reviewCards()).toEqual([]);
    expect(store.cardLog()).toEqual([]);
    expect(store.cards()).toEqual([]);
    // What was read is kept as history.
    const history = store.scoreHistory(1, 1, 1, 1);
    expect(history.map((v) => [v.value, v.reason])).toEqual([
      [0, null],
      [null, DISCARDED_REASON],
    ]);
    const last = store.auditLog().at(-1)!;
    expect(last).toMatchObject({ kind: 'card.discard', subject: 'rider 1 day 1 lap 1' });
    expect(last.detail).toEqual({
      scores: [0, null, 1, 3],
      reasons: [null, 'MULTI_PUNCH', null, null],
      imagePath: 'cards/1-1-1-a.jpg',
    });
    // Nothing more can be decided or changed on it.
    expect(
      code(() =>
        store.correctScore({ number: 1, day: 1, lap: 1, section: 2, value: 1, source: 'review' }),
      ),
    ).toBe('STORE_NO_CARD');
    expect(code(() => store.discardCard(1, 1, 1))).toBe('STORE_NO_CARD');
  });

  it('is replaced by the next scan of that lap, or a typed card', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    // Scanned with a shadow on it (#271), then again without: counted as last scanned.
    store.recordCard({ ...partial, shadow: true });
    expect(store.scanStats().shadowed).toBe(1);
    store.discardCard(1, 1, 1);
    store.recordCard({ ...partial, scores: [0, 2, 1, 3], imagePath: 'cards/1-1-1-b.jpg' });
    expect(store.scanStats().shadowed).toBe(0);
    expect(store.isDiscardedCard(1, 1, 1)).toBe(false);
    expect(store.cardLog()).toMatchObject([{ number: 1, lap: 1, scores: [0, 2, 1, 3] }]);
    expect(store.cards()).toHaveLength(1);
    expect(store.auditLog().at(-1)).toMatchObject({ kind: 'card.rescan' });
    expect(store.scoreHistory(1, 1, 1, 2)).toHaveLength(3);
    // Then it's in: a second card for that lap is a duplicate as usual.
    expect(code(() => store.recordCard(partial))).toBe('STORE_DUPLICATE_CARD');

    // Typed in on Manual entry after a discard.
    store.addEntry(rider(2));
    store.recordCard({ ...partial, number: 2 });
    store.discardCard(2, 1, 1);
    store.recordCard({ number: 2, day: 1, lap: 1, scores: [1, 1, 1, 1], source: 'manual' });
    expect(store.cardLog().find((c) => c.number === 2)?.scores).toEqual([1, 1, 1, 1]);
  });

  it('works for a card the desk could not read', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard({
      ...partial,
      scores: [null, null, null, null],
      reasons: Array(4).fill(UNREAD_REASON),
    });
    store.discardCard(1, 1, 1);
    expect(store.reviewCards()).toEqual([]);
    expect(store.isUnreadCard(1, 1, 1)).toBe(false);
  });

  it('only for a card still waiting in the queue', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard({ ...partial, scores: [0, 1, 1, 3] });
    expect(code(() => store.discardCard(1, 1, 1))).toBe('STORE_NOT_IN_REVIEW');
    expect(code(() => store.discardCard(1, 1, 2))).toBe('STORE_NO_CARD');
    expect(store.cardLog()).toHaveLength(1);
  });
});

describe('looking over reviewed cards again (#634)', () => {
  const at = { number: 1, day: 1, lap: 1 };
  const doubtful = {
    ...at,
    scores: [0, null, 1, null],
    source: 'scan' as const,
    reasons: [null, 'MULTI_PUNCH', null, 'NO_PUNCH'],
    imagePath: 'cards/1-1-1-a.jpg',
  };
  const decide = (store: EventStore, section: number, value: number) =>
    store.correctScore({ ...at, section, value, source: 'review' });
  const reviewed = () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(doubtful);
    decide(store, 2, 3);
    decide(store, 4, 5);
    return store;
  };

  it('lists a card once every section in doubt has a score, with why it was in doubt', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.addEntry(rider(2));
    // Read clearly: never in the queue.
    store.recordCard({ ...doubtful, number: 2, scores: [0, 1, 1, 0], reasons: [] });
    store.recordCard(doubtful);
    decide(store, 2, 3);
    expect(store.reviewedCards()).toEqual([]);
    decide(store, 4, 5);
    const last = store.scoreHistory(1, 1, 1, 4).at(-1);
    expect(store.reviewedCards()).toMatchObject([
      {
        ...at,
        imagePath: 'cards/1-1-1-a.jpg',
        decidedAt: last?.createdAt,
        sections: [
          { section: 2, reason: 'MULTI_PUNCH' },
          { section: 4, reason: 'NO_PUNCH' },
        ],
      },
    ]);
  });

  it('keeps a card whose score was changed, there or on Manual entry', () => {
    const store = reviewed();
    decide(store, 2, 1);
    expect(store.reviewedCards()).toHaveLength(1);
    store.amendCard({ ...at, scores: [0, 2, 1, 5], source: 'amend' });
    expect(store.reviewedCards()).toMatchObject([{ sections: [{ section: 2 }, { section: 4 }] }]);
  });

  it('lists a card the desk could not read, once typed in', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard({
      ...doubtful,
      scores: [null, null, null, null],
      reasons: Array(4).fill(UNREAD_REASON),
    });
    expect(store.reviewedCards()).toEqual([]);
    store.amendCard({ ...at, scores: [0, 1, 2, 3], source: 'amend' });
    expect(store.reviewedCards()[0]?.sections).toHaveLength(4);
  });

  it('leaves out a discarded card, however it comes back in', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(doubtful);
    store.discardCard(1, 1, 1);
    expect(store.reviewedCards()).toEqual([]);
    // Typed in afresh.
    store.recordCard({ ...at, scores: [1, 1, 1, 1], source: 'manual' });
    expect(store.reviewedCards()).toEqual([]);

    // Scanned again, and read clearly this time.
    store.addEntry(rider(2));
    store.recordCard({ ...doubtful, number: 2 });
    store.discardCard(2, 1, 1);
    store.recordCard({ ...doubtful, number: 2, scores: [0, 2, 1, 3], reasons: [] });
    expect(store.reviewedCards()).toEqual([]);
  });

  it('lists a card whose discard was undone, then decided', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(doubtful);
    store.discardCard(1, 1, 1);
    store.undoDiscard(1, 1, 1);
    decide(store, 2, 3);
    decide(store, 4, 5);
    expect(store.reviewedCards()).toHaveLength(1);
  });

  it('undoes a change, then the first decision', () => {
    const store = reviewed();
    decide(store, 2, 1);
    store.undoReviewChange(1, 1, 1, [2]);
    expect(store.cardLog()[0]?.scores).toEqual([0, 3, 1, 5]);
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'review.undo',
      detail: { action: 'changed', sections: [{ section: 2, from: 1, to: 3 }] },
    });
    store.undoDecision(1, 1, 1, [2, 4]);
    expect(store.reviewCards()).toMatchObject([
      {
        sections: [
          { section: 2, reason: 'MULTI_PUNCH' },
          { section: 4, reason: 'NO_PUNCH' },
        ],
      },
    ]);
    expect(store.scoreHistory(1, 1, 1, 2).map((v) => v.value)).toEqual([null, 3, 1, 3, null]);
  });

  it("won't undo a change since corrected on Manual entry, or a first decision as a change", () => {
    const store = reviewed();
    expect(code(() => store.undoReviewChange(1, 1, 1, [2]))).toBe('STORE_NOT_AS_REVIEWED');
    decide(store, 2, 1);
    store.amendCard({ ...at, scores: [0, 2, 1, 5], source: 'amend' });
    expect(code(() => store.undoReviewChange(1, 1, 1, [2]))).toBe('STORE_NOT_AS_REVIEWED');
    expect(code(() => store.undoDecision(1, 1, 1, [2]))).toBe('STORE_NOT_AS_REVIEWED');
  });

  it("won't change a score while results are final, but still lists the cards", () => {
    const store = reviewed();
    store.markFinal(1, {});
    expect(code(() => decide(store, 2, 1))).toBe('STORE_RESULTS_FINAL');
    expect(store.reviewedCards()).toHaveLength(1);
  });
});

describe('a card entered again after its class changed how many sections it rides (#497)', () => {
  const withSections = (sections: number) => ({
    ...SETUP,
    classes: SETUP.classes.map((c) => ({ ...c, days: { '1': { sections, laps: 2 } } })),
  });
  const at = { number: 1, day: 1, lap: 1 };
  const scanned = (sections: number) => ({
    ...at,
    scores: [null, ...Array<number>(sections - 1).fill(2)],
    source: 'scan' as const,
    reasons: ['NO_PUNCH', ...Array<null>(sections - 1).fill(null)],
  });
  const discarded = (from: number, to: number) => {
    const store = track(EventStore.create(tempFolder(), withSections(from), testContext()));
    store.addEntry(rider(1));
    store.recordCard(scanned(from));
    store.discardCard(1, 1, 1);
    store.updateSetup(withSections(to));
    return store;
  };

  it('fewer: a typed card is settled, and never asks for a section that is gone', () => {
    const store = discarded(6, 4);
    store.recordCard({ ...at, scores: [0, 1, 2, 3], source: 'manual' });
    expect(store.reviewCards()).toEqual([]);
    expect(store.cardLog()).toMatchObject([{ scores: [0, 1, 2, 3] }]);
    expect(code(() => store.discardCard(1, 1, 1))).toBe('STORE_NOT_IN_REVIEW');
    // Put back by the desk: the two sections have no score, so they're asked for.
    store.updateSetup(withSections(6));
    expect(store.reviewCards()).toMatchObject([{ sections: [{ section: 5 }, { section: 6 }] }]);
  });

  it('fewer: scores past the last section are not read, and stop only a lower number', () => {
    const store = discarded(6, 4);
    store.recordCard({ ...at, scores: [0, 1, 2, 3], source: 'manual' });
    // Decided in the Review queue before this was fixed, to clear it.
    for (const section of [5, 6])
      store.correctScore({ ...at, section, value: 0, source: 'review' });
    expect(store.cardLog()).toMatchObject([{ scores: [0, 1, 2, 3] }]);
    store.updateSetup(withSections(4));
    expect(code(() => store.updateSetup(withSections(3)))).toBe('STORE_CARD_IN_USE');
    // With the sections back, so are their scores.
    store.updateSetup(withSections(6));
    expect(store.cardLog()).toMatchObject([{ scores: [0, 1, 2, 3, 0, 0] }]);
  });

  it('fewer: a card still not read can be replaced again', () => {
    const store = discarded(6, 4);
    store.recordCard({
      ...at,
      scores: Array<null>(4).fill(null),
      source: 'scan',
      reasons: Array<string>(4).fill(UNREAD_REASON),
    });
    expect(store.isUnreadCard(1, 1, 1)).toBe(true);
    expect(store.cardLog()).toMatchObject([{ unread: true }]);
    store.rescanCard({ ...at, scores: [0, 1, 2, 3], source: 'scan' });
    expect(store.cardLog()).toMatchObject([{ scores: [0, 1, 2, 3] }]);
  });

  it("fewer: a section that is gone isn't a change on the rider's score sheet", () => {
    const store = discarded(6, 4);
    store.recordCard({ ...at, scores: [0, 2, 2, 2], source: 'manual' });
    expect(store.riderCards(1)).toMatchObject([{ changes: [] }]);
  });

  it('more: every score of the new card is kept', () => {
    const store = discarded(4, 6);
    store.recordCard({ ...at, scores: [0, 1, 2, 3, 5, 1], source: 'manual' });
    expect(store.cardLog()).toMatchObject([{ scores: [0, 1, 2, 3, 5, 1] }]);
    expect(store.reviewCards()).toEqual([]);
    // Scanned again instead, an added section it couldn't read goes to the queue.
    const again = discarded(4, 6);
    again.recordCard({
      ...at,
      scores: [0, 1, 2, 3, 5, null],
      source: 'scan',
      reasons: [null, null, null, null, null, 'NO_PUNCH'],
    });
    expect(again.reviewCards()).toMatchObject([{ sections: [{ section: 6, reason: 'NO_PUNCH' }] }]);
  });

  it('more: editing a card adds the scores it never had', () => {
    const store = track(EventStore.create(tempFolder(), withSections(4), testContext()));
    store.addEntry(rider(1));
    store.recordCard({ ...at, scores: [0, 1, 2, 3], source: 'manual' });
    store.updateSetup(withSections(6));
    expect(store.amendCard({ ...at, scores: [0, 1, 2, 3, 5, 1], source: 'amend' })).toBe(2);
    expect(store.cardLog()).toMatchObject([{ scores: [0, 1, 2, 3, 5, 1] }]);
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'card.amend',
      detail: {
        changes: [
          { section: 5, from: null, to: 5 },
          { section: 6, from: null, to: 1 },
        ],
      },
    });
  });
});

describe('undo in the Review queue', () => {
  const partial = {
    number: 1,
    day: 1,
    lap: 1,
    scores: [0, null, 1, null],
    source: 'scan' as const,
    confidence: [0.9, 0.1, 0.8, 0.1],
    reasons: [null, 'MULTI_PUNCH', null, 'NO_PUNCH'],
    imagePath: 'cards/1-1-1-a.jpg',
  };
  const decide = (store: EventStore, section: number, value: number) =>
    store.correctScore({ number: 1, day: 1, lap: 1, section, value, source: 'review' });

  it('puts decided sections back in the queue as they were read, keeping the history', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(partial);
    decide(store, 2, 3);
    decide(store, 4, 5);
    expect(store.reviewCards()).toEqual([]);
    store.undoDecision(1, 1, 1, [2, 4]);
    expect(store.reviewCards()).toMatchObject([
      {
        number: 1,
        sections: [
          { section: 2, reason: 'MULTI_PUNCH' },
          { section: 4, reason: 'NO_PUNCH' },
        ],
      },
    ]);
    expect(store.cardLog()[0]?.scores).toEqual([0, null, 1, null]);
    expect(store.scoreHistory(1, 1, 1, 2).map((v) => v.value)).toEqual([null, 3, null]);
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'review.undo',
      subject: 'rider 1 day 1 lap 1',
      detail: {
        action: 'decided',
        sections: [
          { section: 2, from: 3 },
          { section: 4, from: 5 },
        ],
      },
    });
    // It can be decided again.
    decide(store, 2, 2);
    decide(store, 4, 0);
    expect(store.cardLog()[0]?.scores).toEqual([0, 2, 1, 0]);
  });

  it('not once the card was changed elsewhere, or for sections it never decided', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(partial);
    decide(store, 2, 3);
    decide(store, 4, 5);
    // Section 1 was read, not decided.
    expect(code(() => store.undoDecision(1, 1, 1, [1, 2]))).toBe('STORE_NOT_AS_REVIEWED');
    expect(code(() => store.undoDecision(1, 1, 1, []))).toBe('STORE_NOT_AS_REVIEWED');
    // Changed on Manual entry since.
    store.amendCard({ number: 1, day: 1, lap: 1, scores: [0, 2, 1, 5], source: 'manual' });
    expect(code(() => store.undoDecision(1, 1, 1, [2, 4]))).toBe('STORE_NOT_AS_REVIEWED');
    expect(store.cardLog()[0]?.scores).toEqual([0, 2, 1, 5]);
  });

  it('brings a discarded card back to the queue as it was', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(partial);
    store.discardCard(1, 1, 1);
    store.undoDiscard(1, 1, 1);
    expect(store.isDiscardedCard(1, 1, 1)).toBe(false);
    expect(store.cardLog()[0]?.scores).toEqual([0, null, 1, null]);
    expect(store.reviewCards()).toMatchObject([
      {
        number: 1,
        imagePath: 'cards/1-1-1-a.jpg',
        sections: [
          { section: 2, reason: 'MULTI_PUNCH' },
          { section: 4, reason: 'NO_PUNCH' },
        ],
      },
    ]);
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'review.undo',
      detail: { action: 'discarded', scores: [0, null, 1, null] },
    });
    // Only once: it's no longer discarded.
    expect(code(() => store.undoDiscard(1, 1, 1))).toBe('STORE_NOT_AS_REVIEWED');
  });

  it('not for a discarded card scanned again since, or one the scan desk undid', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard(partial);
    store.discardCard(1, 1, 1);
    store.recordCard({ ...partial, scores: [0, 2, 1, 3], imagePath: 'cards/1-1-1-b.jpg' });
    expect(code(() => store.undoDiscard(1, 1, 1))).toBe('STORE_NOT_AS_REVIEWED');
    store.addEntry(rider(2));
    store.recordCard({ ...partial, number: 2 });
    store.undoScan(2, 1, 1);
    expect(code(() => store.undoDiscard(2, 1, 1))).toBe('STORE_NOT_AS_REVIEWED');
  });
});

describe('card types (#150)', () => {
  it('keeps the card type a scanned card was read as, for the desk and the review queue', () => {
    const store = newEvent();
    store.addEntry(rider(1));
    store.recordCard({
      number: 1,
      day: 1,
      lap: 1,
      scores: [0, 1, null, 3],
      source: 'scan',
      cardProfile: 'club-15',
    });
    store.recordCard({ number: 1, day: 1, lap: 2, scores: [0, 0, 0, 0], source: 'manual' });
    const log = store.cardLog();
    expect(log.find((c) => c.lap === 1)?.cardProfile).toBe('club-15');
    expect(log.find((c) => c.lap === 2)).not.toHaveProperty('cardProfile');
    expect(store.reviewCards()).toMatchObject([{ lap: 1, cardProfile: 'club-15' }]);
  });

  it('opens an event whose card type is kept on another laptop', () => {
    const setup = {
      ...SETUP,
      event: { ...SETUP.event, card_profiles: ['regional-16', 'taught-elsewhere'] },
    };
    const store = EventStore.create(tempFolder(), setup, testContext());
    const folder = store.folder;
    store.close();
    const again = track(EventStore.open(folder, testContext()));
    expect(again.setup.event.card_profiles).toEqual(['regional-16', 'taught-elsewhere']);
  });
});

describe("a rider's cards, for their score sheet", () => {
  it('gives each card in day and lap order, with its photo and how it came in', () => {
    const store = newEvent();
    store.addEntry(rider(7));
    store.recordCard({
      number: 7,
      day: 1,
      lap: 2,
      scores: [0, 1, 2, 3],
      source: 'scan',
      imagePath: 'cards/7-1-2-20270206T101500.jpg',
    });
    store.recordCard({ number: 7, day: 1, lap: 1, scores: [5, 0, 0, 0], source: 'manual' });
    expect(store.riderCards(7)).toEqual([
      { day: 1, lap: 1, imagePath: null, byHand: true, changes: [] },
      {
        day: 1,
        lap: 2,
        imagePath: 'cards/7-1-2-20270206T101500.jpg',
        byHand: false,
        changes: [],
      },
    ]);
    expect(store.riderCards(8)).toEqual([]);
  });

  it('lists only where the score differs from what the camera read on the card', () => {
    const store = newEvent();
    store.addEntry(rider(7));
    store.recordCard({
      number: 7,
      day: 1,
      lap: 1,
      scores: [0, null, 3, null],
      source: 'scan',
      reasons: [null, 'NO_PUNCH', null, 'MULTI_PUNCH'],
    });
    store.recordCard({
      number: 7,
      day: 1,
      lap: 2,
      scores: [5, null, 0, 0],
      source: 'scan',
      reasons: ['MISSED', 'LOW_CONF', null, null],
    });
    const fix = (lap: number, section: number, value: number, source: ScoreSource) =>
      store.correctScore({ number: 7, day: 1, lap, section, value, source });
    fix(1, 2, 5, 'review'); // no punch, scored as missed
    fix(1, 3, 2, 'amend'); // a misread, or a ruling
    fix(1, 4, 3, 'review'); // two punches, settled
    // The desk mistyped section 1 and put it back: the card still shows 0, so nothing to say.
    fix(1, 1, 2, 'amend');
    fix(1, 1, 0, 'amend');
    // A faint punch a person confirmed: what the card shows.
    fix(2, 2, 1, 'review');
    const [lap1, lap2] = store.riderCards(7);
    expect(lap1?.changes).toEqual([
      { section: 2, kind: 'no_punch', to: 5 },
      { section: 3, kind: 'changed', from: 3, to: 2 },
      { section: 4, kind: 'multi_punch', to: 3 },
    ]);
    // Scored as missed at the scan desk.
    expect(lap2?.changes).toEqual([{ section: 1, kind: 'no_punch', to: 5 }]);
  });

  it('never lists the desk fixing its own typing on a card typed in', () => {
    const store = newEvent();
    store.addEntry(rider(7));
    store.recordCard({ number: 7, day: 1, lap: 1, scores: [1, 0, 0, 0], source: 'manual' });
    store.amendCard({ number: 7, day: 1, lap: 1, scores: [0, 3, 0, 5], source: 'amend' });
    const [card] = store.riderCards(7);
    expect(card?.byHand).toBe(true);
    expect(card?.changes).toEqual([]);
  });

  it('leaves out a card discarded to be scanned again', () => {
    const store = newEvent();
    store.addEntry(rider(7));
    store.recordCard({
      number: 7,
      day: 1,
      lap: 1,
      scores: [0, null, 0, 0],
      source: 'scan',
      reasons: [null, 'NO_PUNCH', null, null],
    });
    store.discardCard(7, 1, 1);
    expect(store.riderCards(7)).toEqual([]);
  });
});

describe('ride-offs (#437)', () => {
  const withRiders = () => {
    const store = newEvent();
    for (const n of [21, 24, 30]) store.addEntry(rider(n));
    store.addEntry(rider(40, { classes: ['Trial 4 Plus'] }));
    return store;
  };

  it('records the order, replaces it, and keeps every change in the audit log', () => {
    const store = withRiders();
    store.recordRideOff({
      className: 'Trial 4',
      numbers: [24, 21],
      order: [21, 24],
      reason: '  Ride-off on section 3 ',
    });
    expect(store.rideOffs()).toEqual([
      {
        className: 'Trial 4',
        numbers: [21, 24],
        order: [21, 24],
        reason: 'Ride-off on section 3',
        at: expect.any(String),
      },
    ]);
    store.recordRideOff({
      className: 'Trial 4',
      numbers: [21, 24],
      order: [24, 21],
      reason: 'Corrected: 24 won',
    });
    expect(store.rideOffs()).toMatchObject([{ order: [24, 21], reason: 'Corrected: 24 won' }]);
    const log = store.auditLog().filter((a) => a.kind.startsWith('results.ride_off'));
    expect(log.map((a) => [a.kind, a.subject, a.detail])).toEqual([
      [
        'results.ride_off',
        'Trial 4',
        { numbers: [21, 24], order: [21, 24], reason: 'Ride-off on section 3' },
      ],
      [
        'results.ride_off',
        'Trial 4',
        { numbers: [21, 24], order: [24, 21], reason: 'Corrected: 24 won' },
      ],
    ]);
  });

  it('leaves a place shared, and undoes a decision', () => {
    const store = withRiders();
    store.recordRideOff({
      className: 'Trial 4',
      numbers: [21, 24],
      order: null,
      reason: 'Club shares 2nd',
    });
    expect(store.rideOffs()).toMatchObject([{ numbers: [21, 24], order: null }]);
    store.clearRideOff('Trial 4', [24, 21]);
    expect(store.rideOffs()).toEqual([]);
    store.clearRideOff('Trial 4', [24, 21]); // nothing left to undo: no change
    expect(
      store
        .auditLog()
        .map((a) => a.kind)
        .filter((k) => k.includes('ride_off')),
    ).toEqual(['results.ride_off_shared', 'results.ride_off_undo']);
  });

  it('refuses a ride-off that does not fit the riders, or has no reason', () => {
    const store = withRiders();
    const ride = (numbers: number[], order: number[] | null, reason = 'Section 3') =>
      code(() => store.recordRideOff({ className: 'Trial 4', numbers, order, reason }));
    expect(ride([21], [21])).toBe('STORE_RIDE_OFF_BAD');
    expect(ride([21, 21], [21, 21])).toBe('STORE_RIDE_OFF_BAD');
    expect(ride([21, 40], [21, 40])).toBe('STORE_RIDE_OFF_BAD'); // 40 rides Trial 4 Plus
    expect(ride([21, 99], [21, 99])).toBe('STORE_RIDE_OFF_BAD');
    expect(ride([21, 24], [21, 30])).toBe('STORE_RIDE_OFF_BAD');
    expect(ride([21, 24], [21])).toBe('STORE_RIDE_OFF_BAD');
    expect(ride([21, 24], [21, 24], '   ')).toBe('STORE_RIDE_OFF_REASON');
    expect(ride([21, 24], null, 'x'.repeat(301))).toBe('STORE_RIDE_OFF_REASON');
    expect(
      code(() =>
        store.recordRideOff({ className: 'Nope', numbers: [21, 24], order: null, reason: 'x' }),
      ),
    ).toBe('STORE_NO_CLASS');
    expect(store.rideOffs()).toEqual([]);
  });

  it('cannot change a ride-off while results are final', () => {
    const store = withRiders();
    store.recordRideOff({ className: 'Trial 4', numbers: [21, 24], order: [21, 24], reason: 'x' });
    store.markFinal(1, { status: 'final', revision: 1 });
    expect(code(() => store.clearRideOff('Trial 4', [21, 24]))).toBe('STORE_RESULTS_FINAL');
    expect(
      code(() =>
        store.recordRideOff({ className: 'Trial 4', numbers: [21, 24], order: null, reason: 'y' }),
      ),
    ).toBe('STORE_RESULTS_FINAL');
  });
});

describe('changes after cards are in (#501 to #504)', () => {
  // Trial 1 rides 6 sections and 3 laps; Juniors 4 sections and 2 laps, on day 1 only.
  const base = (juniorLaps = 2, t1Laps = 3, t1Sections = 6) => ({
    ...SETUP,
    classes: [
      { name: 'Trial 1', order: 10, days: { '1': { sections: t1Sections, laps: t1Laps } } },
      { name: 'Juniors', order: 20, days: { '1': { sections: 4, laps: juniorLaps } } },
    ],
  });
  const event = () => {
    const store = track(EventStore.create(tempFolder(), base(), testContext()));
    store.addEntry({ ...rider(1), classes: ['Trial 1'] });
    const card = (lap: number, scores: (number | null)[]) =>
      store.recordCard({
        number: 1,
        day: 1,
        lap,
        scores,
        source: 'scan',
        reasons: scores.map((s) => (s === null ? 'NO_PUNCH' : null)),
      });
    card(1, [0, 0, 0, 0, 0, 3]);
    card(2, [0, 0, 0, 0, null, null]);
    card(3, [1, 1, 1, 1, 1, null]);
    return store;
  };

  it('a change of class says what stops counting, saving nothing (#501)', () => {
    const store = event();
    const id = store.addPenalty(1, { points: 10, reason: 'time', day: 1, lap: 3 });
    expect(store.classChange(1, ['Juniors'])).toEqual([
      {
        day: 1,
        toLaps: 2,
        toSections: 4,
        laps: [3],
        cutLaps: [1],
        penalties: [{ id, number: 1, lap: 3, points: 10, reason: 'time' }],
      },
    ]);
    expect(store.classChange(1, ['Trial 1', 'Juniors'])).toEqual([]);
    expect(store.entry(1).classes).toEqual(['Trial 1']);
  });

  it('a change of class moves the penalty only when asked to (#501)', () => {
    const left = event();
    left.addPenalty(1, { points: 10, reason: 'time', day: 1, lap: 3 });
    left.changeClasses(1, ['Juniors']);
    expect(left.penaltyList()).toMatchObject([{ lap: 3 }]);

    const moved = event();
    moved.addPenalty(1, { points: 10, reason: 'time', day: 1, lap: 3 });
    moved.changeClasses(1, ['Juniors'], { movePenalties: true });
    expect(moved.penaltyList()).toMatchObject([{ lap: 2, points: 10 }]);
    expect(moved.auditLog().map((a) => a.kind)).toEqual(
      expect.arrayContaining(['entry.classes', 'penalty.move']),
    );
  });

  it('the type of trial is locked once a card is in (#502)', () => {
    const gate = { ...base(), scoring: { direction: 'high_wins', section_rule: 'sum_of_gates' } };
    const store = event();
    expect(code(() => store.updateSetup(gate))).toBe('STORE_TRIAL_TYPE_LOCKED');
    // The same type, spelled out, is no change.
    store.updateSetup({ ...base(), scoring: { direction: 'low_wins' } });

    const empty = track(EventStore.create(tempFolder(), base(), testContext()));
    empty.updateSetup(gate);
    expect(empty.setup.scoring?.direction).toBe('high_wins');
  });

  it('the Review queue leaves out laps that do not count, until they do again (#503)', () => {
    const store = event();
    const laps = () => store.reviewCards().map((c) => c.lap);
    expect(laps()).toEqual([2, 3]);
    store.updateSetup(base(2, 2), { calledEarly: true });
    expect(laps()).toEqual([2]);
    store.updateSetup(base());
    expect(laps()).toEqual([2, 3]);
    // Juniors ride 2 laps and 4 sections: nothing left to decide.
    store.changeClasses(1, ['Juniors']);
    expect(laps()).toEqual([]);
  });

  it('a section added after a card came in has no score yet (#504)', () => {
    const store = event();
    store.updateSetup(base(2, 3, 8));
    const lap1 = store.cardLog().find((c) => c.lap === 1);
    expect(lap1?.scores).toEqual([0, 0, 0, 0, 0, 3, null, null]);
  });
});
