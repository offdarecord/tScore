/**
 * Copying a backup somewhere else: a second place (a USB stick) or, when Documents is synced,
 * Documents\tScore backups (#168). Each backup is already one consistent file, so a sync
 * service only ever uploads complete copies, never a live event.
 *
 * Laid out as `<root>\<event folder name>\<backup>.sqlite`, the newest `keep` automatic ones
 * kept (named ones never pruned), with the card photos in `cards\` if asked for.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
} from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

export interface BackupCopyOptions {
  /** Automatic backups kept there. */
  readonly keep: number;
  /** Copy the event's card photos too (only ones not there yet, or changed in size). */
  readonly photos?: boolean;
}

/** Copy `backupFile` of the event in `eventFolder` to `<root>\<event>\`. Returns the copy. */
export function copyBackup(
  root: string,
  eventFolder: string,
  backupFile: string,
  options: BackupCopyOptions,
): string {
  const dir = join(root, basename(eventFolder));
  mkdirSync(dir, { recursive: true });
  const target = join(dir, basename(backupFile));
  copyThenRename(backupFile, target);
  const autos = readdirSync(dir)
    .filter((f) => f.endsWith('-auto.sqlite'))
    .sort();
  for (const old of autos.slice(0, Math.max(0, autos.length - options.keep))) {
    rmSync(join(dir, old));
  }
  if (options.photos) copyPhotos(join(eventFolder, 'cards'), join(dir, 'cards'));
  return target;
}

/** Copy via a temporary name, so a sync service never uploads half a file. */
function copyThenRename(from: string, to: string): void {
  const tmp = `${to}.tmp`;
  copyFileSync(from, tmp);
  renameSync(tmp, to);
}

function copyPhotos(from: string, to: string): void {
  if (!existsSync(from)) return;
  for (const file of walk(from)) {
    const target = join(to, relative(from, file));
    const there = statSync(target, { throwIfNoEntry: false });
    if (there?.size === statSync(file).size) continue;
    mkdirSync(dirname(target), { recursive: true });
    copyThenRename(file, target);
  }
}

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}
