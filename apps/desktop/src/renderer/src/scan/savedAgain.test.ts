import { describe, expect, it } from 'vitest';
import type { CardReading } from '@tscore/vision';
import type { CardRow } from '../../../shared/ipc';
import { changedSections, clearScores, readingScores, savedCard } from './savedAgain';

const card = (over: Partial<CardRow>): CardRow => ({
  number: 32,
  day: 1,
  lap: 1,
  scores: [0, 2, 0, 2, 0, 3, 5],
  receivedAt: '2026-12-04T10:00:00Z',
  source: 'scan',
  edited: false,
  ...over,
});

describe('a card scanned again (#235)', () => {
  it('finds the card saved for the rider, day and lap, but not one the desk couldn’t read', () => {
    const cards = [card({ lap: 2 }), card({})];
    expect(savedCard(cards, { number: 32, day: 1, lap: 1 })).toBe(cards[1]);
    expect(savedCard(cards, { number: 32, day: 2, lap: 1 })).toBeUndefined();
    expect(savedCard([card({ unread: true })], { number: 32, day: 1, lap: 1 })).toBeUndefined();
  });

  it('reads the sections the rider rides, unclear rows as null', () => {
    const rows = [0, 1, 2, 3].map((value, i) => ({
      section: i + 1,
      value,
      flag: i === 1 ? 'MULTI_PUNCH' : null,
    }));
    const reading = { rows } as unknown as CardReading;
    expect(readingScores(reading, 3)).toEqual([0, null, 2]);
    expect(readingScores(reading, 5)).toEqual([0, null, 2, 3, null]);
  });

  it('names the sections that differ', () => {
    expect(changedSections([0, 2, 0, 2, 0, 3, 5], [0, 0, 1, 1, 0, 3, 3])).toEqual([2, 3, 4, 7]);
    expect(changedSections([0, 2], [0, 2])).toEqual([]);
    expect(changedSections([0, 2], [0, null])).toEqual([2]);
  });

  it('replaces only with a reading every section of which read clearly', () => {
    expect(clearScores([0, 1, 2])).toEqual([0, 1, 2]);
    expect(clearScores([0, null, 2])).toBeNull();
  });
});
