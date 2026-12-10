import { describe, expect, it } from 'vitest';
import type { EventSetup } from '../generated/event-setup.js';
import { validateEventSetup } from '../setup-validation.js';
import { newEventSetup } from '../setup-defaults.js';
import { readEntryList, type SourceTable } from './extract.js';
import { withNewClasses, withUsualClasses } from './new-classes.js';
import { planImport } from './plan.js';

// The entry list makes the event's classes (#378). Invented riders; class names as clubs
// publish them.

const HEADERS = ['Given name', 'Family name', 'Class'];
// Just the columns each entry system needs to be recognised (the real exports have more).
const RIDERNET_HEADERS = [
  'First_Name',
  'Last_Name',
  'RidernetID',
  'Event_Role',
  'Event_Class_Name',
];
const ENTRYPLACE_HEADERS = [
  'Entry Form Reference',
  'First Name',
  'Last Name',
  'Class',
  'Competitive',
  'Entry Group',
];
let n = 0;
/** A tScore rider list: so many invented riders in each class. */
function riderList(classes: Readonly<Record<string, number>>) {
  const rows: string[][] = [HEADERS];
  for (const [cls, count] of Object.entries(classes)) {
    for (let i = 0; i < count; i++) rows.push([`Rider${++n}`, `Example${n}`, cls]);
  }
  return readEntryList([{ rows } satisfies SourceTable]);
}

/** An event with these classes, 12 sections × 3 laps each. */
function event(...names: string[]): EventSetup {
  const s = withUsualClasses(newEventSetup('2027-03-06'));
  return {
    ...s,
    event: { name: 'Example Trial', code: 'ET' },
    classes: names.map((name, i) => ({
      name,
      order: (i + 1) * 10,
      days: { '1': { sections: 12, laps: 3 } },
    })),
  };
}

const byRaw = (plan: ReturnType<typeof planImport>) =>
  Object.fromEntries(plan.classes.map((c) => [c.raw, [c.className, c.by]]));

