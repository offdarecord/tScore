import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  diskSpace,
  laptopLine,
  memoryLine,
  rendererErrorLine,
  rotateLog,
  utcOffset,
} from './diagnostics';

describe('the time zone in the log (#413)', () => {
  it('writes the UTC offset with its sign, hours and minutes', () => {
    const at = (offsetMinutes: number) =>
      ({ getTimezoneOffset: () => offsetMinutes }) as unknown as Date;
    expect(utcOffset(at(-660))).toBe('UTC+11:00');
    expect(utcOffset(at(-570))).toBe('UTC+09:30');
    expect(utcOffset(at(0))).toBe('UTC+00:00');
    expect(utcOffset(at(300))).toBe('UTC-05:00');
  });
});

describe('the log set aside when full (#413)', () => {
  let dir = '';
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('keeps three older files, newest first, and drops the oldest', () => {
    dir = mkdtempSync(join(tmpdir(), 'tscore-log-'));
    const main = join(dir, 'main.log');
    for (const day of ['1', '2', '3', '4', '5']) {
      writeFileSync(main, `day ${day}\n`);
      expect(rotateLog(main)).toBeNull();
    }
    expect(existsSync(main)).toBe(false);
    expect(readFileSync(join(dir, 'main.1.log'), 'utf8')).toBe('day 5\n');
    expect(readFileSync(join(dir, 'main.2.log'), 'utf8')).toBe('day 4\n');
    expect(readFileSync(join(dir, 'main.3.log'), 'utf8')).toBe('day 3\n');
    expect(existsSync(join(dir, 'main.4.log'))).toBe(false);
  });

  it("says why when the file can't be set aside", () => {
    dir = mkdtempSync(join(tmpdir(), 'tscore-log-'));
    expect(rotateLog(join(dir, 'missing.log'))).toMatch(/^ENOENT/);
  });
});

describe('the laptop and its memory, at the start and every half hour (#413)', () => {
  it('says the versions, memory, screens, language and time zone', () => {
    const line = laptopLine({
      versions: { electron: '45.6.1', chrome: '140.0', node: '22.1.0' },
      packaged: true,
      locale: 'en-AU',
      screens: [
        { width: 1920, height: 1080, scaleFactor: 1.25 },
        { width: 1280, height: 720, scaleFactor: 1 },
      ],
      eventsDisk: { freeMb: 1000, totalMb: 2000 },
      now: new Date(),
    });
    expect(line).toMatchObject({
      electron: '45.6.1',
      installed: true,
      locale: 'en-AU',
      screens: ['1920x1080@1.25', '1280x720@1'],
      eventsDisk: { freeMb: 1000, totalMb: 2000 },
    });
    expect(line['memoryMb']).toBeGreaterThan(0);
    expect(line['timeZone']).toMatch(/UTC[+-]\d\d:\d\d$/);
  });

  it('reads free space on the drive an events folder not made yet will be on', () => {
    const space = diskSpace(join(tmpdir(), 'not-made-yet', 'tScore'));
    expect(space?.totalMb).toBeGreaterThan(0);
  });

  it('adds up memory by kind of process, in MB', () => {
    const line = memoryLine([
      { type: 'Browser', workingSetSize: 102_400 },
      { type: 'Tab', workingSetSize: 204_800 },
      { type: 'Tab', workingSetSize: 51_200 },
      { type: 'GPU', workingSetSize: 10_240 },
    ]);
    expect(line['processesMb']).toEqual({ Browser: 100, Tab: 250, GPU: 10 });
    expect(line['totalMb']).toBe(360);
  });
});

describe('errors on the screens, for the log (#413)', () => {
  it('keeps the name, the message without quoted text, and file:line for each frame', () => {
    const line = rendererErrorLine({
      kind: 'error',
      screen: 'desk',
      name: 'TypeError',
      message: `Cannot read properties of undefined (reading 'riders') for "Sam Rider"`,
      stack: [
        'TypeError: Cannot read …',
        '    at verdict (file:///C:/Users/Sam/AppData/Local/Programs/tscore/resources/app.asar/out/renderer/assets/index-abc123.js:12:345)',
        '    at file:///C:/x/out/renderer/assets/index-abc123.js:9:8',
      ].join('\n'),
    });
    expect(line).toEqual({
      kind: 'error',
      screen: 'desk',
      name: 'TypeError',
      message: `Cannot read properties of undefined (reading '…') for "…"`,
      at: ['verdict index-abc123.js:12:345', 'index-abc123.js:9:8'],
    });
  });

  it('refuses anything that is not an error report, and odd names', () => {
    expect(rendererErrorLine({ kind: 'other' })).toBeNull();
    expect(rendererErrorLine(undefined)).toBeNull();
    expect(rendererErrorLine({ kind: 'rejection', name: 'not a name!' })?.name).toBe('');
  });
});
