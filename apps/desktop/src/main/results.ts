/**
 * Results in the main process: worked out from the event as saved (never from the window), and
 * saved as a PDF, CSV or results file (Trial Result Protocol, ADR 0013) where the desk chooses.
 *
 * On this laptop results show full names. Anything saved to share (PDF, CSV, results file) applies the
 * publish rules: non-competitive riders' scores are already left out of the payload, and junior
 * surnames become an initial when the desk ticks that option.
 *
 * Marking results final freezes them as a numbered revision. While final, nothing that affects
 * them can change (the store refuses), so a saved file recomputed from the event is exactly the
 * revision declared. Reopening needs a reason; marking final again makes the next revision.
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  classNotes,
  classPictureHtml,
  computeResults,
  juniorClassesFromSetup,
  placeChanges,
  rideOffKey,
  rideOffsInForce,
  rideOffsNeeded,
  rideOffTies,
  withRideOffs,
  resultsCsv,
  resultsFile,
  resultsHtml,
  sectionsCsv,
  type Results,
  type ResultsGap,
  type RevisionNote,
  thanksFromSetup,
  withClassNotes,
  type ClassNote,
  type EventInput,
  type ResultsTypes,
} from '@tscore/core';
import { StoreError, type EventStore } from '@tscore/store';
import { app, BrowserWindow, shell } from 'electron';
import type { LiveScores, ResultsView } from '../shared/ipc';
import { resultsWords, t } from './i18n';
import { contentHeight } from './picture';

/** The last file saved, the only one "Open" may open. */
let lastExport: string | null = null;

/** Final and not reopened: the revision in force. */
function inForce(store: EventStore) {
  const state = store.finalState();
  return state && !state.reopened ? state : null;
}

/** When an event was called early, in the note's words, e.g. "Sun 29 Nov, 1:42 pm". */
const noteTime = (iso: string, locale: string) =>
  new Date(iso)
    .toLocaleString(locale, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\s?([ap])\.?m\.?$/i, (_, p: string) => ` ${p.toLowerCase()}m`);

/** Each scored class's note on the results (#165), from what the store keeps. */
export function notesOf(store: EventStore, input: EventInput = store.resultsInput()): ClassNote[] {
  return classNotes(
    input,
    store.shortenings(),
    store.classNoteEdits(),
    (iso) => noteTime(iso, resultsWords(store.setup).locale),
    resultsWords(store.setup).coreT,
  );
}

/**
 * The desk's ride-offs (#437): the podium places still level after every count-back in results
 * worked out without them, the decisions that apply to those ties, and the ties not yet decided.
 */
function rideOffState(store: EventStore, input: EventInput = store.resultsInput()) {
  const { results } = computeResults(input, {
    generator: { name: 'tScore', version: app.getVersion() },
    generatedAt: new Date().toISOString(),
    status: 'provisional',
    revision: store.nextRevision(),
  });
  const ties = rideOffTies(results);
  const inForce = rideOffsInForce(ties, store.rideOffs());
  return { ties, inForce, needed: rideOffsNeeded(ties, inForce) };
}

/**
 * The results input with class notes and "shortened" marks added (#164, #165), and the
 * ride-offs the desk recorded (#437).
 */
function inputOf(store: EventStore): EventInput {
  const input = store.resultsInput();
  return withRideOffs(
    withClassNotes(input, notesOf(store, input)),
    rideOffState(store, input).inForce,
  );
}

export function report(store: EventStore, juniorInitials: boolean) {
  const setup = store.setup;
  const final = inForce(store);
  return computeResults(inputOf(store), {
    generator: { name: 'tScore', version: app.getVersion() },
    generatedAt: final ? final.markedAt : new Date().toISOString(),
    status: final ? 'final' : 'provisional',
    revision: final ? final.revision : store.nextRevision(),
    ...(juniorInitials && {
      privacy: { juniorSurnameInitialClasses: juniorClassesFromSetup(setup) },
    }),
  });
}

