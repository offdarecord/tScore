import { describe, expect, it } from 'vitest';
import { SAVE_RESULTS_ITEMS } from '../shared/ipc';
import {
  baseName,
  countsByGroup,
  itemsOf,
  leftOver,
  plannedFiles,
  resultsFolderName,
  riderSheetName,
  safeName,
} from './save-plan';

const naming = { code: 'DEMO1', date: '2027-02-06' };
const riders = [
  { number: 12, name: 'Alex Sample' },
  { number: 4, name: 'Sam Example' },
];

describe('safeName', () => {
  it('drops characters Windows and macOS refuse in a name', () => {
    expect(safeName('A/B: "C" <D>?*|')).toBe('AB C D');
  });
  it('drops trailing dots and spaces, and squeezes spaces', () => {
    expect(safeName('  Sam   Example.. ')).toBe('Sam Example');
  });
  it('keeps a reserved device name from being the name', () => {
    expect(safeName('CON')).toBe('_CON');
    expect(safeName('lpt1.pdf')).toBe('_lpt1.pdf');
  });
  it('uses the fallback when nothing is left', () => {
    expect(safeName('???', 'x')).toBe('x');
  });
  it('keeps names to 100 characters', () => {
    expect(safeName('a'.repeat(300))).toHaveLength(100);
  });
});

describe('names', () => {
  it('names the folder by code, words and date', () => {
    expect(resultsFolderName(naming)).toBe('DEMO1 results 2027-02-06');
  });
  it('gives final results a folder of their own, and each revision too', () => {
    expect(resultsFolderName({ ...naming, finalRevision: 1 })).toBe(
      'DEMO1 results FINAL 2027-02-06',
    );
    expect(baseName({ ...naming, finalRevision: 2 }, 'results')).toBe(
      'DEMO1 results FINAL rev 2 2027-02-06',
    );
  });
  it('leaves the date out when the event has none', () => {
    expect(resultsFolderName({ code: 'DEMO1' })).toBe('DEMO1 results');
  });
  it('pads rider numbers so the sheets sort by number', () => {
    expect(riderSheetName({ number: 4, name: 'Sam Example' }, 2)).toBe('004 Sam Example.pdf');
    expect(riderSheetName({ number: 4, name: 'Sam Example' }, 4)).toBe('0004 Sam Example.pdf');
  });
  it('still names a sheet when the rider has no usable name', () => {
    expect(riderSheetName({ number: 7, name: '???' }, 1)).toBe('007.pdf');
  });
});

describe('plannedFiles', () => {
  it('puts the PDFs in the folder and the rest in subfolders, sheets by number', () => {
    const files = plannedFiles(naming, SAVE_RESULTS_ITEMS, riders);
    expect(files.map((f) => f.path)).toEqual([
      'DEMO1 results 2027-02-06.pdf',
      'DEMO1 summary results 2027-02-06.pdf',
      'DEMO1 rider sheets 2027-02-06.pdf',
      'CSV/DEMO1 results 2027-02-06.csv',
      'CSV/DEMO1 results 2027-02-06 sections.csv',
      'CSV/DEMO1 results 2027-02-06.json',
      'Rider sheets/004 Sam Example.pdf',
      'Rider sheets/012 Alex Sample.pdf',
    ]);
    expect(files.filter((f) => f.item === 'sheets').map((f) => f.rider)).toEqual([4, 12]);
  });
  it('makes only the chosen items', () => {
    const files = plannedFiles(naming, ['csv'], riders);
    expect(files.map((f) => f.item)).toEqual(['csv', 'csv']);
  });
  it('counts files by group', () => {
    expect(countsByGroup(plannedFiles(naming, SAVE_RESULTS_ITEMS, riders))).toEqual({
      pdfs: 3,
      sheets: 2,
      csv: 3,
    });
  });
});

describe('itemsOf', () => {
  it('means every item when nothing was kept', () => {
    expect(itemsOf(undefined)).toEqual([...SAVE_RESULTS_ITEMS]);
  });
  it('keeps only known items, once each, in tScore’s order', () => {
    expect(itemsOf(['csv', 'nope', 'pdf', 'csv', 3])).toEqual(['pdf', 'csv']);
  });
});

describe('leftOver', () => {
  const now = plannedFiles(naming, SAVE_RESULTS_ITEMS, riders);
  it('removes an old sheet this save no longer writes', () => {
    expect(
      leftOver(['Rider sheets/009 Gone Rider.pdf', 'Rider sheets/004 Sam Example.pdf'], now),
    ).toEqual(['Rider sheets/009 Gone Rider.pdf']);
  });
  it('never touches a path outside the folder or a file type tScore doesn’t write', () => {
    expect(
      leftOver(['../x.pdf', '/etc/x.pdf', 'C:/x.pdf', 'a\\b.pdf', 'notes.docx', 'a//b.pdf'], now),
    ).toEqual([]);
  });
});
