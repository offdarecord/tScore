/**
 * The scan desk's Undo (#292): the desk's own recent actions, newest last, so the last one can be
 * taken back, then the one before. Kept apart from the screen so it can be tested, and kept per
 * event for as long as tScore is open, so going to the Review queue and back doesn't lose it.
 */
import type { CardRow } from '../../../shared/ipc';
import type { Shown } from './ReadingBox';

/** What the desk did with a card: saved it, sent it to review, or scored empty sections 5. */
export type DeskAction = 'saved' | 'review' | 'missed';

export interface UndoEntry {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  /** Laps saved from the one card, from `lap` on (#513); one when not said. */
  readonly laps?: number;
  readonly action: DeskAction;
  /** When, in milliseconds since 1970. */
  readonly at: number;
  /** The sections scored as missed (#291). */
  readonly missed?: readonly number[];
  /**
   * The reading the desk chose for (sent to review, or scored as missed): shown again after an
   * undo, so the desk can choose again.
   */
  readonly shown?: Shown;
}

/** Undo reaches back this many of the desk's actions… */
export const UNDO_MOST = 10;
/** …made in the last this many minutes. */
export const UNDO_MINUTES = 10;

/** What Undo offers now: the newest action, or that its card was changed elsewhere since. */
export type UndoOffer =
  | { readonly kind: 'undo'; readonly entry: UndoEntry }
  | { readonly kind: 'changed'; readonly entry: UndoEntry }
  | null;

/**
 * What Undo offers, from the desk's actions and the cards as they are now. Only actions in the
 * last UNDO_MINUTES count. The newest is offered if its card is still exactly as the desk saved
 * it; if it was changed since on another screen (or is no longer in), Undo isn't offered and
 * never reaches past it to an older one.
 */
export function undoOffer(
  entries: readonly UndoEntry[],
  cards: readonly CardRow[],
  now: number,
): UndoOffer {
  const recent = entries.filter((e) => now - e.at <= UNDO_MINUTES * 60_000).slice(-UNDO_MOST);
  const entry = recent[recent.length - 1];
  if (!entry) return null;
  // Every lap saved from the card is still as saved (#513).
  const asScanned = Array.from({ length: entry.laps ?? 1 }, (_, k) => entry.lap + k).every(
    (lap) =>
      cards.find((c) => c.number === entry.number && c.day === entry.day && c.lap === lap)
        ?.asScanned,
  );
  return asScanned ? { kind: 'undo', entry } : { kind: 'changed', entry };
}

/** The desk's actions for each event, by its folder, for as long as tScore is open. */
const byEvent = new Map<string, UndoEntry[]>();

/** The desk's actions for an event, newest last. */
export function deskActions(event: string): readonly UndoEntry[] {
  return byEvent.get(event) ?? [];
}

/** Note an action of the desk's. Only the latest UNDO_MOST are kept. */
export function noteAction(event: string, entry: UndoEntry): void {
  const list = [...(byEvent.get(event) ?? []), entry].slice(-UNDO_MOST);
  byEvent.set(event, list);
}

/** Forget the newest action (it was undone, or its card was changed elsewhere). */
export function dropNewest(event: string): void {
  byEvent.set(event, (byEvent.get(event) ?? []).slice(0, -1));
}
