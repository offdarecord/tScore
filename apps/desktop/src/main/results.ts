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
  sectionsCsvPath,
  type Results,
  type ResultsGap,
  type RevisionNote,
  thanksFromSetup,
  withClassNotes,
  type ClassNote,
  type EventInput,
} from '@tscore/core';
import { StoreError, type EventStore } from '@tscore/store';
import { app, BrowserWindow, dialog, shell } from 'electron';
import type { LiveScores, ResultsExportKind, ResultsView } from '../shared/ipc';
import { resultsWords, t } from './i18n';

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

/** The save dialog's wording and file type for each kind of results file. */
const SAVE_AS: Record<
  ResultsExportKind,
  { title: string; type: string; extension: string; name?: string }
> = {
  pdf: { title: 'dialog.resultsPdf', type: 'dialog.pdf', extension: 'pdf' },
  'pdf-summary': {
    title: 'dialog.resultsSummaryPdf',
    type: 'dialog.pdf',
    extension: 'pdf',
    name: 'summary results',
  },
  csv: { title: 'dialog.resultsCsv', type: 'dialog.csv', extension: 'csv' },
  'results-file': {
    title: 'dialog.resultsFileSave',
    type: 'dialog.resultsFileType',
    extension: 'json',
  },
};

/**
 * A safe file name: "DEMO1 results 2027-02-06.pdf", "DEMO1 summary results …", or
 * "DEMO1 results FINAL rev 2 …".
 */
function fileName(store: EventStore, extension: string, name = 'results'): string {
  const date = store.setup.days[0]?.date ?? '';
  const final = inForce(store);
  const status = final ? ` FINAL${final.revision > 1 ? ` rev ${final.revision}` : ''}` : '';
  const base = `${store.setup.event.code} ${name}${status}${date ? ` ${date}` : ''}`;
  return `${base.replace(/[<>:"/\\|?*]/g, '')}.${extension}`;
}

export async function pdfOf(html: string): Promise<Buffer> {
  // A hidden window with no scripts, no preload and no network: it only lays out the page. The
  // page goes through a file of its own, as a page of card photos is too big for a data URL.
  const folder = mkdtempSync(join(app.getPath('temp'), 'tscore-print-'));
  const page = join(folder, 'page.html');
  writeFileSync(page, html, 'utf8');
  const win = new BrowserWindow({
    show: false,
    webPreferences: { javascript: false, sandbox: true, contextIsolation: true },
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  try {
    await win.loadFile(page);
    return await win.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      preferCSSPageSize: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 },
    });
  } finally {
    win.destroy();
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Ask where to save, then write the file. `null` if the desk cancels. */
export async function exportResults(
  store: EventStore,
  kind: ResultsExportKind,
  juniorInitials: boolean,
  win: BrowserWindow | null,
): Promise<string | null> {
  if (!Object.hasOwn(SAVE_AS, kind)) {
    throw new StoreError('APP_BAD_REQUEST', 'Choose PDF, CSV or a results file.', {
      key: 'errors.APP_BAD_REQUEST_29',
    });
  }
  const as = SAVE_AS[kind];
  const options: Electron.SaveDialogOptions = {
    title: t(as.title),
    defaultPath: join(store.folder, 'exports', fileName(store, as.extension, as.name)),
    filters: [{ name: t(as.type), extensions: [as.extension] }],
  };
  const picked = win
    ? await dialog.showSaveDialog(win, options)
    : await dialog.showSaveDialog(options);
  if (picked.canceled || !picked.filePath) return null;

  const { results, gaps } = report(store, juniorInitials === true);
  // Published: in the event's results language (#310), not necessarily the screens'.
  const words = resultsWords(store.setup);
  const machines = new Map(
    store.entries().flatMap((e): [number, string][] => (e.machine ? [[e.number, e.machine]] : [])),
  );
  if (kind === 'results-file') {
    // The open format results websites read (Entry Place's Results page takes it as it is).
    const file = resultsFile(results, { machines, language: words.lang });
    writeFileSync(picked.filePath, `${JSON.stringify(file, null, 2)}\n`, 'utf8');
  } else if (kind === 'csv') {
    // The summary where the desk chose, and every section's score beside it (#163).
    writeFileSync(picked.filePath, resultsCsv(results, words.coreT), 'utf8');
    writeFileSync(sectionsCsvPath(picked.filePath), sectionsCsv(results), 'utf8');
  } else {
    const final = inForce(store);
    const note = final ? revisionNote(store, final.revision) : undefined;
    const thanks = thanksFromSetup(store.setup);
    const html = resultsHtml(results, {
      gaps,
      dates: eventDates(store, words.locale),
      footer: `${words.t('dialog.produced', {
        version: app.getVersion(),
        when: new Date().toLocaleString(words.locale, { dateStyle: 'medium', timeStyle: 'short' }),
      })}${final ? words.t('dialog.markedFinal', { when: timeWords(final.markedAt, words.locale) }) : ''}`,
      ...(note && { revisionNote: note }),
      logos: logoUris(store),
      ...(thanks && { thanks }),
      machines,
      t: words.coreT,
      lang: words.lang,
      layout: kind === 'pdf-summary' ? 'summary' : 'full',
    });
    writeFileSync(picked.filePath, await pdfOf(html));
  }
  lastExport = picked.filePath;
  return picked.filePath;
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
