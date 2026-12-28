import { newEventSetup, withUsualClasses } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { differences, numberForAll, numbersOf, usualNumber, withNumbers } from './allClasses';
import { newClass, toDraft, withCatalogueClasses, withDayCount, type Draft } from './draft';

const base = {
  ...withUsualClasses(newEventSetup('2027-02-06')),
  event: { name: 'Example Trial', code: 'EXT' },
};
const start = () => withCatalogueClasses(toDraft(base), ['Minder']);

const setAll = (draft: Draft, day: number, field: 'sections' | 'laps', text: string): Draft => ({
  ...draft,
  classes: withNumbers(
    draft,
    day,
    field,
    new Map([...numbersOf(draft, day, field).keys()].map((k) => [k, text])),
  ),
});
const setOne = (draft: Draft, name: string, day: number, laps: string): Draft => ({
  ...draft,
  classes: draft.classes.map((c) =>
    c.name === name ? { ...c, days: c.days.map((d, j) => (j === day ? { ...d, laps } : d)) } : c,
  ),
});
const said = (draft: Draft) =>
  differences(draft).map((d) => [d.classes.map((c) => c.name), d.value, d.field, d.day]);

describe('setting every class at once on Event setup', () => {
  it('changes every class but those with 0 laps, and only that box', () => {
    const draft = setAll(start(), 0, 'laps', '5');
    for (const c of draft.classes) {
      expect(c.days[0]?.laps).toBe(c.name === 'Minder' ? '0' : '5');
      expect(c.days[0]?.sections).toBe(c.name === 'Minder' ? '0' : '10');
    }
    expect(usualNumber(draft, 0, 'laps')).toBe(5);
    expect(differences(draft)).toEqual([]);
  });

  it('puts back what each class had', () => {
    const before = setOne(start(), 'Juniors', 0, '3');
    const after = setAll(before, 0, 'laps', '5');
    const undone = withNumbers(after, 0, 'laps', numbersOf(before, 0, 'laps'));
    expect(undone).toEqual(before.classes);
  });

  it('names the classes that differ, together when they have the same number', () => {
    let draft = setAll(start(), 0, 'laps', '5');
    for (const name of ['Trial 1', 'Juniors']) draft = setOne(draft, name, 0, '4');
    expect(said(draft)).toEqual([[['Trial 1', 'Juniors'], 4, 'laps', null]]);
    // A box being typed in isn't a difference yet, nor is a class given 0 laps.
    draft = setOne(setOne(draft, 'Trial 1', 0, ''), 'Juniors', 0, '0');
    expect(said(draft)).toEqual([]);
  });

  it('keeps each day of a longer event separate', () => {
    let draft = setAll(withDayCount(start(), 2), 1, 'laps', '3');
    expect(usualNumber(draft, 0, 'laps')).toBe(4);
    expect(usualNumber(draft, 1, 'laps')).toBe(3);
    draft = setOne(draft, 'Juniors', 1, '2');
    expect(said(draft)).toEqual([[['Juniors'], 2, 'laps', 1]]);
    draft = setOne(draft, 'Juniors', 0, '2');
    expect(said(draft)).toEqual([[['Juniors'], 2, 'laps', null]]);
  });

  it('takes whole numbers from 1', () => {
    expect(['5', ' 12 ', '0', '', '-1', '2.5', 'x'].map(numberForAll)).toEqual([
      5,
      12,
      ...Array<null>(5).fill(null),
    ]);
  });

  it('gives a class added by hand what the others ride', () => {
    const draft = setAll(setAll(start(), 0, 'laps', '5'), 0, 'sections', '8');
    expect(newClass(draft).days).toEqual([{ sections: '8', laps: '5', session: 'full' }]);
    expect(newClass({ ...draft, classes: [] }).days).toEqual([
      { sections: '10', laps: '4', session: 'full' },
    ]);
  });
});