describe('classes from the entry list', () => {
  it('adds every class the event lacks, with its riders, with nothing to choose', () => {
    const plan = planImport(riderList({ 'Trial 2': 2, Twinshock: 5 }), event('Trial 2'), []);
    expect(plan.ready).toBe(true);
    expect(byRaw(plan)).toEqual({
      'Trial 2': ['Trial 2', 'name'],
      Twinshock: ['Twinshock', 'new'],
    });
    expect(plan.classes.map((c) => c.isNew)).toEqual([false, true]);
    expect(plan.newClasses).toEqual([{ name: 'Twinshock', riders: 5, aliases: [] }]);
    expect(plan.entries).toHaveLength(7);
    expect(plan.entries.filter((e) => e.classes[0] === 'Twinshock')).toHaveLength(5);
  });

  it('tidies decorated names, and keeps regional and age-qualified names as written', () => {
    const plan = planImport(
      riderList({ 'Trial 4+ (C+ Grade)': 2, 'A Grade': 2, 'Veterans 55 Plus': 2, Veterans: 2 }),
      event(),
      [],
    );
    expect(plan.newClasses.map((c) => c.name)).toEqual([
      'Trial 4 Plus',
      'A Grade',
      'Veterans 55 Plus',
      'Veterans',
    ]);
  });

  it('keeps Twinshock A, B and C as three classes', () => {
    const plan = planImport(
      riderList({ 'Twinshock A': 3, 'Twinshock B': 1, 'Twinshock C': 2 }),
      event('Trial 1'),
      [],
    );
    expect(plan.newClasses.map((c) => [c.name, c.riders])).toEqual([
      ['Twinshock A', 3],
      ['Twinshock B', 1],
      ['Twinshock C', 2],
    ]);
    expect(plan.classes.every((c) => c.by === 'new')).toBe(true);
  });

  it('proposes merging a near-typo into the class it looks like, and the desk can undo it', () => {
    const list = riderList({ Twinshock: 5, Twinshok: 1, Masterss: 1 });
    const plan = planImport(list, event('Masters'), []);
    expect(byRaw(plan)).toEqual({
      Twinshock: ['Twinshock', 'new'],
      Twinshok: ['Twinshock', 'near'],
      Masterss: ['Masters', 'near'],
    });
    expect(plan.newClasses).toEqual([{ name: 'Twinshock', riders: 6, aliases: [] }]);
    // Saved, so the next import of this event matches.
    expect(plan.newAliases).toEqual([
      { className: 'Twinshock', alias: 'Twinshok' },
      { className: 'Masters', alias: 'Masterss' },
    ]);

    const undone = planImport(list, event('Masters'), [], { own: ['Twinshok'] });
    expect(byRaw(undone)['Twinshok']).toEqual(['Twinshok', 'new']);
    expect(undone.newClasses.map((c) => c.name)).toEqual(['Twinshock', 'Twinshok']);
  });

  it('never proposes a merge between different grades, numbers or catalogue classes', () => {
    const plan = planImport(
      riderList({ 'Trial 4': 3, 'Trial 5': 1, 'B Grade': 2, 'C Grade': 1, 'Veterans 60 Plus': 1 }),
      event('Veterans 55 Plus'),
      [],
    );
    expect(plan.classes.filter((c) => c.by === 'near')).toEqual([]);
  });

  it('counts the riders of each new class, so a class of one can be flagged', () => {
    const plan = planImport(riderList({ Expert: 4, 'Post Classic': 1 }), event(), []);
    expect(plan.newClasses.find((c) => c.name === 'Post Classic')?.riders).toBe(1);
    // Flagged, not forced: it is still its own class.
    expect(plan.classes.find((c) => c.raw === 'Post Classic')?.by).toBe('new');
  });

  it('merges into an event class or into another new class, and saves the merge', () => {
    const list = riderList({ 'Junior Clubman': 2, Juniors: 3, 'Open Junior': 1 });
    const plan = planImport(list, event('Trial 1'), [], {
      classes: { 'Junior Clubman': 'Juniors', 'Open Junior': 'Trial 1' },
    });
    expect(byRaw(plan)).toEqual({
      'Junior Clubman': ['Juniors', 'chosen'],
      Juniors: ['Juniors', 'new'],
      'Open Junior': ['Trial 1', 'chosen'],
    });
    expect(plan.newClasses).toEqual([{ name: 'Juniors', riders: 5, aliases: [] }]);
    expect(plan.newAliases).toEqual([
      { className: 'Juniors', alias: 'Junior Clubman' },
      { className: 'Trial 1', alias: 'Open Junior' },
    ]);
  });

  it('ignores a merge into a class that is not there, and one into a class merged away', () => {
    const list = riderList({ Expert: 2, Expertt: 1, Masters: 1 });
    const plan = planImport(list, event(), [], {
      classes: { Masters: 'Nowhere', Expert: 'Masters' },
      own: ['Expertt'],
    });
    // Masters stays its own; Expert merges into it.
    expect(byRaw(plan)['Masters']).toEqual(['Masters', 'new']);
    expect(byRaw(plan)['Expert']).toEqual(['Masters', 'chosen']);
    // Had Expertt been merged into Expert (now merged away), it keeps its own class.
    const chained = planImport(list, event(), [], {
      classes: { Expert: 'Masters', Expertt: 'Expert' },
    });
    expect(byRaw(chained)['Expertt']).toEqual(['Expertt', 'new']);
  });

  it('renames a new class, and keeps the entry-list name as an alias', () => {
    const plan = planImport(riderList({ 'Sportsman Twins': 2 }), event('Trial 1'), [], {
      renames: { 'Sportsman Twins': '  Twinshock  Sportsman ' },
    });
    expect(plan.newClasses).toEqual([
      { name: 'Twinshock Sportsman', riders: 2, aliases: ['Sportsman Twins'] },
    ]);
    // Renamed to a class the event has: a merge into it.
    const into = planImport(riderList({ 'Sportsman Twins': 2 }), event('Trial 1'), [], {
      renames: { 'Sportsman Twins': 'trial 1' },
    });
    expect(byRaw(into)['Sportsman Twins']).toEqual(['Trial 1', 'chosen']);
    expect(into.newClasses).toEqual([]);
  });

  it('can still leave a class out', () => {
    const plan = planImport(riderList({ Masters: 2, Minder: 1 }), event(), [], {
      classes: { Masters: null },
    });
    expect(byRaw(plan)['Masters']).toEqual([null, 'left_out']);
    expect(plan.newClasses.map((c) => c.name)).toEqual(['Minder']);
  });

  it('offers the entry system’s merge, but makes its own class (Ridernet small wheel)', () => {
    const rows = [
      RIDERNET_HEADERS,
      ...[
        ['Avery', 'Juniors'],
        ['Blake', 'Mini Trial Small Wheel (Non-Comp)'],
      ].map(([given, cls]) =>
        RIDERNET_HEADERS.map((h) =>
          h === 'First_Name' ? (given ?? '') : h === 'Last_Name' ? 'Example' : h === 'Event_Class_Name' ? (cls ?? '') : h === 'Event_Role' ? 'Rider' : '',
        ),
      ),
    ]; // prettier-ignore
    const list = readEntryList([{ rows }]);
    const plan = planImport(list, event('Trial 1'), []);
    const small = plan.classes.find((c) => c.raw.startsWith('Mini'));
    expect(small).toMatchObject({
      className: 'Mini Trial Small Wheel (Non-Comp)',
      by: 'new',
      suggestion: 'Juniors',
    });
    const merged = planImport(list, event('Trial 1'), [], {
      classes: { 'Mini Trial Small Wheel (Non-Comp)': 'Juniors' },
    });
    expect(merged.newClasses.map((c) => [c.name, c.riders])).toEqual([['Juniors', 2]]);
  });

  it('offers the name without its brackets as a merge, never makes it', () => {
    const header = ENTRYPLACE_HEADERS;
    const rows = [
      header,
      header.map((h) => (h === 'First Name' ? 'Casey' : h === 'Last Name' ? 'Example' : h === 'Class' ? 'Veterans (55 Plus)' : '')),
    ]; // prettier-ignore
    const plan = planImport(readEntryList([{ rows, sheet: 'Entry List' }]), event('Veterans'), []);
    expect(plan.classes[0]).toMatchObject({
      className: 'Veterans (55 Plus)',
      by: 'new',
      suggestion: 'Veterans',
    });
  });

  it('notes the classes a later import adds', () => {
    const existing = [
      {
        number: 1,
        riders: [{ givenName: 'Someone', familyName: 'Already' }],
        competitionStatus: 'competitive' as const,
        status: 'riding' as const,
        classes: ['Trial 1'],
      },
    ];
    const plan = planImport(riderList({ Twinshock: 5 }), event('Trial 1'), existing);
    expect(plan.notes).toContain('Added class Twinshock, 5 riders.');
    const first = planImport(riderList({ Twinshock: 5 }), event('Trial 1'), []);
    expect(first.notes.filter((x) => x.startsWith('Added'))).toEqual([]);
  });

  it('numbers riders with the new classes in results order', () => {
    const plan = planImport(
      riderList({ Twinshock: 1, 'Trial 1': 1, Classic: 1, Juniors: 1 }),
      event('Trial 1', 'Juniors'),
      [],
    );
    expect(plan.entries.map((e) => e.classes[0])).toEqual([
      'Trial 1',
      'Twinshock',
      'Classic',
      'Juniors',
    ]);
  });

  it('cuts a class name too long for the event setup', () => {
    const long = `Twinshock ${'x'.repeat(80)}`;
    const plan = planImport(riderList({ [long]: 1 }), event(), []);
    expect(plan.newClasses[0]?.name).toHaveLength(60);
  });
});

