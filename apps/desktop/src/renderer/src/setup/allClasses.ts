/**
 * Setting the sections and laps of every class at once on Event setup. A class with 0 laps on a
 * day (minders) isn't scored that day, so it's left alone and never counts as different.
 */
import { whole, type Draft, type DraftClass } from './draft';

export type ClassNumber = 'sections' | 'laps';
const NUMBERS: readonly ClassNumber[] = ['sections', 'laps'];

/** The classes riding on a day (0 = day 1). */
export function ridingOnDay(draft: Draft, day: number): DraftClass[] {
  return draft.classes.filter((c) => whole(c.days[day]?.laps ?? '0') !== 0);
}

/** The number a class has in a box, or NaN while it isn't one. */
export function classNumber(c: DraftClass, day: number, field: ClassNumber): number {
  return whole(c.days[day]?.[field] ?? '');
}

/** The number most riding classes have, the first of them on a tie; null when there's none. */
export function usualNumber(draft: Draft, day: number, field: ClassNumber): number | null {
  const seen = new Map<number, number>();
  for (const c of ridingOnDay(draft, day)) {
    const n = classNumber(c, day, field);
    if (!Number.isNaN(n)) seen.set(n, (seen.get(n) ?? 0) + 1);
  }
  let best: number | null = null;
  for (const [n, count] of seen) if (best === null || count > (seen.get(best) ?? 0)) best = n;
  return best;
}

/** The number typed for all classes, or null when it can't be used (0 laps would score nobody). */
export function numberForAll(text: string): number | null {
  const n = whole(text);
  return n >= 1 ? n : null;
}

/** Every class's box for a day, as typed, by the class's key: what Undo puts back. */
export type ClassNumbers = ReadonlyMap<string, string>;

export function numbersOf(draft: Draft, day: number, field: ClassNumber): ClassNumbers {
  return new Map(ridingOnDay(draft, day).map((c) => [c.key, c.days[day]?.[field] ?? '']));
}

/** The classes with these numbers in their boxes; a class not named keeps its own. */
export function withNumbers(
  draft: Draft,
  day: number,
  field: ClassNumber,
  numbers: ClassNumbers,
): DraftClass[] {
  return draft.classes.map((c) => {
    const text = numbers.get(c.key);
    if (text === undefined) return c;
    return { ...c, days: c.days.map((d, j) => (j === day ? { ...d, [field]: text } : d)) };
  });
}

/** Classes that differ from the usual number, together when they have the same one. */
export interface Difference {
  readonly field: ClassNumber;
  readonly value: number;
  /** The day (0 = day 1), or null when it's the same on every day. */
  readonly day: number | null;
  readonly classes: readonly DraftClass[];
}

export function differences(draft: Draft): Difference[] {
  const out: Difference[] = [];
  const same = (a: Difference, b: Difference) =>
    a.field === b.field &&
    a.value === b.value &&
    a.classes.map((c) => c.key).join() === b.classes.map((c) => c.key).join();
  for (const field of NUMBERS) {
    const perDay = draft.days.map((_, day) => {
      const usual = usualNumber(draft, day, field);
      const groups = new Map<number, DraftClass[]>();
      for (const c of ridingOnDay(draft, day)) {
        const n = classNumber(c, day, field);
        if (Number.isNaN(n) || n === usual) continue;
        groups.set(n, [...(groups.get(n) ?? []), c]);
      }
      return [...groups].map(([value, classes]): Difference => ({ field, value, day, classes }));
    });
    perDay.forEach((groups, day) => {
      for (const g of groups) {
        const everyDay = perDay.every((other) => other.some((o) => same(o, g)));
        if (!everyDay) out.push(g);
        else if (day === 0) out.push({ ...g, day: null });
      }
    });
  }
  return out;
}