const timeWords = (iso: string, locale: string) =>
  new Date(iso).toLocaleString(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

/** For a revision after the first: what it replaces, why, and which places changed. */
function revisionNote(store: EventStore, revision: number): RevisionNote | undefined {
  if (revision < 2) return undefined;
  const replaced = store.finalHistory().find((f) => f.revision === revision - 1);
  if (!replaced) return undefined;
  const before = store.finalResults(revision - 1) as Results;
  const after =
    inForce(store)?.revision === revision
      ? (store.finalResults(revision) as Results)
      : report(store, false).results;
  return {
    replaces: replaced.revision,
    replacedAt: timeWords(replaced.markedAt, resultsWords(store.setup).locale),
    reason: replaced.reopenReason ?? '',
    changes: placeChanges(before, after, resultsWords(store.setup).coreT),
  };
}

export function resultsView(store: EventStore): ResultsView {
  const { results, gaps } = report(store, false);
  const rideOffs = rideOffState(store);
  const state = store.finalState();
  const next = store.nextRevision();
  const note = state?.reopened ? revisionNote(store, next) : undefined;
  return {
    results,
    gaps: gaps.map((g: ResultsGap) => ({ ...g })),
    juniorClasses: juniorClassesFromSetup(store.setup),
    ...(state && {
      final: {
        revision: state.revision,
        markedAt: state.markedAt,
        reopened: state.reopened,
        ...(state.reopenReason !== undefined && { reopenReason: state.reopenReason }),
      },
    }),
    nextRevision: next,
    ...(note && { changes: note.changes }),
    reviewed: store.reviewedCards().length,
    notes: notesOf(store),
    rideOffs: {
      // A tie only means something once every card is in and every score decided.
      needed: gaps.length === 0 ? rideOffs.needed : [],
      decided: rideOffs.inForce.flatMap((d) => {
        const tie = rideOffs.ties.find(
          (t) => rideOffKey(t.className, t.numbers) === rideOffKey(d.className, d.numbers),
        );
        return tie ? [{ ...d, place: tie.place, total: tie.total }] : [];
      }),
    },
  };
}

/** The event's logos as data URIs, for the PDF and the big screen. */
export function logoUris(store: EventStore): { event?: string; club?: string; sponsors: string[] } {
  const uri = (id: string, mime: string) => {
    const data = store.logoData(id);
    return data ? `data:${mime};base64,${Buffer.from(data).toString('base64')}` : undefined;
  };
  const all = store.logos();
  const event = all.find((l) => l.role === 'event');
  const eventUri = event && uri(event.id, event.mime);
  const club = all.find((l) => l.role === 'club');
  const clubUri = club && uri(club.id, club.mime);
  return {
    ...(eventUri && { event: eventUri }),
    ...(clubUri && { club: clubUri }),
    sponsors: all.flatMap((l) => {
      const u = l.role === 'sponsor' ? uri(l.id, l.mime) : undefined;
      return u ? [u] : [];
    }),
  };
}

/**
 * For the big screen, which is public: built from the same payload as the PDF, with the
 * publish rules always applied (junior surnames as an initial; NC scores already left out).
 */
export function liveScores(store: EventStore): LiveScores {
  const { results, gaps } = report(store, true);
  const missing = gaps.filter((g) => g.kind === 'missing_card');
  return {
    language: resultsWords(store.setup).lang,
    results,
    missingCards: new Set(missing.map((g) => `${g.number}/${g.day}/${g.lap}`)).size,
    message: store.liveMessage(),
    logos: logoUris(store),
  };
}

/** Freeze the results as the next revision. Every expected card must be in. */
export function markFinal(store: EventStore): void {
  const revision = store.nextRevision();
  const { results, gaps } = computeResults(inputOf(store), {
    generator: { name: 'tScore', version: app.getVersion() },
    generatedAt: new Date().toISOString(),
    status: 'final',
    revision,
  });
  if (gaps.length > 0) {
    throw new StoreError(
      'APP_RESULTS_INCOMPLETE',
      'Results can be marked final once every expected card is in and every score decided.',
      { key: 'errors.APP_RESULTS_INCOMPLETE' },
    );
  }
  if (results.classes.every((c) => c.entries.length === 0)) {
    throw new StoreError('APP_RESULTS_INCOMPLETE', 'There are no results to mark final yet.', {
      key: 'errors.APP_RESULTS_INCOMPLETE_2',
    });
  }
  const needed = rideOffState(store).needed;
  if (needed.length > 0) {
    throw new StoreError(
      'APP_RIDE_OFF_NEEDED',
      'A podium place is still level after every count-back. Record the ride-off, or leave the place shared.',
      { key: 'errors.APP_RIDE_OFF_NEEDED', values: { count: needed.length } },
    );
  }
  store.markFinal(revision, results);
}

/**
 * Record a ride-off, or leave the place shared (#437). Only for riders level on a podium place
 * after every count-back, or to change a decision already in force for them.
 */
export function recordRideOff(
  store: EventStore,
  change: {
    className: string;
    numbers: readonly number[];
    order: readonly number[] | null;
    reason: string;
  },
): void {
  const { ties, inForce } = rideOffState(store);
  const wanted = rideOffKey(change.className, change.numbers);
  const fits = [...ties, ...inForce].some((t) => rideOffKey(t.className, t.numbers) === wanted);
  if (!fits) {
    throw new StoreError(
      'APP_RIDE_OFF_NOT_TIED',
      "Those riders aren't level on a podium place any more.",
      { key: 'errors.APP_RIDE_OFF_NOT_TIED' },
    );
  }
  store.recordRideOff(change);
}

/**
 * A results file imported as a past event keeps its places as published: a podium place that file
 * left shared is recorded as left shared, with that as the reason, so the event can be marked
 * final as it was run (#437).
 */
export function keepImportedTies(store: EventStore): number {
  const { needed } = rideOffState(store);
  for (const tie of needed) {
    store.recordRideOff({
      className: tie.className,
      numbers: tie.numbers,
      order: null,
      reason: t('results.rideOffImported'),
    });
  }
  return needed.length;
}

const dateWords = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(Date.parse(`${iso}T00:00:00Z`))
    .replace(/,/g, '');

/** The event's dates in words, for printed output: "Sat 6 Feb 2027 – Sun 7 Feb 2027". */
export function eventDates(store: EventStore, locale: string): string {
  return store.setup.days.flatMap((d) => (d.date ? [dateWords(d.date, locale)] : [])).join(' – ');
}

export async function pdfOf(html: string): Promise<Buffer> {
  return onPage(html, { width: 800, height: 600 }, (win) =>
    win.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    }),
  );
}

