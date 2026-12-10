import { describe, expect, it } from 'vitest';
import { isEventCode, newEventSetup, suggestEventCode } from './setup-defaults.js';
import { withNewClasses, withUsualClasses } from './import/new-classes.js';
import { validateEventSetup } from './setup-validation.js';

describe('a new event', () => {
  it('starts with no classes, and the usual ones can be added (#380)', () => {
    const empty = { ...newEventSetup('2027-02-06'), event: { name: 'Club Trial', code: 'CT' } };
    expect(empty.classes).toEqual([]);
    expect(validateEventSetup(empty).ok).toBe(false);
    const setup = withUsualClasses(empty);
    expect(validateEventSetup(setup).ok).toBe(true);
    expect(setup.classes.map((c) => c.name)).toEqual([
      'Trial 1',
      'Trial 2',
      'Trial 3',
      'Trial 4 Plus',
      'Trial 4',
      'Trial 5',
      'Masters',
      'Veterans',
      'Twinshock',
      'Classic',
      'Juniors',
      'Sub Junior',
    ]);
    expect(setup.classes.map((c) => c.order)).toEqual([
      10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120,
    ]);
    expect(setup.classes.find((c) => c.name === 'Juniors')).toMatchObject({
      junior: true,
      days: { '1': { sections: 10, laps: 4 } },
    });
  });

  it('adds a minder unscored', () => {
    const setup = withNewClasses(withUsualClasses(newEventSetup('2027-02-06')), [
      { name: 'Minder' },
    ]);
    expect(setup.classes.at(-1)).toMatchObject({
      name: 'Minder',
      scored: false,
      days: { '1': { laps: 0 } },
    });
  });

  it('needs a name and code before it can be saved', () => {
    const r = validateEventSetup(newEventSetup('2027-02-06'));
    expect(r.ok).toBe(false);
  });
});

describe('suggested event codes', () => {
  it.each([
    ['Summer Series Round 3', 'SSR3'],
    ['Example Club Trial', 'ECT'],
    ['  state champs — day 2 ', 'SCD2'],
    ['', ''],
  ])('%s → %s', (name, code) => {
    expect(suggestEventCode(name)).toBe(code);
  });

  it('fit the QR code rules whenever there are at least two characters', () => {
    expect(isEventCode(suggestEventCode('Summer Series Round 3'))).toBe(true);
    expect(isEventCode('X')).toBe(false);
    expect(isEventCode('ssr3')).toBe(false);
  });
});
