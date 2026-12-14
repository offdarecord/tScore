/**
 * Count-backs (#417): riders level on total whose places were split by the tie-breaks (most 0s,
 * then 1s, 2s and 3s, then fewest 5s, then a ride-off).
 *
 * Worked out from the results payload alone, like everything else people read, so the live
 * screen and the PDF always agree with the placings. Only competitive riders with a place and
 * every card in are counted: a provisional rider with a lap still to come was placed by laps in,
 * not by count-back, and No award riders have no place to mark.
 */
import type { ClassResults, Entry } from '../generated/results.js';

/** Two neighbouring riders on the same total whose places a tie-break split. */
export interface CountBack {
  /** Rider numbers, the one placed ahead first. */
  readonly ahead: number;
  readonly behind: number;
  readonly total: number;
  /** The tie-break that split them, e.g. `most_0`, `fewest_5`, `ride_off`. */
  readonly decidedBy: string;
  /** Each rider's figure at that tie-break (count of that score, or ride-off position). */
  readonly aheadValue: number;
  readonly behindValue: number;
}

/** Every card is in and every score decided (a skipped section has no score to decide). */
function allIn(cls: ClassResults, e: Entry): boolean {
  return (e.days ?? []).every((d) => {
    const skipped = cls.days.find((x) => x.day === d.day)?.skipped ?? [];
    return d.laps.every(
      (l) =>
        l.sections !== null &&
        l.sections.every(
          (v, s) => v !== null || skipped.some((k) => k.section === s + 1 && k.from_lap <= l.lap),
        ),
    );
  });
}

type Placed = Entry & { position: number; total: number };

/** A rider whose place can have been decided by count-back (or a ride-off). */
export const placed = (cls: ClassResults, e: Entry | undefined): e is Placed =>
  e !== undefined &&
  e.competition_status === 'competitive' &&
  e.status === 'finished' &&
  e.position !== null &&
  e.total !== null &&
  allIn(cls, e);

/** The figure a tie-break compares, or undefined when it can't be compared (no ride-off). */
function figure(e: Entry, tieBreak: string): number | undefined {
  if (tieBreak === 'ride_off') return e.ride_off;
  const m = /^(?:most|fewest)_(\d+)$/.exec(tieBreak);
  return m ? (e.counts?.[m[1] ?? ''] ?? 0) : undefined;
}

/**
 * The count-backs in one class, in placing order. Riders still level after every tie-break
 * share a place ("4th=") and are not a count-back.
 */
export function countBacks(cls: ClassResults, tieBreaks: readonly string[]): CountBack[] {
  const steps = tieBreaks.filter((t) => t !== 'total');
  const out: CountBack[] = [];
  cls.entries.forEach((b, i) => {
    const a = cls.entries[i - 1];
    if (!placed(cls, a) || !placed(cls, b) || a.total !== b.total) return;
    if (b.tied_with_previous === true || a.position === b.position) return;
    for (const step of steps) {
      const x = figure(a, step);
      const y = figure(b, step);
      if (x !== undefined && y !== undefined && x !== y) {
        out.push({
          ahead: a.number,
          behind: b.number,
          total: a.total,
          decidedBy: step,
          aheadValue: x,
          behindValue: y,
        });
        return;
      }
    }
  });
  return out;
}

/**
 * The riders to mark with an asterisk: every placed rider on the same total as another placed
 * rider with a different place. A three-way tie where two share a place marks all three.
 */
export function countBackRiders(cls: ClassResults): Set<number> {
  const byTotal = new Map<number, Entry[]>();
  for (const e of cls.entries) {
    if (!placed(cls, e)) continue;
    byTotal.set(e.total, [...(byTotal.get(e.total) ?? []), e]);
  }
  const marked = new Set<number>();
  for (const group of byTotal.values()) {
    if (new Set(group.map((e) => e.position)).size < 2) continue;
    for (const e of group) marked.add(e.number);
  }
  return marked;
}

/** The mark printed beside a count-back placing. */
export const COUNT_BACK_MARK = '*';
