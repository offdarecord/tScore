/**
 * Decide a row's reading from which value cells are punched.
 *
 * Observers either punch the score (one hole), or correct a mistake by punching every
 * value except the correct one (an "inverse" correction: four holes on a five-value card).
 *
 * | Holes | Reading                         |
 * |-------|---------------------------------|
 * | 1     | the punched value               |
 * | N - 1 | the one unpunched value, INVERSE |
 * | 0     | none, NO_PUNCH                  |
 * | other | none, MULTI_PUNCH               |
 *
 * A card profile without inverse corrections reads N - 1 holes as MULTI_PUNCH.
 *
 * Confidence is handled by the caller; this function works on decided holes only.
 */
export type RowFlag = 'NO_PUNCH' | 'MULTI_PUNCH';

/**
 * A row with one clear winner the reader isn't sure of (#315): its likely score is filled in for a
 * person to confirm by eye. Kept with the score as its reason.
 */
export const PROBABLE = 'PROBABLE';

/**
 * A row beside a torn, chewed or folded card edge (#317): a mark punched over the edge there
 * can't be told from the damage, so a person reads the row.
 */
export const EDGE_DAMAGED = 'EDGE_DAMAGED';

/**
 * A row's score read from a half-moon punched over the card's edge (#317), as its reason when
 * a person confirmed it: a probable reading of its own kind.
 */
export const EDGE_NOTCH = 'EDGE_NOTCH';

export type RowDecision<V> =
  | { readonly kind: 'value'; readonly value: V; readonly inverse: boolean }
  | { readonly kind: 'flag'; readonly flag: RowFlag };

export function decodeRow<V>(
  values: readonly V[],
  punched: readonly boolean[],
  /** inverse: false for a card whose observers don't correct by marking all but one. */
  rules: { readonly inverse: boolean } = { inverse: true },
): RowDecision<V> {
  if (values.length !== punched.length) {
    throw new RangeError(`decodeRow: ${values.length} values but ${punched.length} cells`);
  }
  if (values.length < 3) {
    // With fewer than three values, "one hole" and "all but one" are indistinguishable.
    throw new RangeError('decodeRow: a card profile needs at least three value columns');
  }

  const holes = punched.filter(Boolean).length;

  if (holes === 0) return { kind: 'flag', flag: 'NO_PUNCH' };

  if (holes === 1) {
    const value = values[punched.indexOf(true)] as V;
    return { kind: 'value', value, inverse: false };
  }

  if (rules.inverse && holes === values.length - 1) {
    const value = values[punched.indexOf(false)] as V;
    return { kind: 'value', value, inverse: true };
  }

  return { kind: 'flag', flag: 'MULTI_PUNCH' };
}

/**
 * Decide a gate trial's row (ADR 0018): the observer punches every gate the rider cleared, and the
 * section scores their sum (1 + 3 + 5 = 9). The 0 cell alone is 0, no gates. Nothing punched is
 * NO_PUNCH, for a person; the 0 cell punched with a gate can't be both, so that's MULTI_PUNCH for a
 * person too. There are no corrections: every punched gate counts.
 */
export function sumRow(
  values: readonly number[],
  punched: readonly boolean[],
): RowDecision<number> {
  if (values.length !== punched.length) {
    throw new RangeError(`sumRow: ${values.length} values but ${punched.length} cells`);
  }
  const marked = values.filter((_, i) => punched[i]);
  if (marked.length === 0) return { kind: 'flag', flag: 'NO_PUNCH' };
  if (marked.includes(0) && marked.length > 1) return { kind: 'flag', flag: 'MULTI_PUNCH' };
  return { kind: 'value', value: marked.reduce((a, b) => a + b, 0), inverse: false };
}
