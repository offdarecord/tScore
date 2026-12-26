import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  CARD_SETUP_KEEP,
  CardSetupPhotos,
  isSetupPhotoName,
  setupPhotoName,
  setupReadingOf,
} from './card-setup.js';
import { hideUserName, packProblemReport, problemReportName } from './problem-report.js';

const folder = () => mkdtempSync(join(tmpdir(), 'tscore-setup-'));
/** Not a real picture: the bytes a PNG starts with, then filler. */
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const READING = {
  result: 'NO_ROWS',
  drawn: false,
  camera: 'Example document camera',
  resolution: { width: 1600, height: 900 },
  found: {
    corners: [
      { x: 1, y: 2 },
      { x: 3, y: 4 },
      { x: 5, y: 6 },
      { x: 7, y: 8 },
    ],
  },
};
const at = (ms: number) => new Date(Date.UTC(2026, 11, 2, 3, 0, 0) + ms);

describe('setup photo names', () => {
  it('are the local date and time, to the millisecond, and sort by when they were taken', () => {
    const when = new Date(2026, 11, 2, 14, 3, 7, 45);
    expect(setupPhotoName(when)).toBe('2026-12-02_14-03-07_045');
    const later = setupPhotoName(new Date(2026, 11, 2, 14, 3, 8, 0));
    expect([later, setupPhotoName(when)].sort()).toEqual([setupPhotoName(when), later]);
  });

  it('are the only names a photo can be asked for by', () => {
    expect(isSetupPhotoName('2026-12-02_14-03-07_045')).toBe(true);
    expect(isSetupPhotoName('2026-12-02_14-03-07_045_2')).toBe(true);
    expect(isSetupPhotoName('../2026-12-02_14-03-07_045')).toBe(false);
    expect(isSetupPhotoName('anything.png')).toBe(false);
    expect(isSetupPhotoName(42)).toBe(false);
  });
});

describe('what is kept about a reading', () => {
  it('keeps only the known fields', () => {
    const r = setupReadingOf({ ...READING, extra: 'x', found: { ...READING.found, rows: 'nine' } });
    expect(r).toEqual(READING);
    expect(r).not.toHaveProperty('extra');
  });

  it('keeps the scores read from the print, and which were guesses (#445)', () => {
    const found = { scores: [5, 3, 'x', 1], guessed: [1], upside_down: true };
    expect(setupReadingOf({ ...READING, found }).found).toEqual({
      scores: [5, 3, 1],
      guessed: [1],
      upside_down: true,
    });
  });

  it('makes do with nothing', () => {
    expect(setupReadingOf(null)).toEqual({
      result: 'unknown',
      drawn: false,
      camera: null,
      resolution: { width: 0, height: 0 },
      found: {},
    });
    expect(setupReadingOf({ result: '<script>' }).result).toBe('unknown');
  });
});

describe('card setup photos', () => {
  it('keeps a PNG and a JSON, named by the time, with the result and version', () => {
    const data = folder();
    const photos = new CardSetupPhotos(data);
    const name = photos.keep(PNG, READING, '9.9.9', at(0));
    expect(readdirSync(join(data, 'card-setup')).sort()).toEqual([`${name}.json`, `${name}.png`]);
    expect(readFileSync(join(data, 'card-setup', `${name}.png`))).toEqual(Buffer.from(PNG));
    const json = JSON.parse(readFileSync(join(data, 'card-setup', `${name}.json`), 'utf8'));
    expect(json).toMatchObject({
      schema: 'tscore.card_setup_photo/1',
      result: 'NO_ROWS',
      camera: 'Example document camera',
      resolution: { width: 1600, height: 900 },
      version: '9.9.9',
      taken: at(0).toISOString(),
      file: `${name}.png`,
    });
    expect(photos.pngPath(name)).toBe(join(data, 'card-setup', `${name}.png`));
    expect(photos.pngPath('2000-01-01_00-00-00_000')).toBeNull();
  });

  it('never overwrites a photo taken in the same millisecond', () => {
    const photos = new CardSetupPhotos(folder());
    const a = photos.keep(PNG, READING, '1', at(0));
    const b = photos.keep(PNG, READING, '1', at(0));
    expect(b).toBe(`${a}_2`);
    expect(photos.list()).toEqual([a, b]);
  });

  it(`keeps only the latest ${CARD_SETUP_KEEP}, removing the oldest with their JSON`, () => {
    const data = folder();
    const photos = new CardSetupPhotos(data);
    const names = Array.from({ length: CARD_SETUP_KEEP + 3 }, (_, i) =>
      photos.keep(PNG, { ...READING, result: 'ok' }, '1', at(i * 1000)),
    );
    expect(photos.list()).toEqual(names.slice(3));
    expect(readdirSync(join(data, 'card-setup'))).toHaveLength(CARD_SETUP_KEEP * 2);
    expect(photos.files()).toHaveLength(CARD_SETUP_KEEP * 2);
  });

  it('refuses something that is not a picture', () => {
    const photos = new CardSetupPhotos(folder());
    expect(() => photos.keep(new Uint8Array(), READING, '1', at(0))).toThrow();
    expect(() => photos.keep('png' as unknown as Uint8Array, READING, '1', at(0))).toThrow();
    expect(photos.list()).toEqual([]);
  });
});

