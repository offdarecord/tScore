/**
 * Moving an event to another laptop: the whole event in one file (a zip, `.tscore`), with a
 * manifest listing every file's size and SHA-256, so the other laptop can check the copy is
 * complete before using it.
 *
 * In the file: the event (a consistent snapshot of `event.sqlite`) and everything else in the
 * event folder that belongs to the event (card photos, logos), but not `backups/` or `exports/`:
 * backups stay with the laptop that made them, and exports can be made again. Since 0.9.15
 * (#550) it also carries the card types the event uses that aren't built in, each as its
 * `.tscore-card` share file under `card-types/`, so the other laptop can read its cards at once.
 * They're checked like every other file, but never written into the event folder.
 *
 * An event can hold thousands of photos, so files are packed and unpacked one at a time, and
 * there are limits (`MOVE_LIMITS`), checked from the zip's directory before anything is unpacked.
 * Saving checks the same limits, so tScore never makes a file it would refuse to open.
 */
import { createHash } from 'node:crypto';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, relative, sep } from 'node:path';
import { StoreError } from './errors.js';
import { EVENT_FILE, type EventStore } from './event-store.js';
import { ZipFileError, ZipReader, ZipWriter, type ZipEntry } from './zip-file.js';

export const MOVE_EXTENSION = 'tscore';

/** A `.tscore` file that isn't one, or isn't complete. Nothing has been changed. */
class MoveFileError extends StoreError {
  constructor(detail: string) {
    super(
      'STORE_MOVE_FILE',
      `That file can't be opened: ${detail}. Nothing was changed. Save a new copy on the other laptop and try again.`,
    );
  }
}

const MB = 1024 * 1024;

/**
 * The most a `.tscore` file may hold, unpacked. Sized for 250 riders over 3 days of 5 laps (3,750
 * cards at about 200 KB a photo, with 200 unread frames: up to about 1.2 GB).
 */
export const MOVE_LIMITS = {
  /** Everything together. */
  totalBytes: 2048 * MB,
  /** `event.sqlite`: normally a few MB. */
  eventBytes: 200 * MB,
  /** Any one photo or other file. */
  fileBytes: 25 * MB,
  files: 10_000,
} as const;
export type MoveLimits = { readonly [K in keyof typeof MOVE_LIMITS]: number };

/** A `.tscore` file over the limits: refused before anything is unpacked. */
class MoveTooBigError extends StoreError {
  constructor() {
    super('STORE_MOVE_TOO_BIG', 'That file is too big to be a tScore event. Nothing was changed.', {
      key: 'errors.STORE_MOVE_TOO_BIG',
    });
  }
}

const maxBytes = (path: string, limits: MoveLimits) =>
  path === EVENT_FILE ? limits.eventBytes : limits.fileBytes;

const inMb = (bytes: number) => Math.ceil(bytes / MB);

/** Refuse to save an event that couldn't be opened again, saying what to do about it. */
function checkFits(
  files: readonly { readonly path: string; readonly bytes: number }[],
  limits: MoveLimits,
): void {
  const big = files.find((f) => f.bytes > maxBytes(f.path, limits));
  if (big) {
    const values = {
      file: big.path,
      size: inMb(big.bytes),
      max: inMb(maxBytes(big.path, limits)),
    };
    throw new StoreError(
      'STORE_MOVE_TOO_BIG_TO_SAVE',
      `This event can't be saved as one file: ${values.file} in its folder is ${values.size} MB, and the most is ${values.max} MB.`,
      { key: 'errors.STORE_MOVE_TOO_BIG_TO_SAVE_2', values },
    );
  }
  // The manifest is a file in the zip too.
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  if (total > limits.totalBytes || files.length + 1 > limits.files) {
    const values = {
      size: inMb(total),
      files: files.length,
      max: inMb(limits.totalBytes),
      maxFiles: limits.files,
    };
    throw new StoreError(
      'STORE_MOVE_TOO_BIG_TO_SAVE',
      `This event is too big to save as one file: ${values.files} files, ${values.size} MB. The most is ${values.maxFiles} files or ${values.max} MB.`,
      { key: 'errors.STORE_MOVE_TOO_BIG_TO_SAVE', values },
    );
  }
}

