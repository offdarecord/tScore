/**
 * Suggest a feature: getting the text the person wrote out of tScore. Nothing is ever sent
 * from tScore itself: Email opens their own mail app, Copy uses the clipboard, Save writes a
 * file where they choose.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { suggestionMailto } from '@tscore/core';
import log from 'electron-log/main';
import { app, clipboard, shell, type BrowserWindow } from 'electron';
import type { Outcome, SuggestionSent } from '../shared/ipc';
import { saveFailed } from './app-error';
import { chooseSave } from './dialogs';
import { safeName } from './file-name';
import { t } from './i18n';

const isText = (t: unknown): t is string => typeof t === 'string' && t.length < 50_000;

export async function emailSuggestion(text: unknown): Promise<Outcome<SuggestionSent>> {
  if (!isText(text)) return { ok: true, value: { via: 'none' } };
  const link = suggestionMailto(text);
  if (link) {
    await shell.openExternal(link);
    return { ok: true, value: { via: 'email' } };
  }
  // Too long for a mailto link: some mail apps would cut it off.
  clipboard.writeText(text);
  const paste = process.platform === 'darwin' ? '⌘V' : t('keys.paste');
  const short = suggestionMailto(t('suggest.pasteHere', { paste }));
  if (short) await shell.openExternal(short);
  return { ok: true, value: { via: 'email-and-clipboard' } };
}

export function copySuggestion(text: unknown): Outcome<SuggestionSent> {
  if (!isText(text)) return { ok: true, value: { via: 'none' } };
  clipboard.writeText(text);
  return { ok: true, value: { via: 'clipboard' } };
}

export async function saveSuggestion(
  text: unknown,
  win: BrowserWindow | null,
): Promise<Outcome<SuggestionSent>> {
  if (!isText(text)) return { ok: true, value: { via: 'none' } };
  const file = await chooseSave(win, {
    title: t('dialog.saveSuggestion'),
    defaultPath: join(app.getPath('documents'), `${safeName(t('fileNames.suggestion'))}.txt`),
    filters: [{ name: t('dialog.text'), extensions: ['txt'] }],
  });
  if (!file) return { ok: true, value: { via: 'none' } };
  try {
    // Windows line endings, so Notepad on any version shows it properly.
    writeFileSync(file, text.replace(/\n/g, '\r\n'), 'utf8');
  } catch (err) {
    log.warn('saving a suggestion failed', err);
    return saveFailed(err);
  }
  return { ok: true, value: { via: 'file', file } };
}