describe('adding the new classes to the setup', () => {
  it('fits them between the event’s classes in results order, keeping its orders', () => {
    const after = withNewClasses(event('Trial 1', 'Trial 2', 'Juniors'), [
      { name: 'Twinshock' },
      { name: 'Masters' },
      { name: 'Something new' },
    ]);
    expect(after.classes.map((c) => [c.name, c.order])).toEqual([
      ['Trial 1', 10],
      ['Trial 2', 20],
      ['Masters', 23],
      ['Twinshock', 26],
      ['Juniors', 30],
      ['Something new', 40],
    ]);
    expect(validateEventSetup(after).ok).toBe(true);
  });

  it('renumbers when there is no room, keeping the order', () => {
    const s = event('Trial 1', 'Juniors');
    const tight = { ...s, classes: s.classes.map((c, i) => ({ ...c, order: i + 1 })) };
    const after = withNewClasses(tight, [{ name: 'Masters' }]);
    expect(after.classes.map((c) => [c.name, c.order])).toEqual([
      ['Trial 1', 10],
      ['Masters', 20],
      ['Juniors', 30],
    ]);
  });

  it('rides what the other classes ride, with the catalogue’s settings', () => {
    const after = withNewClasses(event('Trial 1', 'Trial 2'), [
      { name: 'Sub Junior' },
      { name: 'Minder' },
      { name: 'Renamed', aliases: ['Old name'] },
    ]);
    const get = (name: string) => after.classes.find((c) => c.name === name);
    expect(get('Sub Junior')).toMatchObject({
      junior: true,
      days: { '1': { sections: 12, laps: 3 } },
    });
    expect(get('Minder')).toMatchObject({ scored: false, days: { '1': { sections: 0, laps: 0 } } });
    expect(get('Renamed')?.aliases).toEqual(['Old name']);
  });

  it('gives an event with no classes the usual sections and laps', () => {
    const after = withNewClasses(event(), [{ name: 'Trial 2' }, { name: 'Trial 1' }]);
    expect(after.classes.map((c) => [c.name, c.order, c.days['1']])).toEqual([
      ['Trial 1', 10, { sections: 10, laps: 4 }],
      ['Trial 2', 20, { sections: 10, laps: 4 }],
    ]);
  });

  it('skips a class the event already has', () => {
    const s = event('Trial 1');
    expect(withNewClasses(s, [{ name: 'trial 1' }])).toBe(s);
  });
});
