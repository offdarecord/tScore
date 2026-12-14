/**
 * Ride-offs (#437): podium places still level after every count-back.
 *
 * When riders are identical on total and on every count-back step (most 0s, 1s, 2s and 3s,
 * fewest 5s), the club holds a ride-off. The desk records who won it, or leaves the place shared
 * with a reason. Only the podium (1st to 3rd) needs one; riders level lower down share the place.
 *
 * Ties are worked out from the results payload, like count-backs, so the screen, the PDF and the
 * "mark final" check always agree. A recorded ride-off becomes each rider's ride-off position,
 * the last tie-break, so the ranking itself splits them.
 */
import type { ClassResults, Results } from '../generated/results.js';
import { placed } from './countback.js';
import type { EventInput } from './model.js';

/** Places up to this one need a ride-off when riders share them. */
export const RIDE_OFF_PODIUM = 3;

/** Riders sharing a podium place after every count-back. */
export interface RideOffTie {
  readonly className: string;
  /** The place they share, e.g. 2 for "2nd=". */
  readonly place: number;
  readonly total: number;
  /** Rider numbers, in the order the results list them (by number). */
  readonly numbers: readonly number[];
}

/** What the desk decided for one tie. */
export interface RideOffDecision {
  readonly className: string;
  /** The tied riders' numbers, lowest first: with the class, the tie this decides. */
  readonly numbers: readonly number[];
  /** The ride-off's finishing order, winner first; null when the place was left shared. */
  readonly order: readonly number[] | null;
  /** How it was decided, or why it was left shared. */
  readonly reason: string;
  /** When it was recorded (ISO time). */
  readonly at: string;
}

/** The key that matches a tie to a decision: the class and the riders' numbers, sorted. */
export const rideOffKey = (className: string, numbers: readonly number[]): string =>
  `${className}\u0000${[...numbers].sort((a, b) => a - b).join(',')}`;

/** Every podium place shared after every count-back in one class, best place first. */
export function classRideOffTies(cls: ClassResults): RideOffTie[] {
  const groups = new Map<number, number[]>();
  const totals = new Map<number, number>();
  for (const e of cls.entries) {
    if (!placed(cls, e) || e.position > RIDE_OFF_PODIUM) continue;
    groups.set(e.position, [...(groups.get(e.position) ?? []), e.number]);
    totals.set(e.position, e.total);
  }
  return [...groups]
    .filter(([, numbers]) => numbers.length > 1)
    .sort(([a], [b]) => a - b)
    .map(([place, numbers]) => ({
      className: cls.name,
      place,
      total: totals.get(place) ?? 0,
      numbers,
    }));
}

/** Every podium place shared after every count-back, in every class. */
export function rideOffTies(results: Results): RideOffTie[] {
  return results.classes.flatMap(classRideOffTies);
}

/**
 * The decisions that apply: those for a tie that is still there, the same riders level on the
 * same place, in results worked out without the desk's ride-offs. A decision whose riders are no
 * longer level (a score was corrected) is kept but has no effect, so it can never split riders
 * it wasn't about.
 */
export function rideOffsInForce(
  ties: readonly RideOffTie[],
  decisions: readonly RideOffDecision[],
): RideOffDecision[] {
  const open = new Set(ties.map((t) => rideOffKey(t.className, t.numbers)));
  return decisions.filter((d) => open.has(rideOffKey(d.className, d.numbers)));
}

/** The ties the desk hasn't decided yet: no ride-off recorded and not left shared. */
export function rideOffsNeeded(
  ties: readonly RideOffTie[],
  decisions: readonly RideOffDecision[],
): RideOffTie[] {
  const decided = new Set(decisions.map((d) => rideOffKey(d.className, d.numbers)));
  return ties.filter((t) => !decided.has(rideOffKey(t.className, t.numbers)));
}

/**
 * The results input with the desk's ride-offs as each rider's ride-off position (1 for the
 * winner). Pass only the decisions in force. A ride-off recorded on this laptop replaces one
 * that came in an imported file.
 */
export function withRideOffs(input: EventInput, decisions: readonly RideOffDecision[]): EventInput {
  const positions = new Map<number, Record<string, number>>();
  for (const d of decisions) {
    d.order?.forEach((number, i) => {
      positions.set(number, { ...positions.get(number), [d.className]: i + 1 });
    });
  }
  if (positions.size === 0) return input;
  return {
    ...input,
    entries: input.entries.map((e) => {
      const mine = positions.get(e.number);
      return mine ? { ...e, rideOff: { ...e.rideOff, ...mine } } : e;
    }),
  };
}
