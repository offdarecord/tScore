/**
 * Where tScore keeps things on this laptop (#388), for the list in About. Pure: main passes in
 * the folders it has worked out (places() and app.getPath), so a test can say which lines show.
 */
import type { Place } from '../shared/ipc';

export interface PlaceFolders {
  /** Where events are saved (with Series inside). */
  readonly eventsDir: string;
  /** Where each backup is also copied for the cloud to pick up, or null when not in use. */
  readonly backupsCopyDir: string | null;
  /** This laptop's settings, taught card types and card-setup photos (userData). */
  readonly settingsDir: string;
  /** The log file this session writes to. */
  readonly logFile: string;
  /** The folder the log file is in. */
  readonly logDir: string;
}

/** A place in About, with the folder its Open folder button opens. */
export interface PlaceToOpen extends Place {
  readonly folder: string;
}

/** The places to list, in order: the cloud-backups line only when that folder is in use. */
export function placeList(f: PlaceFolders): PlaceToOpen[] {
  return [
    { id: 'events', path: f.eventsDir, folder: f.eventsDir },
    ...(f.backupsCopyDir
      ? [{ id: 'backups' as const, path: f.backupsCopyDir, folder: f.backupsCopyDir }]
      : []),
    { id: 'settings', path: f.settingsDir, folder: f.settingsDir },
    { id: 'log', path: f.logFile, folder: f.logDir },
  ];
}
