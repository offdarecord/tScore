import { publicErrorCode } from '@tscore/core';
import type { AppError, WordsRef } from '../../shared/ipc';
import i18next from './i18n';
import { refWords } from './words';

/** A problem a screen found itself, as the main process would send it: `name` is its internal name. */
export function screenError(name: string, key: string, values?: WordsRef['values']): AppError {
  const words: WordsRef = { key, ...(values && { values }) };
  return { code: publicErrorCode(name), message: refWords(words, i18next.t), words };
}
