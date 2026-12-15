/**
 * Where to draw the line between a marked and an unmarked cell (#285). A camera that lifts or
 * flattens tones, or light the reader doesn't fully even out, can move a whole row's values up
 * or down together. So each row's threshold is set from its own cells: the middle of the biggest
 * gap between them. A row with no clear gap (no marks, or every cell marked) uses a threshold set
 * the same way from all of the card's cells; a card with no clear gap uses the profile's fixed
 * `mark`. The idea of a threshold per row with a page-wide fallback is OMRChecker's (MIT); this
 * is not its code.
 */

/** Limits on the threshold set from a card's own cells. */
export interface AdaptiveThresholds {
  /** The least gap between neighbouring cells' values that counts as a clear gap. */
  readonly minJump: number;
  /** How far the threshold may move from the profile's `mark`, either way. */
  readonly range: number;
  /** A cell changed less than this is never marked, whatever the threshold. */
  readonly floor: number;
  /** A cell changed more than this is always marked, whatever the threshold. */
  readonly ceiling: number;
}

/** Which threshold a row was read with, and its value: kept with each reading. */
export interface RowThreshold {
  /**
   * row: from the row's own cells. card: from the whole card's. fixed: the profile's `mark`.
   * hole: the cells weren't sure with this threshold, and one whole hole settled the row (#445).
   */
  readonly source: 'row' | 'card' | 'fixed' | 'hole';
  readonly value: number;
}

/** The card profile's adaptive settings, as written in its `thresholds.adaptive`. */
export interface AdaptiveSettings {
  readonly min_jump?: number;
  readonly range?: number;
  readonly floor?: number;
  readonly ceiling?: number;
}

/**
 * The limits for a mark threshold, with any the profile sets. The defaults scale with `mark`, so
 * they suit punched holes (0.55), pen holes (0.25) and ink (0.35) alike: a clear gap is at least
 * half of `mark`, the threshold moves at most a third of `mark` either way, a cell under half of
 * `mark` is never marked, and one 60% of the way from `mark` to black always is.
 */
export function adaptiveLimits(mark: number, set: AdaptiveSettings = {}): AdaptiveThresholds {
  return {
    minJump: set.min_jump ?? round(mark * 0.5),
    range: set.range ?? round(mark / 3),
    floor: set.floor ?? round(mark * 0.5),
    ceiling: set.ceiling ?? round(mark + (1 - mark) * 0.6),
  };
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** The middle of the biggest gap between neighbouring values, if it's at least `minJump`. */
export function middleOfGap(values: readonly number[], minJump: number): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  let best = 0;
  let at: number | null = null;
  for (let i = 1; i < sorted.length; i++) {
    const low = sorted[i - 1] ?? 0;
    const high = sorted[i] ?? 0;
    if (high - low > best) {
      best = high - low;
      at = (low + high) / 2;
    }
  }
  return best >= minJump ? at : null;
}

function clamp(n: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, n));
}

/**
 * The middle of the first gap of at least `minJump` going up from the lowest value: the gap
 * between blank paper and anything marked (#315), however the marks spread out above it.
 */
export function middleOfFirstGap(values: readonly number[], minJump: number): number | null {
  const sorted = [...values].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    const low = sorted[i - 1] ?? 0;
    const high = sorted[i] ?? 0;
    if (high - low >= minJump) return (low + high) / 2;
  }
  return null;
}

/**
 * The threshold for the whole card, from all of its value cells; the profile's mark if no gap.
 * Set from the first clear gap above the blank cells, not the biggest (#315): on a card with
 * holes punched off-centre (about half a hole each) and centred ones (a whole hole), the biggest
 * gap is between the two kinds of hole, which put the threshold above the off-centre ones.
 */
export function cardThreshold(
  rows: readonly (readonly number[])[],
  mark: number,
  limits: AdaptiveThresholds,
): RowThreshold {
  const middle = middleOfFirstGap(rows.flat(), limits.minJump);
  if (middle === null) return { source: 'fixed', value: mark };
  return { source: 'card', value: clamp(middle, mark - limits.range, mark + limits.range) };
}

/**
 * The threshold for one row: the middle of its own biggest gap, kept within `range` of both the
 * profile's mark and the card's threshold; the card's threshold if the row has no clear gap.
 */
export function rowThreshold(
  darkness: readonly number[],
  mark: number,
  limits: AdaptiveThresholds,
  card: RowThreshold,
): RowThreshold {
  const middle = middleOfGap(darkness, limits.minJump);
  if (middle === null) return card;
  const low = Math.max(mark - limits.range, card.value - limits.range);
  const high = Math.min(mark + limits.range, card.value + limits.range);
  return { source: 'row', value: clamp(middle, low, high) };
}
