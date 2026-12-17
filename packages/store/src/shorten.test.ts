import { classNotes, computeResults, withClassNotes, type EntryInput } from '@tscore/core';
import { afterEach, describe, expect, it } from 'vitest';
import type { StoreError } from './errors.js';
import { EventStore } from './event-store.js';
import { tempFolder, testContext } from './test-support.js';

// Calling an event early (#164) and class notes (#165). Invented riders only.

const SETUP = {
  schema: 'tscore.event_setup/1',
  event: { name: 'Shorten Test Trial', code: 'SHORT' },
  days: [
    { day: 1, date: '2027-02-06' },
    { day: 2, date: '2027-02-07' },
  ],
  classes: [
    {
      name: 'Trial 1',
      order: 10,
      days: { '1': { sections: 2, laps: 4 }, '2': { sections: 2, laps: 4 } },
    },
    {
      name: 'Juniors',
      order: 20,
      days: { '1': { sections: 2, laps: 4 }, '2': { sections: 2, laps: 4 } },
    },
  ],
};
type Laps = { t1?: number; jr?: number; t1d2?: number };
const setupWith = ({ t1 = 4, jr = 4, t1d2 = 4 }: Laps) => ({
  ...SETUP,
  classes: [
    {
      ...SETUP.classes[0]!,
      days: {
        '1': { sections: 2, laps: t1 },
        ...(t1d2 > 0 && { '2': { sections: 2, laps: t1d2 } }),
      },
    },
    { ...SETUP.classes[1]!, days: { ...SETUP.classes[1]!.days, '1': { sections: 2, laps: jr } } },
  ],
});

const open: EventStore[] = [];
afterEach(() => {
  while (open.length) open.pop()!.close();
});

const rider = (number: number, cls = 'Trial 1'): EntryInput => ({
  number,
  riders: [{ givenName: 'Rider', familyName: String(number) }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: [cls],
});
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (err) {
    return (err as StoreError).code;
  }
  return 'no error';
};

/** Riders 1 and 49 in Trial 1 (49 has lap 4 in), 2 in Trial 1 on lap 3, 30 a junior. */
function event() {
  const store = EventStore.create(tempFolder(), SETUP, testContext());
  open.push(store);
  for (const n of [1, 2, 49]) store.addEntry(rider(n));
  store.addEntry(rider(30, 'Juniors'));
  const card = (number: number, lap: number, scores = [0, 1], day = 1) =>
    store.recordCard({ number, day, lap, scores, source: 'manual' });
  for (const lap of [1, 2, 3, 4]) card(1, lap);
  for (const lap of [1, 2, 3]) card(2, lap, [0, 0]);
  for (const lap of [1, 2, 3]) card(49, lap, [1, 1]);
  card(49, 4, [5, 5]);
  card(30, 1);
  return store;
}

const WHEN = (iso: string) => `at ${iso}`;
const results = (store: EventStore, status: 'provisional' | 'final' = 'provisional') => {
  const input = store.resultsInput();
  const notes = classNotes(input, store.shortenings(), store.classNoteEdits(), WHEN);
  return computeResults(withClassNotes(input, notes), {
    generator: { name: 'tScore', version: 'test' },
    generatedAt: '2027-02-06T17:00:00+11:00',
    status,
    revision: 1,
  });
};
const trial1 = (store: EventStore) =>
  results(store).results.classes.find((c) => c.name === 'Trial 1')!;