export const MOVE_FORMAT = 'tscore.event_package/1';
const MANIFEST = 'manifest.json';
/** Where the event's own card types go in the file (#550): `card-types/<id>.tscore-card`. */
export const CARD_TYPES_DIR = 'card-types';
const LEFT_OUT = new Set(['backups', 'exports', CARD_TYPES_DIR]);
const CARD_TYPE_PATH = /^card-types\/([a-z0-9][a-z0-9-]*)\.tscore-card$/;

/** A card type carried in the file: its id and its `.tscore-card` file's bytes. */
export interface PackedCardType {
  readonly id: string;
  readonly bytes: Uint8Array;
}

export interface MoveManifest {
  readonly format: typeof MOVE_FORMAT;
  readonly app_version: string;
  readonly saved_at: string;
  readonly event: {
    readonly id: string;
    readonly code: string;
    readonly name: string;
    /** Day 1's date, YYYY-MM-DD. */
    readonly date?: string;
  };
  readonly files: readonly {
    readonly path: string;
    readonly bytes: number;
    readonly sha256: string;
  }[];
}

const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

/** The files in the event's folder that go in the file, but not `event.sqlite` itself. */
function eventFiles(folder: string): { path: string; full: string; bytes: number }[] {
  const out: { path: string; full: string; bytes: number }[] = [];
  for (const full of walk(folder)) {
    const path = relative(folder, full).split(sep).join(posix.sep);
    const top = path.split('/')[0] ?? '';
    if (LEFT_OUT.has(top) || path === EVENT_FILE || path.startsWith(`${EVENT_FILE}-`)) continue;
    out.push({ path, full, bytes: statSync(full).size });
  }
  return out;
}

const cardTypePath = (c: PackedCardType) => {
  const path = `${CARD_TYPES_DIR}/${c.id}.tscore-card`;
  if (!CARD_TYPE_PATH.test(path)) throw new Error(`Not a card type id: ${c.id}`);
  return path;
};

/** Throws if the event is over the limits, before anything is written or noted. */
export function checkCanPack(
  store: EventStore,
  cardTypes: readonly PackedCardType[] = [],
  limits: MoveLimits = MOVE_LIMITS,
): void {
  checkFits(
    [
      { path: EVENT_FILE, bytes: statSync(join(store.folder, EVENT_FILE)).size },
      ...eventFiles(store.folder),
      ...cardTypes.map((c) => ({ path: cardTypePath(c), bytes: c.bytes.length })),
    ],
    limits,
  );
}

/**
 * Write the event to `file` as one `.tscore` file, with the card types it uses that aren't built
 * in (`cardTypes`, #550).
 */
