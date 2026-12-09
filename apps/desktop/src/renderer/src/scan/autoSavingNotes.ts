import { notTrustedReason, REAL_CARDS_TO_TRUST, TRUST_RUN } from '@tscore/core';
import type { DeskReader } from './deskCardTypes';

/** A line under the automatic-saving switch: why one card type can't save by itself (#338). */
export interface UntrustedNote {
  readonly id: string;
  /** The message key, under `scan.autoSaving.`. */
  readonly key: 'wrongRead' | 'drawnOnly' | 'fewReal' | 'addedHere';
  readonly values: Readonly<Record<string, string | number>>;
}

const KEYS = {
  'wrong-read': 'wrongRead',
  'drawn-only': 'drawnOnly',
  'few-real': 'fewReal',
  'added-here': 'addedHere',
} as const;

/**
 * One note per card type the desk reads that can't save by itself, giving the true reason
 * (#338): never "until it's been tested" for a type that has been.
 */
export function untrustedNotes(types: readonly DeskReader[]): UntrustedNote[] {
  const notes: UntrustedNote[] = [];
  for (const type of types) {
    const reason = notTrustedReason(type.profile, type.builtIn);
    if (!reason) continue;
    notes.push({
      id: type.profile.id,
      key: KEYS[reason],
      values: {
        name: type.profile.name,
        cards: type.profile.thresholds.tuned_from.cards,
        needed: REAL_CARDS_TO_TRUST,
        count: TRUST_RUN,
      },
    });
  }
  return notes;
}
