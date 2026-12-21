/**
 * Riders' own score sheets: an A4 page for a rider who asks, with their scores and the scan
 * desk's photo of each of their cards. One rider from their row on Results; every rider's are
 * saved with Save results… (#551), one PDF each and all in one PDF to print.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  lineOnResults,
  placeLabels,
  riderSheetsHtml,
  sheetPages,
  type ResultsTypes,
  type RiderSheet,
  type SheetCard,
} from '@tscore/core';
import { StoreError, type EventStore, type RiderCard } from '@tscore/store';
import { straightenColour, straightScale } from '@tscore/vision';
import { app, dialog, nativeImage, type BrowserWindow } from 'electron';
import log from 'electron-log/main';
import type { CardPhotoView, RiderSheetsPlan, RiderSheetsRequest } from '../shared/ipc';
import { t } from './i18n';
import { photoViewFor } from './photo-view';
import { eventDates, logoUris, pdfOf, rememberExport, report } from './results';
import { resultsWords } from './i18n';

type Entry = ResultsTypes.Entry;
type ClassResults = ResultsTypes.ClassResults;

/** Sharp enough to read every punch when printed life size, and small enough for a batch. */
const PRINT_PX_PER_MM = 7;
const JPEG_QUALITY = 80;

const isWhole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0;

/** The request as sent by the window, checked; anything else is refused. */
export function sheetsRequestOf(r: unknown): RiderSheetsRequest {
  const x = (typeof r === 'object' && r !== null ? r : {}) as Record<string, unknown>;
  const okInitials = x.juniorInitials === undefined || typeof x.juniorInitials === 'boolean';
  const juniorInitials = x.juniorInitials === true;
  if (!okInitials || !isWhole(x.number)) throw badSheetsRequest();
  return { number: x.number, juniorInitials };
}

const badSheetsRequest = () =>
  new StoreError('APP_BAD_REQUEST', 'Choose a rider.', {
    key: 'errors.APP_BAD_REQUEST_SHEETS',
  });

/** A rider in a class, as the results have them, with their place. */
export interface Placed {
  readonly cls: ClassResults;
  readonly entry: Entry;
  readonly place: string;
  readonly placed: number;
}

/**
 * Each rider once, in the first class the results list them in (a second class is "also in").
 * Junior surnames are shortened to an initial when the desk chose that for the results.
 */
function placedRiders(
  store: EventStore,
  juniorInitials: boolean,
): { riders: Placed[]; provisional: boolean } {
  const { results, gaps } = report(store, juniorInitials);
  const words = resultsWords(store.setup).coreT;
  const seen = new Set<number>();
  const riders: Placed[] = [];
  for (const cls of results.classes) {
    const places = placeLabels(cls.entries, words);
    const placed = cls.entries.filter((e) => e.position !== null).length;
    cls.entries.forEach((entry, i) => {
      if (seen.has(entry.number)) return;
      seen.add(entry.number);
      riders.push({ cls, entry, place: places[i] ?? '', placed });
    });
  }
  return { riders, provisional: gaps.length > 0 };
}

/** The rider a request is for. */
function chosen(store: EventStore, request: RiderSheetsRequest) {
  const { riders, provisional } = placedRiders(store, request.juniorInitials === true);
  store.entry(request.number); // "There's no rider number …" for a number not entered
  const one = riders.filter((r) => r.entry.number === request.number);
  if (one.length === 0) throw noSheets();
  return { riders: one, provisional };
}

/**
 * Every rider with a card in, in class order then place, for Save results… (#551). A rider who
 * didn't start, or has no card in yet, has no sheet.
 */
export function everyRiderSheet(store: EventStore, juniorInitials: boolean) {
  const { riders, provisional } = placedRiders(store, juniorInitials);
  const hasCards = new Set(store.cards().map((c) => c.number));
  return {
    riders: riders.filter((r) => r.entry.status !== 'dns' && hasCards.has(r.entry.number)),
    provisional,
  };
}

/** A rider's name as the published results give it (a junior's surname may be an initial). */
export const sheetName = (r: Placed) => r.entry.riders.map((p) => p.name).join(' & ');

const noSheets = () =>
  new StoreError('APP_NO_SHEETS', 'There are no rider score sheets to print with these choices.', {
    key: 'errors.APP_NO_SHEETS',
  });

const nonCompetitive = (e: Entry) => e.competition_status === 'non_competitive';

/** What a request would print: for the dialog, before anything is saved. */
export function riderSheetsPlan(store: EventStore, request: RiderSheetsRequest): RiderSheetsPlan {
  const { riders, provisional } = chosen(store, request);
  const cards = riders.map((r) =>
    nonCompetitive(r.entry) ? [] : store.riderCards(r.entry.number),
  );
  const photos = cards.flat().filter((c) => c.imagePath !== null).length;
  const plan: RiderSheetsPlan = {
    riders: riders.length,
    pages: riders.reduce((n, r) => n + sheetPages(r), 0),
    photos,
    provisional,
  };
  const one = riders[0];
  if (!one) return plan;
  const mine = cards[0] ?? [];
  return {
    ...plan,
    rider: {
      number: one.entry.number,
      name: sheetName(one),
      className: one.cls.name,
      place: one.place,
      placed: one.placed,
      total: one.entry.total,
      cards: mine.length,
      expected: one.cls.days.reduce((n, d) => n + d.laps, 0),
      multiDay: one.cls.days.length > 1,
      byHand: mine.filter((c) => c.byHand).map((c) => ({ day: c.day, lap: c.lap })),
      nonCompetitive: nonCompetitive(one.entry),
    },
  };
}

