import { mkdirSync } from 'node:fs';
import os from 'node:os';
import { dirname, join } from 'node:path';
import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  session,
  shell,
  type IpcMainInvokeEvent,
} from 'electron';
import log from 'electron-log/main';
import {
  IPC,
  type AppInfo,
  type BackupFolder,
  type ClassNoteUpdate,
  type ExportKind,
  type LabelOffset,
  type LabelRequest,
  type SeriesChange,
  type AutoSavingSetting,
  type CardKey,
  type RemoveCard,
  type UndoReview,
  type DecideScores,
  type SaveScan,
  type LanguageChoice,
} from '../shared/ipc';
import { isNeeded, isPage } from './app-page';
import { startBackups } from './backups';
import { chooseSize, chosenSize, fillSmallScreen, openingSize, sizeDesk } from './desk-size';
import { isScreenSize } from './screen-size';
import { deskLightLine } from './desk-light';
import { rendererErrorLine } from './diagnostics';
import { startDiagnostics, watchWindow } from './watch';
import { stopSavingResults } from './save-results';
import { contextMenuTemplate } from './context-menu';
import { attemptAsync, closeEvents, currentStore, eventHandlers, eventsDir } from './events';
import {
  cancelSignIn,
  clearWebCache,
  entryPlaceEvents,
  entryPlaceState,
  signIn,
  signOut,
} from './entry-place';
import { closeLiveWindow, liveWindowState, showLiveWindow, toggleLiveFullScreen } from './live';
import { chooseLanguage, chosenLanguage, isChoosable, laptopRegion, uiLanguage } from './locale';
import { resultsLanguage, screenLanguage, t } from './i18n';
import { startLogging } from './logging';
import { places, servicesToShareWith } from './places';
import { placeList } from './where';
import { copySuggestion, emailSuggestion, saveSuggestion } from './suggestion';
import { cardProfileHandlers } from './card-profiles';
import { saveTestCard } from './test-card';
import { cardSetupHandlers } from './card-setup';
import { manageHandlers } from './manage';
import { saveSampleRiderList } from './rider-list-sample';
import { checkForUpdates, restartToUpdate, startUpdates, updateStatus } from './updates';
import { closePlaceHowTo, closeWelcome, stopTestTrialReminder, welcomeState } from './welcome';
import { prepareHiddenWindows, showWindow, testWindowOptions } from './test-windows';

// Automated tests run the app with its own data folder, so they never touch (or get blocked by)
// a real copy of tScore open on the same machine. Must happen before anything uses userData.
const testUserData = process.env['TSCORE_TEST_USER_DATA'];
if (testUserData && !app.isPackaged) app.setPath('userData', testUserData);
prepareHiddenWindows();

const logging = startLogging();
if (logging.problem) {
  log.warn('the usual log file could not be written, so this session logs here', logging);
}

process.on('uncaughtException', (err) => log.error('uncaughtException', err));
process.on('unhandledRejection', (reason) => log.error('unhandledRejection', reason));

const RENDERER_DEV_URL = process.env['ELECTRON_RENDERER_URL'];

/** A call taking this long is logged with its time (saving a card, opening an event…). */
const SLOW_CALL_MS = 1000;

/** Whether this is tScore's own page: the one every tScore window shows. */
function isAppPage(url: string): boolean {
  if (RENDERER_DEV_URL && !app.isPackaged) return url.startsWith(RENDERER_DEV_URL);
  return isPage(url, join(__dirname, '../renderer/index.html'));
}

/** Only the page itself, never a frame inside it. */
function isTrustedSender(event: IpcMainInvokeEvent): boolean {
  const frame = event.senderFrame;
  return frame !== null && frame === event.sender.mainFrame && isAppPage(frame.url);
}

