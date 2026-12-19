import type { ClassResults, Entry } from '../generated/results.js';
import { english, type Translate } from '../words.js';

/**
 * How many riders a class had at each stage, for the line under its heading on the results PDF:
 * "12 entered · 11 started · 1 did not finish · 10 finished · 9 placed (1 No award)".
 */
export interface ClassCounts {
  /** Every rider on the class's list, DNS included. */
  readonly entered: number;
  /** Handed in at least one card, or marked DNF. A DNS rider never started. */
  readonly started: number;
  /** Marked DNF (on any day of a multi-day class). */
  readonly dnf: number;
  /** Started, not DNF, and with a card in for every lap. */
  readonly finished: number;
  /** Started, not DNF, and with a card still to come (provisional results only). */
  readonly stillRiding: number;
  /** Finished, competitive and given a place. */
  readonly placed: number;
  /** Finished but not placed: No award. */
  readonly noAward: number;
  /** Finished but not placed: non-competitive. */
  readonly nonCompetitive: number;
}

/**
 * Sections a rider scores with every card in: each lap's sections, less the ones not scored for
 * this class from that lap on.
 */
function sectionsToScore(cls: ClassResults): number {
  let n = 0;
  for (const d of cls.days) {
    for (let lap = 1; lap <= d.laps; lap++) {
      n += d.sections - (d.skipped?.filter((k) => k.from_lap <= lap).length ?? 0);
    }
  }
  return n;
}

/**
 * Sections the rider has a score for, from their score counts. A non-competitive rider's lap
 * scores are never published, only these counts, so they are how we tell whether their cards are
 * in. `undefined` when the counts are missing too: then trust the status.
 */
function sectionsScored(e: Entry): number | undefined {
  return e.counts === undefined ? undefined : Object.values(e.counts).reduce((a, b) => a + b, 0);
}

/** Has the rider a card in for any lap? */
function anyCard(e: Entry): boolean {
  if (e.days !== undefined) return e.days.some((d) => d.laps.some((l) => l.sections !== null));
  const scored = sectionsScored(e);
  return scored === undefined || scored > 0;
}

/** Has the rider a card in for every lap? */
function everyCard(e: Entry, toScore: number): boolean {
  if (e.days !== undefined) return e.days.every((d) => d.laps.every((l) => l.sections !== null));
  const scored = sectionsScored(e);
  return scored === undefined || scored >= toScore;
}

export function classCounts(cls: ClassResults): ClassCounts {
  let started = 0;
  let dnf = 0;
  let finished = 0;
  let stillRiding = 0;
  let placed = 0;
  let noAward = 0;
  let nonCompetitive = 0;
  const toScore = sectionsToScore(cls);
  for (const e of cls.entries) {
    if (e.status === 'dns') continue;
    if (e.status === 'dnf') {
      started++;
      dnf++;
      continue;
    }
    if (!anyCard(e)) continue;
    started++;
    if (!everyCard(e, toScore)) {
      stillRiding++;
      continue;
    }
    finished++;
    if (e.competition_status === 'no_award') noAward++;
    else if (e.competition_status === 'non_competitive') nonCompetitive++;
    else if (e.position !== null) placed++;
  }
  return {
    entered: cls.entries.length,
    started,
    dnf,
    finished,
    stillRiding,
    placed,
    noAward,
    nonCompetitive,
  };
}

/** One part of the line: its words, and the number in them (printed in bold on the PDF). */
export interface CountPart {
  readonly count: number;
  readonly words: string;
}

/**
 * The counts line in parts, in the results language. "Still riding" shows only while riders are
 * out; the reasons riders finished without a place follow "placed" in brackets.
 */
export function classCountParts(cls: ClassResults, t: Translate = english): CountPart[] {
  const c = classCounts(cls);
  const part = (key: string, text: string, count: number): CountPart => ({
    count,
    words: t(key, text, { count }),
  });
  const unplaced = [
    ...(c.noAward ? [t('core.countNoAward', '{{count}} No award', { count: c.noAward })] : []),
    ...(c.nonCompetitive
      ? [t('core.countNonComp', '{{count}} non-competitive', { count: c.nonCompetitive })]
      : []),
  ];
  const placed = part('core.countPlaced', '{{count}} placed', c.placed);
  return [
    part('core.countEntered', '{{count}} entered', c.entered),
    part('core.countStarted', '{{count}} started', c.started),
    part('core.countDnf', '{{count}} did not finish', c.dnf),
    ...(c.stillRiding
      ? [part('core.countStillRiding', '{{count}} still riding', c.stillRiding)]
      : []),
    part('core.countFinished', '{{count}} finished', c.finished),
    unplaced.length
      ? { count: c.placed, words: `${placed.words} (${unplaced.join(', ')})` }
      : placed,
  ];
}

/** The counts line as plain text, parts joined by " · ". */
export function classCountsWords(cls: ClassResults, t: Translate = english): string {
  return classCountParts(cls, t)
    .map((p) => p.words)
    .join(' · ');
}
