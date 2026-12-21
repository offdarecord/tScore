/**
 * Finding and opening real events on the maintainer's computer, for the tools that re-read real
 * cards (tune-run.ts, real-cards-run.ts). Node only, and never part of the app. The photos and
 * scores have riders' names: they are only read, never copied into the repository.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  CARD_SHARE_PROFILE,
  checkCardProfile,
  importedCardProfile,
  type CardProfile,
} from '@tscore/core';
import { unzipSync } from 'fflate';
import jpeg from 'jpeg-js';
import { blankReferenceFor } from './blank-reference.js';
import { cardPrint, outlined, readCardByPrint } from './card-edges.js';
import { toGrey, type RgbaImage } from './image.js';
import { readCard, readerProfile, type ReaderProfile, type ReadResult } from './reader.js';
import { blankReferenceFromStraight } from './teach.js';
import { decodePng } from './test-png.js';

/** Every event under a path: `.tscore` files, and folders holding `event.sqlite`. */
export function findEvents(path: string, found: string[] = []): string[] {
  const s = statSync(path);
  if (s.isFile()) {
    if (path.endsWith('.tscore') || basename(path) === 'event.sqlite') found.push(path);
    return found;
  }
  for (const name of readdirSync(path)) {
    if (name === 'cards' || name === 'backups' || name === 'exports') continue;
    findEvents(join(path, name), found);
  }
  return found;
}

/** An event's name on disk: its folder's, or its `.tscore` file's without the ending. */
export function eventFileName(path: string): string {
  return path.endsWith('.tscore') ? basename(path, '.tscore') : basename(dirname(path));
}

/** Where card photos are looked for, by file name. */
export type PhotoSource = (name: string) => Uint8Array | null;

/** The photos straight inside a folder (none when the folder isn't there). */
export function folderPhotos(folder: string): PhotoSource {
  return (name) => {
    const file = join(folder, name);
    return existsSync(file) ? readFileSync(file) : null;
  };
}

/** An event's own card photos: in its `cards` folder, or inside its `.tscore` file. */
export function eventPhotos(path: string): PhotoSource {
  if (!path.endsWith('.tscore')) return folderPhotos(join(dirname(path), 'cards'));
  let bytes: Uint8Array | null = null;
  return (name) => {
    bytes ??= readFileSync(path);
    const entries = unzipSync(bytes, { filter: (f) => f.name.endsWith(`cards/${name}`) });
    return Object.values(entries)[0] ?? null;
  };
}

/** A private copy of the event's database to read (unzipped from a `.tscore`). */
export function openEvent(path: string): { readonly db: DatabaseSync; readonly done: () => void } {
  const tmp = mkdtempSync(join(tmpdir(), 'tscore-cards-'));
  const file = join(tmp, 'event.sqlite');
  if (path.endsWith('.tscore')) {
    const entries = unzipSync(readFileSync(path), {
      filter: (f) => f.name.endsWith('event.sqlite'),
    });
    const bytes = Object.values(entries)[0];
    if (!bytes) throw new Error('no event.sqlite inside');
    writeFileSync(file, bytes);
  } else {
    // With its write-ahead log, so the latest scores are read; the event itself is never opened.
    copyFileSync(path, file);
    for (const end of ['-wal', '-shm'])
      if (existsSync(path + end)) copyFileSync(path + end, file + end);
  }
  const db = new DatabaseSync(file);
  return {
    db,
    done: () => {
      db.close();
      rmSync(tmp, { recursive: true, force: true });
    },
  };
}

/** A card type an event file carried (#550), with the folder its blank card's picture is in. */
export interface CarriedCardType {
  readonly profile: CardProfile;
  readonly folder: string;
}

/**
 * The card types a `.tscore` file carries (#550), by id: the ones its event used that weren't
 * built in, each from its `.tscore-card` file. Their pictures go to a private folder, removed
 * by `done`. None for an event folder or a file saved before 0.9.15.
 */
