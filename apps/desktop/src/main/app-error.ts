import { publicErrorCode } from '@tscore/core';
import type { AppError, WordsRef } from '../shared/ipc';
import { t } from './i18n';

/** A problem for a screen to show, from its internal name: its words are in the message files. */
export function appError(name: string, values?: WordsRef['values']): AppError {
  const words: WordsRef = { key: `errors.${name}`, ...(values && { values }) };
  return { code: publicErrorCode(name), message: t(words.key, values), words };
}

/** A file couldn't be written where the person chose. */
export const saveFailed = (err: unknown): { ok: false; error: AppError } => ({
  ok: false,
  error: appError('APP_SAVE_FAILED', { problem: (err as Error).message }),
});
