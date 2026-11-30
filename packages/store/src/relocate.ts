/**
 * Copying a closed event folder to a new place and proving the copy is good before anything is
 * removed (#168): the one-time move of events out of a synced Documents folder.
 *
 * The event file is copied through SQLite (`VACUUM INTO`), so the copy is one consistent file
 * holding everything, including what was still in the `-wal`. Everything else in the folder
 * (card photos, backups, exports) is copied byte for byte and compared by size and SHA-256.
 * Then the copy is opened read-only and checked: SQLite's full integrity check, a version this
 * tScore reads, the same event, and the same latest change as the original.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { EVENT_FILE } from './event-store.js';
import { SCHEMA_VERSION } from './migrations.js';

/** The event folders directly inside `dir` (folders with an event file), by name. */
export function eventFoldersIn(dir: string): string[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  return names
    .sort()
    .map((n) => join(dir, n))
    .filter(
      (f) =>
        statSync(f, { throwIfNoEntry: false })?.isDirectory() &&
        statSync(join(f, EVENT_FILE), { throwIfNoEntry: false })?.isFile(),
    );
}

/** A copy that can't be trusted. The message says which file and why, never what's in it. */
export class CopyCheckError extends Error {}

/** What identifies an event file's contents: its event and its latest audited change. */
interface Fingerprint {
  readonly id: string;
  readonly mark: number;
}

function fingerprint(db: DatabaseSync): Fingerprint {
  const row = db.prepare('SELECT id FROM event').get() as { id: string } | undefined;
  if (!row) throw new CopyCheckError('the event file has no event in it');
  const seq = db.prepare('SELECT MAX(seq) AS seq FROM audit_event').get() as {
    seq: number | null;
  };
  return { id: row.id, mark: seq.seq ?? 0 };
}

/**
 * Copy the closed event in `from` to the new folder `to` (which must not exist), and check the
 * copy. Throws if anything doesn't match; the caller removes `to` again.
 */
export function copyEventFolder(from: string, to: string): void {
  mkdirSync(to, { recursive: false });
  // 1. The event file, through SQLite.
  const source = new DatabaseSync(join(from, EVENT_FILE));
  let original: Fingerprint;
  try {
    source.exec('PRAGMA busy_timeout = 5000');
    original = fingerprint(source);
    source.prepare('VACUUM INTO ?').run(join(to, EVENT_FILE));
  } finally {
    source.close();
  }
  // 2. Everything else, byte for byte. The event's own -wal and -shm are in the copy already.
  for (const file of walk(from)) {
    const path = relative(from, file);
    if (path === EVENT_FILE || path.startsWith(`${EVENT_FILE}-`)) continue;
    const target = join(to, path);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
    if (statSync(target).size !== statSync(file).size || sha256(target) !== sha256(file)) {
      throw new CopyCheckError(`${path.split(sep).join('/')} didn't copy exactly`);
    }
  }
  // 3. The copy opens, passes SQLite's full check, and is the same event at the same point.
  const copy = new DatabaseSync(join(to, EVENT_FILE), { readOnly: true });
  try {
    const check = copy.prepare('PRAGMA integrity_check').all() as { integrity_check: string }[];
    const problems = check.map((r) => r.integrity_check).filter((r) => r !== 'ok');
    if (problems.length) throw new CopyCheckError(`the copy failed its check (${problems[0]})`);
    const { user_version: version } = copy.prepare('PRAGMA user_version').get() as {
      user_version: number;
    };
    if (version > SCHEMA_VERSION) throw new CopyCheckError('it was saved by a newer tScore');
    const copied = fingerprint(copy);
    if (copied.id !== original.id || copied.mark !== original.mark) {
      throw new CopyCheckError("the copy doesn't match the original");
    }
  } finally {
    copy.close();
  }
}

const sha256 = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}
