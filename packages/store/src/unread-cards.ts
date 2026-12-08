/**
 * The frames the scan desk couldn't read (#203), kept so a failure can be looked at afterwards
 * without guessing or taking the card's photo again. Each is the frame the reader saw, as a JPEG
 * at the size it read, maybe with a full-resolution JPEG of the same moment, and a small JSON
 * beside it: the reason, every card type tried with its result, the label's QR if one was read,
 * the camera, the resolution and the tScore version. They live in the event folder, under
 * `cards/unread/`, named by the date and time they were taken. Only the latest
 * {@link UNREAD_KEEP} are kept; Remove card scans in Manage events removes them all.
 *
 * Kept free of Electron so it can be tested with plain Node; the app passes in the event folder.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isSetupPhotoName, setupPhotoName } from './card-setup.js';

/** Under the event's `cards/` folder. */
export const UNREAD_FOLDER = 'unread';
/** How many unread frames an event keeps: older ones are removed as new ones arrive. */
export const UNREAD_KEEP = 200;
/** A JPEG bigger than this isn't a camera frame: refused. */
export const UNREAD_MAX_BYTES = 12 * 1024 * 1024;

/** What the desk knew about a frame it couldn't read, as kept in the JSON beside it. */
export interface UnreadReading {
  /** The reader's reason, such as `NO_CARD` or `UNSURE`. */
  readonly reason: string;
  /** Every card type tried, with its result (`ok` or a reason). */
  readonly tried: readonly { readonly cardType: string; readonly result: string }[];
  /** The label's QR, when one was read. */
  readonly label: {
    readonly event: string;
    readonly number: number;
    readonly day: number;
    readonly lap: number;
  } | null;
  /** The camera's name, when it was a camera. */
  readonly camera: string | null;
  /** The frame read, in pixels. */
  readonly resolution: { readonly width: number; readonly height: number };
  /** The full-resolution frame's size, when one was kept. */
  readonly fullResolution: { readonly width: number; readonly height: number } | null;
  /**
   * What the reader measured on the frame (#275), so a camera's tones can be checked: grey
   * levels (0–255), shares of the paper's level, the card's size in pixels, and how sharp the
   * column's edges are (0–1). Null when not measured.
   */
  readonly measured: {
    readonly mat: number;
    readonly paper: number;
    readonly matShare: number;
    readonly columnShare: number | null;
    readonly card: { readonly length: number; readonly width: number } | null;
    readonly sharpness: number | null;
  } | null;
  /**
   * The frame showed no label, and the camera's full-size picture was looked at too (#299):
   * whether its label was read there. Unset: no full-size look.
   */
  readonly labelFullSize?: boolean;
}

/** What's written to the JSON: the reading, with the tScore version, the time and the files. */
export interface UnreadRecord extends UnreadReading {
  readonly schema: 'tscore.unread_card/1';
  readonly taken: string;
  readonly version: string;
  readonly file: string;
  readonly fullFile: string | null;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isWhole = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const code = (v: unknown) =>
  typeof v === 'string' && v.length <= 40 && /^[A-Za-z_]+$/.test(v) ? v : 'unknown';
const short = (v: unknown, max: number) =>
  typeof v === 'string' && v.length <= max ? v : undefined;
const size = (raw: unknown) => {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    width: isNum(r['width']) ? r['width'] : 0,
    height: isNum(r['height']) ? r['height'] : 0,
  };
};

/** Only the reading's known fields, whatever was sent: it comes from the renderer. */
export function unreadReadingOf(raw: unknown): UnreadReading {
  const r = (raw ?? {}) as Record<string, unknown>;
  const tried = Array.isArray(r['tried'])
    ? (r['tried'] as unknown[]).slice(0, 20).flatMap((t) => {
        const x = (t ?? {}) as Record<string, unknown>;
        const id = short(x['cardType'], 80);
        return id ? [{ cardType: id, result: code(x['result']) }] : [];
      })
    : [];
  const l = (r['label'] ?? null) as Record<string, unknown> | null;
  const event = l ? short(l['event'], 16) : undefined;
  const label =
    l && event && isWhole(l['number']) && isWhole(l['day']) && isWhole(l['lap'])
      ? { event, number: l['number'], day: l['day'], lap: l['lap'] }
      : null;
  const m = (r['measured'] ?? null) as Record<string, unknown> | null;
  const level = (v: unknown) => (isNum(v) && v >= 0 && v <= 255 ? v : null);
  const share = (v: unknown) => (isNum(v) && v >= 0 && v <= 10 ? v : null);
  const c = (m?.['card'] ?? null) as Record<string, unknown> | null;
  const mat = level(m?.['mat']);
  const paper = level(m?.['paper']);
  const measured =
    m && mat !== null && paper !== null
      ? {
          mat,
          paper,
          matShare: share(m['matShare']) ?? 0,
          columnShare: share(m['columnShare']),
          card:
            c && isNum(c['length']) && isNum(c['width'])
              ? { length: c['length'], width: c['width'] }
              : null,
          sharpness: share(m['sharpness']),
        }
      : null;
  return {
    reason: code(r['reason']),
    tried,
    label,
    camera: short(r['camera'], 200) ?? null,
    resolution: size(r['resolution']),
    fullResolution: r['fullResolution'] ? size(r['fullResolution']) : null,
    measured,
    ...(typeof r['labelFullSize'] === 'boolean' && { labelFullSize: r['labelFullSize'] }),
  };
}

