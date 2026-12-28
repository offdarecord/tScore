/**
 * Save results… (#551): every way of sharing results, saved into one folder in one go. The
 * folder layout and file names are in save-plan.ts; this writes the files, one at a time, with
 * progress for the window and a Stop that keeps what's written.
 *
 * Rider sheets are made one rider at a time, each in its own hidden print window that's closed
 * before the next, so memory stays flat however many riders there are.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pictureParts, type ResultsTypes } from '@tscore/core';
import { StoreError, type EventStore } from '@tscore/store';
import { dialog, shell, type BrowserWindow } from 'electron';
import log from 'electron-log/main';
import {
  IPC,
  SAVE_RESULTS_ITEMS,
  type SaveResultsDone,
  type SaveResultsItem,
  type SaveResultsPlan,
  type SaveResultsProgress,
  type SaveResultsRequest,
} from '../shared/ipc';
import { resultsWords, t } from './i18n';
import {
  finalRevision,
  pdfOf,
  pngOf,
  publishedResults,
  resultsPictureHtml,
  resultsCsvText,
  resultsFileText,
  resultsPageHtml,
} from './results';
import { everyRiderSheet, sheetName, sheetsHtml, type Placed } from './rider-sheets';
import {
  countsByGroup,
  itemsOf,
  leftOver,
  plannedFiles,
  resultsFolderName,
  type PictureClass,
  type PlannedFile,
  type SaveNaming,
  type SaveWords,
} from './save-plan';

/** Kept in the folder: the files tScore wrote there, so saving again replaces only those. */
const WRITTEN = '.tscore-saved.json';

/** Folders the window may save to: each event's default, and any chosen with Change…. */
const allowed = new Set<string>();
/** The folder results were last saved to: the only one Open folder opens. */
let lastFolder: string | null = null;
let saving = false;
let stopAsked = false;

const key = (folder: string) => resolve(folder).toLowerCase();

function naming(store: EventStore): SaveNaming {
  const date = store.setup.days[0]?.date;
  const revision = finalRevision(store);
  return {
    code: store.setup.event.code,
    ...(date && { date }),
    ...(revision !== undefined && { finalRevision: revision }),
  };
}

/** The folder and file words in the event's results language. */
function saveWords(store: EventStore): SaveWords {
  const { t: words } = resultsWords(store.setup);
  return {
    results: words('saveResults.nameResults'),
    summary: words('saveResults.nameSummary'),
    sheets: words('saveResults.nameSheets'),
    sheetsFolder: words('saveResults.folderSheets'),
    htmlFolder: words('saveResults.folderHtml'),
    picturesFolder: words('saveResults.folderPictures'),
    csvFolder: words('saveResults.folderCsv'),
  };
}

const defaultFolder = (store: EventStore) =>
  join(store.folder, 'exports', resultsFolderName(naming(store), saveWords(store)));

/** Classes with riders, each with how many pictures it takes (#547). */
const pictureClasses = (results: ResultsTypes.Results): PictureClass[] =>
  results.classes
    .filter((c) => c.entries.length > 0)
    .map((c) => ({ name: c.name, pictures: pictureParts(c.entries.length).length }));

/** Riders with a sheet, as the files name them. */
const sheetRiders = (riders: readonly Placed[]) =>
  riders.map((r) => ({ number: r.entry.number, name: sheetName(r) }));

/** What Save results… would save, and where. */
export function saveResultsPlan(store: EventStore, juniorInitials: boolean): SaveResultsPlan {
  const folder = defaultFolder(store);
  allowed.add(key(folder));
  const { riders, provisional } = everyRiderSheet(store, juniorInitials);
  const { results } = publishedResults(store, juniorInitials);
  const all = plannedFiles(
    naming(store),
    SAVE_RESULTS_ITEMS,
    sheetRiders(riders),
    undefined,
    pictureClasses(results),
  );
  const files = Object.fromEntries(
    SAVE_RESULTS_ITEMS.map((i) => [i, all.filter((f) => f.item === i).length]),
  ) as Record<SaveResultsItem, number>;
  const kept = store.saveResultsChoice();
  return {
    folder,
    items: kept === null ? [...SAVE_RESULTS_ITEMS] : itemsOf(kept),
    files,
    provisional,
  };
}