/** Give the screens the camera and the clipboard, and refuse anything else. */
function limitPermissions(): void {
  const { defaultSession } = session;
  defaultSession.setPermissionRequestHandler((contents, permission, answer, details) => {
    const media = 'mediaTypes' in details ? details.mediaTypes : undefined;
    const ok = isAppPage(contents.getURL()) && isNeeded(permission, media);
    if (!ok) log.warn('permission refused', { permission });
    answer(ok);
  });
  // Asked often, and by the browser itself, so a refusal here isn't logged.
  defaultSession.setPermissionCheckHandler(
    (contents, permission, _origin, details) =>
      contents !== null &&
      isAppPage(contents.getURL()) &&
      isNeeded(permission, details.mediaType ? [details.mediaType] : []),
  );
}

/** The Review queue count last told to the windows (#201). */
let toldReviewCount: number | null = null;

/**
 * Tell the windows how many cards wait in the Review queue, when it has changed. Checked after
 * every call, so a card scanned, reviewed, typed in or amended, by any screen, shows at once.
 */
function tellReviewCount(): void {
  let count: number;
  try {
    count = currentStore()?.reviewCards().length ?? 0;
  } catch {
    // The event can't be read just now: whatever was asked of it says so.
    return;
  }
  if (count === toldReviewCount) return;
  toldReviewCount = count;
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send(IPC.reviewCountChanged, count);
  }
}

/** Register a channel that only the app's own window may call. */
function handle<A extends unknown[], R>(
  channel: string,
  fn: (event: IpcMainInvokeEvent, ...args: A) => R,
): void {
  ipcMain.handle(channel, (event, ...args) => {
    if (!isTrustedSender(event)) {
      log.warn('call refused: not from a tScore window', { channel });
      throw new Error('Untrusted IPC sender');
    }
    // A call that throws, or takes long, is logged: the screen may not say so (#413).
    const started = performance.now();
    let result: R;
    try {
      result = fn(event, ...(args as A));
    } catch (err) {
      log.error('call failed', { channel }, err);
      throw err;
    }
    void Promise.resolve(result).then(
      () => {
        const ms = Math.round(performance.now() - started);
        if (ms >= SLOW_CALL_MS) log.info('call slow', { channel, ms });
        tellReviewCount();
      },
      (err: unknown) => {
        log.error('call failed', { channel }, err);
        tellReviewCount();
      },
    );
    return result;
  });
}

function languageChoice(): LanguageChoice {
  return { chosen: chosenLanguage(), showing: screenLanguage() };
}

/** A screen on the desk has unsaved changes: closing the window asks first (#152). */
let unsaved = false;
/** tScore is quitting after the question was answered (or nothing was unsaved). */
let quitting = false;

/** Where tScore keeps things on this laptop, for About (#388). */
function placesHere() {
  return placeList({
    eventsDir: eventsDir(),
    backupsCopyDir: places().backupsCopyDir,
    settingsDir: app.getPath('userData'),
    logFile: logging.path,
    logDir: dirname(logging.path),
  });
}

