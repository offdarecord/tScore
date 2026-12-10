import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLASS_CATALOGUE,
  UNKNOWN_CLASS_ORDER,
  checkCatalogue,
  classDefaults,
  classOrder,
  commonClasses,
  compareClassNames,
  isNearMiss,
  tidyClassName,
} from './catalogue.js';

// Class names only, as #377's survey of 23 published results recorded them. No rider data.

/** #377's table: each catalogue class, and the other names it was seen under. */
const SEEN: readonly (readonly [string, readonly string[]])[] = [
  ['Trial 4', ['C Grade', 'Blue Line']],
  ['Trial 3', ['B Grade', 'Yellow Line']],
  ['Trial 2', ['A Grade']],
  ['Trial 5', ['Clubman', 'Clubperson']],
  ['Masters', []],
  ['Veterans', ['Veterans 55 Plus', 'Veterans 60+', 'Vets 60+']],
  ['Juniors', ['Junior', 'Open Junior', 'Junior Clubman', 'Junior 13–U16']],
  ['Trial 1', ['Expert', 'Open Solo', 'Red Line']],
  ['Trial 4 Plus', ['C+ Grade']],
  ['Sub Junior', ['Intro Junior', 'Junior 7–U13']],
  ['Classic', ['Classic A', 'Classic B']],
  ['Twinshock', ['Twin Shock', 'Twinshock A', 'Twinshock B', 'Twinshock C']],
  ['Post Classic', []],
  ['Women', []],
  ['Sidecar', []],
  ['Youth', []],
  ['Junior Women', []],
  ['Mini', ['Mini Trial', 'Mini Bike']],
  ['Trial 6', []],
  ['Beginners', []],
  ['Trial 5 Women', []],
  ['Masters Women 35 Plus', []],
  ['Air Cooled Mono', []],
];

/** Names that tidying must leave exactly as written. */
const KEPT = [
  // Regional names.
  'A Grade', 'B Grade', 'C Grade', 'C+ Grade', 'Expert', 'Open Solo', 'Clubman', 'Clubperson',
  'Red Line', 'Yellow Line', 'Blue Line', 'Open Junior', 'Intro Junior', 'Junior Clubman',
  // Age-qualified names.
  'Veterans 55 Plus', 'Veterans 60+', 'Vets 60+', 'Junior 13–U16', 'Junior 7–U13',
  'Masters Women 35 Plus',
  // Graded classes.
  'Twinshock A', 'Twinshock B', 'Twinshock C', 'Classic A', 'Classic B',
  // Others seen, and entry-system names.
  'Mini Trial', 'Mini Bike', 'Trial Div 1', 'Trial Div 7', 'Mini Trial Small Wheel (Non-Comp)',
]; // prettier-ignore

/**
 * Results order of events like those surveyed, one per kind of class list seen (rebuilt from
 * #377's table, not copied from any one results sheet).
 */