export function packEvent(
  store: EventStore,
  file: string,
  appVersion: string,
  now: Date,
  cardTypes: readonly PackedCardType[] = [],
): void {
  const tmp = mkdtempSync(join(tmpdir(), 'tscore-move-'));
  try {
    const snapshot = join(tmp, EVENT_FILE);
    store.copyTo(snapshot);
    const listed: { path: string; bytes: number; sha256: string }[] = [];
    const zip = new ZipWriter(file);
    try {
      const add = (path: string, data: Uint8Array) => {
        // Photos are already compressed; the event file shrinks a lot.
        zip.add(path, data, /\.(jpe?g|png|webp|tscore-card)$/i.test(path) ? 'store' : 'deflate');
        listed.push({ path, bytes: data.length, sha256: sha256(data) });
      };
      add(EVENT_FILE, readFileSync(snapshot));
      for (const f of eventFiles(store.folder)) add(f.path, readFileSync(f.full));
      for (const c of cardTypes) add(cardTypePath(c), c.bytes);
      const { event } = store.setup;
      const manifest: MoveManifest = {
        format: MOVE_FORMAT,
        app_version: appVersion,
        saved_at: now.toISOString(),
        event: {
          id: store.eventId,
          code: event.code,
          name: event.name,
          ...(store.setup.days[0]?.date !== undefined && { date: store.setup.days[0].date }),
        },
        files: listed,
      };
      // Last, once every file's checksum is known. Readers find it by name.
      zip.add(MANIFEST, new TextEncoder().encode(JSON.stringify(manifest, null, 2)), 'deflate');
      zip.finish();
    } finally {
      zip.close();
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** Run `fn`, saying in the desk's words that the file isn't a readable zip. */
function readable<T>(fn: () => T): T {
  try {
    return fn();
  } catch (err) {
    if (err instanceof ZipFileError) {
      throw new MoveFileError("this isn't a tScore event file, or it's damaged");
    }
    throw err;
  }
}

/** The zip's files by name, refused if there are too many or they're too big. */
function listWithin(zip: ZipReader, limits: MoveLimits): Map<string, ZipEntry> {
  const tooBig = (): never => {
    throw new MoveTooBigError();
  };
  const entries = new Map<string, ZipEntry>();
  let total = 0;
  for (const e of readable(() => zip.list(limits.files, tooBig))) {
    total += e.size;
    const most = maxBytes(e.name, limits);
    // `packedSize` too: it's what gets read from the disk.
    if (e.size > most || e.packedSize > most + MB || total > limits.totalBytes) tooBig();
    if (entries.has(e.name)) throw new MoveFileError(`it has two files called ${e.name}`);
    entries.set(e.name, e);
  }
  return entries;
}

/**
 * Read a `.tscore` file and check it's complete: within the limits, a manifest, every file it
 * lists with the right size and SHA-256, nothing extra, and no path that could escape the event
 * folder. With `folderFor`, each file is written to the folder it gives as it's checked, the
 * event itself last, so a folder left by a crash is never taken for an event. If this throws, the
 * caller removes the folder. `cardTypes` are the card types carried with it (#550), by id.
 */
export function unpackEvent(
  file: string,
  folderFor?: (manifest: MoveManifest) => string,
  limits: MoveLimits = MOVE_LIMITS,
): { files: number; cardTypes: Map<string, Uint8Array> } {
  const zip = new ZipReader(file);
  try {
    const entries = listWithin(zip, limits);
    const listing = entries.get(MANIFEST);
    let manifest: MoveManifest;
    try {
      if (!listing) throw new Error('no manifest');
      manifest = JSON.parse(new TextDecoder().decode(zip.read(listing))) as MoveManifest;
    } catch {
      throw new MoveFileError("this isn't a tScore event file (no list of contents)");
    }
    if (manifest?.format !== MOVE_FORMAT || !Array.isArray(manifest.files)) {
      throw new MoveFileError("this isn't a tScore event file this version can read");
    }

    // The whole list is checked before any file is unpacked.
    const paths = new Set<string>();
    for (const f of manifest.files) {
      if (!safePath(f.path)) throw new MoveFileError(`it lists a file with a bad name (${f.path})`);
      if (f.path.split('/')[0] === CARD_TYPES_DIR && !CARD_TYPE_PATH.test(f.path)) {
        throw new MoveFileError(`it lists a file with a bad name (${f.path})`);
      }
      if (paths.has(f.path)) throw new MoveFileError(`it lists ${f.path} twice`);
      if (!entries.has(f.path)) throw new MoveFileError(`it's incomplete: ${f.path} is missing`);
      paths.add(f.path);
    }
    if (!paths.has(EVENT_FILE)) throw new MoveFileError("it's incomplete: the event is missing");
    const extra = [...entries.keys()].find(
      (p) => p !== MANIFEST && !paths.has(p) && !p.endsWith('/'),
    );
    if (extra !== undefined) throw new MoveFileError(`it has files it doesn't list (${extra})`);

    const folder = folderFor?.(manifest);
    const cardTypes = new Map<string, Uint8Array>();
    let files = 0;
    const eventLast = [...manifest.files].sort(
      (a, b) => Number(a.path === EVENT_FILE) - Number(b.path === EVENT_FILE),
    );
    for (const f of eventLast) {
      const entry = entries.get(f.path) as ZipEntry;
      const data = readable(() => zip.read(entry));
      if (data.length !== f.bytes || sha256(data) !== f.sha256) {
        throw new MoveFileError(`it's damaged: ${f.path} doesn't match its checksum`);
      }
      const cardType = CARD_TYPE_PATH.exec(f.path)?.[1];
      if (cardType) {
        cardTypes.set(cardType, data);
        continue;
      }
      files++;
      if (folder === undefined) continue;
      const target = join(folder, ...f.path.split('/'));
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, data);
    }
    return { files, cardTypes };
  } finally {
    zip.close();
  }
}

/** A relative path with no `..`, drive or leading slash. */
function safePath(path: unknown): path is string {
  if (typeof path !== 'string' || !path || path.length > 260) return false;
  if (path.startsWith('/') || path.includes('\\') || /^[a-zA-Z]:/.test(path)) return false;
  return path.split('/').every((part) => part !== '' && part !== '.' && part !== '..');
}

function* walk(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else yield full;
  }
}
