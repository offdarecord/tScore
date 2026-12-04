/**
 * A card scanned again when its rider, day and lap are already saved (#235): what was saved,
 * what this reading says, and which sections differ. Kept apart from the screen to be tested.
 */
import type { CardReading } from '@tscore/vision';
import type { CardRow } from '../../../shared/ipc';
import type { Identity } from './scanLogic';

/** The card saved for this rider, day and lap, if one is (not one the desk couldn't read). */
export function savedCard(
  cards: readonly CardRow[],
  id: Pick<Identity, 'number' | 'day' | 'lap'>,
): CardRow | undefined {
  return cards.find(
    (c) => c.number === id.number && c.day === id.day && c.lap === id.lap && !c.unread,
  );
}

/** The reading's score for each section the rider rides: null where a person has to look. */
export function readingScores(card: CardReading, sections: number): (number | null)[] {
  return Array.from({ length: sections }, (_, i) => {
    const r = card.rows[i];
    return r && !r.flag ? r.value : null;
  });
}

/** The sections (numbered from 1) whose score differs between the saved card and the reading. */
export function changedSections(
  saved: readonly (number | null)[],
  reading: readonly (number | null)[],
): number[] {
  const n = Math.max(saved.length, reading.length);
  const out: number[] = [];
  for (let i = 0; i < n; i++) if ((saved[i] ?? null) !== (reading[i] ?? null)) out.push(i + 1);
  return out;
}

/** The reading's scores, when every section was read clearly: what can replace the saved card. */
export function clearScores(reading: readonly (number | null)[]): number[] | null {
  return reading.every((s): s is number => s !== null) ? [...reading] : null;
}