describe('problem report', () => {
  function logs() {
    const dir = join(folder(), 'logs');
    mkdirSync(dir);
    writeFileSync(join(dir, 'main.log'), 'card setup reading NO_ROWS\n');
    writeFileSync(join(dir, 'not-a-log.txt'), 'x');
    return dir;
  }

  it('is named by the date', () => {
    expect(problemReportName(new Date(2026, 11, 2, 9))).toBe(
      'tScore problem report 2026-12-02.zip',
    );
  });

  it('holds the logs and the versions, and no setup photos unless they were chosen', () => {
    const photos = new CardSetupPhotos(folder());
    photos.keep(PNG, READING, '1', at(0));
    const zip = unzipSync(packProblemReport({ about: 'tScore 9.9.9\n', logs: logs() }));
    expect(Object.keys(zip).sort()).toEqual(['about.txt', 'logs/main.log']);
    expect(strFromU8(zip['about.txt'] ?? new Uint8Array())).toBe('tScore 9.9.9\r\n');
  });

  it('holds every setup photo and its JSON when chosen', () => {
    const photos = new CardSetupPhotos(folder());
    const name = photos.keep(PNG, READING, '1', at(0));
    const zip = unzipSync(
      packProblemReport({ about: 'x', logs: logs(), setupPhotos: photos.files() }),
    );
    expect(Object.keys(zip).sort()).toEqual([
      'about.txt',
      `card-setup/${name}.json`,
      `card-setup/${name}.png`,
      'logs/main.log',
    ]);
    expect(zip[`card-setup/${name}.png`]).toEqual(PNG);
  });

  it('holds the same photo once, with every JSON naming the picture that is there', () => {
    const photos = new CardSetupPhotos(folder());
    const other = new Uint8Array([...PNG, 4]);
    const first = photos.keep(PNG, READING, '1', at(0));
    const different = photos.keep(other, READING, '1', at(1000));
    const again = photos.keep(PNG, { ...READING, result: 'ok' }, '2', at(2000));
    const zip = unzipSync(
      packProblemReport({ about: 'x', logs: logs(), setupPhotos: photos.files() }),
    );
    expect(Object.keys(zip).filter((f) => f.endsWith('.png'))).toEqual([
      `card-setup/${first}.png`,
      `card-setup/${different}.png`,
    ]);
    const json = (name: string) =>
      JSON.parse(strFromU8(zip[`card-setup/${name}.json`] ?? new Uint8Array())) as unknown;
    expect(json(first)).toMatchObject({ file: `${first}.png`, result: 'NO_ROWS' });
    expect(json(different)).toMatchObject({ file: `${different}.png` });
    expect(json(again)).toMatchObject({ file: `${first}.png`, result: 'ok', version: '2' });
    // The kept photos themselves aren't touched.
    expect(photos.files()).toHaveLength(6);
  });

  it('takes the user name out of every log, old ones too', () => {
    const dir = logs();
    writeFileSync(
      join(dir, 'main.1.log'),
      "folder: 'C:\\\\Users\\\\sam\\\\tScore\\\\2026-12-03 TT'\n",
    );
    const zip = unzipSync(packProblemReport({ about: 'x', logs: dir }));
    expect(strFromU8(zip['logs/main.1.log'] ?? new Uint8Array())).toBe(
      "folder: 'C:\\\\Users\\\\<user>\\\\tScore\\\\2026-12-03 TT'\n",
    );
  });

  it.each([
    [
      'single backslashes',
      'at C:\\Users\\sam\\AppData\\x.js:1:2',
      'at C:\\Users\\<user>\\AppData\\x.js:1:2',
    ],
    ['any case', 'c:\\users\\SAM\\x', 'c:\\users\\<user>\\x'],
    ['a file address', 'file:///C:/Users/Sam%20E/x', 'file:///C:/Users/<user>/x'],
    ['a name with spaces', '"C:\\Users\\Sam O\'Example\\x"', '"C:\\Users\\<user>\\x"'],
    ['the folder alone', "open 'C:\\Users\\sam', then", "open 'C:\\Users\\<user>', then"],
    [
      'two paths',
      "'C:\\Users\\sam', 'C:\\Users\\sam\\y'",
      "'C:\\Users\\<user>', 'C:\\Users\\<user>\\y'",
    ],
    ['a Mac', "'/Users/sam', '/Users/sam/Library'", "'/Users/<user>', '/Users/<user>/Library'"],
    [
      'a web address',
      'https://api.example.com/users/tscore/x',
      'https://api.example.com/users/tscore/x',
    ],
    ['no path', 'users 12, card 7/1', 'users 12, card 7/1'],
  ])('hides the user name in a path: %s', (_what, line, hidden) => {
    expect(hideUserName(line)).toBe(hidden);
    expect(hideUserName(hidden)).toBe(hidden);
  });

  it('hides the name of a home folder that is not under Users', () => {
    const home = 'D:\\Profiles\\sam.e';
    expect(hideUserName('D:\\\\profiles\\\\sam.e\\\\tScore and D:\\Profiles\\sam.e', home)).toBe(
      'D:\\\\profiles\\\\<user>\\\\tScore and D:\\Profiles\\<user>',
    );
    expect(hideUserName('D:\\Profiles\\samuel\\x', 'D:\\Profiles\\sam')).toBe(
      'D:\\Profiles\\samuel\\x',
    );
    expect(hideUserName('a / b', '/')).toBe('a / b');
  });

  it('makes do with no log folder', () => {
    const zip = unzipSync(packProblemReport({ about: 'x', logs: join(folder(), 'none') }));
    expect(Object.keys(zip)).toEqual(['about.txt']);
  });
});
