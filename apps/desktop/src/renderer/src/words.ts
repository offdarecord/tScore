import type { TFunction } from 'i18next';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AppError, WordsRef } from '../../shared/ipc';

/**
 * Something the app said, kept as the message to look up rather than the finished words, so it's
 * put into words each time it's drawn and follows the Language choice (#310). Use the `t` it's
 * given, never one from outside, which stays in the language it was made in.
 */
export type Words = (t: TFunction) => string;

/**
 * State for a line that stays on screen ("Saved …", "Looking…"): the words in the language
 * chosen now ('' when there's nothing to say), and how to say something else.
 */
export function useWords(): [string, (words: Words | null) => void] {
  const { t } = useTranslation();
  // In an object: React would call a bare function given to a state setter.
  const [kept, setKept] = useState<{ readonly words: Words } | null>(null);
  const say = useCallback((words: Words | null) => setKept(words && { words }), []);
  return [kept ? kept.words(t) : '', say];
}

/** A message sent as its key and values, in words. `english` shows if the key isn't known. */
export function refWords(ref: WordsRef, t: TFunction, english?: string): string {
  const values = Object.fromEntries(
    Object.entries(ref.values ?? {}).map(([k, v]) => [
      k,
      typeof v === 'object' && v !== null ? refWords(v, t) : v,
    ]),
  );
  return String(
    t(ref.key as never, { ...values, ...(english && { defaultValue: english }) } as never),
  );
}

/** What went wrong, in the language chosen now. */
export function errorWords(error: AppError, t: TFunction): string {
  return error.words ? refWords(error.words, t, error.message) : error.message;
}
