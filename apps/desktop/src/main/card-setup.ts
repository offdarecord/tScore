/**
 * The photos read when setting up a card type from one photo (#193), and Report a problem
 * (ADR 0012), which can include them. Nothing is ever sent from tScore itself: the person saves
 * the files where they choose and sends them on.
 */
import { copyFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { publicErrorCode } from '@tscore/core';
import {
  CardSetupPhotos,
  packProblemReport,
  problemReportName,
  setupReadingOf,
  UnreadCards,
} from '@tscore/store';
import { app, dialog, type BrowserWindow } from 'electron';
import log from 'electron-log/main';
import type { Outcome } from '../shared/ipc';
import { currentStore } from './events';
import { t } from './i18n';
import { logFolder } from './logging';

let photos: CardSetupPhotos | null = null;

/** The setup photos, in the app's data folder (never an event folder). */
export function cardSetupPhotos(): CardSetupPhotos {
  photos ??= new CardSetupPhotos(app.getPath('userData'));
  return photos;
}

function save(win: BrowserWindow | null, options: Electron.SaveDialogOptions) {
  return win ? dialog.showSaveDialog(win, options) : dialog.showSaveDialog(options);
}

function saveFailed(err: unknown): Outcome<never> {
  return {
    ok: false,
    error: {
      code: publicErrorCode('APP_SAVE_FAILED'),
      message: t('errors.APP_SAVE_FAILED', { problem: (err as Error).message }),
    },
  };
}

export const cardSetupHandlers = {
  /**
   * Keep a photo the setup read, and log the result with its file name. Returns the photo's
   * name, or null if it couldn't be kept (logged: the setup carries on regardless).
   */
  keep(png: unknown, reading: unknown): Outcome<string | null> {
    const { result } = setupReadingOf(reading);
    try {
      const name = cardSetupPhotos().keep(png as Uint8Array, reading, app.getVersion(), new Date());
      log.info('card setup reading', { result, file: `${name}.png` });
      return { ok: true, value: name };
    } catch (err) {
      log.warn('card setup reading: the photo could not be kept', {
        result,
        problem: (err as Error).message,
      });
      return { ok: true, value: null };
    }
  },

  /** Save a kept photo's PNG where the person chooses. The saved path, or null if cancelled. */
  async saveOne(name: unknown, win: BrowserWindow | null): Promise<Outcome<string | null>> {
    const from = cardSetupPhotos().pngPath(name);
    if (!from) return { ok: true, value: null };
    const picked = await save(win, {
      title: t('dialog.saveSetupPhoto'),
      defaultPath: join(app.getPath('documents'), `tScore card setup ${String(name)}.png`),
      filters: [{ name: t('dialog.png'), extensions: ['png'] }],
    });
    if (picked.canceled || !picked.filePath) return { ok: true, value: null };
    try {
      copyFileSync(from, picked.filePath);
    } catch (err) {
      log.warn('saving a card setup photo failed', err);
      return saveFailed(err);
    }
    log.info('card setup photo saved', { file: `${String(name)}.png` });
    return { ok: true, value: picked.filePath };
  },

  /**
   * Report a problem: save one zip of the logs and versions, with the card setup photos and the
   * open event's unread scan desk frames (#203) only when `withPhotos`. The saved path, or null if cancelled.
   */
  async saveReport(
    withPhotos: unknown,
    win: BrowserWindow | null,
  ): Promise<Outcome<string | null>> {
    const include = withPhotos === true;
    const picked = await save(win, {
      title: t('dialog.saveReport'),
      defaultPath: join(app.getPath('documents'), problemReportName(new Date())),
      filters: [{ name: t('dialog.zip'), extensions: ['zip'] }],
    });
    if (picked.canceled || !picked.filePath) return { ok: true, value: null };
    const store = currentStore();
    const unread = store ? new UnreadCards(store.folder) : null;
    try {
      const about = [
        `tScore ${app.getVersion()}`,
        `Electron ${process.versions.electron}`,
        `${process.platform} ${process.arch}, ${os.version()} (${os.release()})`,
        `Made ${new Date().toISOString()}`,
        `Card photos: ${include ? 'included' : 'not included'}`,
        `Event open: ${store ? 'yes' : "no, so no cards the scan desk couldn't read"}`,
        '',
      ].join('\n');
      const zip = packProblemReport({
        about,
        logs: logFolder(),
        home: os.homedir(),
        ...(include && { setupPhotos: cardSetupPhotos().files() }),
        // The open event's frames the scan desk couldn't read (#203).
        ...(include && unread && { unreadCards: unread.files() }),
      });
      writeFileSync(picked.filePath, zip);
    } catch (err) {
      log.warn('saving a problem report failed', err);
      return saveFailed(err);
    }
    log.info('problem report saved', { withPhotos: include, eventOpen: store !== null });
    return { ok: true, value: picked.filePath };
  },
};
