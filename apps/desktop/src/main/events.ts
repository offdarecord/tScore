/**
 * Events in the main process: the one EventLibrary, and the IPC handlers the event screens use.
 * The renderer never touches files; it asks for these and shows the outcome.
 */
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import {
  acceptedCardTypes,
  sameCardTypes,
  startingCardTypes,
  type StartingCardTypes,
  lapsOfCard,
  lapsOnCard,
  canonicalCardType,
  cardProfile,
  cardScoreValues,
  classesFromSetup,
  defaultCardType,
  lookAlikeSets,
  validateEventSetup,
  CLUB_MAX,
  MACHINE_MAX,
  NAME_MAX,
  ImportError,
  CardShareError,
  planImport,
  readEntryList,
  ENTRY_PLACE_SOURCE,
  withNewClasses,
  scoringFromSetup,
  missedSectionScore,
  type EntryInput,
  type EntryList,
  type EventSetup,
  type ImportChoices,
  type ScanStats,
  type SeriesRules,
  publicErrorCode,
  checkTestTrial,
  isTestTrialEvent,
  isTestTrialKey,
  type TestTrialCheck,
  importResultsFile,
  publishedDifferences,
  ResultsFileError,
} from '@tscore/core';
import {
  EventLibrary,
  LOGO_MAX_BYTES,
  MOVE_EXTENSION,
  readEntryFile,
  SERIES_DIR,
  SetupError,
  StoreError,
  REMOVE_REASONS,
  UNREAD_REASON,
  MISSED_REASON,
  PROBABLE_REASON,
  EDGE_NOTCH_REASON,
  LAP2_ON_LAP1_REASON,
  UnreadCards,
  unreadReadingOf,
  type EventStore,
  type ReviewCard,
  type BroughtCardTypes,
} from '@tscore/store';
import { app, shell, type BrowserWindow } from 'electron';
import log from 'electron-log/main';
import { cardProfileShelf } from './card-profiles';
import { chooseFile, chooseSave } from './dialogs';
import { safeName } from './file-name';
import { t } from './i18n';
import type {
  AppError,
  AutoSavingSetting,
  RiderSheetsPlan,
  CardDesk,
  DeskCardType,
  CardKey,
  RemoveCard,
  UndoReview,
  DecideScores,
  ReviewItem,
  ReviewedItem,
  SaveScan,
  ScanRider,
  DeskRider,
  EntryListFile,
  BackupFolder,
  BackupStatus,
  PreEventCheck,
  ClassNoteUpdate,
  CourseView,
  ExportKind,
  SaveResultsDone,
  SaveResultsPlan,
  ClassChangeDayInfo,
  LapChangeInfo,
  LabelOffset,
  NewRider,
  LabelRequest,
  LabelsView,
  LiveScores,
  LogoView,
  MovedEventsInfo,
  MoveOffer,
  NewPenalty,
  ImportedResultsInfo,
  OpenEvent,
  Outcome,
  PenaltyReason,
  RecentEventInfo,
  ResultsView,
  RideOffChange,
  SeriesView,
  SeriesSummary,
  SeriesChange,
  RiderChange,
  RiderInfo,
  SaveCard,
  ShortenChoice,
} from '../shared/ipc';
import { appError } from './app-error';
import {
  backUp,
  backupStatus,
  beforeClose,
  lastSavedFile,
  noteSavedAsFile,
  setBackupPhotos,
  setSecondPlace,
} from './backups';
import { preEventCheck } from './check';
import { entryPlaceEntrants, isEntryPlaceId } from './entry-place';
import { testTrialPassed } from './welcome';
import { folderSyncedBy, movedNotNow, places, rememberNotNow } from './places';
import { courseView } from './course';
import { cardPictureLine } from './desk-light';
import { keepPhotoView, photoViewFor, photoViewOf } from './photo-view';
import { labelsView, saveLabels, saveLabelTestPage, setLabelOffset } from './labels';
import {
  exportSeries,
  newSeries,
  removeSeries,
  seriesSummaries,
  seriesView,
  updateSeries,
} from './series';
import {
  keepImportedTies,
  liveScores,
  markFinal,
  openLastExport,
  recordRideOff,
  resultsView,
} from './results';
import { riderSheetsPlan, saveRiderSheets, sheetsRequestOf } from './rider-sheets';
import {
  chooseResultsFolder,
  openResultsFolder,
  saveRequestOf,
  saveResults,
  saveResultsPlan,
} from './save-results';

/** The largest results file read (#146): far more than any real event's. */
const RESULTS_FILE_MAX_BYTES = 20_000_000;

const PENALTY_REASONS: readonly PenaltyReason[] = [
  'time',
  'dissent',
  'outside_assistance',
  'course_cutting',
  'other',
];

const isWhole = (n: unknown, min = 1): n is number => Number.isInteger(n) && (n as number) >= min;

/** How a scanned card's rider was found (#313), as the desk sent it; anything else: not said. */
function scanRiderOf(v: unknown): ScanRider | undefined {
  if (typeof v !== 'object' || v === null) return undefined;
  const r = v as Record<string, unknown>;
  if (r['by'] === 'qr' || r['by'] === 'typed') return { by: r['by'] };
  if (r['by'] !== 'printed-number') return undefined;
  return {
    by: 'printed-number',
    ...(isWhole(r['suggested']) && { suggested: r['suggested'] }),
    ...(typeof r['accepted'] === 'boolean' && { accepted: r['accepted'] }),
  };
}

/**
 * The card types an event accepts (#150), the default first, as this laptop knows them. A type
 * set up on another laptop and not imported here is listed with onLaptop false.
 */
function deskCardTypes(setup: EventSetup): DeskCardType[] {
  const values = scoringFromSetup(setup).scoreValues;
  const known = cardProfileShelf().profiles();
  const preferred = defaultCardType(setup.event);
  const ids = acceptedCardTypes(setup.event);
  const ordered = [preferred, ...ids.filter((id) => id !== preferred)];
  return ordered.map((id) => {
    const p = cardProfile(id, known);
    return {
      id,
      name: p?.name ?? id,
      rows: p?.rows ?? null,
      scoreValues: cardScoreValues(p, values),
      onLaptop: !!p,
    };
  });
}

/** A setup's card types checked against this laptop's: every accepted type must fit each class. */
function checkCardTypes(setup: EventSetup): void {
  const r = validateEventSetup(setup, cardProfileShelf().profiles());
  if (!r.ok) throw new SetupError(r.issues);
}

/** A gate trial's rule for the desk (ADR 0018); nothing for a normal trial. */
function gateRule(setup: EventSetup): { sectionRule?: 'sum_of_gates' } {
  return scoringFromSetup(setup).sectionRule === 'sum_of_gates'
    ? { sectionRule: 'sum_of_gates' }
    : {};
}

function cardDesk(store: EventStore): CardDesk {
  const classes = new Map(classesFromSetup(store.setup).map((c) => [c.name, c]));
  const riders: DeskRider[] = store.entries().map((e) => {
    const cls = classes.get(e.classes[0] ?? '');
    const rides: Record<number, { sections: number; laps: number }> = {};
    for (const d of cls?.days ?? []) rides[d.day] = { sections: d.sections, laps: d.laps };
    return { ...rider(e), rides };
  });
  const cardTypes = deskCardTypes(store.setup);
  return {
    riders,
    cards: store.cardLog().map(({ cardProfile: type, ...c }) => ({
      ...c,
      ...(type !== undefined && { cardType: canonicalCardType(type) }),
    })),
    penalties: store.penaltyList().map((p) => ({
      id: p.id,
      number: p.number,
      points: p.points,
      reason: p.reason,
      createdAt: p.createdAt,
      ...(p.note !== undefined && { note: p.note }),
      ...(p.day !== undefined && { day: p.day }),
      ...(p.lap !== undefined && { lap: p.lap }),
    })),
    scoreValues: scoringFromSetup(store.setup).scoreValues,
    ...gateRule(store.setup),
    cardRows: cardTypes[0]?.rows ?? 16,
    cardTypes,
    days: store.setup.days.map((d) => ({ day: d.day, ...(d.date ? { date: d.date } : {}) })),
    autoSaving: store.autoSaving(),
    removed: store.removedCards(),
    lapsOnCard: lapsOnCard(store.setup.event),
    ...(store.setup.event.lap2_start !== undefined && { lap2Start: store.setup.event.lap2_start }),
  };
}

/**
 * The laps a scanned card holds (#513) and the card's rows each lap's sections are on, checked
 * against the event: consecutive laps from `lap`, all on one card, each with one row per section
 * the class rides. One lap on the card's first rows when the scan doesn't say.
 */
function lapsOfScan(store: EventStore, scan: SaveScan): { lap: number; rows: number[] }[] | null {
  const lapRows: unknown = scan.lapRows;
  if (lapRows === undefined) return [{ lap: scan.lap, rows: [] }];
  const entry = store.entries().find((e) => e.number === scan.number);
  const ride = classesFromSetup(store.setup)
    .find((c) => c.name === entry?.classes[0])
    ?.days.find((d) => d.day === scan.day);
  if (!ride || !Array.isArray(lapRows) || lapRows.length < 1) return null;
  const onCard = lapsOfCard(scan.lap, ride.laps, lapsOnCard(store.setup.event));
  if (onCard[0] !== scan.lap || lapRows.length > onCard.length) return null;
  const out: { lap: number; rows: number[] }[] = [];
  for (const [k, rows] of (lapRows as unknown[]).entries()) {
    if (
      !Array.isArray(rows) ||
      rows.length !== ride.sections ||
      !rows.every((r) => isWhole(r, 0) && r < 60)
    ) {
      return null;
    }
    out.push({ lap: scan.lap + k, rows: rows as number[] });
  }
  return out;
}

let library: EventLibrary | null = null;