describe('lowering laps after cards are in (#164)', () => {
  it('says which classes, days, riders and cards a change affects, saving nothing', () => {
    const store = event();
    expect(store.setupChanges(setupWith({ t1: 3, jr: 3 }))).toEqual([
      {
        className: 'Trial 1',
        day: 1,
        fromLaps: 4,
        toLaps: 3,
        cardsIn: true,
        setAside: [
          { number: 1, lap: 4 },
          { number: 49, lap: 4 },
        ],
        penalties: [],
      },
      {
        className: 'Juniors',
        day: 1,
        fromLaps: 4,
        toLaps: 3,
        cardsIn: true,
        setAside: [],
        penalties: [],
      },
    ]);
    expect(store.setup.classes[0]!.days['1']!.laps).toBe(4);
    // Day 2 has no cards: lowering it is ordinary setup, nothing to ask.
    expect(store.setupChanges(setupWith({ t1d2: 3 }))).toEqual([
      {
        className: 'Trial 1',
        day: 2,
        fromLaps: 4,
        toLaps: 3,
        cardsIn: false,
        setAside: [],
        penalties: [],
      },
    ]);
  });

  it('needs to know why, then saves, keeping every card', () => {
    const store = event();
    expect(code(() => store.updateSetup(setupWith({ t1: 3 })))).toBe('STORE_SHORTEN_UNCONFIRMED');
    store.updateSetup(setupWith({ t1: 3 }), { calledEarly: true, reason: ' weather ' });
    expect(store.setup.classes[0]!.days['1']!.laps).toBe(3);
    expect(store.cards().filter((c) => c.lap === 4)).toHaveLength(2);
    expect(store.shortenings()).toEqual([
      expect.objectContaining({
        className: 'Trial 1',
        day: 1,
        fromLaps: 4,
        toLaps: 3,
        calledEarly: true,
        reason: 'weather',
      }),
    ]);
  });

  it('lowers laps with no cards in as ordinary setup: no question, no record', () => {
    const store = event();
    store.updateSetup(setupWith({ t1d2: 3 }));
    expect(store.shortenings()).toEqual([]);
  });

  it('logs who, when, which classes and days, and which cards were set aside', () => {
    const store = event();
    store.updateSetup(setupWith({ t1: 3, jr: 3 }), { calledEarly: true });
    const log = store.auditLog().find((a) => a.kind === 'laps.shorten')!;
    expect(log.operator).toBe('Desk 1');
    expect(log.detail).toMatchObject({
      calledEarly: true,
      changes: [
        {
          className: 'Trial 1',
          day: 1,
          fromLaps: 4,
          toLaps: 3,
          setAside: [{ number: 1 }, { number: 49 }],
        },
        { className: 'Juniors', day: 1, fromLaps: 4, toLaps: 3, setAside: [] },
      ],
    });
  });

  it('results count only the laps set: totals, places, and no card missing for a cancelled lap', () => {
    const store = event();
    // Before: rider 2 is missing lap 4, and rider 49's 10-point lap 4 counts.
    expect(results(store).gaps).toContainEqual(
      expect.objectContaining({ kind: 'missing_card', number: 2, day: 1, lap: 4 }),
    );
    store.updateSetup(setupWith({ t1: 3, t1d2: 0 }), { calledEarly: true });
    const r = results(store);
    expect(r.gaps.filter((g) => g.className === 'Trial 1')).toEqual([]);
    const cls = r.results.classes.find((c) => c.name === 'Trial 1')!;
    expect(cls.entries.map((e) => [e.number, e.position, e.total])).toEqual([
      [2, 1, 0],
      [1, 2, 3],
      [49, 3, 6],
    ]);
    // Uncounted cards are never printed in riders' blocks.
    expect(cls.entries.every((e) => e.days!.every((d) => d.laps.length === 3))).toBe(true);
  });

  it('can be final on the shortened laps', () => {
    const store = event();
    // One day only, and the juniors called after lap 1.
    const oneDay = setupWith({ t1: 3, jr: 1, t1d2: 0 });
    oneDay.classes[1] = { ...oneDay.classes[1]!, days: { '1': { sections: 2, laps: 1 } } } as never;
    store.updateSetup(oneDay, { calledEarly: true });
    expect(() => results(store, 'final')).not.toThrow();
  });

  it('marks cancelled-lap cards not counted on the card list, and counts them again when raised back', () => {
    const store = event();
    store.updateSetup(setupWith({ t1: 3 }), { calledEarly: true });
    const notCounted = store
      .cardLog()
      .filter((c) => c.notCounted)
      .map((c) => [c.number, c.lap]);
    expect(notCounted.sort()).toEqual([
      [1, 4],
      [49, 4],
    ]);
    store.setClassNote('Trial 1', { text: 'Called early due to rain', basis: '' });
    store.updateSetup(setupWith({ t1: 4 }));
    expect(store.shortenings()).toEqual([]);
    expect(store.classNoteEdits()).toEqual({});
    expect(store.cardLog().some((c) => c.notCounted)).toBe(false);
    expect(trial1(store).entries.find((e) => e.number === 49)!.total).toBe(16);
    expect(store.auditLog().some((a) => a.kind === 'laps.restore')).toBe(true);
  });

  it('keeps the laps first planned when shortened twice, and follows a part-way raise', () => {
    const store = event();
    store.updateSetup(setupWith({ t1: 3 }), { calledEarly: true });
    store.updateSetup(setupWith({ t1: 2 }), { calledEarly: true });
    expect(store.shortenings()[0]).toMatchObject({ fromLaps: 4, toLaps: 2 });
    store.updateSetup(setupWith({ t1: 3 }));
    expect(store.shortenings()[0]).toMatchObject({ fromLaps: 4, toLaps: 3 });
  });

  it("won't save a card for a cancelled lap as a normal card", () => {
    const store = event();
    store.updateSetup(setupWith({ t1: 3 }), { calledEarly: true });
    expect(
      code(() => store.recordCard({ number: 2, day: 1, lap: 4, scores: [0, 0], source: 'scan' })),
    ).toBe('STORE_LAP_CANCELLED');
    // A lap that was never planned is still just "no such lap".
    expect(
      code(() => store.recordCard({ number: 2, day: 1, lap: 5, scores: [0, 0], source: 'scan' })),
    ).toBe('STORE_NO_LAP');
  });

  it('lets a whole day be taken away after its cards are in, keeping them uncounted', () => {
    const store = event();
    store.recordCard({ number: 1, day: 2, lap: 1, scores: [0, 0], source: 'manual' });
    store.updateSetup(setupWith({ t1d2: 0 }));
    expect(store.cards().some((c) => c.day === 2)).toBe(true);
    expect(store.cardLog().find((c) => c.day === 2)!.notCounted).toBe(true);
    expect(store.shortenings()).toEqual([]);
  });
});