/** A class picture's width (#547), and the most it can be tall before it's cut to its content. */
const PICTURE = { width: 1080, height: 3000 } as const;

/** Painting counts as finished once it has gone quiet this long; it's given up on after the cap. */
const PAINT_QUIET_MS = 300;
const PAINT_CAP_MS = 10_000;

/**
 * A PNG of a page laid out 1080 px wide, cut to the height of what's on it (#547).
 *
 * The page is drawn off-screen at 1 pixel per CSS pixel and taken from its own paint, not
 * captured from a window: on some laptops (an Intel Arc GPU at 250 % scaling) capturing a hidden
 * window fails every time with "UnknownVizError", whatever its size, and a hidden window is cut
 * down to the screen's height. Off-screen drawing doesn't use the screen at all.
 */
export async function pngOf(html: string): Promise<Buffer> {
  return onPage(
    html,
    PICTURE,
    async (win) => {
      // A page that runs past the picture is cut, never drawn with a scrollbar.
      await win.webContents.insertCSS('html, body { overflow: hidden !important; }');
      const shot = await settledPaint(win);
      // Drawn at 1 pixel per CSS pixel, so already 1080 wide; resized only if it ever isn't.
      const image =
        shot.getSize().width === PICTURE.width
          ? shot
          : shot.resize({ width: PICTURE.width, quality: 'best' });
      const { width, height } = image.getSize();
      const keep = contentHeight(image.toBitmap(), width, height);
      return image.crop({ x: 0, y: 0, width, height: keep }).toPNG();
    },
    { offscreen: { deviceScaleFactor: 1 } },
  );
}

/** The off-screen page's last full frame, once painting has gone quiet. */
function settledPaint(win: BrowserWindow): Promise<Electron.NativeImage> {
  return new Promise((resolve, reject) => {
    let last: Electron.NativeImage | null = null;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      clearTimeout(quiet);
      clearTimeout(cap);
      win.webContents.off('paint', onPaint);
      if (last) resolve(last);
      else reject(new Error(`the picture wasn't drawn within ${PAINT_CAP_MS} ms`));
    };
    const onPaint = (
      _e: Electron.Event,
      _dirty: Electron.Rectangle,
      image: Electron.NativeImage,
    ) => {
      if (image.isEmpty()) return;
      last = image;
      clearTimeout(quiet);
      quiet = setTimeout(finish, PAINT_QUIET_MS);
    };
    const cap = setTimeout(finish, PAINT_CAP_MS);
    win.webContents.on('paint', onPaint);
    win.webContents.invalidate();
  });
}

