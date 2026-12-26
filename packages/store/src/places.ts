/**
 * Where events live, and whether a folder is synced to the cloud (#168).
 *
 * A live event is three SQLite files that only make sense together (the file, its `-wal` and
 * `-shm`). A sync service uploads each on its own timing, so the cloud copy can be a mix of two
 * moments, two laptops on one account can overwrite each other, and an upload can hold a file
 * while the desk is saving. So when Documents is synced (OneDrive's "back up your folders" is on
 * by default on many new Windows laptops), live events are kept in a `tScore` folder in the
 * user's home folder instead, which Known Folder Move never redirects, and only closed,
 * consistent backups go to Documents.
 *
 * Nothing here reads the registry or the real environment itself: the app passes them in, so
 * tests can describe any laptop.
 */
import { existsSync, readdirSync, statSync } from 'node:fs';
import { posix, win32 } from 'node:path';

/** The sync services tScore recognises. */
export type SyncService = 'onedrive' | 'dropbox' | 'googleDrive' | 'icloud';

/** What tScore knows about this laptop's synced folders. */
export interface SyncEnvironment {
  /** The process environment (OneDrive sets `OneDrive`, `OneDriveConsumer`, `OneDriveCommercial`). */
  readonly env: Readonly<Record<string, string | undefined>>;
  /** OneDrive folders from the registry (Windows), read by the app. Tests pass their own. */
  readonly registryFolders?: readonly string[];
  /** Defaults to this laptop's. */
  readonly platform?: NodeJS.Platform;
  /**
   * The folder with any links followed (a Mac's Documents can live in iCloud Drive). Defaults
   * to the folder as given.
   */
  readonly realPath?: (path: string) => string;
  /** Whether a marker file exists (Dropbox's `.dropbox`). Defaults to the real file system. */
  readonly isFile?: (path: string) => boolean;
}

/** The environment variables OneDrive sets to its folders. */
export const ONEDRIVE_VARIABLES = ['OneDrive', 'OneDriveConsumer', 'OneDriveCommercial'] as const;

/** The folder events go in, inside Documents or the home folder. */
export const EVENTS_FOLDER = 'tScore';
/** Closed copies of backups, inside Documents, when events are kept out of it. */
export const BACKUPS_FOLDER = 'tScore backups';

const pathFor = (platform: NodeJS.Platform) => (platform === 'win32' ? win32 : posix);

/** `folder` is `root` or inside it (Windows paths compared without case). */
export function isInside(folder: string, root: string, platform = process.platform): boolean {
  const p = pathFor(platform);
  const rel = p.relative(fold(p.resolve(root), platform), fold(p.resolve(folder), platform));
  return rel === '' || (!rel.startsWith('..') && !p.isAbsolute(rel));
}

const fold = (path: string, platform: NodeJS.Platform) =>
  platform === 'win32' ? path.toLowerCase() : path;

/**
 * OneDrive's folders on this laptop: from its environment variables and, on Windows, the
 * registry (`HKCU\Software\Microsoft\OneDrive\Accounts\*\UserFolder`), personal and business.
 */
export function oneDriveFolders(e: SyncEnvironment): string[] {
  const p = pathFor(e.platform ?? process.platform);
  const found = [
    ...ONEDRIVE_VARIABLES.map((name) => e.env[name]),
    ...(e.registryFolders ?? []),
  ].filter((f): f is string => typeof f === 'string' && f.trim() !== '' && p.isAbsolute(f.trim()));
  return [...new Set(found.map((f) => f.trim()))];
}

/**
 * The OneDrive folders in `reg query HKCU\Software\Microsoft\OneDrive\Accounts /s /v UserFolder`
 * output: one `UserFolder    REG_SZ    C:\Users\…\OneDrive` line per signed-in account.
 */
export function parseOneDriveRegistry(output: string): string[] {
  // Trim first and take the folder as the rest of the line, so no pattern can backtrack over
  // long runs of spaces (CodeQL: slow regular expression on registry output).
  return output
    .split(/\r?\n/)
    .map((line) => {
      const text = line.trim();
      const head = /^UserFolder[ \t]+REG_(?:EXPAND_)?SZ[ \t]+/i.exec(text);
      return head ? text.slice(head[0].length) : undefined;
    })
    .filter((f): f is string => f !== undefined && f !== '');
}