const isJpeg = (b: unknown): b is Uint8Array =>
  b instanceof Uint8Array &&
  b.length > 3 &&
  b.length <= UNREAD_MAX_BYTES &&
  b[0] === 0xff &&
  b[1] === 0xd8;

/** The frames an event's scan desk couldn't read. */
export class UnreadCards {
  readonly folder: string;

  constructor(
    eventFolder: string,
    private readonly keepCount = UNREAD_KEEP,
  ) {
    this.folder = join(eventFolder, 'cards', UNREAD_FOLDER);
  }

  /** The frames kept, by name, oldest first. */
  list(): string[] {
    if (!existsSync(this.folder)) return [];
    return readdirSync(this.folder)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -5))
      .filter(isSetupPhotoName)
      .sort();
  }

  /** Every kept file (JPEGs and JSON), by file name, oldest first: for a problem report. */
  files(): { readonly name: string; readonly path: string }[] {
    return this.list().flatMap((n) =>
      [`${n}.jpg`, `${n}-full.jpg`, `${n}.json`]
        .map((name) => ({ name, path: join(this.folder, name) }))
        .filter((f) => existsSync(f.path)),
    );
  }

  /** The path of a kept frame's JPEG, relative to the event folder, or null. */
  imagePath(name: unknown): string | null {
    if (!isSetupPhotoName(name) || !existsSync(join(this.folder, `${name}.jpg`))) return null;
    return `cards/${UNREAD_FOLDER}/${name}.jpg`;
  }

  /**
   * Keep a frame (and the full-resolution one, if any) with what the desk knew about it, then
   * remove the oldest beyond the latest {@link UNREAD_KEEP}. Returns the frame's name.
   */
  keep(
    jpeg: Uint8Array,
    full: Uint8Array | null,
    reading: unknown,
    version: string,
    when: Date,
  ): string {
    if (!isJpeg(jpeg)) throw new Error('That is not a picture to keep.');
    const withFull = isJpeg(full) ? full : null;
    mkdirSync(this.folder, { recursive: true });
    const base = setupPhotoName(when);
    let name = base;
    for (let n = 2; existsSync(join(this.folder, `${name}.json`)); n++) name = `${base}_${n}`;
    const r = unreadReadingOf(reading);
    const record: UnreadRecord = {
      schema: 'tscore.unread_card/1',
      taken: when.toISOString(),
      version,
      file: `${name}.jpg`,
      fullFile: withFull ? `${name}-full.jpg` : null,
      ...r,
      fullResolution: withFull ? r.fullResolution : null,
    };
    writeFileSync(join(this.folder, `${name}.jpg`), jpeg);
    if (withFull) writeFileSync(join(this.folder, `${name}-full.jpg`), withFull);
    writeFileSync(join(this.folder, `${name}.json`), JSON.stringify(record, null, 2) + '\n');
    this.prune();
    return name;
  }

  /** Remove all but the latest frames, each with its JSON. */
  prune(): void {
    const all = this.list();
    for (const old of all.slice(0, Math.max(0, all.length - this.keepCount))) this.#remove(old);
  }

  /** Remove every kept frame (Remove card scans). The files and bytes removed. */
  removeAll(): { files: number; bytes: number } {
    let files = 0;
    let bytes = 0;
    if (!existsSync(this.folder)) return { files, bytes };
    for (const f of readdirSync(this.folder)) {
      const path = join(this.folder, f);
      const s = statSync(path, { throwIfNoEntry: false });
      if (!s?.isFile()) continue;
      rmSync(path, { force: true });
      files++;
      bytes += s.size;
    }
    rmSync(this.folder, { recursive: true, force: true });
    return { files, bytes };
  }

  #remove(name: string): void {
    for (const f of [`${name}.jpg`, `${name}-full.jpg`, `${name}.json`]) {
      rmSync(join(this.folder, f), { force: true });
    }
  }
}
