import { describe, expect, it } from 'vitest';
import type { CardPhotoView } from '../../../shared/ipc';
import { closeUpOf, rowAfter, scoreForKey } from './reviewRows';

describe('rowAfter', () => {
  const sections = [3, 6, 9];
  it('goes to the next row with no score', () => {
    expect(rowAfter(sections, { 3: 1 }, 0)).toBe(1);
    expect(rowAfter(sections, { 3: 1, 6: 2 }, 0)).toBe(2);
  });
  it('comes back to a row passed over', () => {
    expect(rowAfter(sections, { 9: 5 }, 2)).toBe(0);
  });
  it('stays put when every row has a score, or there is only one', () => {
    expect(rowAfter(sections, { 3: 1, 6: 2, 9: 0 }, 2)).toBe(2);
    expect(rowAfter([3], { 3: 1 }, 0)).toBe(0);
  });
});

describe('scoreForKey', () => {
  it('takes only the scores the card can hold', () => {
    expect(scoreForKey('0', [0, 1, 2, 3, 5])).toBe(0);
    expect(scoreForKey('5', [0, 1, 2, 3, 5])).toBe(5);
    expect(scoreForKey('4', [0, 1, 2, 3, 5])).toBeNull();
    expect(scoreForKey('Enter', [0, 1, 2, 3, 5])).toBeNull();
  });
  it('gives nothing in a gate trial, where 1 could be the start of 10 or 11', () => {
    expect(scoreForKey('1', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])).toBeNull();
  });
});

describe('closeUpOf', () => {
  const view: CardPhotoView = {
    width: 100,
    height: 100,
    corners: [],
    card: { width_mm: 40, height_mm: 34 },
    rows: [
      { top: 2, bottom: 12 },
      { top: 12, bottom: 22 },
      { top: 22, bottom: 32 },
    ],
  };
  it('shows a row above and below', () => {
    expect(closeUpOf(view, 2)).toEqual({ top: 2, height: 30, row: { top: 10, height: 10 } });
  });
  it('stops at the edges of the card', () => {
    expect(closeUpOf(view, 1)).toEqual({ top: 0, height: 22, row: { top: 2, height: 10 } });
    expect(closeUpOf(view, 3)).toEqual({ top: 12, height: 22, row: { top: 10, height: 10 } });
  });
  it('has nothing to show for a row the photo does not place', () => {
    expect(closeUpOf(view, 9)).toBeNull();
  });
});
