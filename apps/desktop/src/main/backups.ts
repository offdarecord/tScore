/**
 * Automatic backups of the open event (ADR 0005).
 *
 * Every change to an event is audited, so the audit log's latest number says whether anything
 * changed. After a change, a backup is made at most every five minutes, and always as the event
 * closes. Each backup goes in the event's own `backups\` folder (the newest 20 automatic ones
 * kept; named ones never pruned), and is copied to a second place if the desk chose one: a USB
 * stick or another drive, so a dead laptop doesn't take the event with it. Card photos go to
 * every copy off this laptop only if the desk turns that on.
 *
 * The second place belongs to this laptop, not the event, so it lives in the app's settings.
 *
 * When Documents is synced and events are kept out of it (#168), each backup is also copied to
 * Documents\tScore backups\<event>: one complete, consistent file, never a live event, so the
 * sync service only ever uploads whole copies. Card photos go too only if the desk turns that
 * on (they're the bulk, and they show riders' names).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BACKUPS_FOLDER, copyBackup, type EventStore } from '@tscore/store';
import { app } from 'electron';
import log from 'electron-log/main';
import { places } from './places';
import type { BackupStatus, WordsRef } from '../shared/ipc';

const EVERY_MS = 5 * 60_000;
const CHECK_MS = 60_000;
const KEEP = 20;

interface Seen {
  folder: string;
  mark: number;
  at: number;
}

let seen: Seen | null = null;
let last: { at: string; file: string; secondCopy: boolean; problem?: WordsRef } | null = null;

/** Each copy off this laptop, for the open event: when it last worked, or why it failed (#307). */
interface CopyResult {
  readonly folder: string;
  readonly at?: string;
  readonly problem?: WordsRef;
}
let secondCopy: CopyResult | null = null;
let documentsCopy: CopyResult | null = null;

/** The last time the open event was saved as one file, this session (#307). */
let savedAsFile: { folder: string; file: string; at: string } | null = null;

/** Note the event was saved as one file, for the card's "Last saved as a file" line. */
export function noteSavedAsFile(folder: string, file: string): void {
  savedAsFile = { folder, file, at: new Date().toISOString() };
}

/** The file the open event was last saved as, for Show in folder (#307). */
export function lastSavedFile(folder: string): string | null {
  return savedAsFile?.folder === folder ? savedAsFile.file : null;
}

function result(folder: string, at: string, problem: WordsRef | undefined, was: CopyResult | null) {
  return problem === undefined
    ? { folder, at }
    : { folder, problem, ...(was?.folder === folder && was.at && { at: was.at }) };
}

const settingsFile = () => join(app.getPath('userData'), 'backup.json');

interface BackupSettings {
  /** The second place, if chosen. */
  readonly folder?: string;
  /** Copy card photos with the backups copied to Documents (#168). */
  readonly photos?: boolean;
}

function settings(): BackupSettings {
  try {
    const data = JSON.parse(readFileSync(settingsFile(), 'utf8')) as Record<string, unknown>;
    return {
      ...(typeof data['folder'] === 'string' && data['folder'] && { folder: data['folder'] }),
      ...(data['photos'] === true && { photos: true }),
    };
  } catch {
    // Never saved, or damaged: no second place is chosen.
    return {};
  }
}

function saveSettings(next: BackupSettings): void {
  writeFileSync(settingsFile(), JSON.stringify(next), 'utf8');
}

/** The second place for backups on this laptop, if one is chosen. */
export function secondPlace(): string | null {
  return settings().folder ?? null;
}

export function setSecondPlace(folder: string | null): void {
  const { photos } = settings();
  saveSettings({ ...(folder && { folder }), ...(photos && { photos }) });
}

/** Card photos go with the backups copied to Documents (off unless the desk turns it on). */
export function setBackupPhotos(on: boolean): void {
  const { folder } = settings();
  saveSettings({ ...(folder && { folder }), ...(on && { photos: true }) });
}

/** Why a copy failed: the words for the desk, and the system's error code for the log. */
interface CopyProblem {
  readonly words: WordsRef;
  readonly code?: string;
}

const copyFailed = (place: string, err: unknown): CopyProblem => {
  const { code, name, message } = err as NodeJS.ErrnoException;
  return {
    words: { key: 'errors.BACKUP_COPY_FAILED', values: { place, problem: message } },
    code: code ?? name,
  };
};

/** A failed copy for the log (#604): which place by its kind, never its path. */
const copyLine = (place: 'second' | 'documents', problem: CopyProblem | undefined) =>
  problem
    ? [
        {
          place,
          reason: problem.words.key.replace('errors.', ''),
          ...(problem.code && { code: problem.code }),
        },
      ]
    : [];