/** The entry list the desk last picked, waiting for "Import". Only its scoring columns. */
/** The entry list being imported: for the open event, or (`null`) for a new one (#379). */
let pending: { eventId: string | null; list: EntryList } | null = null;

const COMPETITION_STATUSES = ['competitive', 'no_award', 'non_competitive'] as const;
const STATUSES = ['riding', 'dnf', 'dns'] as const;

function rider(e: EntryInput, printed?: ReadonlySet<number>): RiderInfo {
  return {
    number: e.number,
    riders: e.riders.map((p) => ({ givenName: p.givenName, familyName: p.familyName })),
    ...(e.club ? { club: e.club } : {}),
    ...(e.machine ? { machine: e.machine } : {}),
    ...(printed?.has(e.number) && { labelsPrinted: true }),
    competitionStatus: e.competitionStatus,
    status: e.status,
    ...(e.dnfDays && { dnfDays: e.dnfDays }),
    classes: e.classes,
  };
}

/** Every rider, as the Riders screen shows them. */
function ridersOf(store: EventStore): RiderInfo[] {
  const printed = new Set(store.printedLabels().map((l) => l.number));
  return store.entries().map((e) => rider(e, printed));
}

const isText = (v: unknown): v is string | null => v === null || typeof v === 'string';

/** Series rules from the window: whole points that don't go up, a sane best-of, a known tie rule. */
function checkRules(rules: SeriesRules): void {
  const ok =
    Array.isArray(rules.points) &&
    rules.points.length > 0 &&
    rules.points.length <= 100 &&
    rules.points.every((p, i) => isWhole(p, 0) && p <= (rules.points[i - 1] ?? Infinity)) &&
    (rules.bestOf === undefined || isWhole(rules.bestOf, 1)) &&
    (rules.ties === 'share' || rules.ties === 'split');
  if (!ok)
    throw new StoreError('APP_BAD_REQUEST', 'The series rules are not valid.', {
      key: 'errors.APP_BAD_REQUEST_3',
    });
}

const reviewItems = (store: EventStore): ReviewItem[] => cardItems(store, store.reviewCards());

/** Cards settled in the Review queue, to look over again (#634). */
function reviewedItems(store: EventStore): ReviewedItem[] {
  const cards = store.reviewedCards();
  return cardItems(store, cards).map((item, i) => ({
    ...item,
    decidedAt: cards[i]?.decidedAt ?? item.receivedAt,
  }));
}

/** Cards as the Review queue shows them: whose, the photo, and each section's score. */
function cardItems(store: EventStore, cards: readonly ReviewCard[]): ReviewItem[] {
  const riders = new Map(ridersOf(store).map((r) => [r.number, r]));
  const current = new Map(store.cardLog().map((c) => [`${c.number}/${c.day}/${c.lap}`, c.scores]));
  const types = deskCardTypes(store.setup);
  const values = scoringFromSetup(store.setup).scoreValues;
  return cards.map((c) => {
    const r = riders.get(c.number);
    // The card type it was read as; the event's default for a card saved before #150.
    const id = c.cardProfile && canonicalCardType(c.cardProfile);
    const type = types.find((x) => x.id === id) ?? (id ? null : types[0]);
    return {
      number: c.number,
      day: c.day,
      lap: c.lap,
      name: r ? r.riders.map((p) => `${p.givenName} ${p.familyName}`).join(' & ') : '',
      className: r?.classes[0] ?? '',
      imagePath: c.imagePath,
      receivedAt: c.receivedAt,
      scores: current.get(`${c.number}/${c.day}/${c.lap}`) ?? [],
      sections: c.sections,
      cardType: type ? { id: type.id, name: type.name } : id ? { id, name: id } : null,
      scoreValues: type?.scoreValues ?? values,
      ...gateRule(store.setup),
      unread: c.sections.every((s) => s.reason === UNREAD_REASON),
      view: photoViewFor(store.folder, c.imagePath),
      ...(c.rider && { rider: c.rider }),
    };
  });
}

function isLogoRole(role: unknown): role is 'event' | 'club' | 'sponsor' {
  return role === 'event' || role === 'club' || role === 'sponsor';
}

/** A penalty for the log: numbers and its reason's id, never the note, which can name a rider. */
const penaltyLine = (p: Pick<NewPenalty, 'number' | 'points' | 'reason' | 'day' | 'lap'>) => ({
  number: p.number,
  points: p.points,
  reason: p.reason,
  ...(p.day !== undefined && { day: p.day }),
  ...(p.lap !== undefined && { lap: p.lap }),
});

/** Add a logo, or put it in `replace`'s place (a sponsor keeps its position). */
function putLogo(
  store: EventStore,
  role: 'event' | 'club' | 'sponsor',
  data: Uint8Array,
  replace?: string,
): LogoView[] {
  const replaced =
    role === 'sponsor' && store.logos().some((l) => l.id === replace && l.role === 'sponsor')
      ? store.replaceLogo(replace as string, data)
      : null;
  const put = replaced ?? store.addLogo(role, data);
  log.info(replaced ? 'logo replaced' : 'logo added', { role, mime: put.mime, bytes: put.bytes });
  // The club's next events on this laptop get it too (#111).
  if (role === 'club') rememberClubLogo(store);
  return logoViews(store);
}

function logoViews(store: EventStore): LogoView[] {
  return store.logos().flatMap((l) => {
    const data = store.logoData(l.id);
    return data
      ? [
          {
            id: l.id,
            role: l.role,
            bytes: l.bytes,
            uri: `data:${l.mime};base64,${Buffer.from(data).toString('base64')}`,
          },
        ]
      : [];
  });
}

function openStore(): EventStore {
  const store = library?.current;
  if (!store)
    throw new StoreError('APP_NO_EVENT', 'No event is open.', { key: 'errors.APP_NO_EVENT' });
  return store;
}

/**
 * Events are saved in Documents\tScore, or the home folder's tScore folder when Documents is
 * synced (#168, see places.ts). Tests point this elsewhere.
 */
export function eventsDir(): string {
  return places().eventsDir;
}

/**
 * Series files live beside the events, in a Series folder: the old one in Documents until the
 * events (and series) are moved, so after "Not now" every series is still found.
 */
function seriesDir(): string {
  const { eventsDir: dir, oldEventsDir: old } = places();
  return old && !existsSync(join(dir, SERIES_DIR)) && existsSync(join(old, SERIES_DIR)) ? old : dir;
}

export function events(): EventLibrary {
  library ??= new EventLibrary({
    settingsDir: app.getPath('userData'),
    eventsDir: eventsDir(),
    oldEventsDir: places().oldEventsDir,
    appVersion: app.getVersion(),
    beforeClose,
    // An event saved as one file carries its own card types (#550).
    cardShelf: cardProfileShelf(),
  });
  return library;
}

/** Events still in a synced Documents folder, ready to move; null if there are none. */
export function moveOffer(): MoveOffer | null {
  const { oldEventsDir: from, eventsDir: to, documentsSyncedBy } = places();
  if (!from || !documentsSyncedBy) return null;
  const waiting = events().eventsToMove();
  if (waiting.events === 0 && waiting.series === 0) return null;
  return { from, to, ...waiting, syncedBy: documentsSyncedBy };
}

/** The open event, if any (for the backup timer). */
export function currentStore(): EventStore | null {
  return library?.current ?? null;
}

/** Updates wait while an event is open (ADR 0011). */
export function isEventOpen(): boolean {
  return library?.current !== null && library?.current !== undefined;
}

export function closeEvents(): void {
  library?.close();
}

/**
 * The name suggested for an event saved as one file (#169): "<date> <code> <event name>.tscore",
 * recognisable in an email. Characters a file name can't hold are left out.
 */
export function oneFileName(date: string | undefined, code: string, name: string): string {
  const words = [date ?? '', code, name !== code ? name : ''].join(' ');
  return `${safeName(words, 'event')}.${MOVE_EXTENSION}`;
}

/**
 * A short README.txt in the event folder (#169), so someone looking there finds out how to share
 * or move the event properly instead of copying its working files. Written when missing.
 */
function writeReadme(store: EventStore): void {
  const file = join(store.folder, 'README.txt');
  if (existsSync(file)) return;
  try {
    const text = t('backup.readme', { event: store.setup.event.name });
    writeFileSync(file, process.platform === 'win32' ? text.replace(/\n/g, '\r\n') : text);
  } catch (err) {
    log.warn('could not write the event folder README', err);
  }
}

function describe(store: EventStore): OpenEvent {
  writeReadme(store);
  const ridersByClass: Record<string, number> = {};
  const entries = store.entries();
  for (const e of entries)
    for (const c of e.classes) ridersByClass[c] = (ridersByClass[c] ?? 0) + 1;
  return {
    folder: store.folder,
    setup: store.setup,
    ridersByClass,
    riders: entries.length,
    cards: store.cards().length,
    ...syncedField(store.folder),
  };
}

/** An event in a synced folder is warned about (#168), but still opens. */
function syncedField(folder: string): Pick<OpenEvent, 'syncedBy'> {
  const service = folderSyncedBy(folder);
  return service ? { syncedBy: service } : {};
}

/** A file's size in bytes, or null if it can't be read. */
function fileSize(path: string): number | null {
  try {
    return statSync(path).size;
  } catch {
    // Moved or locked since it was chosen: the size is only for the log.
    return null;
  }
}

/**
 * What a JSON file the desk chose holds, or undefined if it's too big, can't be read or isn't
 * JSON. Which of those goes in the log as `message` (#604), never the file's name or contents.
 */
