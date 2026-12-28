/**
 * Where this laptop's events live (#168): Documents\tScore, or the home folder's tScore folder
 * when Documents is synced (OneDrive, iCloud Drive…), and the one-time offer to move events
 * still in Documents. The rules are in @tscore/store's places.ts; this reads the laptop.
 *
 * Automated tests describe their own laptop with TSCORE_TEST_DOCUMENTS and TSCORE_TEST_HOME
 * (and the OneDrive variables). With only TSCORE_TEST_EVENTS_DIR, events go there and Documents
 * isn't looked at. Either way the registry is never read.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  eventPlaces,
  isInside,
  parseOneDriveRegistry,
  shareServices,
  syncedBy,
  type EventPlaces,
  type SyncEnvironment,
  type SyncService,
} from '@tscore/store';
import { app } from 'electron';

/** A test setting, only honoured when running from source. */
const testing = (name: string): string | undefined =>
  app.isPackaged ? undefined : process.env[name] || undefined;

let registry: string[] | null = null;

/** OneDrive's account folders from the registry (Windows only), read once. */
function registryFolders(): string[] {
  if (registry) return registry;
  registry = [];
  // Automated tests describe their laptop themselves: the real registry is never read.
  const test = testing('TSCORE_TEST_DOCUMENTS') ?? testing('TSCORE_TEST_EVENTS_DIR');
  if (process.platform !== 'win32' || test) return registry;
  try {
    const out = execFileSync(
      'reg',
      ['query', 'HKCU\\Software\\Microsoft\\OneDrive\\Accounts', '/s', '/v', 'UserFolder'],
      { encoding: 'utf8', timeout: 3000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    registry = parseOneDriveRegistry(out);
  } catch {
    // No OneDrive account on this laptop.
  }
  return registry;
}

function realPath(path: string): string {
  try {
    return realpathSync.native(path);
  } catch {
    // Doesn't exist yet: the path as given.
    return path;
  }
}

/** This laptop's synced folders, for working out whether a folder is synced. */
export function syncEnvironment(): SyncEnvironment {
  return { env: process.env, registryFolders: registryFolders(), realPath };
}

let cached: EventPlaces | null = null;

/** Where events are saved, older events may be, and closed backups are copied. */
export function places(): EventPlaces {
  if (cached) return cached;
  const testDocuments = testing('TSCORE_TEST_DOCUMENTS');
  const testEvents = testing('TSCORE_TEST_EVENTS_DIR');
  if (testEvents && !testDocuments) {
    cached = {
      eventsDir: testEvents,
      oldEventsDir: null,
      backupsCopyDir: null,
      documentsSyncedBy: null,
    };
  } else {
    cached = eventPlaces(
      testDocuments ?? app.getPath('documents'),
      testing('TSCORE_TEST_HOME') ?? app.getPath('home'),
      syncEnvironment(),
    );
  }
  return cached;
}

/** The service that syncs `folder`, if any. */
export function folderSyncedBy(folder: string): SyncService | null {
  return syncedBy(folder, syncEnvironment());
}

/** The services set up on this laptop that a big file can be shared from, looked up each time. */
export function servicesToShareWith(): SyncService[] {
  const testHome = testing('TSCORE_TEST_HOME');
  if (testHome) return shareServices(testHome, { env: {} });
  if (testing('TSCORE_TEST_EVENTS_DIR')) return [];
  return shareServices(app.getPath('home'), syncEnvironment());
}

/** `folder` is in the old events folder (Documents\tScore, when Documents is synced). */
export function inOldEventsFolder(folder: string): boolean {
  const old = places().oldEventsDir;
  return old !== null && isInside(folder, old);
}

const answerFile = () => join(app.getPath('userData'), 'events-place.json');

/** The desk chose "Not now" for moving events out of Documents. */
export function movedNotNow(): boolean {
  try {
    const data = JSON.parse(readFileSync(answerFile(), 'utf8')) as { notNow?: unknown };
    return typeof data.notNow === 'string';
  } catch {
    // Never answered, or damaged: ask again.
    return false;
  }
}

/** Remember "Not now", so the desk isn't asked again at every start. */
export function rememberNotNow(): void {
  writeFileSync(answerFile(), JSON.stringify({ notNow: new Date().toISOString() }), 'utf8');
}
