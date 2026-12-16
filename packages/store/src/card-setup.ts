/**
 * The photos read when setting up a card type from one photo (#193), kept so a reading that
 * failed can be looked at later without taking the photo again. Each is the full picture as a
 * PNG, with a small JSON beside it: the result, what was found, the camera and the tScore
 * version. They live in the app's data folder, `card-setup/`, never in an event folder, named by
 * the date and time they were taken. Only the latest {@link CARD_SETUP_KEEP} are kept.
 *
 * Kept free of Electron so it can be tested with plain Node; the app passes in its folder.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const CARD_SETUP_FOLDER = 'card-setup';
/** How many setup photos are kept: older ones are removed as new ones arrive. */
export const CARD_SETUP_KEEP = 20;
/** A PNG bigger than this isn't a camera picture: refused. */
export const CARD_SETUP_MAX_BYTES = 40 * 1024 * 1024;

/** A setup photo's name: its date and time, e.g. `2026-12-02_14-03-07_123`, maybe `_2` after. */
const NAME = /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_\d{3}(_\d{1,3})?$/;

/** The name for a photo taken at `when`, local time, so the names sort by when they were taken. */
export function setupPhotoName(when: Date): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return (
    `${when.getFullYear()}-${p(when.getMonth() + 1)}-${p(when.getDate())}_` +
    `${p(when.getHours())}-${p(when.getMinutes())}-${p(when.getSeconds())}_` +
    p(when.getMilliseconds(), 3)
  );
}

/** Whether `name` is a setup photo's name (and so safe to join to the folder). */
export const isSetupPhotoName = (name: unknown): name is string =>
  typeof name === 'string' && NAME.test(name);

/** What the setup found on one photo, as kept in the JSON beside it. */
export interface CardSetupReading {
  /** `ok`, or the problem's code, such as `NO_ROWS`. */
  readonly result: string;
  /** A card tScore drew to practise with, not a camera picture. */
  readonly drawn: boolean;
  /** The camera's name, when it was a camera. */
  readonly camera: string | null;
  /** The picture read, in pixels. */
  readonly resolution: { readonly width: number; readonly height: number };
  readonly found: {
    readonly rows?: number;
    readonly corners?: readonly { readonly x: number; readonly y: number }[];
    readonly card?: { readonly width_mm: number; readonly height_mm: number };
    readonly columns?: number;
    readonly pattern?: boolean;
    /** Each column's score, and which of them (by index) were only guesses (#445). */
    readonly scores?: readonly number[];
    readonly guessed?: readonly number[];
    readonly upside_down?: boolean;
  };
}

/** What's written to the JSON: the reading, with the tScore version and the time. */
export interface CardSetupRecord extends CardSetupReading {
  readonly schema: 'tscore.card_setup_photo/1';
  readonly taken: string;
  readonly version: string;
  readonly file: string;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const short = (v: unknown, max: number) =>
  typeof v === 'string' && v.length <= max ? v : undefined;

/** Only the reading's known fields, whatever was sent: it comes from the renderer. */
export function setupReadingOf(raw: unknown): CardSetupReading {
  const r = (raw ?? {}) as Record<string, unknown>;
  const f = (r['found'] ?? {}) as Record<string, unknown>;
  const res = (r['resolution'] ?? {}) as Record<string, unknown>;
  const card = (f['card'] ?? {}) as Record<string, unknown>;
  const corners = Array.isArray(f['corners'])
    ? (f['corners'] as unknown[])
        .slice(0, 4)
        .map((c) => (c ?? {}) as Record<string, unknown>)
        .filter((c) => isNum(c['x']) && isNum(c['y']))
        .map((c) => ({ x: c['x'] as number, y: c['y'] as number }))
    : [];
  const result = short(r['result'], 40);
  return {
    result: result && /^[A-Za-z_]+$/.test(result) ? result : 'unknown',
    drawn: r['drawn'] === true,
    camera: short(r['camera'], 200) ?? null,
    resolution: {
      width: isNum(res['width']) ? res['width'] : 0,
      height: isNum(res['height']) ? res['height'] : 0,
    },
    found: {
      ...(isNum(f['rows']) && { rows: f['rows'] }),
      ...(corners.length === 4 && { corners }),
      ...(isNum(card['width_mm']) &&
        isNum(card['height_mm']) && {
          card: { width_mm: card['width_mm'], height_mm: card['height_mm'] },
        }),
      ...(isNum(f['columns']) && { columns: f['columns'] }),
      ...(typeof f['pattern'] === 'boolean' && { pattern: f['pattern'] }),
      ...(Array.isArray(f['scores']) && { scores: f['scores'].filter(isNum).slice(0, 10) }),
      ...(Array.isArray(f['guessed']) && { guessed: f['guessed'].filter(isNum).slice(0, 10) }),
      ...(typeof f['upside_down'] === 'boolean' && { upside_down: f['upside_down'] }),
    },
  };
}

/** The setup photos in the app's data folder. */
export class CardSetupPhotos {
  readonly folder: string;

  constructor(
    userData: string,
    private readonly keepCount = CARD_SETUP_KEEP,
  ) {
    this.folder = join(userData, CARD_SETUP_FOLDER);
  }

  /** The photos kept, by name, oldest first. */
  list(): string[] {
    if (!existsSync(this.folder)) return [];
    return readdirSync(this.folder)
      .filter((f) => f.endsWith('.png'))
      .map((f) => f.slice(0, -4))
      .filter(isSetupPhotoName)
      .sort();
  }

  /** The PNG of a kept photo, or null if there's no such photo. */
  pngPath(name: unknown): string | null {
    if (!isSetupPhotoName(name)) return null;
    return this.list().includes(name) ? join(this.folder, `${name}.png`) : null;
  }

  /** Every kept file (PNG and JSON), by file name, oldest first: for a problem report. */
  files(): { readonly name: string; readonly path: string }[] {
    return this.list().flatMap((n) =>
      [`${n}.png`, `${n}.json`]
        .map((name) => ({ name, path: join(this.folder, name) }))
        .filter((f) => existsSync(f.path)),
    );
  }

  /**
   * Keep a photo and what was found on it, then remove the oldest beyond the latest
   * {@link CARD_SETUP_KEEP}. Returns the photo's name.
   */
  keep(png: Uint8Array, reading: unknown, version: string, when: Date): string {
    if (!(png instanceof Uint8Array) || !png.length || png.length > CARD_SETUP_MAX_BYTES) {
      throw new Error('That is not a picture to keep.');
    }
    mkdirSync(this.folder, { recursive: true });
    const base = setupPhotoName(when);
    let name = base;
    for (let n = 2; existsSync(join(this.folder, `${name}.png`)); n++) name = `${base}_${n}`;
    const record: CardSetupRecord = {
      schema: 'tscore.card_setup_photo/1',
      taken: when.toISOString(),
      version,
      file: `${name}.png`,
      ...setupReadingOf(reading),
    };
    writeFileSync(join(this.folder, `${name}.png`), png);
    writeFileSync(join(this.folder, `${name}.json`), JSON.stringify(record, null, 2) + '\n');
    this.prune();
    return name;
  }

  /** Remove all but the latest photos, each with its JSON. */
  prune(): void {
    const all = this.list();
    for (const old of all.slice(0, Math.max(0, all.length - this.keepCount))) {
      rmSync(join(this.folder, `${old}.png`), { force: true });
      rmSync(join(this.folder, `${old}.json`), { force: true });
    }
  }
}
