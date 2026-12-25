import type { CardPhotoView } from '../../../shared/ipc';

/** The scores picked so far on a card in the Review queue, by section. */
export type Picked = Readonly<Record<number, number>>;

/**
 * The row to show after scoring the one at `at`: the next with no score yet, going round to any
 * passed over earlier. When every row has a score it stays put, for the desk to check and save.
 */
export function rowAfter(sections: readonly number[], picked: Picked, at: number): number {
  for (let step = 1; step < sections.length; step += 1) {
    const i = (at + step) % sections.length;
    const section = sections[i];
    if (section !== undefined && picked[section] === undefined) return i;
  }
  return at;
}

/**
 * The score a key gives, or null. A gate trial's scores go past 9 (ADR 0018), so one key can't
 * say which is meant ("1", or the start of "10" or "11"): its scores are clicked.
 */
export function scoreForKey(key: string, values: readonly number[]): number | null {
  if (!keysScore(values) || !/^\d$/.test(key)) return null;
  const v = Number(key);
  return values.includes(v) ? v : null;
}

/** Whether these scores can be given with one key each. */
export const keysScore = (values: readonly number[]): boolean => values.every((v) => v <= 9);

/** The strip of the card around a section's row: the row, and one like it above and below. */
export function closeUpOf(
  view: CardPhotoView,
  section: number,
): { top: number; height: number; row: { top: number; height: number } } | null {
  const row = view.rows[section - 1];
  if (!row || !(row.bottom > row.top)) return null;
  const height = row.bottom - row.top;
  const top = Math.max(0, row.top - height);
  const bottom = Math.min(view.card.height_mm, row.bottom + height);
  return { top, height: bottom - top, row: { top: row.top - top, height } };
}
