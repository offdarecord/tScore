import { describe, expect, it } from 'vitest';
import type { CardRow } from '../../../shared/ipc';
import {
  deskActions,
  dropNewest,
  noteAction,
  UNDO_MINUTES,
  UNDO_MOST,
  undoOffer,
  type UndoEntry,
} from './deskUndo';

// Invented riders only.

const NOW = Date.parse('2027-02-06T14:32:00+11:00');
const entry = (number: number, minutesAgo = 0, action: UndoEntry['action'] = 'saved') =>
  ({ number, day: 1, lap: 1, action, at: NOW - minutesAgo * 60_000 }) as const;
const card = (number: number, asScanned = true): CardRow => ({
  number,
  day: 1,
  lap: 1,
  scores: [0, 1, 0, 0],
  receivedAt: '2027-02-06T14:30:00+11:00',
  source: 'scan',
  edited: false,
  ...(asScanned && { asScanned: true as const }),
});

describe("the scan desk's Undo (#292)", () => {
  it('offers the newest action, then the one before', () => {
    const entries = [entry(1, 3), entry(2, 2, 'review'), entry(3, 1, 'missed')];
    const cards = [card(1), card(2), card(3)];
    expect(undoOffer(entries, cards, NOW)).toEqual({ kind: 'undo', entry: entries[2] });
    expect(undoOffer(entries.slice(0, 2), cards, NOW)).toEqual({ kind: 'undo', entry: entries[1] });
  });

  it('offers nothing with no actions, or none in the last few minutes', () => {
    expect(undoOffer([], [card(1)], NOW)).toBeNull();
    expect(undoOffer([entry(1, UNDO_MINUTES + 1)], [card(1)], NOW)).toBeNull();
  });

  it('never reaches past a card changed on another screen, or no longer in', () => {
    const entries = [entry(1, 3), entry(2, 2)];
    expect(undoOffer(entries, [card(1), card(2, false)], NOW)).toEqual({
      kind: 'changed',
      entry: entries[1],
    });
    expect(undoOffer(entries, [card(1)], NOW)?.kind).toBe('changed');
  });

  it('keeps each event’s actions apart, the latest few only', () => {
    for (let n = 1; n <= UNDO_MOST + 2; n++) noteAction('event-a', entry(n));
    noteAction('event-b', entry(99));
    expect(deskActions('event-a')).toHaveLength(UNDO_MOST);
    expect(deskActions('event-a').at(-1)?.number).toBe(UNDO_MOST + 2);
    dropNewest('event-a');
    expect(deskActions('event-a').at(-1)?.number).toBe(UNDO_MOST + 1);
    expect(deskActions('event-b').map((e) => e.number)).toEqual([99]);
    expect(deskActions('event-c')).toEqual([]);
  });
});