describe('the results for a class called early (#164, #165)', () => {
  it('marks the heading, adds the note and the "shortened" data', () => {
    const store = event();
    store.updateSetup(setupWith({ t1: 3 }), { calledEarly: true, reason: 'weather' });
    const cls = trial1(store);
    expect(cls.days[0]).toMatchObject({ day: 1, laps: 3, shortened_from: 4 });
    expect(cls.days[1]).not.toHaveProperty('shortened_from');
    expect(cls.shortened).toEqual([
      { day: 1, planned_laps: 4, laps_counted: 3, cards_not_counted: 2 },
    ]);
    expect(cls.note_from_tscore).toBe(true);
    expect(cls.note!.split('\n')).toEqual([
      expect.stringMatching(/^Day 1 shortened from 4 laps to 3\. .*\(weather, at /),
      '2 lap 4 cards handed in before the call are not counted.',
    ]);
  });

  it('says nothing for a setup mistake, and can be switched either way later', () => {
    const store = event();
    store.updateSetup(setupWith({ t1: 3 }), { calledEarly: false });
    let cls = trial1(store);
    expect(cls.note).toBeUndefined();
    expect(cls.shortened).toBeUndefined();
    expect(cls.days[0]).not.toHaveProperty('shortened_from');
    // Still only laps 1–3 count.
    expect(cls.entries.find((e) => e.number === 49)!.total).toBe(6);

    store.setCalledEarly('Trial 1', true);
    cls = trial1(store);
    expect(cls.days[0]!.shortened_from).toBe(4);
    expect(cls.note).toMatch(/^Day 1 shortened/);

    store.setClassNote('Trial 1', { text: 'Rain.', basis: cls.note! });
    store.setCalledEarly('Trial 1', false);
    cls = trial1(store);
    expect(cls.note).toBeUndefined();
    expect(cls.shortened).toBeUndefined();
    expect(store.classNoteEdits()).toEqual({});
    expect(store.auditLog().filter((a) => a.kind === 'laps.called_early')).toHaveLength(2);
  });

  it('lets the desk edit, clear and restore the note, and untick the marker', () => {
    const store = event();
    store.updateSetup(setupWith({ t1: 3 }), { calledEarly: true });
    const suggested = trial1(store).note!;

    store.setClassNote('Trial 1', {
      text: 'Called early due to rain.\r\nAll riders told.',
      basis: suggested,
    });
    expect(trial1(store).note).toBe('Called early due to rain.\nAll riders told.');
    expect(trial1(store).note_from_tscore).toBe(false);

    store.setClassNote('Trial 1', { text: '', basis: suggested });
    expect(trial1(store).note).toBeUndefined();
    expect(trial1(store).shortened).toHaveLength(1); // the data stays while called early

    store.setClassNote('Trial 1', { marker: false });
    expect(trial1(store).days[0]).not.toHaveProperty('shortened_from');
    expect(trial1(store).note).toBeUndefined(); // still cleared

    store.setClassNote('Trial 1', { text: null });
    expect(trial1(store).note).toBe(suggested);
    expect(trial1(store).days[0]).not.toHaveProperty('shortened_from'); // marker still off

    const logged = store.auditLog().filter((a) => a.kind === 'class.note');
    expect(logged).toHaveLength(4);
    expect(logged[0]!.detail).toEqual({
      from: { text: null, marker: true },
      to: { text: 'Called early due to rain.\nAll riders told.', marker: true },
    });
  });

  it('keeps an unedited note up to date, and flags an edited one when the facts change', () => {
    const store = event();
    store.updateSetup(setupWith({ t1: 2 }), { calledEarly: true });
    const before = classNotes(
      store.resultsInput(),
      store.shortenings(),
      store.classNoteEdits(),
      WHEN,
    ).find((n) => n.className === 'Trial 1')!;
    expect(before.text).toContain('3 lap 3 cards');
    expect(before.changed).toBe(false);

    store.setClassNote('Trial 1', { text: 'Our wording.', basis: before.suggested });
    // Raise part way back: the facts change.
    store.updateSetup(setupWith({ t1: 3 }));
    const after = classNotes(
      store.resultsInput(),
      store.shortenings(),
      store.classNoteEdits(),
      WHEN,
    ).find((n) => n.className === 'Trial 1')!;
    expect(after.text).toBe('Our wording.');
    expect(after.changed).toBe(true);
    expect(after.suggested).toContain('shortened from 4 laps to 3');
  });

  it('lets any class have a note typed in, and refuses one too long', () => {
    const store = event();
    store.setClassNote('Juniors', { text: 'Section 3 moved for the juniors.', basis: '' });
    const jr = results(store).results.classes.find((c) => c.name === 'Juniors')!;
    expect(jr.note).toBe('Section 3 moved for the juniors.');
    expect(code(() => store.setClassNote('Juniors', { text: 'x'.repeat(501) }))).toBe(
      'STORE_NOTE_TOO_LONG',
    );
    expect(code(() => store.setClassNote('Nobody', { text: 'x' }))).toBe('STORE_NO_CLASS');
  });

  it('freezes notes with final results: no changes while final', () => {
    const store = event();
    const oneDay = setupWith({ t1: 3, jr: 1, t1d2: 0 });
    oneDay.classes[1] = { ...oneDay.classes[1]!, days: { '1': { sections: 2, laps: 1 } } } as never;
    store.updateSetup(oneDay, { calledEarly: true });
    const final = results(store, 'final').results;
    store.markFinal(1, final);
    expect(code(() => store.setClassNote('Trial 1', { text: 'x' }))).toBe('STORE_RESULTS_FINAL');
    expect(code(() => store.setCalledEarly('Trial 1', false))).toBe('STORE_RESULTS_FINAL');
    const frozen = store.finalResults(1) as typeof final;
    expect(frozen.classes[0]!.note).toMatch(/^Day 1 shortened/);
  });
});

describe('penalties on a lap taken away', () => {
  const cut = { calledEarly: true };
  const withPenalty = (lap = 4, day = 1) => {
    const store = event();
    const id = store.addPenalty(1, { points: 10, reason: 'time', note: 'late', day, lap });
    return { store, id };
  };

  it('are listed once, for the laps that go', () => {
    const { store, id } = withPenalty();
    store.addPenalty(1, { points: 5, reason: 'dissent', day: 1, lap: 2 });
    store.addPenalty(1, { points: 5, reason: 'dissent' });
    expect(store.setupChanges(setupWith({ t1: 3 }))).toMatchObject([
      { className: 'Trial 1', penalties: [{ id, number: 1, lap: 4, points: 10, reason: 'time' }] },
    ]);
  });

  it('move to the last lap left when the desk asks, keeping the total, time and note', () => {
    const { store, id } = withPenalty();
    const [was] = store.penaltyList();
    const total = () => trial1(store).entries.find((e) => e.number === 1)!.total;
    store.updateSetup(setupWith({ t1: 2 }), { ...cut, movePenalties: true });
    const now = store.penaltyList();
    expect(now).toEqual([{ ...was, id: now[0]!.id, lap: 2 }]);
    expect(now[0]!.id).not.toBe(id);
    expect(total()).toBe(2 + 10);
    expect(store.auditLog().find((a) => a.kind === 'penalty.move')).toMatchObject({
      subject: 'rider 1',
      detail: { from: id, id: now[0]!.id, day: 1, fromLap: 4, toLap: 2 },
    });
  });

  it('stay, and still count, when the desk will do it, or the whole day goes', () => {
    const { store, id } = withPenalty();
    store.updateSetup(setupWith({ t1: 3 }), cut);
    expect(store.penaltyList()).toMatchObject([{ id, lap: 4 }]);
    // Still listed if the laps are cut again.
    expect(store.setupChanges(setupWith({ t1: 2 }))).toMatchObject([{ penalties: [{ id }] }]);

    const day2 = withPenalty(1, 2);
    day2.store.updateSetup(setupWith({ t1d2: 0 }), { ...cut, movePenalties: true });
    expect(day2.store.penaltyList()).toMatchObject([{ id: day2.id, day: 2, lap: 1 }]);
  });
});