/**
 * Lay a page out in a hidden window with no scripts, no preload and no network, then hand the
 * window to `use`. The page goes through a file of its own, as a page of card photos is too big
 * for a data URL. `extra` adds to the window's web preferences (off-screen drawing for pictures).
 */
async function onPage<T>(
  html: string,
  size: { readonly width: number; readonly height: number },
  use: (win: BrowserWindow) => Promise<T>,
  extra: Pick<Electron.WebPreferences, 'offscreen'> = {},
): Promise<T> {
  const folder = mkdtempSync(join(app.getPath('temp'), 'tscore-print-'));
  const page = join(folder, 'page.html');
  writeFileSync(page, html, 'utf8');
  const win = new BrowserWindow({
    show: false,
    ...size,
    useContentSize: true,
    enableLargerThanScreen: true,
    webPreferences: { ...extra, javascript: false, sandbox: true, contextIsolation: true },
  });
  // A new window is cut down to the screen's height; setting its size again isn't.
  win.setContentSize(size.width, size.height);
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  try {
    await win.loadFile(page);
    return await use(win);
  } finally {
    win.destroy();
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Everything the saved results are made from, worked out once for a save (#551). */
export function publishedResults(store: EventStore, juniorInitials: boolean) {
  const { results, gaps } = report(store, juniorInitials);
  // Published: in the event's results language (#310), not necessarily the screens'.
  const words = resultsWords(store.setup);
  const machines = new Map(
    store.entries().flatMap((e): [number, string][] => (e.machine ? [[e.number, e.machine]] : [])),
  );
  return { results, gaps, words, machines };
}
type Published = ReturnType<typeof publishedResults>;

/** The results file (Trial Result Protocol, ADR 0013), as results websites read it. */
export const resultsFileText = (p: Published) =>
  `${JSON.stringify(resultsFile(p.results, { machines: p.machines, language: p.words.lang }), null, 2)}\n`;

/** The summary CSV, and every section's score beside it (#163). */
export const resultsCsvText = (p: Published) => ({
  summary: resultsCsv(p.results, p.words.coreT),
  sections: sectionsCsv(p.results),
});

/** The results PDF's page: in full, or one line per rider (#541). */
export function resultsPageHtml(
  store: EventStore,
  p: Published,
  layout: 'full' | 'summary',
  medium: 'print' | 'phone' = 'print',
): string {
  const final = inForce(store);
  const note = final ? revisionNote(store, final.revision) : undefined;
  const thanks = thanksFromSetup(store.setup);
  const { words } = p;
  return resultsHtml(p.results, {
    gaps: p.gaps,
    dates: eventDates(store, words.locale),
    footer: `${words.t('dialog.produced', {
      version: app.getVersion(),
      when: new Date().toLocaleString(words.locale, { dateStyle: 'medium', timeStyle: 'short' }),
    })}${final ? words.t('dialog.markedFinal', { when: timeWords(final.markedAt, words.locale) }) : ''}`,
    ...(note && { revisionNote: note }),
    logos: logoUris(store),
    ...(thanks && { thanks }),
    machines: p.machines,
    t: words.coreT,
    lang: words.lang,
    layout,
    medium,
  });
}

/** One picture of one class's results (#547), in the event's results language. */
export function resultsPictureHtml(
  store: EventStore,
  p: Published,
  cls: ResultsTypes.ClassResults,
  part: number,
): string {
  const { words } = p;
  return classPictureHtml(p.results, cls, part, {
    gaps: p.gaps,
    dates: eventDates(store, words.locale),
    machines: p.machines,
    t: words.coreT,
    lang: words.lang,
  });
}

/** The final revision in force, if results are final, for naming what's saved. */
export function finalRevision(store: EventStore): number | undefined {
  return inForce(store)?.revision;
}

/** Note a file just saved elsewhere (e.g. card labels), so "Open" opens it. */
export function rememberExport(path: string): void {
  lastExport = path;
}

/** Open the file just saved, in its usual program (e.g. the PDF viewer). */
export async function openLastExport(): Promise<void> {
  if (lastExport) {
    const problem = await shell.openPath(lastExport);
    if (problem)
      throw new StoreError('APP_OPEN_FAILED', `Couldn't open the file: ${problem}`, {
        key: 'errors.APP_OPEN_FAILED',
        values: { problem },
      });
  }
}