/** Copy a backup to the second place, keeping the newest automatic ones there too. */
function copyToSecondPlace(store: EventStore, file: string): CopyProblem | undefined {
  const place = secondPlace();
  if (!place) return undefined;
  if (!existsSync(place)) {
    return { words: { key: 'errors.BACKUP_PLACE_MISSING', values: { place } } };
  }
  try {
    copyBackup(join(place, BACKUPS_FOLDER), store.folder, file, {
      keep: KEEP,
      photos: settings().photos === true,
    });
    return undefined;
  } catch (err) {
    return copyFailed(place, err);
  }
}

/** Copy a backup to Documents\tScore backups, when events are kept out of a synced Documents. */
function copyToDocuments(store: EventStore, file: string): CopyProblem | undefined {
  const place = places().backupsCopyDir;
  if (!place) return undefined;
  try {
    copyBackup(place, store.folder, file, { keep: KEEP, photos: settings().photos === true });
    return undefined;
  } catch (err) {
    return copyFailed(place, err);
  }
}

/** Back up now. `label` "auto" is pruned to the newest 20; any other label is kept. */
export function backUp(store: EventStore, label = 'auto'): string {
  const started = performance.now();
  const file = store.backup(label, KEEP);
  // How long the file took, apart from its copies: it waits on the disk, which can stall (#461).
  const ms = Math.round(performance.now() - started);
  const secondProblem = copyToSecondPlace(store, file);
  const documentsProblem = copyToDocuments(store, file);
  const problem = (secondProblem ?? documentsProblem)?.words;
  const at = new Date().toISOString();
  const second = secondPlace();
  secondCopy = second ? result(store.folder, at, secondProblem?.words, secondCopy) : null;
  const documents = places().backupsCopyDir;
  documentsCopy = documents
    ? result(store.folder, at, documentsProblem?.words, documentsCopy)
    : null;
  last = {
    at,
    file,
    secondCopy: secondPlace() !== null && secondProblem === undefined,
    ...(problem !== undefined && { problem }),
  };
  seen = { folder: store.folder, mark: store.changeMark(), at: Date.now() };
  const { eventId } = store;
  const failed = [...copyLine('second', secondProblem), ...copyLine('documents', documentsProblem)];
  if (failed.length > 0) {
    log.warn('backup made, but not copied everywhere', { eventId, label, ms, failed });
  } else log.info('backup made', { eventId, label, ms, secondCopy: last.secondCopy });
  return file;
}

/** Back up if anything changed since the last backup (or since the event was opened). */
function backUpIfChanged(store: EventStore, force: boolean): void {
  const mark = store.changeMark();
  if (!seen || seen.folder !== store.folder) {
    // Just opened: nothing to back up until something changes.
    seen = { folder: store.folder, mark, at: Date.now() };
    return;
  }
  if (mark === seen.mark) return;
  if (!force && Date.now() - seen.at < EVERY_MS) return;
  backUp(store);
}

/** Run before an event closes: back it up if it changed. Never stops it closing. */
export function beforeClose(store: EventStore): void {
  try {
    backUpIfChanged(store, true);
  } catch (err) {
    log.error('backup on close failed', err);
  }
  seen = null;
}

/** Check every minute whether the open event needs a backup. */
export function startBackups(current: () => EventStore | null): void {
  setInterval(() => {
    const store = current();
    if (!store) return;
    try {
      backUpIfChanged(store, false);
    } catch (err) {
      log.error('automatic backup failed', err);
    }
  }, CHECK_MS);
}

export function backupStatus(store: EventStore): BackupStatus {
  const place = secondPlace();
  const { backupsCopyDir, documentsSyncedBy } = places();
  const backups = existsSync(join(store.folder, 'backups'))
    ? readdirSync(join(store.folder, 'backups')).filter((f) => f.endsWith('.sqlite')).length
    : 0;
  return {
    folder: store.folder,
    backups,
    ...(last && last.file.startsWith(store.folder) && { lastAt: last.at }),
    ...(place && { secondPlace: place, secondPlaceAvailable: existsSync(place) }),
    ...(last?.problem && last.file.startsWith(store.folder) && { problem: last.problem }),
    ...copyStatus('second', secondCopy, store.folder),
    ...copyStatus('documents', documentsCopy, store.folder),
    ...(savedAsFile?.folder === store.folder && { savedAsFileAt: savedAsFile.at }),
    ...((place || backupsCopyDir) && { documentsCopyPhotos: settings().photos === true }),
    ...(backupsCopyDir && {
      documentsCopy: backupsCopyDir,
      ...(documentsSyncedBy && { documentsCopySyncedBy: documentsSyncedBy }),
    }),
  };
}

/** A copy's last time and problem, for the event that made it. */
function copyStatus(which: 'second' | 'documents', copy: CopyResult | null, folder: string) {
  if (copy?.folder !== folder) return {};
  return {
    ...(copy.at && { [`${which}LastAt`]: copy.at }),
    ...(copy.problem && { [`${which}Problem`]: copy.problem }),
  };
}