function readJsonFile(path: string, maxBytes: number, message: string): unknown {
  const bytes = fileSize(path);
  const notRead = (cause: string, code?: string) => {
    log.warn(message, { bytes, cause, ...(code && { code }) });
    return undefined;
  };
  if (bytes !== null && bytes > maxBytes) return notRead('too big');
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (err) {
    return notRead("can't be read", (err as NodeJS.ErrnoException).code);
  }
  try {
    return JSON.parse(text);
  } catch {
    // The parser's own message quotes the file, so it isn't logged.
    return notRead('not JSON');
  }
}

/** Errors the desk can act on come back as an Outcome; anything else is logged and summarised. */
/** A "Same rider?" answer from the renderer (#126), checked field by field; null if malformed. */
function riderAnswer(raw: unknown): { rider: NonNullable<SeriesChange['rider']> } | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { class: cls, riders, same } = raw as Record<string, unknown>;
  if (typeof cls !== 'string' || !(typeof same === 'boolean' || same === null)) return null;
  if (!Array.isArray(riders) || riders.length !== 2) return null;
  const [a, b] = riders as unknown[];
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b || a === b) return null;
  return { rider: { class: cls, riders: [a, b], same } };
}

export function attempt<T>(what: string, fn: () => T): Outcome<T> {
  try {
    return { ok: true, value: fn() };
  } catch (err) {
    return failed(what, err);
  }
}

export async function attemptAsync<T>(what: string, fn: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await fn() };
  } catch (err) {
    return failed(what, err);
  }
}

/** Remember the event's club logo for the club's next events, whichever was filled in first. */
function rememberClubLogo(store: EventStore): void {
  const club = store.setup.event.club;
  const logo = store.logos().find((l) => l.role === 'club');
  const data = logo && store.logoData(logo.id);
  if (club && data) events().rememberClubLogo(club, data);
}

const cardTypesOf = (event: EventSetup['event']) => ({
  cardTypes: acceptedCardTypes(event),
  defaultCardType: defaultCardType(event),
});

/**
 * Remember the card types the desk chose for the club's next events (#347), or forget them once
 * they are what tScore would tick by itself. Never stops the event being saved.
 */
function rememberClubCardTypes(store: EventStore): void {
  const { club } = store.setup.event;
  if (!club) return;
  try {
    const shelf = cardProfileShelf().list();
    const chosen = cardTypesOf(store.setup.event);
    const alike = lookAlikeSets(
      shelf.map((k) => k.profile).filter((p) => chosen.cardTypes.includes(p.id)),
    );
    const own = !sameCardTypes(chosen, startingCardTypes({ name: club }, shelf));
    events().rememberClubCardTypes(
      club,
      own ? { ...chosen, known: shelf.map((k) => k.profile.id) } : null,
    );
    log.info('club card types', {
      eventId: store.eventId,
      cardTypes: chosen.cardTypes.join(','),
      remembered: own,
      // Types the camera could take for each other (#658): their cards never save by themselves.
      ...(alike.length > 0 && {
        lookAlikes: alike.map((s) => s.map((p) => p.id).join('+')).join(),
      }),
    });
  } catch (err) {
    log.warn('club card types: could not be remembered', err);
  }
}

function failed(what: string, err: unknown): { ok: false; error: AppError } {
  let error: AppError;
  if (err instanceof SetupError) {
    error = { code: publicErrorCode(err.code), message: err.message, issues: err.issues };
  } else if (
    err instanceof StoreError ||
    err instanceof ImportError ||
    err instanceof ResultsFileError ||
    err instanceof CardShareError
  ) {
    // The English is the fallback, so a message missing from the laptop's language still reads.
    const { words } = err;
    const message = words
      ? t(words.key, { ...words.values, defaultValue: err.message })
      : err.message;
    error = { code: publicErrorCode(err.code), message, ...(words && { words }) };
  } else {
    error = appError('APP_UNEXPECTED', { what });
  }
  log.warn(`${what} failed`, { code: error.code }, err);
  return { ok: false, error };
}

/** Take back a card the scan desk or Manual entry has just saved, and log it. */
function undoSaved(c: CardKey, from: 'scan' | 'manual'): CardDesk {
  const store = openStore();
  if (!isWhole(c?.number) || !isWhole(c.day) || !isWhole(c.lap)) {
    throw new StoreError('APP_BAD_REQUEST', 'Choose a card to undo.', {
      key: 'errors.APP_BAD_REQUEST_UNDO',
    });
  }
  const { number, day, lap } = c;
  if (from === 'scan') store.undoScan(number, day, lap);
  else store.undoTyped(number, day, lap);
  log.info(from === 'scan' ? 'card undone at the scan desk' : 'card undone on Manual entry', {
    eventId: store.eventId,
    number,
    day,
    lap,
  });
  return cardDesk(store);
}

