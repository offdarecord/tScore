/**
 * tScore's printable test card (#277), for the Camera setup check: an A4 PDF with the card at
 * actual size, made from the same drawing the tests read.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { testCardSvg } from '@tscore/vision';
import { app, dialog, type BrowserWindow } from 'electron';
import type { Outcome } from '../shared/ipc';
import { attemptAsync } from './events';
import { t } from './i18n';
import { pdfOf } from './results';

/** The page's words, in the desk's language. */
function sheet(): string {
  const lines = [1, 2, 3, 4, 5, 6, 7].map((n) => t(`cameraSetup.sheet.line${n}`));
  const svg = testCardSvg({ title: t('cameraSetup.sheet.title'), lines });
  return [
    '<!doctype html><html><head><meta charset="utf-8">',
    '<style>@page { size: A4; margin: 0 } html, body { margin: 0 } svg { display: block }</style>',
    `</head><body>${svg}</body></html>`,
  ].join('');
}

/** Ask where to save the test card, then save it. The path, or null if cancelled. */
export function saveTestCard(win: BrowserWindow | null): Promise<Outcome<string | null>> {
  return attemptAsync('save the test card', async () => {
    const options: Electron.SaveDialogOptions = {
      title: t('dialog.testCard'),
      defaultPath: join(app.getPath('documents'), `${t('cameraSetup.sheet.title')}.pdf`),
      filters: [{ name: t('dialog.pdf'), extensions: ['pdf'] }],
    };
    const picked = win
      ? await dialog.showSaveDialog(win, options)
      : await dialog.showSaveDialog(options);
    if (picked.canceled || !picked.filePath) return null;
    writeFileSync(picked.filePath, await pdfOf(sheet()));
    return picked.filePath;
  });
}