/** Change…: the folder dialog. The folder, or null if the desk cancels. */
export async function chooseResultsFolder(
  store: EventStore,
  win: BrowserWindow | null,
): Promise<string | null> {
  const options: Electron.OpenDialogOptions = {
    title: t('dialog.resultsFolder'),
    defaultPath: dirname(defaultFolder(store)),
    properties: ['openDirectory', 'createDirectory'],
  };
  const picked = win
    ? await dialog.showOpenDialog(win, options)
    : await dialog.showOpenDialog(options);
  const folder = picked.filePaths[0];
  if (picked.canceled || !folder) return null;
  allowed.add(key(folder));
  return folder;
}

/** The request as the window sent it, checked: only a folder it was given, only known items. */
export function saveRequestOf(r: unknown): SaveResultsRequest {
  const x = (typeof r === 'object' && r !== null ? r : {}) as Record<string, unknown>;
  const folder = typeof x['folder'] === 'string' ? x['folder'] : '';
  const items = itemsOf(x['items']);
  if (!folder || !allowed.has(key(folder)) || items.length === 0) {
    throw new StoreError('APP_BAD_REQUEST', 'Choose what to save, and where, then try again.', {
      key: 'errors.APP_BAD_REQUEST_SAVE',
    });
  }
  return { folder, items, juniorInitials: x['juniorInitials'] === true };
}

/** Stop the save running: the file being written is finished, nothing after it. */
export function stopSavingResults(): void {
  if (saving) stopAsked = true;
}

const folderError = (err: unknown) => {
  const e = err as NodeJS.ErrnoException;
  if (e?.code === 'ENOSPC') {
    return new StoreError(
      'APP_DISK_FULL',
      'The disk filled up while saving results. What was written is kept. Free some space, or choose another folder, then save again.',
      {
        key: 'errors.APP_DISK_FULL',
      },
    );
  }
  const problem = e?.code ?? 'error';
  return new StoreError(
    'APP_RESULTS_FOLDER',
    `Couldn't save results to that folder (${problem}). Close any results file that's open, or choose another folder.`,
    {
      key: 'errors.APP_RESULTS_FOLDER',
      values: { problem },
    },
  );
};

/**
 * A class picture, or an error the desk can act on: the pictures are drawn by the laptop's
 * graphics, which can fail where the PDFs don't, and unticking Pictures saves everything else.
 */
async function pictureOf(html: string): Promise<Buffer> {
  try {
    return await pngOf(html);
  } catch (err) {
    log.warn('drawing a results picture failed', err);
    const problem = err instanceof Error ? err.message : 'error';
    throw new StoreError(
      'APP_PICTURES_FAILED',
      `Couldn't draw the class pictures on this laptop (${problem}). The files before them are saved. Untick Pictures under Choose what to save, then save again.`,
      { key: 'errors.APP_PICTURES_FAILED', values: { problem } },
    );
  }
}

function readWritten(folder: string): string[] {
  try {
    const v = JSON.parse(readFileSync(join(folder, WRITTEN), 'utf8')) as { files?: unknown };
    return Array.isArray(v.files) ? v.files.filter((f): f is string => typeof f === 'string') : [];
  } catch {
    // Nothing saved here before, or the note is damaged: nothing is treated as tScore's.
    return [];
  }
}

/** Save the chosen results into the folder, telling `win` how far it has got. One at a time. */
export async function saveResults(
  store: EventStore,
  request: SaveResultsRequest,
  win: BrowserWindow | null,
): Promise<SaveResultsDone> {
  if (saving) {
    throw new StoreError(
      'APP_SAVE_RUNNING',
      'tScore is still saving results. Wait for that to finish, or stop it, then save again.',
      { key: 'errors.APP_SAVE_RUNNING' },
    );
  }
  saving = true;
  stopAsked = false;
  // Cleared however the save ends, so one that fails never blocks the next (#602).
  try {
    return await writeResults(store, request, win);
  } finally {
    saving = false;
  }
}