export function eventCardTypes(path: string): {
  readonly cardTypes: ReadonlyMap<string, CarriedCardType>;
  readonly done: () => void;
} {
  const cardTypes = new Map<string, CarriedCardType>();
  if (!path.endsWith('.tscore')) return { cardTypes, done: () => undefined };
  const entries = unzipSync(readFileSync(path), {
    filter: (f) => /^card-types\/[a-z0-9-]+\.tscore-card$/.test(f.name),
  });
  const tmp = mkdtempSync(join(tmpdir(), 'tscore-card-types-'));
  for (const [name, bytes] of Object.entries(entries)) {
    try {
      const carried = sharedCardType(bytes, tmp);
      cardTypes.set(carried.profile.id, carried);
    } catch {
      console.error(`A card type in the event file couldn't be read (${basename(name)}).`);
    }
  }
  return { cardTypes, done: () => rmSync(tmp, { recursive: true, force: true }) };
}

/**
 * A shared card type (`.tscore-card`): its profile, with its blank card's picture written to a
 * folder of its own under `into`. Throws when it isn't one.
 */
function sharedCardType(bytes: Uint8Array, into: string): CarriedCardType {
  const inside = unzipSync(bytes);
  const raw = inside[CARD_SHARE_PROFILE];
  if (!raw) throw new Error('not a shared card type');
  const data = JSON.parse(new TextDecoder().decode(raw)) as { blank_image?: unknown };
  const profile = importedCardProfile(data);
  const folder = join(into, profile.id);
  mkdirSync(folder, { recursive: true });
  const image = typeof data.blank_image === 'string' ? inside[data.blank_image] : undefined;
  if (image && typeof data.blank_image === 'string') {
    writeFileSync(join(folder, basename(data.blank_image)), image);
  }
  return { profile, folder };
}

/**
 * A card type from a file (#515): a shared `.tscore-card`, or a profile `.json` with its blank
 * card's picture beside it (as in presets/card-profiles, or as card setup writes them).
 */
export function loadCardType(path: string): CarriedCardType & { readonly done: () => void } {
  if (path.endsWith('.tscore-card')) {
    const tmp = mkdtempSync(join(tmpdir(), 'tscore-card-type-'));
    try {
      return {
        ...sharedCardType(readFileSync(path), tmp),
        done: () => rmSync(tmp, { recursive: true, force: true }),
      };
    } catch (e) {
      rmSync(tmp, { recursive: true, force: true });
      throw e;
    }
  }
  const profile = checkCardProfile(JSON.parse(readFileSync(path, 'utf8')));
  return { profile, folder: dirname(path), done: () => undefined };
}

/** A JPEG card photo as the frame the reader takes. */
export function decodePhoto(bytes: Uint8Array): RgbaImage {
  const { width, height, data } = jpeg.decode(bytes, {
    useTArray: true,
    maxMemoryUsageInMB: 1024,
  });
  return { width, height, data };
}

/** A card type's reader, and how a photo is read with it. */
export interface PhotoReader {
  readonly reader: ReaderProfile;
  readonly read: (frame: RgbaImage) => ReadResult;
}

/**
 * Reads photos as the scan desk reads this card type: against its blank card's picture when it
 * has one (in `folder`), else the drawn or plain one; by its black column, or by its outline and
 * print when it has none.
 */
export function photoReader(profile: CardProfile, folder: URL | string): PhotoReader {
  const reader = readerProfile(profile);
  let reference = blankReferenceFor(reader);
  if (profile.blank_image && profile.grid.on_card) {
    const file =
      typeof folder === 'string'
        ? join(folder, profile.blank_image)
        : new URL(profile.blank_image, folder);
    const blank = toGrey(decodePng(readFileSync(file)), 'luma');
    reference = blankReferenceFromStraight(blank, profile, reader);
    const print = profile.locator === 'card-edges' ? cardPrint(blank, profile) : null;
    if (print) {
      return {
        reader,
        read: (frame) => readCardByPrint(outlined(frame), print, profile, reader, reference),
      };
    }
  }
  return { reader, read: (frame) => readCard(frame, reader, reference) };
}

/** Where the built-in card types and their blank cards' pictures are. */
export const BUILT_IN_CARDS = new URL('../../../presets/card-profiles/', import.meta.url);
