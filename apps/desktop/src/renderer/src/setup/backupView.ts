import type { BackupStatus, SyncService, WordsRef } from '../../../shared/ipc';

/** How a copy is doing: fine, needs a look, or failed (#307). Never shown by colour alone. */
export type Tone = 'ok' | 'warn' | 'bad';

/** The messages an "Off this laptop" line can show, under `backup.off.`. */
export type OffKey =
  | `${'cloud' | 'synced'}${'Last' | 'Every' | 'Failed'}`
  | `drive${'Last' | 'Every' | 'Missing' | 'Failed'}`
  | 'none';

/** One line of the "Off this laptop" row: a copy, or the lack of one. */
export interface OffLaptopLine {
  readonly kind: 'cloud' | 'drive' | 'none';
  readonly tone: Tone;
  /** The message key, under `backup.off.`, and its values. */
  readonly key: OffKey;
  readonly values: Record<string, string>;
  /** The folder the copy goes to, shown on hover and in the row's menu, never printed. */
  readonly path?: string;
  /** Why the last copy there failed. */
  readonly problem?: WordsRef;
}

export interface CopiesView {
  /** The card's verdict: is this event safe if the laptop dies? */
  readonly verdict: Tone;
  readonly off: readonly OffLaptopLine[];
  /** How prominent "Add USB or drive…" is: the main button, a quieter one, or not offered. */
  readonly addDrive: 'main' | 'quiet' | null;
}

/** A short name for a drive: its letter on Windows, its volume name on a Mac, else the folder. */
export function driveLabel(path: string): string {
  const letter = /^([A-Za-z]:)/.exec(path);
  if (letter?.[1]) return letter[1].toUpperCase();
  const volume = /^\/Volumes\/([^/]+)/.exec(path);
  if (volume?.[1]) return volume[1];
  return path.split(/[\\/]/).filter(Boolean).at(-1) ?? path;
}

/**
 * What the "Copies of this event" card shows (#307): one line per copy off this laptop, the
 * verdict, and how to add a USB stick or drive. It names a cloud service only when tScore found
 * one, and assumes none.
 */
export function copiesView(
  status: BackupStatus,
  clock: (iso: string) => string,
  service: (s: SyncService) => string,
): CopiesView {
  const off: OffLaptopLine[] = [];
  if (status.documentsCopy) {
    const name = status.documentsCopySyncedBy ? service(status.documentsCopySyncedBy) : undefined;
    const values: Record<string, string> = { ...(name && { service: name }) };
    if (status.documentsProblem) {
      off.push({
        kind: 'cloud',
        tone: 'bad',
        key: name ? 'cloudFailed' : 'syncedFailed',
        values,
        path: status.documentsCopy,
        problem: status.documentsProblem,
      });
    } else {
      const last = status.documentsLastAt;
      off.push({
        kind: 'cloud',
        tone: 'ok',
        key: `${name ? 'cloud' : 'synced'}${last ? 'Last' : 'Every'}` as const,
        values: { ...values, ...(last && { time: clock(last) }) },
        path: status.documentsCopy,
      });
    }
  }
  if (status.secondPlace) {
    const drive = driveLabel(status.secondPlace);
    const path = status.secondPlace;
    if (status.secondPlaceAvailable === false) {
      off.push({ kind: 'drive', tone: 'warn', key: 'driveMissing', values: { drive }, path });
    } else if (status.secondProblem) {
      off.push({
        kind: 'drive',
        tone: 'bad',
        key: 'driveFailed',
        values: { drive },
        path,
        problem: status.secondProblem,
      });
    } else {
      const last = status.secondLastAt;
      off.push({
        kind: 'drive',
        tone: 'ok',
        key: last ? 'driveLast' : 'driveEvery',
        values: { drive, ...(last && { time: clock(last) }) },
        path,
      });
    }
  }
  if (off.length === 0) {
    off.push({ kind: 'none', tone: 'warn', key: 'none', values: {} });
  }
  const verdict: Tone = off.some((l) => l.tone === 'bad')
    ? 'bad'
    : off.some((l) => l.tone === 'ok')
      ? off.some((l) => l.tone === 'warn')
        ? 'warn'
        : 'ok'
      : 'warn';
  const addDrive = status.secondPlace ? null : status.documentsCopy ? 'quiet' : 'main';
  return { verdict, off, addDrive };
}