async function writeResults(
  store: EventStore,
  request: SaveResultsRequest,
  win: BrowserWindow | null,
): Promise<SaveResultsDone> {
  const started = performance.now();
  const { folder, items, juniorInitials } = request;
  const published = publishedResults(store, juniorInitials);
  const { riders, provisional } = everyRiderSheet(store, juniorInitials);
  const byNumber = new Map(riders.map((r) => [r.entry.number, r]));
  const files = plannedFiles(
    naming(store),
    items,
    sheetRiders(riders),
    saveWords(store),
    pictureClasses(published.results),
  );
  const written: PlannedFile[] = [];
  const send = (file: PlannedFile) => {
    const itemFiles = files.filter((f) => f.item === file.item);
    const done = written.length;
    const elapsed = (performance.now() - started) / 1000;
    const progress: SaveResultsProgress = {
      item: file.item,
      done,
      of: files.length,
      itemDone: written.filter((f) => f.item === file.item).length,
      itemOf: itemFiles.length,
      secondsLeft: done >= 2 ? Math.round((elapsed / done) * (files.length - done)) : null,
    };
    if (win && !win.isDestroyed()) win.webContents.send(IPC.saveResultsProgress, progress);
  };

  /** The bytes of one file, made only when it's its turn. */
  const csv = () => resultsCsvText(published);
  async function contents(file: PlannedFile): Promise<string | Uint8Array> {
    switch (file.item) {
      case 'pdf':
        return pdfOf(resultsPageHtml(store, published, 'full'));
      case 'pdf-summary':
        return pdfOf(resultsPageHtml(store, published, 'summary'));
      case 'sheets-pdf':
        return pdfOf(
          sheetsHtml(store, riders, provisional, juniorInitials, published.results).html,
        );
      case 'html':
        return resultsPageHtml(store, published, 'full', 'phone');
      case 'html-summary':
        return resultsPageHtml(store, published, 'summary', 'phone');
      case 'pictures': {
        const cls = published.results.classes.find((c) => c.name === file.picture?.className);
        if (!cls || !file.picture) throw new Error('picture without a class');
        return pictureOf(resultsPictureHtml(store, published, cls, file.picture.part));
      }
      case 'csv':
        return file.path.endsWith(' sections.csv') ? csv().sections : csv().summary;
      case 'results-file':
        return resultsFileText(published);
      case 'sheets': {
        const one = file.rider === undefined ? undefined : byNumber.get(file.rider);
        if (!one) throw new Error('rider sheet without a rider');
        return pdfOf(sheetsHtml(store, [one], provisional, juniorInitials, published.results).html);
      }
    }
  }

  try {
    const before = readWritten(folder);
    try {
      mkdirSync(folder, { recursive: true });
      for (const old of leftOver(before, files)) rmSync(join(folder, old), { force: true });
    } catch (err) {
      throw folderError(err);
    }
    for (const file of files) {
      if (stopAsked) break;
      send(file);
      const data = await contents(file);
      const path = join(folder, ...file.path.split('/'));
      try {
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, data);
      } catch (err) {
        throw folderError(err);
      }
      written.push(file);
    }
  } finally {
    // What's written is noted even when a later file failed, so saving again replaces it.
    const kept = [...new Set([...readWritten(folder), ...written.map((f) => f.path)])];
    try {
      writeFileSync(join(folder, WRITTEN), JSON.stringify({ files: kept }, null, 2));
    } catch {
      // The folder can't be written: the error above says so.
    }
  }
  const stopped = written.length < files.length;
  const counts = countsByGroup(written);
  lastFolder = folder;
  store.noteResultsSaved({ items, files: written.length, stopped });
  log.info('results saved to a folder', {
    eventId: store.eventId,
    items,
    files: written.length,
    of: files.length,
    ...counts,
    juniorInitials,
    stopped,
    ms: Math.round(performance.now() - started),
  });
  return { folder, stopped, written: counts };
}

/** Open the folder results were just saved to (never any other). */
export async function openResultsFolder(): Promise<void> {
  if (!lastFolder) return;
  const problem = await shell.openPath(lastFolder);
  if (problem) {
    throw new StoreError('APP_OPEN_FAILED', `Couldn't open the file: ${problem}`, {
      key: 'errors.APP_OPEN_FAILED',
      values: { problem },
    });
  }
}
