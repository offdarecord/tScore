/**
 * The Review queue's Undo: the queue's own recent actions on cards, newest last, so the last one
 * can be taken back, then the one before. Kept per event for as long as tScore is open, so going
 * to the Scan desk and back doesn't lose it. It reaches as far back as the scan desk's Undo.
 */
import type { UndoReview } from '../../../shared/ipc';
import { UNDO_MINUTES, UNDO_MOST } from './deskUndo';

/**
 * What the queue did with a card: saved its scores, scored sections as missed, changed a score
 * on one looked over again (#634), or discarded it.
 */
export type ReviewAction = 'decided' | 'missed' | 'changed' | 'discarded';

export interface ReviewUndoEntry {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly action: ReviewAction;
  /** The sections decided (not for a discard). */
  readonly sections: readonly number[];
  /** When, in milliseconds since 1970. */
  readonly at: number;
}

const byEvent = new Map<string, ReviewUndoEntry[]>();

/** What Undo offers now: the queue's newest action in the last UNDO_MINUTES, if any. */
export function reviewUndoOffer(event: string, now = Date.now()): ReviewUndoEntry | null {
  const newest = byEvent.get(event)?.at(-1);
  return newest && now - newest.at <= UNDO_MINUTES * 60_000 ? newest : null;
}

/** Note an action of the queue's, made now. Only the latest UNDO_MOST are kept. */
export function noteReviewAction(
  event: string,
  entry: Omit<ReviewUndoEntry, 'at'>,
  at = Date.now(),
): void {
  byEvent.set(event, [...(byEvent.get(event) ?? []), { ...entry, at }].slice(-UNDO_MOST));
}

/** Forget the newest action (it was undone, or its card was changed elsewhere). */
export function dropNewestReview(event: string): void {
  byEvent.set(event, (byEvent.get(event) ?? []).slice(0, -1));
}

/** What to ask the app to undo for an action. */
export function undoRequest(e: ReviewUndoEntry): UndoReview {
  const card = { number: e.number, day: e.day, lap: e.lap };
  return e.action === 'discarded'
    ? { ...card, action: 'discarded' }
    : {
        ...card,
        action: e.action === 'changed' ? 'changed' : 'decided',
        sections: e.sections,
      };
}