const EVENTS: Readonly<Record<string, readonly string[]>> = {
  'VIC club round': [
    'Trial 1', 'Trial 2', 'Trial 3', 'Trial 4 Plus', 'Trial 4', 'Trial 5', 'Masters',
    'Veterans', 'Twinshock', 'Classic', 'Juniors', 'Sub Junior', 'Sidecar',
  ],
  'VIC state round': [
    'Trial 1', 'Trial 2', 'Trial 3', 'Trial 4 Plus', 'Trial 4', 'Trial 5', 'Masters', 'Youth',
    'Veterans', 'Trial 6', 'Women', 'Junior Women', 'Twinshock', 'Classic', 'Juniors',
    'Sub Junior', 'Beginners', 'Sidecar',
  ],
  'NSW with grade names': [
    'Expert', 'A Grade', 'B Grade', 'C Grade', 'Clubman', 'Masters', 'Veterans 55 Plus',
    'Classic', 'Post Classic', 'Open Junior', 'Intro Junior',
  ],
  'NSW decorated': [
    'Trial 1 (Expert)', 'Trial 2 (A Grade)', 'Trial 3 (B Grade)', 'Trial 4 (C Grade)',
    'Trial 5 (Clubperson)', 'Veterans 60+', 'Women', 'Juniors',
  ],
  'QLD round': [
    'Trial 1', 'Trial 2', 'Trial 3', 'Trial 4', 'Trial 5', 'Masters', 'Vets 60+', 'Trial 6',
    'Twinshock A', 'Twinshock B', 'Twinshock C', 'Junior 13–U16', 'Junior 7–U13', 'Mini Trial',
  ],
  'ACT round': [
    'Red Line', 'Yellow Line', 'Trial 4+ (C+ Grade)', 'Blue Line', 'Masters', 'Veterans',
    'Classic A', 'Classic B', 'Juniors', 'Sub Junior',
  ],
  'national title': [
    'Open Solo', 'Trial 2', 'Trial 3', 'Masters', 'Veterans', 'Women', 'Trial 5 Women',
    'Masters Women 35 Plus', 'Junior Women', 'Twinshock', 'Air Cooled Mono', 'Classic',
    'Post Classic', 'Juniors', 'Sub Junior', 'Sidecar',
  ],
}; // prettier-ignore

