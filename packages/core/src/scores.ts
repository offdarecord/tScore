/**
 * Section score values under the default ruleset:
 * 0 = clean, 1–3 = dabs (feet down), 5 = fail.
 *
 * Other rulesets may define different values; this is the default only.
 */
export const SCORE_VALUES = [0, 1, 2, 3, 5] as const;

export type ScoreValue = (typeof SCORE_VALUES)[number];

export function isScoreValue(value: unknown): value is ScoreValue {
  return typeof value === 'number' && (SCORE_VALUES as readonly number[]).includes(value);
}

/**
 * How a section's score is read from the card (ADR 0018). `one_value`: the observer punches one
 * score. `sum_of_gates`: the observer punches every gate the rider cleared, and the section scores
 * their sum (Australian gate trials: 1 + 3 + 5 = 9 on a 0/1/2/3/5 card).
 */
export type SectionRule = 'one_value' | 'sum_of_gates';

/**
 * Every score a section can have, lowest first. One value: the card's values. Sum of gates:
 * every sum of different gates (the card's values other than 0), and 0 for no gate: 0 to 11 on a
 * 0/1/2/3/5 card.
 */
export function sectionScores(
  values: readonly number[],
  rule: SectionRule = 'one_value',
): number[] {
  if (rule === 'one_value') return [...values];
  let sums = new Set<number>([0]);
  for (const gate of new Set(values.filter((v) => v > 0))) {
    sums = new Set([...sums, ...[...sums].map((s) => s + gate)]);
  }
  return [...sums].sort((a, b) => a - b);
}

/**
 * The tie-breaks for a gate trial (ADR 0018): the total, then most of the best section score,
 * working down (most 11s, most 10s… most 1s), then a ride-off. The reverse of a normal trial,
 * which counts most 0s upwards.
 */
export function gateTieBreaks(values: readonly number[]): string[] {
  const down = sectionScores(values, 'sum_of_gates')
    .filter((v) => v > 0)
    .reverse();
  return ['total', ...down.map((v) => `most_${v}`), 'ride_off'];
}

/**
 * The score a desk may give a section with nothing marked (#291), never by itself: 5 (a fail)
 * in a normal trial, 0 (no gates) in a gate trial.
 */
export function missedSectionScore(rule: SectionRule = 'one_value'): number {
  return rule === 'sum_of_gates' ? 0 : 5;
}

/**
 * How a penalty of `points` moves a rider's total: added in a normal trial, where the lowest total
 * wins; taken off in a gate trial, where the highest wins (ADR 0018). Penalties are always stored
 * as positive points.
 */
export function penaltyEffect(points: number, rule: SectionRule = 'one_value'): number {
  return rule === 'sum_of_gates' ? -points : points;
}

/**
 * The section scores counted in results' columns: the card's values in a normal trial; in a gate
 * trial, the scores the tie-breaks count, in their order (11s, 10s… 1s), since twelve columns of
 * every sum don't fit a page.
 */
export function countedScores(scoring: {
  readonly score_values: readonly number[];
  readonly tie_breaks: readonly string[];
  readonly section_rule?: SectionRule;
}): number[] {
  if (scoring.section_rule !== 'sum_of_gates') return [...scoring.score_values];
  return scoring.tie_breaks.flatMap((b) => {
    const m = /^(?:most|fewest)_(\d+)$/.exec(b);
    return m ? [Number(m[1])] : [];
  });
}