/** Folder names each service uses, wherever it keeps its folder (Windows and Mac). */
const NAMED: readonly { readonly service: SyncService; readonly name: RegExp }[] = [
  // "OneDrive", "OneDrive - Example Club", and the Mac's "OneDrive-Personal".
  { service: 'onedrive', name: /^onedrive($|[ -])/i },
  // "Dropbox", "Dropbox (Personal)", "Dropbox (Example Club)".
  { service: 'dropbox', name: /^dropbox($| \()/i },
  // The Mac's ~/Library/CloudStorage/GoogleDrive-<account>, and older "Google Drive" folders.
  { service: 'googleDrive', name: /^(google ?drive($|-))/i },
  // Windows' iCloudDrive, and the Mac's ~/Library/Mobile Documents/com~apple~CloudDocs.
  { service: 'icloud', name: /^(icloud ?drive|com~apple~clouddocs|mobile documents)$/i },
];

/**
 * The sync service that keeps `folder` in the cloud, or null if none is known: inside a
 * OneDrive folder, inside a folder a service names its own, or below Dropbox's marker file.
 */
export function syncedBy(folder: string, e: SyncEnvironment): SyncService | null {
  const p = pathFor(e.platform ?? process.platform);
  const full = p.resolve(folder);
  const real = e.realPath?.(full) ?? full;
  return syncedPath(full, e) ?? (real !== full ? syncedPath(real, e) : null);
}

function syncedPath(full: string, e: SyncEnvironment): SyncService | null {
  const platform = e.platform ?? process.platform;
  const p = pathFor(platform);
  if (oneDriveFolders(e).some((root) => isInside(full, root, platform))) return 'onedrive';
  const { root } = p.parse(full);
  const parts = full.slice(root.length).split(p.sep).filter(Boolean);
  for (const [i, part] of parts.entries()) {
    const named = NAMED.find((n) => n.name.test(part));
    if (named) return named.service;
    // Google Drive for desktop's own drive: G:\My Drive.
    if (platform === 'win32' && i === 0 && /^my drive$/i.test(part)) return 'googleDrive';
  }
  // A file, not the Mac's ~/.dropbox settings folder.
  const isFile = e.isFile ?? realFile;
  for (let dir = full; ; dir = p.dirname(dir)) {
    if (isFile(p.join(dir, '.dropbox'))) return 'dropbox';
    if (p.dirname(dir) === dir) break;
  }
  return null;
}

const realFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() === true;

/**
 * The services set up on this laptop that a file can be shared from by a link, for a problem
 * report too big to email: signed in, as far as their own files say.
 */
export function shareServices(home: string, e: SyncEnvironment): SyncService[] {
  const platform = e.platform ?? process.platform;
  const p = pathFor(platform);
  const found = new Set<SyncService>();
  if (platform === 'win32') {
    const roaming = e.env['APPDATA'] ?? p.join(home, 'AppData', 'Roaming');
    const local = e.env['LOCALAPPDATA'] ?? p.join(home, 'AppData', 'Local');
    // Dropbox writes info.json once an account is linked.
    if ([roaming, local].some((dir) => existsSync(p.join(dir, 'Dropbox', 'info.json')))) {
      found.add('dropbox');
    }
    if (existsSync(p.join(local, 'Google', 'DriveFS'))) found.add('googleDrive');
    // Windows sets plain `OneDrive` with nobody signed in, so that one alone doesn't count.
    const { OneDriveConsumer, OneDriveCommercial } = e.env;
    if (e.registryFolders?.length || OneDriveConsumer || OneDriveCommercial) found.add('onedrive');
  } else {
    if (existsSync(p.join(home, '.dropbox', 'info.json'))) found.add('dropbox');
    for (const folder of foldersIn(p.join(home, 'Library', 'CloudStorage'))) {
      const named = NAMED.find((n) => n.name.test(folder));
      if (named) found.add(named.service);
    }
  }
  return (['dropbox', 'googleDrive', 'onedrive'] as const).filter((s) => found.has(s));
}

function foldersIn(dir: string): string[] {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

/** Where this laptop's events go, worked out from its Documents and home folders. */
export interface EventPlaces {
  /** Where events are saved and new ones made. */
  readonly eventsDir: string;
  /** Documents\tScore, when events are kept elsewhere: older events may still be there. */
  readonly oldEventsDir: string | null;
  /** Documents\tScore backups, for closed copies, when events are kept out of Documents. */
  readonly backupsCopyDir: string | null;
  /** The service that syncs Documents, if any. */
  readonly documentsSyncedBy: SyncService | null;
}

/**
 * Documents\tScore, unless Documents is synced: then the home folder's tScore folder (if that
 * isn't synced too), with closed backups copied to Documents\tScore backups.
 */
export function eventPlaces(documents: string, home: string, e: SyncEnvironment): EventPlaces {
  const p = pathFor(e.platform ?? process.platform);
  const inDocuments = p.join(documents, EVENTS_FOLDER);
  const service = syncedBy(documents, e);
  if (!service || syncedBy(home, e) !== null) {
    return {
      eventsDir: inDocuments,
      oldEventsDir: null,
      backupsCopyDir: null,
      documentsSyncedBy: service,
    };
  }
  return {
    eventsDir: p.join(home, EVENTS_FOLDER),
    oldEventsDir: inDocuments,
    backupsCopyDir: p.join(documents, BACKUPS_FOLDER),
    documentsSyncedBy: service,
  };
}