describe('class catalogue', () => {
  it('every catalogue in presets/classes passes its checks', () => {
    const dir = join(import.meta.dirname, '../../../../presets/classes');
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    expect(files).toContain('au.json');
    for (const f of files) {
      expect(() => checkCatalogue(JSON.parse(readFileSync(join(dir, f), 'utf8')))).not.toThrow();
    }
  });

  it('rejects a name in two classes, and unknown fields', () => {
    const base = { schema: 'tscore.classes/1', region: 'AU' };
    expect(() =>
      checkCatalogue({
        ...base,
        classes: [
          { name: 'Trial 2', order: 20, regional_names: ['A Grade'] },
          { name: 'Trial 3', order: 30, also_called: ['a grade'] },
        ],
      }),
    ).toThrow(/A Grade.*Trial 2.*Trial 3|a grade.*Trial 2.*Trial 3/);
    expect(() =>
      checkCatalogue({ ...base, classes: [{ name: 'Trial 1', order: 10, merge_into: 'X' }] }),
    ).toThrow(/merge_into/);
  });

  it('knows every class name in the 23-event survey', () => {
    for (const [name, others] of SEEN) {
      expect(CLASS_CATALOGUE.classes.map((c) => c.name)).toContain(name);
      expect(tidyClassName(name)).toBe(name);
      const order = classOrder(name);
      expect(order).toBeLessThan(UNKNOWN_CLASS_ORDER);
      for (const other of others) {
        // Each other name sits with its class: the same place, or straight after it.
        expect(classOrder(other) - order, other).toBeGreaterThanOrEqual(0);
        expect(classOrder(other) - order, other).toBeLessThanOrEqual(1);
      }
    }
  });

  it('tidies decorated forms to the catalogue name', () => {
    expect(tidyClassName('Trial 4+ (C+ Grade)')).toBe('Trial 4 Plus');
    expect(tidyClassName('T4+ (C+ Grade)')).toBe('Trial 4 Plus');
    expect(tidyClassName('T2 (A Grade)')).toBe('Trial 2');
    expect(tidyClassName('trial 1  (expert)')).toBe('Trial 1');
    expect(tidyClassName('Twin Shock')).toBe('Twinshock');
    expect(tidyClassName('Trial 5 (Clubperson)')).toBe('Trial 5');
    expect(tidyClassName('Sub-Juniors')).toBe('Sub Junior');
    expect(tidyClassName('  Masters ')).toBe('Masters');
  });

  it('never renames a regional, age-qualified or graded name', () => {
    for (const name of KEPT) expect(tidyClassName(name), name).toBe(name);
    // Only spaces are tidied.
    expect(tidyClassName(' Veterans  55 Plus ')).toBe('Veterans 55 Plus');
  });

  it('keeps graded and age-qualified classes apart, each after its class', () => {
    const names = ['Twinshock C', 'Veterans 60+', 'Twinshock', 'Twinshock A', 'Veterans 55 Plus'];
    expect([...names].sort(compareClassNames)).toEqual([
      'Veterans 55 Plus',
      'Veterans 60+',
      'Twinshock',
      'Twinshock A',
      'Twinshock C',
    ]);
  });

  it.each(Object.entries(EVENTS))('puts the %s in results order', (_, classes) => {
    const shuffled = [...classes].reverse();
    expect(shuffled.sort(compareClassNames)).toEqual(classes);
  });

  it('puts unknown names after the catalogue classes and before Minder', () => {
    expect(classOrder('Trial Div 3')).toBe(UNKNOWN_CLASS_ORDER);
    expect(classOrder('Sidecar')).toBeLessThan(UNKNOWN_CLASS_ORDER);
    expect(classOrder('Minder')).toBeGreaterThan(UNKNOWN_CLASS_ORDER);
    expect(['Trial Div 2', 'Trial Div 10', 'Trial Div 1'].sort(compareClassNames)).toEqual([
      'Trial Div 1',
      'Trial Div 2',
      'Trial Div 10',
    ]);
    // A name that only starts with the same letters isn't a kind of that class.
    expect(classOrder('Trial 10')).toBe(UNKNOWN_CLASS_ORDER);
    expect(classOrder('Mastersons')).toBe(UNKNOWN_CLASS_ORDER);
  });

  it('gives defaults from the class a name is, or is a kind of', () => {
    expect(classDefaults('Juniors')).toEqual({ junior: true });
    expect(classDefaults('Sub Junior')).toEqual({ junior: true });
    expect(classDefaults('Intro Junior')).toEqual({ junior: true });
    expect(classDefaults('Junior 13–U16')).toEqual({ junior: true });
    expect(classDefaults('Mini Trial Small Wheel (Non-Comp)')).toEqual({ junior: true });
    expect(classDefaults('Sidecar')).toEqual({ sidecar: true });
    expect(classDefaults('Minders')).toEqual({ scored: false });
    expect(classDefaults('Trial 2')).toEqual({});
    expect(classDefaults('Twinshock B')).toEqual({});
    expect(classDefaults('Something new')).toEqual({});
  });

  it('lists the common classes in results order', () => {
    expect(commonClasses().map((c) => c.name)).toEqual([
      'Trial 1', 'Trial 2', 'Trial 3', 'Trial 4 Plus', 'Trial 4', 'Trial 5', 'Masters',
      'Veterans', 'Twinshock', 'Classic', 'Juniors', 'Sub Junior',
    ]); // prettier-ignore
  });
});

describe('near misses', () => {
  it('spots a slip of one or two letters', () => {
    expect(isNearMiss('Twinshok', 'Twinshock')).toBe(true);
    expect(isNearMiss('Masterss', 'Masters')).toBe(true);
    expect(isNearMiss('Womens', 'Women')).toBe(true);
    expect(isNearMiss('Twinshock', 'Twinshock')).toBe(false);
  });

  it('never calls different classes a slip', () => {
    expect(isNearMiss('Trial 4', 'Trial 5')).toBe(false);
    expect(isNearMiss('Trial 4', 'Trial 4+')).toBe(false);
    expect(isNearMiss('Twinshock A', 'Twinshock B')).toBe(false);
    expect(isNearMiss('B Grade', 'C Grade')).toBe(false);
    expect(isNearMiss('Veterans 55 Plus', 'Veterans 60 Plus')).toBe(false);
    expect(isNearMiss('Mini', 'Minder')).toBe(false);
    expect(isNearMiss('Red Line', 'Redline')).toBe(true);
  });
});
