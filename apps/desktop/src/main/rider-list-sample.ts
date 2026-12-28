/**
 * The sample tScore rider list (#139), so a club can make one with no internet. It's bundled
 * from the website's own copy, `site/tscore-rider-list-sample.csv`: there is no second copy.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, type BrowserWindow } from 'electron';
import log from 'electron-log/main';
import sample from '../../../../site/tscore-rider-list-sample.csv?raw';
import type { Outcome } from '../shared/ipc';
import { saveFailed } from './app-error';
import { chooseSave } from './dialogs';
import { t } from './i18n';

/** Shows the save dialog, then saves the sample. The saved path, or null if cancelled. */
export async function saveSampleRiderList(
  win: BrowserWindow | null,
): Promise<Outcome<string | null>> {
  const file = await chooseSave(win, {
    title: t('dialog.saveSampleRiderList'),
    defaultPath: join(app.getPath('documents'), 'tscore-rider-list-sample.csv'),
    filters: [{ name: t('dialog.csv'), extensions: ['csv'] }],
  });
  if (!file) return { ok: true, value: null };
  try {
    // As it is, byte for byte: UTF-8 with its byte-order mark, so Excel reads it as UTF-8.
    writeFileSync(file, sample, 'utf8');
  } catch (err) {
    log.warn('saving the sample rider list failed', err);
    return saveFailed(err);
  }
  log.info('sample rider list saved');
  return { ok: true, value: file };
}