function registerIpc(): void {
  handle(IPC.welcomeState, () => welcomeState(eventHandlers.hasEvents));
  handle(IPC.closeWelcome, () => closeWelcome());
  handle(IPC.stopTestTrialReminder, () => stopTestTrialReminder());
  handle(IPC.closePlaceHowTo, () => closePlaceHowTo());
  handle(IPC.languageChoice, () => languageChoice());
  handle(IPC.chooseLanguage, (_e, language: unknown) => {
    if (language !== null && (typeof language !== 'string' || !isChoosable(language))) {
      throw new Error('Not a language tScore has');
    }
    chooseLanguage(language);
    log.info('language: screens now in', screenLanguage());
    return languageChoice();
  });
  handle(IPC.screenSize, () => chosenSize());
  handle(IPC.chooseScreenSize, (_e, size: unknown) => {
    if (!isScreenSize(size)) throw new Error('Not a size tScore has');
    chooseSize(size);
  });
  handle(IPC.appInfo, (): AppInfo => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    platform: process.platform,
    arch: process.arch,
    os: `${os.version()} (${os.release()})`,
    eventsDir: eventsDir(),
    logFile: logging.path,
    places: placesHere().map(({ id, path }) => ({ id, path })),
  }));
  handle(IPC.openPlace, async (_e, id: unknown) => {
    const place = placesHere().find((p) => p.id === id);
    if (!place) throw new Error('Not a place tScore keeps things');
    mkdirSync(place.folder, { recursive: true });
    const problem = await shell.openPath(place.folder);
    if (problem) log.warn('about: could not open the', place.id, 'folder:', problem);
  });
  handle(IPC.openLicences, async () => {
    // Written by scripts/licence-file.mjs: beside the app once installed, in out/ from source.
    const folder = app.isPackaged ? process.resourcesPath : join(__dirname, '..');
    const problem = await shell.openPath(join(folder, 'open-source-licences.txt'));
    if (problem) log.warn('about: could not open the licences:', problem);
  });
  handle(IPC.emailSuggestion, (_e, text: string) => emailSuggestion(text));
  handle(IPC.copySuggestion, (_e, text: string) => copySuggestion(text));
  handle(IPC.saveSuggestion, (e, text: string) =>
    saveSuggestion(text, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.cardProfiles, () => cardProfileHandlers.list());
  handle(IPC.startingCardTypes, (_e, club: unknown, entryPlaceId: unknown) =>
    eventHandlers.startingCardTypes(club, entryPlaceId),
  );
  handle(IPC.cardProfileImage, (_e, id: string) => cardProfileHandlers.image(id));
  handle(IPC.importCardProfile, (e) =>
    cardProfileHandlers.import(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.saveTaughtCard, (_e, profile: unknown, blank: unknown) =>
    cardProfileHandlers.teach(profile, blank),
  );
  handle(IPC.renameCardType, (_e, id: unknown, name: unknown) =>
    cardProfileHandlers.rename(id, name),
  );
  handle(IPC.saveCardShare, (e, id: string, credit: unknown) =>
    cardProfileHandlers.save(id, credit, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.emailCardShare, (_e, file: string) => cardProfileHandlers.email(file));
  handle(IPC.showCardShareFile, (_e, file: string) => cardProfileHandlers.show(file));
  handle(IPC.copyContactEmail, () => cardProfileHandlers.copyAddress());
  handle(IPC.keepSetupPhoto, (_e, png: unknown, reading: unknown) =>
    cardSetupHandlers.keep(png, reading),
  );
  handle(IPC.saveSetupPhoto, (e, name: unknown) =>
    cardSetupHandlers.saveOne(name, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.saveTestCard, (e) => saveTestCard(BrowserWindow.fromWebContents(e.sender)));
  handle(IPC.cameraStarted, (_e, info: unknown) => {
    // What the camera delivers, for the log (#237), and the sizes that gave no picture (#273):
    // numbers and the camera's name only.
    const i = (info ?? {}) as Record<string, unknown>;
    const size = (x: unknown) => {
      const s = (x ?? {}) as Record<string, unknown>;
      return typeof s['width'] === 'number' && typeof s['height'] === 'number'
        ? `${s['width']}x${s['height']}`
        : null;
    };
    const sizeWord = (x: unknown) =>
      typeof x === 'string' && /^(\d{1,5}x\d{1,5}|default)$/.test(x) ? x : null;
    log.info('camera started', {
      camera: typeof i['camera'] === 'string' ? i['camera'].slice(0, 120) : '',
      delivered: size(i['delivered']),
      whole: size(i['whole']),
      rotation: typeof i['rotation'] === 'number' ? i['rotation'] : 0,
      cropped: i['cropped'] === true,
      picture: i['picture'] !== false,
      asked: sizeWord(i['asked']),
      failed: Array.isArray(i['failed']) ? i['failed'].slice(0, 8).map(sizeWord) : [],
      shape: i['shape'] === 'turned' || i['shape'] === 'wrongShape' ? i['shape'] : ('ok' as const),
      retried: i['retried'] === true,
    });
  });
  handle(IPC.cameraFound, (_e, info: unknown) => {
    // The desk's remembered camera (#324): names and USB ids only, checked and cut short.
    const i = (info ?? {}) as Record<string, unknown>;
    const what = i['what'];
    if (what !== 'matched' && what !== 'missing' && what !== 'ambiguous') return;
    const text = (x: unknown) => (typeof x === 'string' ? x.slice(0, 120) : '');
    const listed = Array.isArray(i['listed'])
      ? (i['listed'] as unknown[]).slice(0, 12).map((c) => {
          const o = (c ?? {}) as Record<string, unknown>;
          return { name: text(o['name']), usb: text(o['usb']) || null };
        })
      : [];
    log.info(
      what === 'matched'
        ? 'camera: matched by USB id'
        : what === 'missing'
          ? "camera: the desk's camera isn't listed"
          : "camera: more than one camera like the desk's",
      { camera: text(i['camera']), usb: text(i['usb']) || null, listed },
    );
  });

  handle(IPC.cameraLightAdjusted, (_e, info: unknown) => {
    // The desk stepping the camera for the light, or asking for its button (#326): checked fields.
    const i = (info ?? {}) as Record<string, unknown>;
    const what = i['what'];
    const why = i['why'];
    if ((what !== 'adjusted' && what !== 'button') || (why !== 'bright' && why !== 'dark')) return;
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
    const control =
      i['control'] === 'brightness' || i['control'] === 'exposureCompensation'
        ? i['control']
        : undefined;
    const m = (i['measures'] ?? {}) as Record<string, unknown>;
    const measures = {
      paper: num(m['paper']),
      matShare: num(m['matShare']),
      columnShare: num(m['columnShare']) ?? null,
    };
    log.info(
      what === 'adjusted'
        ? 'camera: brightness adjusted'
        : 'camera: brightness at the end of its range, asked for its button',
      {
        camera: typeof i['camera'] === 'string' ? i['camera'].slice(0, 120) : '',
        why,
        ...(control && { control }),
        ...(num(i['from']) !== undefined && { from: num(i['from']) }),
        ...(num(i['to']) !== undefined && { to: num(i['to']) }),
        ...(measures.paper !== undefined && { measures }),
      },
    );
  });
  handle(IPC.cameraSetupEvent, (_e, info: unknown) => {
    // The camera's name and what was done, from a fixed list (#296).
    const i = (info ?? {}) as Record<string, unknown>;
    const what = i['what'];
    if (what !== 'reset' && what !== 'restored' && what !== 'dismissed') return;
    const camera = typeof i['camera'] === 'string' ? i['camera'].slice(0, 120) : '';
    log.info(`camera-setup: ${what}`, { camera });
  });
  handle(IPC.deskCutOffRun, (_e, info: unknown) => {
    // A long run of "card cut off" with nothing on the mat (#328): numbers only.
    const i = (info ?? {}) as Record<string, unknown>;
    const m = (i['measures'] ?? {}) as Record<string, unknown>;
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
    log.info('scan desk: card cut off with nothing on the mat', {
      frames: num(i['frames']),
      mat: num(m['mat']),
      paper: num(m['paper']),
      matShare: num(m['matShare']),
    });
  });
  handle(IPC.deskDamagedFrames, (_e, info: unknown) => {
    // Frames damaged on their way from the camera (#393): numbers only.
    const i = (info ?? {}) as Record<string, unknown>;
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
    log.info('scan desk: camera frames damaged', {
      damaged: num(i['damaged']),
      frames: num(i['frames']),
      breakingUp: i['breakingUp'] === true,
    });
  });
  handle(IPC.deskSway, (_e, info: unknown) => {
    // The camera swaying in the wind (#397): numbers only.
    const i = (info ?? {}) as Record<string, unknown>;
    const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
    const most = num(i['most']);
    log.info('scan desk: camera swaying', {
      swayed: num(i['swayed']),
      frames: num(i['frames']),
      most: most === null ? null : Math.round(most * 1000) / 1000,
      blurred: num(i['blurred']),
    });
  });
  handle(IPC.cameraTrackEvent, (_e, info: unknown) => {
    // The camera's picture ending or pausing (#413): the camera's name and a word from a list.
    const i = (info ?? {}) as Record<string, unknown>;
    const what = i['what'];
    if (what !== 'ended' && what !== 'muted' && what !== 'unmuted') return;
    const camera = typeof i['camera'] === 'string' ? i['camera'].slice(0, 120) : '';
    if (what === 'ended') log.warn('camera: picture ended (unplugged or taken)', { camera });
    else log.info(`camera: picture ${what === 'muted' ? 'paused' : 'back'}`, { camera });
  });
  handle(IPC.rendererError, (_e, info: unknown) => {
    // An error on a screen (#413): its kind, name, message without quoted text, and where.
    const line = rendererErrorLine(info);
    if (line) log.error('screen error', line);
  });
  handle(IPC.deskLight, (_e, info: unknown) => {
    // The camera's exposure settings and how bright its picture was: checked, numbers and modes.
    const line = deskLightLine(info);
    if (line) log.info('scan desk: camera light', line);
  });
  handle(IPC.saveProblemReport, (e, withPhotos: unknown) =>
    cardSetupHandlers.saveReport(withPhotos, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.shareServices, () => servicesToShareWith());
  handle(IPC.recentEvents, () => eventHandlers.recent());
  handle(IPC.listSeries, () => eventHandlers.listSeries());
  handle(IPC.newSeries, (_e, name: string) => eventHandlers.newSeries(name));
  handle(IPC.seriesView, (_e, file: string) => eventHandlers.seriesView(file));
  handle(IPC.updateSeries, (_e, file: string, change: SeriesChange) =>
    eventHandlers.updateSeries(file, change),
  );
  handle(IPC.addSeriesRoundFile, (e, file: string) =>
    eventHandlers.addSeriesRoundFile(file, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.deleteSeries, (_e, file: string) => eventHandlers.deleteSeries(file));
  handle(IPC.exportSeries, (e, file: string, kind: ExportKind, initials: boolean) =>
    eventHandlers.exportSeries(file, kind, initials, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.createEvent, (_e, setup: Parameters<typeof eventHandlers.create>[0]) =>
    eventHandlers.create(setup),
  );
  handle(
    IPC.createEventFromList,
    (
      _e,
      setup: Parameters<typeof eventHandlers.createFromList>[0],
      choices: Parameters<typeof eventHandlers.createFromList>[1],
    ) => eventHandlers.createFromList(setup, choices),
  );
  handle(IPC.openEventFile, (e) => eventHandlers.openFile(BrowserWindow.fromWebContents(e.sender)));
  handle(IPC.openRecentEvent, (_e, folder: string) => eventHandlers.openRecent(folder));
  handle(IPC.forgetEvent, (_e, folder: string) => eventHandlers.forget(folder));
  handle(IPC.moveOffer, () => eventHandlers.moveOffer());
  handle(IPC.moveEvents, () => eventHandlers.moveEvents());
  handle(IPC.moveNotNow, () => eventHandlers.moveNotNow());
  handle(IPC.checkTestTrial, (e) =>
    eventHandlers.checkTestTrial(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.manageEvents, () => manageHandlers.list());
  handle(IPC.removeCardScans, (_e, folders: string[]) => manageHandlers.removeCardScans(folders));
  handle(IPC.deleteEvents, (_e, chosen: { folder: string; code: string }[]) =>
    manageHandlers.deleteEvents(chosen),
  );
  handle(IPC.saveEventCopy, (e, folder: string) =>
    manageHandlers.saveCopy(folder, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.showEventFolder, (_e, folder: string) => manageHandlers.showInFolder(folder));
  handle(IPC.keepEvent, (_e, folder: string) => manageHandlers.keep(folder));
  handle(IPC.remindTidyLater, () => manageHandlers.remindLater());
  handle(IPC.currentEvent, () => eventHandlers.current());
  handle(
    IPC.updateSetup,
    (
      _e,
      setup: Parameters<typeof eventHandlers.updateSetup>[0],
      shorten?: Parameters<typeof eventHandlers.updateSetup>[1],
    ) => eventHandlers.updateSetup(setup, shorten),
  );
  handle(IPC.setupChanges, (_e, setup: Parameters<typeof eventHandlers.setupChanges>[0]) =>
    eventHandlers.setupChanges(setup),
  );
  handle(IPC.closeEvent, () => eventHandlers.close());
  handle(IPC.riders, () => eventHandlers.riders());
  handle(
    IPC.updateRider,
    (_e, number: number, change: Parameters<typeof eventHandlers.updateRider>[1]) =>
      eventHandlers.updateRider(number, change),
  );
  handle(IPC.classChange, (_e, number: number, classes: readonly string[]) =>
    eventHandlers.classChange(number, classes),
  );
  handle(IPC.addLateEntry, (_e, rider: Parameters<typeof eventHandlers.addLateEntry>[0]) =>
    eventHandlers.addLateEntry(rider),
  );
  handle(IPC.chooseEntryList, (e, forNewEvent?: unknown) =>
    eventHandlers.chooseEntryList(BrowserWindow.fromWebContents(e.sender), forNewEvent === true),
  );
  handle(IPC.entryPlaceState, () => entryPlaceState());
  handle(IPC.entryPlaceSignIn, () => attemptAsync('signing in to Entry Place', signIn));
  handle(IPC.entryPlaceCancelSignIn, () => cancelSignIn());
  handle(IPC.entryPlaceSignOut, () =>
    attemptAsync('signing out of Entry Place', async () => {
      await signOut();
      return null;
    }),
  );
  handle(IPC.entryPlaceEvents, () => attemptAsync('listing Entry Place events', entryPlaceEvents));
  handle(IPC.entryPlaceEntrants, (_e, eventId: unknown, forNewEvent: unknown) =>
    eventHandlers.entryPlaceEntrants(eventId, forNewEvent === true),
  );
  handle(IPC.saveSampleRiderList, (e) =>
    saveSampleRiderList(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.importRiders, (_e, choices: Parameters<typeof eventHandlers.importRiders>[0]) =>
    eventHandlers.importRiders(choices),
  );
  handle(IPC.cardDesk, () => eventHandlers.cardDesk());
  handle(IPC.scanStats, () => eventHandlers.scanStats());
  handle(IPC.saveCard, (_e, card: Parameters<typeof eventHandlers.saveCard>[0]) =>
    eventHandlers.saveCard(card),
  );
  handle(IPC.saveScan, (_e, scan: SaveScan) => eventHandlers.saveScan(scan));
  handle(IPC.keepUnreadCard, (_e, jpeg: unknown, full: unknown, info: unknown) =>
    eventHandlers.keepUnreadCard(jpeg, full, info),
  );
  handle(IPC.reviewQueue, () => eventHandlers.reviewQueue());
  handle(IPC.reviewedCards, () => eventHandlers.reviewedCards());
  handle(IPC.cardImage, (_e, path: string) => eventHandlers.cardImage(path));
  handle(IPC.decideScores, (_e, d: DecideScores) => eventHandlers.decideScores(d));
  handle(IPC.discardCard, (_e, c: CardKey) => eventHandlers.discardCard(c));
  handle(IPC.undoScan, (_e, c: CardKey) => eventHandlers.undoScan(c));
  handle(IPC.undoTyped, (_e, c: CardKey) => eventHandlers.undoTyped(c));
  handle(IPC.removeCard, (_e, c: RemoveCard) => eventHandlers.removeCard(c));
  handle(IPC.restoreCard, (_e, c: CardKey) => eventHandlers.restoreCard(c));
  handle(IPC.undoReview, (_e, u: UndoReview) => eventHandlers.undoReview(u));
  handle(IPC.setAutoSaving, (_e, v: AutoSavingSetting) => eventHandlers.setAutoSaving(v));
  handle(IPC.addPenalty, (_e, penalty: Parameters<typeof eventHandlers.addPenalty>[0]) =>
    eventHandlers.addPenalty(penalty),
  );
  handle(IPC.removePenalty, (_e, id: string) => eventHandlers.removePenalty(id));
  handle(IPC.results, () => eventHandlers.results());
  handle(IPC.saveResultsPlan, (_e, juniorInitials: boolean) =>
    eventHandlers.saveResultsPlan(juniorInitials),
  );
  handle(IPC.chooseResultsFolder, (e) =>
    eventHandlers.chooseResultsFolder(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.saveResults, (e, request: unknown) =>
    eventHandlers.saveResults(request, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.stopSavingResults, () => stopSavingResults());
  handle(IPC.openResultsFolder, () => eventHandlers.openResultsFolder());
  handle(IPC.riderSheetsPlan, (_e, request: unknown) => eventHandlers.riderSheetsPlan(request));
  handle(IPC.saveRiderSheets, (e, request: unknown) =>
    eventHandlers.saveRiderSheets(request, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.openExport, () => eventHandlers.openExport());
  handle(IPC.backupStatus, () => eventHandlers.backupStatus());
  handle(IPC.openBackupFolder, (_e, which: BackupFolder) => eventHandlers.openBackupFolder(which));
  handle(IPC.backupNow, () => eventHandlers.backupNow());
  handle(IPC.chooseBackupPlace, (e) =>
    eventHandlers.chooseBackupPlace(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.clearBackupPlace, () => eventHandlers.clearBackupPlace());
  handle(IPC.setBackupPhotos, (_e, on: boolean) => eventHandlers.setBackupPhotos(on));
  handle(IPC.preEventCheck, () => eventHandlers.preEventCheck());
  handle(IPC.restoreFromBackup, (e) =>
    eventHandlers.restoreFromBackup(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.importResultsFile, (e) =>
    eventHandlers.importResultsFile(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.saveForMove, (e) =>
    eventHandlers.saveForMove(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.showSavedFile, () => eventHandlers.showSavedFile());
  handle(IPC.markFinal, () => eventHandlers.markFinal());
  handle(IPC.reopenResults, (_e, reason: string) => eventHandlers.reopenResults(reason));
  handle(IPC.setClassNote, (_e, className: string, change: ClassNoteUpdate) =>
    eventHandlers.setClassNote(className, change),
  );
  handle(IPC.recordRideOff, (_e, change: unknown) => eventHandlers.recordRideOff(change));
  handle(IPC.clearRideOff, (_e, className: unknown, numbers: unknown) =>
    eventHandlers.clearRideOff(className, numbers),
  );
  handle(IPC.setCalledEarly, (_e, className: string, calledEarly: boolean) =>
    eventHandlers.setCalledEarly(className, calledEarly),
  );
  handle(IPC.labels, (_e, request: LabelRequest) => eventHandlers.labels(request));
  handle(IPC.saveLabels, (e, request: LabelRequest) =>
    eventHandlers.saveLabels(request, BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.saveLabelTestPage, (e) =>
    eventHandlers.saveLabelTestPage(BrowserWindow.fromWebContents(e.sender)),
  );
  handle(IPC.setLabelOffset, (_e, offset: LabelOffset) => eventHandlers.setLabelOffset(offset));
  handle(IPC.course, (_e, day?: number) => eventHandlers.course(day));
  handle(IPC.liveScores, () => eventHandlers.liveScores());
  handle(IPC.liveMessage, () => eventHandlers.liveMessage());
  handle(IPC.setLiveMessage, (_e, message: unknown) => eventHandlers.setLiveMessage(message));
  handle(IPC.logos, () => eventHandlers.logos());
  handle(IPC.chooseLogo, (e, role: 'event' | 'club' | 'sponsor', replace?: string) =>
    eventHandlers.chooseLogo(role, BrowserWindow.fromWebContents(e.sender), replace),
  );
  handle(IPC.dropLogo, (_e, role: 'event' | 'club' | 'sponsor', data: unknown, replace?: string) =>
    eventHandlers.dropLogo(role, data, replace),
  );
  handle(IPC.moveLogo, (_e, id: string, to: number) => eventHandlers.moveLogo(id, to));
  handle(IPC.removeLogo, (_e, id: string) => eventHandlers.removeLogo(id));
  handle(IPC.showLiveScores, () =>
    showLiveWindow(desk, RENDERER_DEV_URL, resultsLanguage(currentStore()?.setup)),
  );
  handle(IPC.closeLiveScores, () => closeLiveWindow());
  handle(IPC.liveWindowState, () => liveWindowState());
  handle(IPC.toggleLiveFullScreen, () => toggleLiveFullScreen());
  handle(IPC.updateStatus, () => updateStatus());
  handle(IPC.checkForUpdates, () => checkForUpdates());
  handle(IPC.restartToUpdate, () => restartToUpdate());
  handle(IPC.setUnsaved, (_e, on: unknown) => {
    unsaved = on === true;
  });
  handle(IPC.closeWindow, () => {
    unsaved = false;
    desk?.close();
  });
}

/** The desk window (the big screen is another window, see live.ts). */
let desk: BrowserWindow | null = null;

function createWindow(): void {
  const win = new BrowserWindow(
    testWindowOptions({
      ...openingSize(),
      show: false,
      title: 'tScore',
      // An installed copy takes its icon from tScore.exe; this covers running from source.
      ...(!app.isPackaged && { icon: join(__dirname, '../../build/icon.ico') }),
      autoHideMenuBar: true,
      webPreferences: {
        preload: join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
      },
    }),
  );

  desk = win;
  watchWindow(win, 'desk');
  sizeDesk(win);
  win.once('ready-to-show', () => {
    fillSmallScreen(win);
    showWindow(win);
  });
  // The big screen goes when the desk does, so closing the desk still quits tScore.
  // Unsaved changes: the desk asks Save / Don't save / Keep editing, then closes (or not).
  win.on('close', (event) => {
    if (!unsaved || quitting) return;
    event.preventDefault();
    win.webContents.send(IPC.closeRequested);
  });
  win.on('closed', () => {
    desk = null;
    closeLiveWindow();
  });

  // No remote content: external links open in the user's browser, never in the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (isAppPage(url)) return;
    event.preventDefault();
    log.warn('window kept on its page');
  });

  win.webContents.on('render-process-gone', (_event, details) => {
    log.error('render-process-gone', details);
    if (details.reason !== 'clean-exit') win.reload();
  });

  // The scan desk's practice cards stand in for a camera in automated tests only (#232).
  const practice = !app.isPackaged && !!process.env['TSCORE_TEST_PRACTICE_CARDS'];
  // Marking corners on the scan desk is hidden (#158); this brings it back, for tests or support.
  const deskCorners = process.env['TSCORE_DESK_CORNERS'] === '1';
  const query: Record<string, string> = {
    lang: uiLanguage(),
    // The laptop's region, for dates and times on screen and a new event's region (#65).
    region: laptopRegion(),
    ...(practice && { practice: '1' }),
    ...(deskCorners && { deskCorners: '1' }),
  };
  if (RENDERER_DEV_URL && !app.isPackaged) {
    void win.loadURL(`${RENDERER_DEV_URL}?${new URLSearchParams(query).toString()}`);
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'), { query });
  }
}

if (!app.requestSingleInstanceLock()) {
  log.info('another copy of tScore is already running: showing it, and this one closes');
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = desk;
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  // Right-click in any window: spelling suggestions, Add to dictionary, Cut / Copy / Paste.
  app.on('web-contents-created', (_event, contents) => {
    contents.on('context-menu', (_e, params) => {
      const template = contextMenuTemplate(params, t, {
        replaceMisspelling: (word) => contents.replaceMisspelling(word),
        addToDictionary: (word) => contents.session.addWordToSpellCheckerDictionary(word),
      });
      if (template.length > 0) Menu.buildFromTemplate(template).popup();
    });
  });

  void app.whenReady().then(() => {
    limitPermissions();
    registerIpc();
    startDiagnostics(eventsDir);
    startBackups(currentStore);
    createWindow();
    startUpdates((status) => desk?.webContents.send(IPC.updateStatusChanged, status));
    clearWebCache();
  });

  app.on('window-all-closed', () => app.quit());
  // Quitting (e.g. from the menu) with unsaved changes asks the same question as closing the
  // window. Automated tests quit at the end of each test whatever is on screen.
  app.on('before-quit', (event) => {
    if (unsaved && desk && !(testUserData && !app.isPackaged)) {
      event.preventDefault();
      desk.webContents.send(IPC.closeRequested);
      return;
    }
    quitting = true;
  });
  // Close the event file cleanly. (A crash is safe too: every save is already committed.)
  app.on('will-quit', () => {
    closeEvents();
    log.info('tScore closing', { pid: process.pid });
  });
}
