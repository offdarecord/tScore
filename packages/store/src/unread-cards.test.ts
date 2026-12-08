import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { packProblemReport } from './problem-report.js';
import { UNREAD_KEEP, UnreadCards, unreadReadingOf } from './unread-cards.js';

// Invented riders only; the "frames" are a few bytes that start as a JPEG does.

const eventFolder = () => mkdtempSync(join(tmpdir(), 'tscore-unread-'));
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const FULL = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 9, 9, 9, 9]);
const INFO = {
  reason: 'NO_CARD',
  tried: [
    { cardType: 'regional-16', result: 'NO_CARD' },
    { cardType: 'example-15', result: 'UNSURE' },
  ],
  label: { event: 'WR1', number: 12, day: 1, lap: 2 },
  camera: 'Example document camera',
  resolution: { width: 1280, height: 720 },
  fullResolution: { width: 1920, height: 1080 },
  measured: {
    mat: 2,
    paper: 189,
    matShare: 0.01,
    columnShare: 0.61,
    card: { length: 720, width: 210 },
    sharpness: 0.8,
  },
};
const at = (ms: number) => new Date(Date.UTC(2027, 1, 6, 0, 0, 0) + ms);

describe('frames the scan desk could not read (#203)', () => {
  it('keeps the frame, the full-resolution frame and a JSON in cards/unread/', () => {
    const folder = eventFolder();
    const unread = new UnreadCards(folder);
    const name = unread.keep(JPEG, FULL, INFO, '9.9.9', at(0));
    const dir = join(folder, 'cards', 'unread');
    expect(readdirSync(dir).sort()).toEqual([`${name}-full.jpg`, `${name}.jpg`, `${name}.json`]);
    const json = JSON.parse(readFileSync(join(dir, `${name}.json`), 'utf8'));
    expect(json).toEqual({
      schema: 'tscore.unread_card/1',
      taken: at(0).toISOString(),
      version: '9.9.9',
      file: `${name}.jpg`,
      fullFile: `${name}-full.jpg`,
      ...INFO,
    });
    expect(unread.imagePath(name)).toBe(`cards/unread/${name}.jpg`);
    expect(unread.imagePath('../x')).toBeNull();
  });

  it('keeps only the known fields, and no full frame when there is none', () => {
    const folder = eventFolder();
    const unread = new UnreadCards(folder);
    const name = unread.keep(JPEG, null, { ...INFO, reason: '<b>', extra: 1 }, '1', at(0));
    const json = JSON.parse(readFileSync(join(unread.folder, `${name}.json`), 'utf8'));
    expect(json).toMatchObject({ reason: 'unknown', fullFile: null, fullResolution: null });
    expect(json).not.toHaveProperty('extra');
    expect(unreadReadingOf(null)).toEqual({
      reason: 'unknown',
      tried: [],
      label: null,
      camera: null,
      resolution: { width: 0, height: 0 },
      fullResolution: null,
      measured: null,
    });
    // Whether the full-size picture showed the label (#299): kept only as true or false.
    expect(unreadReadingOf({ ...INFO, labelFullSize: false }).labelFullSize).toBe(false);
    expect(unreadReadingOf({ ...INFO, labelFullSize: 'yes' })).not.toHaveProperty('labelFullSize');
    // Measures out of range are left out.
    expect(unreadReadingOf({ ...INFO, measured: { mat: -1, paper: 300 } }).measured).toBeNull();
    expect(
      unreadReadingOf({ ...INFO, measured: { ...INFO.measured, columnShare: 'x', card: 1 } })
        .measured,
    ).toEqual({ ...INFO.measured, columnShare: null, card: null });
  });

  it(`keeps at most ${UNREAD_KEEP} per event, removing the oldest with their files`, () => {
    const unread = new UnreadCards(eventFolder());
    const names = Array.from({ length: UNREAD_KEEP + 2 }, (_, i) =>
      unread.keep(JPEG, i < 2 ? FULL : null, INFO, '1', at(i * 1000)),
    );
    expect(unread.list()).toEqual(names.slice(2));
    // The two oldest had full frames: they went with them.
    expect(readdirSync(unread.folder)).toHaveLength(UNREAD_KEEP * 2);
  });

  it('refuses something that is not a picture', () => {
    const unread = new UnreadCards(eventFolder());
    expect(() => unread.keep(new Uint8Array([1, 2, 3, 4]), null, INFO, '1', at(0))).toThrow();
    expect(unread.list()).toEqual([]);
  });

  it('goes in a problem report only when card photos are chosen', () => {
    const logs = join(eventFolder(), 'logs');
    mkdirSync(logs);
    writeFileSync(join(logs, 'main.log'), 'card not read NO_CARD\n');
    const unread = new UnreadCards(eventFolder());
    const name = unread.keep(JPEG, FULL, INFO, '1', at(0));
    const plain = unzipSync(packProblemReport({ about: 'x', logs }));
    expect(Object.keys(plain).sort()).toEqual(['about.txt', 'logs/main.log']);
    const zip = unzipSync(packProblemReport({ about: 'x', logs, unreadCards: unread.files() }));
    expect(Object.keys(zip).sort()).toEqual([
      'about.txt',
      'logs/main.log',
      `unread-cards/${name}-full.jpg`,
      `unread-cards/${name}.jpg`,
      `unread-cards/${name}.json`,
    ]);
    expect(zip[`unread-cards/${name}.jpg`]).toEqual(JPEG);
  });

  it('removes them all', () => {
    const unread = new UnreadCards(eventFolder());
    unread.keep(JPEG, FULL, INFO, '1', at(0));
    const r = unread.removeAll();
    expect(r.files).toBe(3);
    expect(r.bytes).toBeGreaterThan(JPEG.length + FULL.length);
    expect(unread.list()).toEqual([]);
  });
});
