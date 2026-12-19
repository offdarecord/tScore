import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strToU8, zipSync } from 'fflate';
import { afterEach, describe, expect, it } from 'vitest';
import { eventFileName, eventPhotos, findEvents, folderPhotos } from './real-card-files.js';
import {
  addTallies,
  baselineOf,
  checkCard,
  NO_CARDS,
  parseTruth,
  problemsWith,
  readRate,
  realCardReport,
  type RealCardTally,
} from './real-cards.js';

const head = 'file,card_profile,rider_number,day,lap,rows_used,s1,s2,s3,checked,notes';
const read = (value: number) => ({ value });
const person = { value: null, flag: 'NO_PUNCH' } as const;

describe('reading a score file', () => {
  it('takes the sections used, with X and M for a person to decide', () => {
    const cards = parseTruth(
      `\uFEFF${head}\r\na.jpg,tas-15,7,1,2,3,0,X,5,s2,"missed, scored 5"\r\nb.jpg,tas-15,8,1,1,2,M,3,,,\r\n`,
    );
    expect(cards).toEqual([
      { file: 'a.jpg', cardType: 'tas-15', scores: [0, null, 5] },
      { file: 'b.jpg', cardType: 'tas-15', scores: [null, 3] },
    ]);
  });

  it.each([
    ['a blank score', 'a.jpg,tas-15,7,1,2,3,0,,5,,', 'line 2: s2'],
    ['a word for a score', 'a.jpg,tas-15,7,1,2,3,0,five,5,,', 'line 2: s2'],
    ['more sections than columns', 'a.jpg,tas-15,7,1,2,4,0,1,5,,', 'line 2: s4'],
    ['no sections used', 'a.jpg,tas-15,7,1,2,,0,1,5,,', 'line 2: rows_used'],
    ['no photo', ',tas-15,7,1,2,3,0,1,5,,', 'line 2: no photo'],
  ])('refuses %s, naming the line', (_, line, message) => {
    expect(() => parseTruth(`${head}\n${line}`)).toThrow(message);
  });

  it('refuses a file without the columns', () => {
    expect(() => parseTruth('photo,score\na.jpg,1')).toThrow('no file column');
  });
});

describe('checking a card', () => {
  it('counts rows read right, sent to a person and read wrong', () => {
    const c = checkCard([read(0), person, read(3)], [0, 1, 5], 3);
    expect(c.wrongSections).toEqual([3]);
    expect(c.tally).toMatchObject({
      cards: 1,
      unread: 0,
      rows: 3,
      right: 1,
      toReview: 1,
      wrong: 1,
    });
  });

  it('never takes a probable score by itself', () => {
    const c = checkCard([{ value: 2, flag: 'PROBABLE' }], [1], 1);
    expect(c.tally).toMatchObject({ toReview: 1, wrong: 0 });
  });

  it('is wrong to take a score where a person had to decide', () => {
    const c = checkCard([read(5), person], [null, null], 2);
    expect(c.tally).toMatchObject({ readable: 0, right: 0, toReview: 1, wrong: 1 });
  });

  it('sends a card not read, or read with another number of rows, to a person', () => {
    for (const rows of [null, [read(0), read(1), read(2)]]) {
      const { tally } = checkCard(rows, [0, 5], 15);
      expect(tally).toMatchObject({ unread: 1, right: 0, toReview: 2, wrong: 0 });
    }
  });

  it('ignores rows past the sections used', () => {
    expect(checkCard([read(0), read(5)], [0], 2).tally).toMatchObject({ rows: 1, wrong: 0 });
  });
});

describe('the baseline', () => {
  const tally = (right: number, toReview: number, wrong = 0, cards = 10): RealCardTally => ({
    ...NO_CARDS,
    cards,
    rows: right + toReview + wrong,
    readable: right + toReview + wrong,
    right,
    toReview,
    wrong,
  });
  const was = baselineOf(new Map([['made-up', tally(90, 10)]]));

  it('keeps counts and the share of readable rows read right', () => {
    expect(was).toEqual({
      'made-up': { cards: 10, rows: 100, read_right: 90, to_review: 10, wrong: 0, read_rate: 0.9 },
    });
    expect(readRate(NO_CARDS)).toBe(0);
  });

  it('passes the same or a better result, and a new card type', () => {
    expect(problemsWith(new Map([['made-up', tally(90, 10)]]), was)).toEqual([]);
    const better = new Map([
      ['made-up', tally(95, 5)],
      ['new-card', tally(1, 9)],
    ]);
    expect(problemsWith(better, was)).toEqual([]);
    expect(realCardReport(better, was)).toMatch(/made-up .* 95\.00% +90\.00%\nnew-card .* new$/);
  });

  it('fails any row read wrong, even when more are read right', () => {
    expect(problemsWith(new Map([['made-up', tally(99, 0, 1)]]), was)).toEqual([
      'made-up: 1 rows read WRONG',
    ]);
  });

  it('fails a lower share read, and cards gone missing', () => {
    expect(problemsWith(new Map([['made-up', tally(89, 11)]]), was)[0]).toContain('89.00%');
    expect(problemsWith(new Map([['made-up', tally(81, 0, 0, 9)]]), was)[0]).toContain('9 cards');
    expect(problemsWith(new Map(), was)[0]).toContain('0 cards');
  });

  it('adds cards up', () => {
    expect(addTallies(tally(1, 2, 3, 4), tally(5, 6, 7, 8))).toEqual(tally(6, 8, 10, 12));
  });
});

describe('finding events and their photos', () => {
  const made: string[] = [];
  afterEach(() => {
    for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  it('finds event folders and packed events, and a photo in either', () => {
    const top = mkdtempSync(join(tmpdir(), 'tscore-real-cards-'));
    made.push(top);
    const event = join(top, 'events', 'Made-up event');
    mkdirSync(join(event, 'cards', 'unread'), { recursive: true });
    mkdirSync(join(event, 'backups'));
    writeFileSync(join(event, 'event.sqlite'), '');
    writeFileSync(join(event, 'backups', 'event.sqlite'), '');
    writeFileSync(join(event, 'cards', 'a.jpg'), 'A');
    writeFileSync(
      join(top, 'Packed event.tscore'),
      zipSync({ 'cards/b.jpg': strToU8('B'), 'cards/unread/c.jpg': strToU8('C') }),
    );
    const found = findEvents(top);
    expect(found.map(eventFileName).sort()).toEqual(['Made-up event', 'Packed event']);
    const photos = found.map(eventPhotos);
    const text = (name: string) =>
      photos.flatMap((p) => {
        const bytes = p(name);
        return bytes ? [Buffer.from(bytes).toString()] : [];
      });
    expect(text('a.jpg')).toEqual(['A']);
    expect(text('b.jpg')).toEqual(['B']);
    expect(text('c.jpg')).toEqual([]);
    expect(folderPhotos(join(top, 'nowhere'))('a.jpg')).toBeNull();
  });
});