/**
 * The card straightened out of its photo as a JPEG data URI, or undefined if the photo is gone
 * or can't be read. A photo kept without the card's corners (before 0.9.0) is printed whole.
 */
function photoUri(folder: string, card: RiderCard, number: number): string | undefined {
  const path = card.imagePath;
  if (!path || !/^cards\/[\w.-]+\.jpg$/.test(path) || !existsSync(join(folder, path))) {
    if (path)
      log.warn('card photo not found for a score sheet', { number, day: card.day, lap: card.lap });
    return undefined;
  }
  const image = nativeImage.createFromPath(join(folder, path));
  if (image.isEmpty()) {
    log.warn('card photo not readable for a score sheet', { number, day: card.day, lap: card.lap });
    return undefined;
  }
  const view = photoViewFor(folder, path);
  const out = view ? straightened(image, view) : image.resize({ height: 1200, quality: 'good' });
  return out ? `data:image/jpeg;base64,${out.toJPEG(JPEG_QUALITY).toString('base64')}` : undefined;
}

function straightened(image: Electron.NativeImage, view: CardPhotoView) {
  const { width, height } = image.getSize();
  const s = width / view.width;
  const corners = view.corners.map((p) => ({ x: p.x * s, y: p.y * s }));
  // The bitmap's channel order (BGRA on Windows) is kept as it is: straightening copies each.
  const card = straightenColour(
    { width, height, data: image.toBitmap() },
    corners,
    view.card,
    Math.min(PRINT_PX_PER_MM, straightScale(corners, view.card)),
  );
  if (!card) return null;
  return nativeImage.createFromBitmap(Buffer.from(card.data.buffer), {
    width: card.width,
    height: card.height,
  });
}

/** A safe file name: "DEMO1 rider 14 score sheet.pdf". */
function fileName(store: EventStore, request: RiderSheetsRequest): string {
  const base = t('sheets.fileOne', { code: store.setup.event.code, number: request.number });
  return `${base.replace(/[<>:"/\\|?*]/g, '')}.pdf`;
}

/**
 * The score sheets' page for these riders (one or many), with their card photos straightened
 * out of the scan desk's: `photos` counts those found.
 */
export function sheetsHtml(
  store: EventStore,
  riders: readonly Placed[],
  provisional: boolean,
  juniorInitials: boolean,
  results = report(store, juniorInitials).results,
): { html: string; photos: number; pages: number } {
  let photos = 0;
  let cardSize: { width_mm: number; height_mm: number } | undefined;
  const sheets: RiderSheet[] = riders.map((r) => {
    const cards: SheetCard[] = nonCompetitive(r.entry)
      ? []
      : store.riderCards(r.entry.number).map((c) => {
          const photo = photoUri(store.folder, c, r.entry.number);
          if (photo) photos++;
          cardSize ??= photoViewFor(store.folder, c.imagePath)?.card;
          return {
            day: c.day,
            lap: c.lap,
            byHand: c.byHand,
            changes: c.changes,
            ...(photo && { photo }),
          };
        });
    const machine = store.entry(r.entry.number).machine;
    const line = lineOnResults(store.setup, r.cls.name);
    return { ...r, cards, ...(machine && { machine }), ...(line && { line }) };
  });
  const words = resultsWords(store.setup);
  const html = riderSheetsHtml(sheets, {
    results,
    provisional,
    dates: eventDates(store, words.locale),
    footer: words.t('sheets.footer', {
      version: app.getVersion(),
      when: new Date().toLocaleString(words.locale, { dateStyle: 'medium', timeStyle: 'short' }),
    }),
    ...(cardSize && { cardSize }),
    logos: logoUris(store),
    t: words.coreT,
    lang: words.lang,
  });
  return { html, photos, pages: sheets.reduce((n, s) => n + sheetPages(s), 0) };
}

/** Ask where to save, then save the sheets as one PDF. `null` if the desk cancels. */
export async function saveRiderSheets(
  store: EventStore,
  request: RiderSheetsRequest,
  win: BrowserWindow | null,
): Promise<string | null> {
  const { riders, provisional } = chosen(store, request);
  if (riders.length === 0) throw noSheets();
  const options: Electron.SaveDialogOptions = {
    title: t('dialog.riderSheets'),
    defaultPath: join(store.folder, 'exports', fileName(store, request)),
    filters: [{ name: t('dialog.pdf'), extensions: ['pdf'] }],
  };
  const picked = win
    ? await dialog.showSaveDialog(win, options)
    : await dialog.showSaveDialog(options);
  if (picked.canceled || !picked.filePath) return null;

  const started = performance.now();
  const { html, photos, pages } = sheetsHtml(
    store,
    riders,
    provisional,
    request.juniorInitials === true,
  );
  writeFileSync(picked.filePath, await pdfOf(html));
  rememberExport(picked.filePath);
  log.info('rider score sheet saved', {
    eventId: store.eventId,
    number: request.number,
    pages,
    photos,
    ms: Math.round(performance.now() - started),
  });
  return picked.filePath;
}