export const eventHandlers = {
  recent(): RecentEventInfo[] {
    return events().recent();
  },

  /** A new event from the entry list chosen for it (#379): its classes and riders together. */
  createFromList(setup: EventSetup, choices: ImportChoices): Outcome<OpenEvent> {
    return attempt('creating the event from the entry list', () => {
      if (!pending || pending.eventId !== null) {
        throw new StoreError('APP_NO_ENTRY_LIST', 'Choose the entry list again.', {
          key: 'errors.APP_NO_ENTRY_LIST',
        });
      }
      // The classes come from the list, worked out again here, not taken from the window.
      const base: EventSetup = { ...setup, classes: [] };
      const plan = planImport(pending.list, base, [], choices ?? {});
      if (!plan.ready) {
        throw new StoreError(
          'APP_IMPORT_NOT_READY',
          'Someone is entered in more than one class: choose which they ride.',
          { key: 'errors.APP_IMPORT_NOT_READY' },
        );
      }
      const full = withNewClasses(base, plan.newClasses);
      checkCardTypes(full);
      const store = events().createFromEntryList(
        full,
        plan.entries,
        plan.newAliases,
        pending.list.source,
      );
      log.info('event created from an entry list', {
        eventId: store.eventId,
        folder: store.folder,
        source: pending.list.presetId,
        riders: plan.entries.length,
        classes: plan.newClasses.length,
      });
      rememberClubCardTypes(store);
      pending = null;
      return describe(store);
    });
  },

  startingCardTypes(club: unknown, entryPlaceId: unknown): Outcome<StartingCardTypes> {
    return attempt("choosing the club's card types", () => {
      const name = typeof club === 'string' ? club.slice(0, 200) : '';
      return startingCardTypes(
        { name, ...(isEntryPlaceId(entryPlaceId) && { entryPlaceId }) },
        cardProfileShelf().list(),
        events().clubCardTypes(name),
      );
    });
  },

  create(setup: EventSetup): Outcome<OpenEvent> {
    return attempt('creating the event', () => {
      checkCardTypes(setup);
      const store = events().create(setup);
      log.info('event created', { eventId: store.eventId, folder: store.folder });
      rememberClubCardTypes(store);
      return describe(store);
    });
  },

  async openFile(win: BrowserWindow | null): Promise<Outcome<OpenEvent | null>> {
    const file = await chooseFile(win, {
      title: t('dialog.openEvent'),
      defaultPath: eventsDir(),
      properties: ['openFile'],
      filters: [{ name: t('dialog.tscoreEvent'), extensions: ['sqlite', MOVE_EXTENSION] }],
    });
    if (!file) return { ok: true, value: null };
    if (extname(file).toLowerCase() === `.${MOVE_EXTENSION}`) {
      return attempt('opening the event from another laptop', () => {
        let brought: BroughtCardTypes | null = null;
        const store = events().openMoved(file, (cards) => {
          brought = cardProfileShelf().bringIn(cards);
        });
        log.info('event opened from another laptop', {
          eventId: store.eventId,
          folder: store.folder,
        });
        const event = describe(store);
        if (!brought) return event;
        const { imported, kept, failed } = brought as BroughtCardTypes;
        // Card type ids only: a card type's name is the club's, but ids are enough to diagnose.
        log.info('card types brought with the event', {
          eventId: store.eventId,
          imported: imported.map((p) => p.id),
          kept: kept.map((p) => p.id),
          failed,
        });
        return {
          ...event,
          cardTypesBrought: {
            imported: imported.map((p) => p.name),
            kept: kept.map((p) => p.name),
            failed,
          },
        };
      });
    }
    return this.open(dirname(file));
  },

  async saveForMove(
    win: BrowserWindow | null,
  ): Promise<Outcome<{ file: string; bytes: number; files: number } | null>> {
    const store = library?.current;
    const date = store?.setup.days[0]?.date ?? '';
    const file = await chooseSave(win, {
      title: t('dialog.saveForMove'),
      defaultPath: join(
        app.getPath('documents'),
        oneFileName(date, store?.setup.event.code ?? '', store?.setup.event.name ?? ''),
      ),
      filters: [{ name: t('dialog.tscoreEvent'), extensions: [MOVE_EXTENSION] }],
    });
    if (!file) return { ok: true, value: null };
    return attempt('saving a copy for another laptop', () => {
      const saved = events().saveForMove(file);
      noteSavedAsFile(openStore().folder, file);
      log.info('event saved for another laptop', {
        eventId: openStore().eventId,
        bytes: saved.bytes,
        files: saved.files,
        cardTypes: saved.cardTypes,
      });
      return { file, ...saved };
    });
  },

  /** Only folders the library knows (recent list), or from the open dialog. */
  openRecent(folder: string): Outcome<OpenEvent> {
    if (typeof folder !== 'string' || !events().isRecent(folder)) {
      return {
        ok: false,
        error: appError('APP_NOT_RECENT'),
      };
    }
    return this.open(folder);
  },

  open(folder: string): Outcome<OpenEvent> {
    return attempt('opening the event', () => {
      const store = events().open(folder);
      log.info('event opened', { eventId: store.eventId, folder: store.folder });
      const event = describe(store);
      if (event.syncedBy) log.warn('event opened in a synced folder', { syncedBy: event.syncedBy });
      return event;
    });
  },

  preEventCheck(): Outcome<PreEventCheck> {
    return attempt('checking the event', () => preEventCheck(openStore()));
  },

  backupStatus(): Outcome<BackupStatus> {
    return attempt('checking backups', () => backupStatus(openStore()));
  },

  async openBackupFolder(which: BackupFolder): Promise<boolean> {
    const status = library?.current ? backupStatus(library.current) : null;
    if (!status) return false;
    const folder =
      which === 'backups'
        ? join(status.folder, 'backups')
        : which === 'second'
          ? status.secondPlace
          : which === 'documents'
            ? status.documentsCopy
            : undefined;
    if (!folder || !existsSync(folder)) return false;
    const problem = await shell.openPath(folder);
    if (problem) log.warn('backups: could not open the', which, 'folder:', problem);
    return problem === '';
  },

  /** Only the file this event was last saved as: the renderer names no path. */
  showSavedFile(): boolean {
    const file = library?.current ? lastSavedFile(library.current.folder) : null;
    if (!file || !existsSync(file)) return false;
    shell.showItemInFolder(file);
    return true;
  },

  backupNow(): Outcome<BackupStatus> {
    return attempt('making a backup', () => {
      const store = openStore();
      backUp(store, 'manual');
      return backupStatus(store);
    });
  },

  async chooseBackupPlace(win: BrowserWindow | null): Promise<Outcome<BackupStatus | null>> {
    const folder = await chooseFile(win, {
      title: t('dialog.secondPlace'),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (!folder) return { ok: true, value: null };
    return attempt('setting the backup place', () => {
      const store = openStore();
      setSecondPlace(folder);
      log.info('second backup place chosen', { eventId: store.eventId });
      backUp(store, 'manual');
      return backupStatus(store);
    });
  },

  setBackupPhotos(on: boolean): Outcome<BackupStatus> {
    return attempt('changing the backup copies', () => {
      setBackupPhotos(on === true);
      log.info('card photos with the backups in Documents', { on: on === true });
      return backupStatus(openStore());
    });
  },

  clearBackupPlace(): Outcome<BackupStatus> {
    return attempt('clearing the backup place', () => {
      setSecondPlace(null);
      log.info('second backup place cleared');
      return backupStatus(openStore());
    });
  },

  async restoreFromBackup(
    win: BrowserWindow | null,
  ): Promise<Outcome<{ event: OpenEvent; from: string } | null>> {
    const file = await chooseFile(win, {
      title: t('dialog.restore'),
      defaultPath: library?.current ? join(library.current.folder, 'backups') : eventsDir(),
      properties: ['openFile'],
      filters: [{ name: t('dialog.tscoreBackup'), extensions: ['sqlite'] }],
    });
    if (!file) return { ok: true, value: null };
    return attempt('restoring from a backup', () => {
      const store = events().restore(file);
      log.info('event restored from a backup', { eventId: store.eventId, folder: store.folder });
      return { event: describe(store), from: basename(file) };
    });
  },

  /**
   * Import a Trial Result Protocol results file as a new event (#146): a past event, with its
   * results marked final when every card is in. Its notes say what the file held that tScore
   * left out, and its differences where tScore's places differ from the printed ones.
   */
  async importResultsFile(win: BrowserWindow | null): Promise<Outcome<ImportedResultsInfo | null>> {
    const file = await chooseFile(win, {
      title: t('dialog.resultsFile'),
      properties: ['openFile'],
      filters: [{ name: t('dialog.resultsFileType'), extensions: ['json'] }],
    });
    if (!file) return { ok: true, value: null };
    return attempt('importing a results file', () => {
      const data = readJsonFile(file, RESULTS_FILE_MAX_BYTES, 'results file not read');
      if (data === undefined) throw new ResultsFileError('IMPORT_NOT_RESULTS_FILE', []);
      const imported = importResultsFile(data);
      const store = events().createFromResults(imported, `results file ${basename(file)}`);
      let final = true;
      // Places the file left shared stay shared, said so in the event's history (#437).
      const sharedTies = keepImportedTies(store);
      try {
        markFinal(store);
      } catch (err) {
        if (!(err instanceof StoreError && err.code === 'APP_RESULTS_INCOMPLETE')) throw err;
        final = false;
      }
      const differences = publishedDifferences(resultsView(store).results, imported.published);
      log.info('results file imported', {
        eventId: store.eventId,
        riders: imported.entries.length,
        cards: imported.cards.length,
        notes: imported.notes.length,
        differences: differences.length,
        sharedTies,
        final,
      });
      return { event: describe(store), notes: [...imported.notes], differences, final };
    });
  },

  forget(folder: string): void {
    if (typeof folder === 'string') events().forget(folder);
  },

  /** Offered at start-up with no event open, until the desk moves them or says "Not now". */
  moveOffer(): MoveOffer | null {
    if (isEventOpen() || movedNotNow()) return null;
    return moveOffer();
  },

  moveEvents(): Promise<Outcome<MovedEventsInfo>> {
    return attemptAsync('moving the events', async () => {
      const offer = moveOffer();
      log.info('moving events out of a synced folder', {
        syncedBy: offer?.syncedBy,
        events: offer?.events ?? 0,
        series: offer?.series ?? 0,
      });
      // Old folders go to the Recycle Bin (or the Mac's Bin), never deleted outright, and only
      // once their checked copies are in use.
      const r = await events().moveOldEvents((path) => shell.trashItem(path));
      for (const m of r.moved) {
        log.info('event moved', { from: basename(m.from), to: basename(m.to) });
      }
      if (r.leftBehind.length) {
        log.warn('events moved, but some old copies could not be removed', {
          leftBehind: r.leftBehind.map((f) => basename(f)),
        });
      }
      return {
        events: r.moved.length,
        series: r.series,
        to: eventsDir(),
        leftBehind: r.leftBehind,
      };
    });
  },

  moveNotNow(): void {
    rememberNotNow();
    log.info('moving events out of a synced folder: not now');
  },

  current(): OpenEvent | null {
    const store = library?.current;
    return store ? describe(store) : null;
  },

  updateSetup(setup: EventSetup, shorten?: ShortenChoice): Outcome<OpenEvent> {
    return attempt('saving the event setup', () => {
      checkCardTypes(setup);
      const decision =
        shorten && typeof shorten === 'object'
          ? {
              calledEarly: shorten.calledEarly === true,
              ...(typeof shorten.reason === 'string' && { reason: shorten.reason.slice(0, 200) }),
              ...(shorten.movePenalties === true && { movePenalties: true }),
            }
          : undefined;
      const before = events().current?.setup.event;
      const store = events().updateSetup(setup, decision);
      log.info('event setup saved', {
        eventId: store.eventId,
        ...(decision?.movePenalties && { movePenalties: true }),
      });
      rememberClubLogo(store);
      // Only a change of card types is a choice: saving an old event isn't.
      if (before && !sameCardTypes(cardTypesOf(before), cardTypesOf(store.setup.event))) {
        rememberClubCardTypes(store);
      }
      return describe(store);
    });
  },

  setupChanges(setup: EventSetup): Outcome<LapChangeInfo[]> {
    return attempt('checking the event setup', () => openStore().setupChanges(setup));
  },

  close(): void {
    const id = library?.current?.eventId;
    pending = null;
    events().close();
    if (id) log.info('event closed', { eventId: id });
  },

  riders(): RiderInfo[] {
    const store = library?.current;
    return store ? ridersOf(store) : [];
  },

  classChange(number: number, classes: readonly string[]): Outcome<ClassChangeDayInfo[]> {
    return attempt('checking a change of class', () => {
      if (!isWhole(number, 1))
        throw new StoreError('APP_BAD_REQUEST', 'No such rider.', {
          key: 'errors.APP_BAD_REQUEST_4',
        });
      if (!Array.isArray(classes) || !classes.every((c) => typeof c === 'string'))
        throw new StoreError('APP_BAD_REQUEST', 'Choose a class.', {
          key: 'errors.APP_BAD_REQUEST_8',
        });
      return openStore().classChange(number, classes);
    });
  },

  updateRider(number: number, change: RiderChange): Outcome<RiderInfo[]> {
    return attempt('changing a rider', () => {
      const store = openStore();
      if (!Number.isInteger(number))
        throw new StoreError('APP_BAD_REQUEST', 'No such rider.', {
          key: 'errors.APP_BAD_REQUEST_4',
        });
      // Every field is checked before any is saved, then all are saved together (#603).
      const { riders, club, machine, classes, competitionStatus, status, dnfDays } = change;
      const badName = (p: { givenName: string; familyName: string } | undefined) =>
        typeof p?.givenName !== 'string' || typeof p?.familyName !== 'string';
      if (riders !== undefined && (!Array.isArray(riders) || riders.some(badName)))
        throw new StoreError('APP_BAD_REQUEST', 'Give the rider a name.', {
          key: 'errors.APP_BAD_REQUEST_5',
        });
      if (club !== undefined && !isText(club))
        throw new StoreError('APP_BAD_REQUEST', 'Type a club.', {
          key: 'errors.APP_BAD_REQUEST_6',
        });
      if (machine !== undefined && !isText(machine))
        throw new StoreError('APP_BAD_REQUEST', 'Type a machine.', {
          key: 'errors.APP_BAD_REQUEST_7',
        });
      if (
        classes !== undefined &&
        (!Array.isArray(classes) || !classes.every((c) => typeof c === 'string'))
      )
        throw new StoreError('APP_BAD_REQUEST', 'Choose a class.', {
          key: 'errors.APP_BAD_REQUEST_8',
        });
      if (competitionStatus !== undefined && !COMPETITION_STATUSES.includes(competitionStatus))
        throw new StoreError('APP_BAD_REQUEST', 'Choose a competition status.', {
          key: 'errors.APP_BAD_REQUEST_9',
        });
      if (status !== undefined && !STATUSES.includes(status))
        throw new StoreError('APP_BAD_REQUEST', 'Choose a riding status.', {
          key: 'errors.APP_BAD_REQUEST_10',
        });
      if (
        status !== undefined &&
        dnfDays !== undefined &&
        (!Array.isArray(dnfDays) || !dnfDays.every((d) => Number.isInteger(d) && d >= 1))
      )
        throw new StoreError('APP_BAD_REQUEST', "Choose the days they didn't finish.", {
          key: 'errors.APP_BAD_REQUEST_27',
        });
      store.together(() => {
        if (riders !== undefined) store.renameRiders(number, riders);
        if (club !== undefined) store.setClub(number, club);
        if (machine !== undefined) store.setMachine(number, machine);
        if (classes !== undefined)
          store.changeClasses(number, classes, { movePenalties: change.movePenalties === true });
        if (competitionStatus !== undefined) store.setCompetitionStatus(number, competitionStatus);
        if (status !== undefined) store.setStatus(number, status, dnfDays);
      });
      log.info('rider changed', {
        eventId: store.eventId,
        number,
        fields: Object.keys(change),
        ...(change.status === 'dnf' && { dnfDays: store.entry(number).dnfDays }),
      });
      return ridersOf(store);
    });
  },

  addLateEntry(rider: NewRider): Outcome<{ number: number; riders: RiderInfo[] }> {
    return attempt('adding a late entry', () => {
      const store = openStore();
      const tidy = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
      const people = Array.isArray(rider?.riders) ? rider.riders : [];
      const names = people.map((p) => ({
        givenName: tidy(p?.givenName),
        familyName: tidy(p?.familyName),
      }));
      if (
        names.length < 1 ||
        names.length > 2 ||
        names.some(
          (n) =>
            (!n.givenName && !n.familyName) ||
            n.givenName.length > NAME_MAX ||
            n.familyName.length > NAME_MAX,
        )
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'Give the rider a first name or a surname.', {
          key: 'errors.APP_BAD_REQUEST_11',
        });
      }
      const club = tidy(rider.club);
      const machine = tidy(rider.machine);
      if (club.length > CLUB_MAX || machine.length > MACHINE_MAX) {
        throw new StoreError('APP_BAD_REQUEST', 'That club or machine is too long.', {
          key: 'errors.APP_BAD_REQUEST_12',
        });
      }
      const className = tidy(rider.className);
      const cls = store.setup.classes.find((c) => c.name === className);
      if (!cls)
        throw new StoreError('APP_BAD_REQUEST', 'Choose a class from the event setup.', {
          key: 'errors.APP_BAD_REQUEST_13',
        });
      if (!COMPETITION_STATUSES.includes(rider.competitionStatus)) {
        throw new StoreError('APP_BAD_REQUEST', 'Choose a competition status.', {
          key: 'errors.APP_BAD_REQUEST_9',
        });
      }
      const taken = new Set(store.entries().map((e) => e.number));
      // Numbers never move once issued: a late entry gets the next free number (decision 25).
      let number: number;
      if (rider.number === undefined) {
        number =
          taken.size > 0 ? Math.max(...taken) + 1 : (store.setup.event.first_rider_number ?? 1);
      } else {
        number = rider.number;
        if (!isWhole(number) || number < 1 || number > 9999) {
          throw new StoreError(
            'APP_BAD_REQUEST',
            'A rider number is a whole number from 1 to 9999.',
            { key: 'errors.APP_BAD_REQUEST_15' },
          );
        }
        if (taken.has(number)) {
          throw new StoreError('APP_NUMBER_TAKEN', `Rider number ${number} is already taken.`, {
            key: 'errors.APP_NUMBER_TAKEN',
            values: { number },
          });
        }
      }
      store.addEntry({
        number,
        riders: names,
        ...(club && { club }),
        ...(machine && { machine }),
        competitionStatus: rider.competitionStatus,
        status: 'riding',
        classes: [className],
      });
      log.info('late entry added', { eventId: store.eventId, number });
      return { number, riders: ridersOf(store) };
    });
  },

  async chooseEntryList(
    win: BrowserWindow | null,
    forNewEvent = false,
  ): Promise<Outcome<EntryListFile | null>> {
    const file = await chooseFile(win, {
      title: t('dialog.importRiders'),
      defaultPath: app.getPath('downloads'),
      properties: ['openFile'],
      filters: [{ name: t('dialog.entryList'), extensions: ['xlsx', 'xls', 'csv'] }],
    });
    if (!file) return { ok: true, value: null };
    return attempt('reading the entry list', () => {
      const eventId = forNewEvent ? null : openStore().eventId;
      // Only the preset's columns survive this line; the rest of the file is dropped here.
      let list: EntryList;
      try {
        list = readEntryList(readEntryFile(file));
      } catch (err) {
        // What kind of file it was, so a support log can say why (never its contents or name).
        log.warn('entry list not read', {
          type: extname(file).toLowerCase(),
          bytes: fileSize(file),
          code: (err as { code?: string }).code,
          ...(err instanceof ImportError && err.diagnostics),
        });
        throw err;
      }
      pending = { eventId, list };
      log.info('entry list read', { source: list.presetId, rows: list.rows.length });
      return { fileName: basename(file), list };
    });
  },

  /** One Entry Place event's riders, for Import riders as if its list file had been chosen (#58). */
  async entryPlaceEntrants(eventId: unknown, forNewEvent = false): Promise<Outcome<EntryListFile>> {
    return attemptAsync('reading riders from Entry Place', async () => {
      if (!isEntryPlaceId(eventId)) {
        throw new StoreError('APP_BAD_REQUEST', 'Choose the event again.', {
          key: 'errors.APP_BAD_REQUEST_28',
        });
      }
      const forEvent = forNewEvent ? null : openStore().eventId;
      // Only the preset's columns survive this call; the rest of the answer is dropped there.
      const { list } = await entryPlaceEntrants(eventId);
      pending = { eventId: forEvent, list };
      return { fileName: ENTRY_PLACE_SOURCE, list };
    });
  },

  /** This laptop has events already (tScore was in use before the welcome existed). */
  hasEvents(): boolean {
    try {
      return events().recent().length > 0 || events().manageList().length > 0;
    } catch (err) {
      log.warn('looking for events on this laptop failed', err);
      return false;
    }
  },

  /** Check a Test trial rehearsal against the kit's answer key (#81). */
  async checkTestTrial(win: BrowserWindow | null): Promise<Outcome<TestTrialCheck | null>> {
    const file = await chooseFile(win, {
      title: t('dialog.answerKey'),
      properties: ['openFile'],
      filters: [{ name: t('dialog.answerKeyType'), extensions: ['json'] }],
    });
    if (!file) return { ok: true, value: null };
    return attempt('checking the test trial', () => {
      const store = openStore();
      const key = readJsonFile(file, 1_000_000, 'answer key not read');
      if (!isTestTrialKey(key)) {
        throw new StoreError('APP_NOT_A_KEY', "That file isn't a Test trial answer key.", {
          key: 'errors.APP_NOT_A_KEY',
        });
      }
      const riders = store.entries().map((e) => ({
        number: e.number,
        givenName: e.riders[0]?.givenName ?? '',
        familyName: e.riders[0]?.familyName ?? '',
      }));
      const result = checkTestTrial(key, riders, store.cardLog());
      log.info('test trial checked', {
        eventId: store.eventId,
        cards: result.cards,
        right: result.right,
      });
      // All right: no more test-trial reminders on this laptop (#156).
      if (
        isTestTrialEvent(store.setup.event.name) &&
        result.cards > 0 &&
        result.right === result.cards
      )
        testTrialPassed();
      return result;
    });
  },

  cardDesk(): Outcome<CardDesk> {
    return attempt('reading the cards', () => cardDesk(openStore()));
  },

  scanStats(): Outcome<ScanStats> {
    return attempt('counting the scan desk', () => openStore().scanStats());
  },

  saveCard(card: SaveCard): Outcome<CardDesk> {
    return attempt('saving a card', () => {
      const store = openStore();
      if (
        typeof card !== 'object' ||
        !isWhole(card.number) ||
        !isWhole(card.day) ||
        !isWhole(card.lap) ||
        !Array.isArray(card.scores) ||
        !card.scores.every((s) => isWhole(s, 0))
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'That card is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_16',
        });
      }
      const where = { number: card.number, day: card.day, lap: card.lap };
      if (card.editing) {
        const changed = store.amendCard({ ...where, scores: card.scores, source: 'amend' });
        log.info('card edited', { eventId: store.eventId, ...where, sections: changed });
      } else {
        store.recordCard({
          ...where,
          scores: card.scores,
          source: 'manual',
          ...(typeof card.receivedAt === 'string' && { receivedAt: card.receivedAt }),
        });
        log.info('card typed', { eventId: store.eventId, ...where });
      }
      return cardDesk(store);
    });
  },

  saveScan(scan: SaveScan): Outcome<CardDesk> {
    return attempt('saving a scanned card', () => {
      const store = openStore();
      const okScores =
        Array.isArray(scan?.scores) && scan.scores.every((s) => s === null || isWhole(s, 0));
      const image = scan?.image;
      const jpeg =
        image instanceof Uint8Array &&
        image.length > 3 &&
        image.length <= 8_000_000 &&
        image[0] === 0xff &&
        image[1] === 0xd8;
      if (
        !isWhole(scan?.number) ||
        !isWhole(scan.day) ||
        !isWhole(scan.lap) ||
        !okScores ||
        !jpeg
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'That scan is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_17',
        });
      }
      // A card holding two laps (#513): its scores run through both laps.
      const laps = lapsOfScan(store, scan);
      const perLap = laps && laps.length > 1 ? scan.scores.length / laps.length : 0;
      if (!laps || (laps.length > 1 && laps.some((l) => l.rows.length !== perLap))) {
        throw new StoreError('APP_BAD_REQUEST', 'That scan is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_17',
        });
      }
      const words = (xs: unknown) =>
        Array.isArray(xs) ? xs.map((x) => (typeof x === 'string' ? x.slice(0, 20) : null)) : [];
      // A section scored as missed (#291) is scored 5 (0 in a gate trial), never anything else.
      const missedScore = missedSectionScore(scoringFromSetup(store.setup).sectionRule);
      const missed = words(scan.reasons).flatMap((r, i) => (r === MISSED_REASON ? [i + 1] : []));
      if (missed.some((section) => scan.scores[section - 1] !== missedScore)) {
        throw new StoreError('APP_BAD_REQUEST', 'That scan is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_17',
        });
      }
      // Sections confirmed from a probable reading (#315): logged, and counted in the desk stats.
      const confirmed = (reason: string) =>
        words(scan.reasons).flatMap((r, i) =>
          r === reason && scan.scores[i] !== null ? [i + 1] : [],
        );
      // Of those, read from a half-moon punched over the card's edge (#317).
      const edgeNotch = confirmed(EDGE_NOTCH_REASON);
      const probable = [...confirmed(PROBABLE_REASON), ...edgeNotch].sort((a, b) => a - b);
      const nums = (xs: unknown) =>
        Array.isArray(xs)
          ? xs.map((x) => (typeof x === 'number' && x >= 0 && x <= 1 ? x : null))
          : [];
      // The card type it was read as: only one the event accepts.
      const cardType =
        typeof scan.cardType === 'string' &&
        acceptedCardTypes(store.setup.event).includes(scan.cardType)
          ? scan.cardType
          : undefined;
      const rider = scanRiderOf(scan.rider);
      const stampNow = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
      // Where the card lies in the photo, for the Review queue (#227).
      const view = photoViewOf(scan.view);
      const confidence = nums(scan.confidence);
      const reasons = words(scan.reasons);
      // Every lap on the card is saved, or none (#513). Each lap keeps the card's photo, with its
      // own rows marked, so the Review queue and rider sheets show that lap's rows.
      const rescan = laps.some(({ lap }) => store.isUnreadCard(scan.number, scan.day, lap));
      store.together(() => {
        laps.forEach(({ lap, rows }, k) => {
          const part = <T>(xs: readonly T[]) =>
            laps.length > 1 ? xs.slice(k * perLap, (k + 1) * perLap) : [...xs];
          const name = `${scan.number}-${scan.day}-${lap}-${stampNow}.jpg`;
          const imagePath = `cards/${name}`;
          writeFileSync(join(store.folder, 'cards', name), image);
          if (view) {
            const lapView =
              laps.length > 1
                ? {
                    ...view,
                    rows: rows.flatMap((r) => (view.rows[r] ? [view.rows[r]] : [])),
                    ...(view.reading && {
                      reading: rows.flatMap((r) => (view.reading?.[r] ? [view.reading[r]] : [])),
                    }),
                  }
                : view;
            keepPhotoView(store.folder, imagePath, lapView);
          }
          // A card in as one the desk couldn't read is replaced by this scan (#207).
          const again = store.isUnreadCard(scan.number, scan.day, lap);
          (again ? store.rescanCard.bind(store) : store.recordCard.bind(store))({
            number: scan.number,
            day: scan.day,
            lap,
            scores: part(scan.scores),
            source: 'scan',
            confidence: part(confidence),
            reasons: part(reasons),
            imagePath,
            ...(cardType !== undefined && { cardProfile: cardType }),
            ...(scan.shadow === true && { shadow: true }),
            ...(rider && { rider }),
          });
        });
      });
      const undecided = scan.scores.filter((s) => s === null).length;
      const unread = scan.scores.length > 0 && reasons.every((r) => r === UNREAD_REASON);
      // Lap 2's punches on lap 1's rows (#513), by lap 1's section.
      const wrongRow =
        laps.length > 1
          ? reasons.flatMap((r, i) => (r === LAP2_ON_LAP1_REASON && i < perLap ? [i + 1] : []))
          : [];
      log.info(unread ? 'card not read: sent to review' : 'card scanned', {
        eventId: store.eventId,
        number: scan.number,
        day: scan.day,
        lap: scan.lap,
        ...(laps.length > 1 && {
          laps: laps.map((l) => l.lap),
          rows: laps.map((l) => `${(l.rows[0] ?? 0) + 1}-${(l.rows.at(-1) ?? 0) + 1}`),
        }),
        ...(wrongRow.length > 0 && { wrongRow }),
        undecided,
        ...(rescan && { replaced: 'unread' }),
        ...(['fullSize', 'softened', 'grid'].includes(scan.labelLook ?? '') && {
          labelLook: scan.labelLook,
        }),
        ...(scan.shadow === true && { shadow: true }),
        ...(missed.length > 0 && { missed }),
        ...(rider && { rider: rider.by }),
        // From the label's printed lap, chosen by the desk, or the rider's only one.
        ...((['printed', 'next', 'chosen'] as const).some((x) => x === scan.lapFrom) && {
          lapFrom: scan.lapFrom,
        }),
        ...(rider?.suggested !== undefined && { suggested: rider.suggested }),
        ...(rider?.accepted !== undefined && { accepted: rider.accepted }),
        ...(probable.length > 0 && { probable }),
        ...(edgeNotch.length > 0 && { edgeNotch }),
        // The desk chose to check its probable sections in the Review queue (R), not at the desk.
        ...(scan.probableToReview === true && { sentBy: 'desk-r' }),
        ...cardPictureLine(scan),
      });
      return cardDesk(store);
    });
  },

  /**
   * Keep a frame the desk couldn't read (#203), and log the reason with its file name. The
   * frame's name, or null if it couldn't be kept (logged: the desk carries on regardless).
   */
  keepUnreadCard(jpeg: unknown, full: unknown, info: unknown): Outcome<string | null> {
    return attempt('keeping a card the desk could not read', () => {
      const store = openStore();
      const { reason, label } = unreadReadingOf(info);
      try {
        const name = new UnreadCards(store.folder).keep(
          jpeg as Uint8Array,
          full instanceof Uint8Array ? full : null,
          info,
          app.getVersion(),
          new Date(),
        );
        log.info('card not read', {
          eventId: store.eventId,
          reason,
          ...(label && { number: label.number, day: label.day, lap: label.lap }),
          file: `cards/unread/${name}.jpg`,
        });
        return name;
      } catch (err) {
        log.warn('card not read: the frame could not be kept', {
          reason,
          problem: (err as Error).message,
        });
        return null;
      }
    });
  },

  reviewQueue(): Outcome<ReviewItem[]> {
    return attempt('listing cards to review', () => reviewItems(openStore()));
  },

  /** Cards settled in the Review queue, to look over again (#634). */
  reviewedCards(): Outcome<ReviewedItem[]> {
    return attempt('listing the cards already reviewed', () => reviewedItems(openStore()));
  },

  cardImage(path: string): Outcome<string> {
    return attempt('opening the card photo', () => {
      const store = openStore();
      // Only photos in this event's cards folder.
      if (typeof path !== 'string' || !/^cards\/[\w.-]+\.jpg$/.test(path)) {
        throw new StoreError('APP_BAD_REQUEST', "That isn't a card photo.", {
          key: 'errors.APP_BAD_REQUEST_18',
        });
      }
      const data = readFileSync(join(store.folder, path));
      return `data:image/jpeg;base64,${data.toString('base64')}`;
    });
  },

  decideScores(d: DecideScores): Outcome<ReviewItem[]> {
    return attempt('saving the decided scores', () => {
      const store = openStore();
      const missedScore = missedSectionScore(scoringFromSetup(store.setup).sectionRule);
      if (
        !isWhole(d?.number) ||
        !isWhole(d.day) ||
        !isWhole(d.lap) ||
        !Array.isArray(d.scores) ||
        !d.scores.every(
          (s) =>
            isWhole(s?.section) &&
            isWhole(s.value, 0) &&
            (s.missed === undefined || (s.missed === true && s.value === missedScore)),
        )
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'Choose a score for each section.', {
          key: 'errors.APP_BAD_REQUEST_19',
        });
      }
      // A settled card looked over again (#634), not one waiting in the queue.
      const again = store
        .reviewedCards()
        .some((c) => c.number === d.number && c.day === d.day && c.lap === d.lap);
      // Every score decided on the card is saved, or none (#603).
      store.together(() => {
        for (const s of d.scores) {
          store.correctScore({
            number: d.number,
            day: d.day,
            lap: d.lap,
            section: s.section,
            value: s.value,
            source: 'review',
            // Scored as missed (#291): recorded as such in the history and the audit log.
            ...(s.missed === true && { reason: MISSED_REASON }),
          });
        }
      });
      log.info(again ? 'reviewed card changed' : 'scan reviewed', {
        eventId: store.eventId,
        number: d.number,
        day: d.day,
        lap: d.lap,
        sections: d.scores.length,
        ...(d.scores.some((s) => s.missed === true) && {
          missed: d.scores.filter((s) => s.missed === true).map((s) => s.section),
        }),
      });
      return reviewItems(store);
    });
  },

  discardCard(c: CardKey): Outcome<ReviewItem[]> {
    return attempt('discarding a card to scan again', () => {
      const store = openStore();
      if (!isWhole(c?.number) || !isWhole(c.day) || !isWhole(c.lap)) {
        throw new StoreError('APP_BAD_REQUEST', 'Choose a card to discard.', {
          key: 'errors.APP_BAD_REQUEST_DISCARD',
        });
      }
      store.discardCard(c.number, c.day, c.lap);
      log.info('card discarded to scan again', {
        eventId: store.eventId,
        number: c.number,
        day: c.day,
        lap: c.lap,
      });
      return reviewItems(store);
    });
  },

  /** Undo the Review queue's last action on a card, if nothing has changed it since. */
  undoReview(u: UndoReview): Outcome<ReviewItem[]> {
    return attempt('undoing in the Review queue', () => {
      const store = openStore();
      if (
        !isWhole(u?.number) ||
        !isWhole(u.day) ||
        !isWhole(u.lap) ||
        (u.action !== 'discarded' &&
          ((u.action !== 'decided' && u.action !== 'changed') ||
            !Array.isArray(u.sections) ||
            !u.sections.every((s) => isWhole(s))))
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'Choose a card to undo.', {
          key: 'errors.APP_BAD_REQUEST_UNDO',
        });
      }
      if (u.action === 'decided') store.undoDecision(u.number, u.day, u.lap, u.sections);
      else if (u.action === 'changed') store.undoReviewChange(u.number, u.day, u.lap, u.sections);
      else store.undoDiscard(u.number, u.day, u.lap);
      log.info('review undone', {
        eventId: store.eventId,
        number: u.number,
        day: u.day,
        lap: u.lap,
        action: u.action,
      });
      return reviewItems(store);
    });
  },

  /** Undo a card the scan desk saved (#292), if nothing has changed it since. */
  undoScan(c: CardKey): Outcome<CardDesk> {
    return attempt('undoing a card at the scan desk', () => undoSaved(c, 'scan'));
  },

  /** Undo a card just typed in on Manual entry, if nothing has changed it since. */
  undoTyped(c: CardKey): Outcome<CardDesk> {
    return attempt('undoing a card on Manual entry', () => undoSaved(c, 'manual'));
  },

  /** Take a card out on Manual entry (wrong rider, lap or day, or twice), with a reason. */
  removeCard(c: RemoveCard): Outcome<CardDesk> {
    return attempt('removing a card on Manual entry', () => {
      const store = openStore();
      if (
        typeof c !== 'object' ||
        !isWhole(c.number) ||
        !isWhole(c.day) ||
        !isWhole(c.lap) ||
        !REMOVE_REASONS.includes(c.reason) ||
        (c.note !== undefined && typeof c.note !== 'string')
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'Choose a card to remove, and why.', {
          key: 'errors.APP_BAD_REQUEST_REMOVE',
        });
      }
      const { penalties } = store.removeCard(c.number, c.day, c.lap, c.reason, c.note);
      log.info('card removed on Manual entry', {
        eventId: store.eventId,
        number: c.number,
        day: c.day,
        lap: c.lap,
        reason: c.reason,
        penalties,
      });
      return cardDesk(store);
    });
  },

  /** Put back a card taken out on Manual entry, while its lap is still empty. */
  restoreCard(c: CardKey): Outcome<CardDesk> {
    return attempt('putting back a removed card', () => {
      const store = openStore();
      if (!isWhole(c?.number) || !isWhole(c.day) || !isWhole(c.lap)) {
        throw new StoreError('APP_BAD_REQUEST', 'Choose a card to put back.', {
          key: 'errors.APP_BAD_REQUEST_RESTORE',
        });
      }
      store.restoreCard(c.number, c.day, c.lap);
      log.info('removed card put back', {
        eventId: store.eventId,
        number: c.number,
        day: c.day,
        lap: c.lap,
      });
      return cardDesk(store);
    });
  },

  /** Automatic saving at the scan desk for the open event (#314): kept with it, and audited. */
  setAutoSaving(v: AutoSavingSetting): Outcome<CardDesk> {
    return attempt('changing automatic saving at the scan desk', () => {
      const store = openStore();
      const was = store.autoSaving();
      const now = store.setAutoSaving(v);
      if (was.on !== now.on || was.delaySeconds !== now.delaySeconds) {
        log.info(`scan: automatic saving ${now.on ? 'on' : 'off'}, ${now.delaySeconds} s`, {
          eventId: store.eventId,
        });
      }
      return cardDesk(store);
    });
  },

  addPenalty(p: NewPenalty): Outcome<CardDesk> {
    return attempt('adding a penalty', () => {
      const store = openStore();
      if (
        typeof p !== 'object' ||
        !isWhole(p.number) ||
        !isWhole(p.points) ||
        !PENALTY_REASONS.includes(p.reason) ||
        (p.day !== undefined && !isWhole(p.day)) ||
        (p.lap !== undefined && !isWhole(p.lap)) ||
        (p.note !== undefined && typeof p.note !== 'string')
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'That penalty is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_20',
        });
      }
      const note = p.note?.trim();
      if (p.reason === 'other' && !note) {
        throw new StoreError('APP_PENALTY_NOTE', 'Say what the penalty is for.', {
          key: 'errors.APP_PENALTY_NOTE',
        });
      }
      store.addPenalty(p.number, {
        points: p.points,
        reason: p.reason,
        ...(note ? { note } : {}),
        ...(p.day !== undefined && { day: p.day }),
        ...(p.lap !== undefined && { lap: p.lap }),
      });
      log.info('penalty added', { eventId: store.eventId, ...penaltyLine(p) });
      return cardDesk(store);
    });
  },

  removePenalty(id: string): Outcome<CardDesk> {
    return attempt('removing a penalty', () => {
      const store = openStore();
      if (typeof id !== 'string')
        throw new StoreError('APP_BAD_REQUEST', 'No such penalty.', {
          key: 'errors.APP_BAD_REQUEST_21',
        });
      const was = store.penaltyList().find((p) => p.id === id);
      store.removePenalty(id);
      log.info('penalty removed', { eventId: store.eventId, ...(was && penaltyLine(was)) });
      return cardDesk(store);
    });
  },

  logos(): Outcome<LogoView[]> {
    return attempt('reading the logos', () => logoViews(openStore()));
  },

  async chooseLogo(
    role: 'event' | 'club' | 'sponsor',
    win: BrowserWindow | null,
    replace?: string,
  ): Promise<Outcome<LogoView[] | null>> {
    if (!isLogoRole(role)) return { ok: true, value: null };
    const file = await chooseFile(win, {
      title:
        role === 'event'
          ? t('dialog.eventLogo')
          : role === 'club'
            ? t('dialog.clubLogo')
            : t('dialog.sponsorLogo'),
      properties: ['openFile'],
      filters: [{ name: t('dialog.picture'), extensions: ['png', 'jpg', 'jpeg'] }],
    });
    if (!file) return { ok: true, value: null };
    return attempt('adding the logo', () => {
      const store = openStore();
      const size = statSync(file).size;
      if (size > LOGO_MAX_BYTES) {
        throw new StoreError(
          'STORE_LOGO_SIZE',
          `That picture is ${(size / 1_000_000).toFixed(1)} MB. Logos can be up to 1 MB: save a smaller copy.`,
          { key: 'errors.STORE_LOGO_SIZE', values: { size: (size / 1_000_000).toFixed(1) } },
        );
      }
      return putLogo(store, role, readFileSync(file), replace);
    });
  },

  dropLogo(
    role: 'event' | 'club' | 'sponsor',
    data: unknown,
    replace?: string,
  ): Outcome<LogoView[]> {
    return attempt('adding the logo', () => {
      const store = openStore();
      if (!isLogoRole(role) || !(data instanceof Uint8Array)) return logoViews(store);
      return putLogo(store, role, data, replace);
    });
  },

  moveLogo(id: string, to: number): Outcome<LogoView[]> {
    return attempt('moving the logo', () => {
      const store = openStore();
      if (typeof id === 'string' && typeof to === 'number') {
        store.moveLogo(id, to);
        log.info('logo moved', { eventId: store.eventId, logo: id, to });
      }
      return logoViews(store);
    });
  },

  removeLogo(id: string): Outcome<LogoView[]> {
    return attempt('removing the logo', () => {
      const store = openStore();
      if (typeof id === 'string') {
        store.removeLogo(id);
        log.info('logo removed', { eventId: store.eventId, logo: id });
      }
      return logoViews(store);
    });
  },

  liveScores(): Outcome<LiveScores | null> {
    const store = library?.current;
    if (!store) return { ok: true, value: null };
    return attempt('working out live scores', () => liveScores(store));
  },

  liveMessage(): Outcome<string | null> {
    return attempt('reading the big screen message', () => openStore().liveMessage());
  },

  setLiveMessage(message: unknown): Outcome<string | null> {
    return attempt('changing the big screen message', () => {
      const store = openStore();
      if (typeof message !== 'string' && message !== null) {
        throw new StoreError('APP_BAD_REQUEST', 'That message is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_LIVE_MESSAGE',
        });
      }
      const now = store.setLiveMessage(message);
      // Its length only, never its text: a message can name a rider.
      log.info('big screen message changed', { eventId: store.eventId, length: now?.length ?? 0 });
      return now;
    });
  },

  listSeries(): Outcome<SeriesSummary[]> {
    return attempt('listing series', () => seriesSummaries(seriesDir()));
  },

  newSeries(name: string): Outcome<SeriesView> {
    return attempt('making the series', () => {
      const file = newSeries(seriesDir(), typeof name === 'string' ? name : '');
      return seriesView(seriesDir(), file);
    });
  },

  seriesView(file: string): Outcome<SeriesView> {
    return attempt('working out series points', () => seriesView(seriesDir(), String(file)));
  },

  updateSeries(file: string, change: SeriesChange): Outcome<SeriesView> {
    return attempt('saving the series', () => {
      if (change?.addRound !== undefined && !events().isRecent(change.addRound)) {
        throw new StoreError('APP_NOT_RECENT', "That event isn't in the recent list.", {
          key: 'errors.APP_NOT_RECENT',
        });
      }
      if (change?.rules) checkRules(change.rules);
      updateSeries(seriesDir(), String(file), {
        ...(typeof change?.name === 'string' && { name: change.name }),
        ...(change?.rules && { rules: change.rules }),
        ...(typeof change?.addRound === 'string' && { addRound: change.addRound }),
        ...(typeof change?.removeRound === 'string' && { removeRound: change.removeRound }),
        ...(typeof change?.countAs?.from === 'string' &&
          (typeof change.countAs.to === 'string' || change.countAs.to === null) && {
            countAs: { from: change.countAs.from, to: change.countAs.to },
          }),
        ...(riderAnswer(change?.rider) ?? {}),
      });
      return seriesView(seriesDir(), String(file));
    });
  },

  async addSeriesRoundFile(
    file: string,
    win: BrowserWindow | null,
  ): Promise<Outcome<SeriesView | null>> {
    const chosen = await chooseFile(win, {
      title: t('dialog.addRound'),
      defaultPath: eventsDir(),
      properties: ['openFile'],
      filters: [{ name: t('dialog.tscoreEvent'), extensions: ['sqlite'] }],
    });
    if (!chosen) return { ok: true, value: null };
    return attempt('adding the round', () => {
      updateSeries(seriesDir(), String(file), { addRound: dirname(chosen) });
      return seriesView(seriesDir(), String(file));
    });
  },

  deleteSeries(file: string): Outcome<SeriesSummary[]> {
    return attempt('deleting the series', () => {
      removeSeries(seriesDir(), String(file));
      return seriesSummaries(seriesDir());
    });
  },

  exportSeries(
    file: string,
    kind: ExportKind,
    juniorInitials: boolean,
    win: BrowserWindow | null,
  ): Promise<Outcome<string | null>> {
    return attemptAsync('saving series points', () => {
      if (kind !== 'pdf' && kind !== 'csv')
        throw new StoreError('APP_BAD_REQUEST', 'Choose PDF or CSV.', {
          key: 'errors.APP_BAD_REQUEST_22',
        });
      return exportSeries(seriesDir(), String(file), kind, juniorInitials === true, win);
    });
  },

  results(): Outcome<ResultsView> {
    return attempt('working out results', () => resultsView(openStore()));
  },

  saveResultsPlan(juniorInitials: boolean): Outcome<SaveResultsPlan> {
    return attempt('planning to save results', () =>
      saveResultsPlan(openStore(), juniorInitials === true),
    );
  },

  chooseResultsFolder(win: BrowserWindow | null): Promise<Outcome<string | null>> {
    return attemptAsync('choosing where to save results', () =>
      chooseResultsFolder(openStore(), win),
    );
  },

  saveResults(request: unknown, win: BrowserWindow | null): Promise<Outcome<SaveResultsDone>> {
    return attemptAsync('saving results', () =>
      saveResults(openStore(), saveRequestOf(request), win),
    );
  },

  openResultsFolder(): Promise<Outcome<null>> {
    return attemptAsync('opening the results folder', async () => {
      await openResultsFolder();
      return null;
    });
  },

  riderSheetsPlan(request: unknown): Outcome<RiderSheetsPlan> {
    return attempt('planning rider score sheets', () =>
      riderSheetsPlan(openStore(), sheetsRequestOf(request)),
    );
  },

  saveRiderSheets(request: unknown, win: BrowserWindow | null): Promise<Outcome<string | null>> {
    return attemptAsync('saving rider score sheets', () =>
      saveRiderSheets(openStore(), sheetsRequestOf(request), win),
    );
  },

  course(day?: number): Outcome<CourseView> {
    return attempt('working out who is on course', () => {
      if (day !== undefined && !isWhole(day)) {
        throw new StoreError('APP_BAD_REQUEST', 'Choose a day.', {
          key: 'errors.APP_BAD_REQUEST_23',
        });
      }
      return courseView(openStore(), day);
    });
  },

  labels(request: LabelRequest): Outcome<LabelsView> {
    return attempt('planning card labels', () => labelsView(openStore(), request));
  },

  saveLabels(
    request: LabelRequest,
    win: BrowserWindow | null,
  ): Promise<Outcome<{ path: string; labels: number } | null>> {
    return attemptAsync('saving card labels', async () => {
      const store = openStore();
      const saved = await saveLabels(store, request, win);
      if (saved) {
        log.info('card labels saved', {
          eventId: store.eventId,
          labels: saved.labels,
          which: typeof request.which === 'object' ? 'rider' : request.which,
          // With or without QR codes: the two print differently (centred without).
          qr: request.qr,
          layout: request.layout,
        });
      }
      return saved;
    });
  },

  saveLabelTestPage(win: BrowserWindow | null): Promise<Outcome<string | null>> {
    return attemptAsync('saving the alignment test page', () =>
      saveLabelTestPage(openStore(), win),
    );
  },

  setLabelOffset(offset: LabelOffset): Outcome<LabelOffset> {
    return attempt('saving the printer offset', () => {
      const saved = setLabelOffset(offset);
      log.info('label printer offset set', saved);
      return saved;
    });
  },

  markFinal(): Outcome<ResultsView> {
    return attempt('marking results final', () => {
      const store = openStore();
      markFinal(store);
      log.info('results marked final', {
        eventId: store.eventId,
        revision: store.finalState()?.revision,
      });
      return resultsView(store);
    });
  },

  reopenResults(reason: string): Outcome<ResultsView> {
    return attempt('reopening results', () => {
      const store = openStore();
      if (typeof reason !== 'string') {
        throw new StoreError('APP_BAD_REQUEST', 'Say why the results are being reopened.', {
          key: 'errors.APP_BAD_REQUEST_24',
        });
      }
      store.reopenResults(reason);
      log.info('results reopened', {
        eventId: store.eventId,
        revision: store.finalState()?.revision,
      });
      return resultsView(store);
    });
  },

  setClassNote(className: string, change: ClassNoteUpdate): Outcome<ResultsView> {
    return attempt('saving the note on the results', () => {
      const store = openStore();
      if (typeof className !== 'string' || !change || typeof change !== 'object') {
        throw new StoreError('APP_BAD_REQUEST', 'That note is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_NOTE',
        });
      }
      store.setClassNote(className, {
        ...((typeof change.text === 'string' || change.text === null) && { text: change.text }),
        ...(typeof change.basis === 'string' && { basis: change.basis }),
        ...(typeof change.marker === 'boolean' && { marker: change.marker }),
      });
      log.info('class note changed', { eventId: store.eventId });
      return resultsView(store);
    });
  },

  recordRideOff(change: unknown): Outcome<ResultsView> {
    return attempt('recording a ride-off', () => {
      const store = openStore();
      const c = change as Partial<Record<keyof RideOffChange, unknown>> | null;
      const numbers = (v: unknown): v is number[] =>
        Array.isArray(v) && v.length <= 50 && v.every((n) => Number.isInteger(n));
      if (
        !c ||
        typeof c !== 'object' ||
        typeof c.className !== 'string' ||
        !numbers(c.numbers) ||
        !(c.order === null || numbers(c.order)) ||
        typeof c.reason !== 'string'
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'That ride-off is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_RIDE_OFF',
        });
      }
      recordRideOff(store, {
        className: c.className,
        numbers: c.numbers,
        order: c.order,
        reason: c.reason,
      });
      // Numbers only, never names (ADR 0012).
      log.info(c.order === null ? 'ride-off place left shared' : 'ride-off recorded', {
        eventId: store.eventId,
        numbers: c.numbers,
        order: c.order,
      });
      return resultsView(store);
    });
  },

  clearRideOff(className: unknown, numbers: unknown): Outcome<ResultsView> {
    return attempt('undoing a ride-off', () => {
      const store = openStore();
      if (
        typeof className !== 'string' ||
        !Array.isArray(numbers) ||
        !numbers.every((n) => Number.isInteger(n))
      ) {
        throw new StoreError('APP_BAD_REQUEST', 'That ride-off is incomplete.', {
          key: 'errors.APP_BAD_REQUEST_RIDE_OFF',
        });
      }
      store.clearRideOff(className, numbers as number[]);
      log.info('ride-off undone', { eventId: store.eventId, numbers });
      return resultsView(store);
    });
  },

  setCalledEarly(className: string, calledEarly: boolean): Outcome<ResultsView> {
    return attempt('saving whether the event was called early', () => {
      const store = openStore();
      store.setCalledEarly(String(className), calledEarly === true);
      log.info('called early changed', { eventId: store.eventId, calledEarly });
      return resultsView(store);
    });
  },

  openExport(): Promise<Outcome<null>> {
    return attemptAsync('opening the saved results', async () => {
      await openLastExport();
      return null;
    });
  },

  importRiders(choices: ImportChoices): Outcome<OpenEvent> {
    return attempt('importing riders', () => {
      const store = openStore();
      if (!pending || pending.eventId !== store.eventId) {
        throw new StoreError('APP_NO_ENTRY_LIST', 'Choose the entry list again.', {
          key: 'errors.APP_NO_ENTRY_LIST',
        });
      }
      // Worked out again here from the event as saved, not taken from the window.
      const plan = planImport(pending.list, store.setup, store.entries(), choices ?? {});
      if (!plan.ready) {
        throw new StoreError(
          'APP_IMPORT_NOT_READY',
          'Someone is entered in more than one class: choose which they ride.',
          {
            key: 'errors.APP_IMPORT_NOT_READY',
          },
        );
      }
      store.importEntries(plan.entries, plan.newAliases, pending.list.source, plan.newClasses);
      log.info('riders imported', {
        eventId: store.eventId,
        source: pending.list.presetId,
        riders: plan.entries.length,
        aliases: plan.newAliases.length,
        classesAdded: plan.newClasses.length,
      });
      pending = null;
      return describe(store);
    });
  },
};
