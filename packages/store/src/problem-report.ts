/**
 * Report a problem (ADR 0012): one zip to send the maintainers, made offline. It holds the
 * diagnostic logs (rider numbers, never names) and a short note of the versions. The computer's
 * user name, often the person's own, is taken out of the logs' folder paths. The card setup
 * photos (#193) and the scan desk's unread frames (#203) go in only when the person ticks the
 * box: a photo can show a rider's name.
 *
 * Kept free of Electron so it can be tested with plain Node; the app passes in its folders.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { strFromU8, strToU8, zipSync, type Zippable } from 'fflate';

/** A log file bigger than this is left out (electron-log keeps them near 1 MB). */
const LOG_MAX_BYTES = 20 * 1024 * 1024;

export interface ProblemReportParts {
  /** The note of versions and the system, as text. */
  readonly about: string;
  /** The diagnostic log folder. */
  readonly logs: string;
  /** The person's home folder: its name is hidden in the logs wherever the folder is. */
  readonly home?: string;
  /** The card setup photos and their JSON, when the person chose to include them. */
  readonly setupPhotos?: readonly { readonly name: string; readonly path: string }[];
  /**
   * The open event's frames the scan desk couldn't read (#203) and their JSON, when the person
   * chose to include card photos.
   */
  readonly unreadCards?: readonly { readonly name: string; readonly path: string }[];
}

/** The file name a report is offered under, by the date, e.g. `tScore problem report 2026-12-02.zip`. */
export function problemReportName(when: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `tScore problem report ${when.getFullYear()}-${p(when.getMonth() + 1)}-${p(when.getDate())}.zip`;
}

/** What a user name in a folder path becomes in the report. */
const HIDDEN_USER = '<user>';

/**
 * A folder name: up to the next separator, spaces and all ("Sam O'Example"), or if the path ends
 * there, up to the next space, quote or bracket.
 */
const FOLDER_NAME = String.raw`(?:(?:[^\\/:*?"<>|'\r\n]|'(?=\w)){1,100}(?=[\\/])|[^\\/:*?"<>|'\s),;\]]+)`;
/** Windows, in any case, with single or doubled backslashes, or `C:/Users/…` in a stack. */
const WINDOWS_USER = new RegExp(String.raw`((?:\\|\b[a-z]:\/)users[\\/]+)${FOLDER_NAME}`, 'gi');
/** macOS: case matters, so a web address with `/users/` in it is left alone. */
const MAC_USER = new RegExp(String.raw`(\/Users\/+)${FOLDER_NAME}`, 'g');

/**
 * The text with the user name taken out of folder paths: `C:\Users\<user>\tScore`. Done as the
 * report is made, so it covers lines logged by older versions too. `home` covers a home folder
 * that isn't under `Users`.
 */
export function hideUserName(text: string, home?: string): string {
  let out = text;
  const parts = (home ?? '').split(/[\\/]+/).filter(Boolean);
  const name = parts.pop();
  if (name && parts.length) {
    const escaped = [...parts, name].map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const own = escaped.pop() ?? '';
    const path = new RegExp(
      String.raw`(${escaped.join(String.raw`[\\/]+`)}[\\/]+)${own}(?![\w-])`,
      'gi',
    );
    out = out.replace(path, (_all, above: string) => above + HIDDEN_USER);
  }
  return out
    .replace(WINDOWS_USER, (_all, above: string) => above + HIDDEN_USER)
    .replace(MAC_USER, (_all, above: string) => above + HIDDEN_USER);
}

/**
 * The setup photos for the zip, each different picture once: the same photo read again keeps its
 * own JSON, whose `file` then names the picture that's there.
 */
function setupPhotoFiles(photos: NonNullable<ProblemReportParts['setupPhotos']>): Zippable {
  const files: Zippable = {};
  const firstWith = new Map<string, string>();
  /** A left-out picture's name → the same picture's name in the zip. */
  const sameAs = new Map<string, string>();
  for (const f of photos.filter((p) => p.name.endsWith('.png'))) {
    const png = readFileSync(f.path);
    const hash = createHash('sha256').update(png).digest('hex');
    const first = firstWith.get(hash);
    if (first) {
      sameAs.set(f.name, first);
      continue;
    }
    firstWith.set(hash, f.name);
    // PNGs are compressed already.
    files[`card-setup/${f.name}`] = [png, { level: 0 }];
  }
  for (const f of photos.filter((p) => !p.name.endsWith('.png'))) {
    const own = f.name.replace(/\.json$/, '.png');
    const json = readFileSync(f.path, 'utf8');
    files[`card-setup/${f.name}`] = strToU8(
      json.replace(`"file": "${own}"`, `"file": "${sameAs.get(own) ?? own}"`),
    );
  }
  return files;
}

/** The report's zip. */
export function packProblemReport(parts: ProblemReportParts): Uint8Array {
  const files: Zippable = { 'about.txt': strToU8(parts.about.replace(/\r?\n/g, '\r\n')) };
  if (existsSync(parts.logs)) {
    for (const f of readdirSync(parts.logs).sort()) {
      const path = join(parts.logs, f);
      const stat = statSync(path);
      if (stat.isFile() && f.endsWith('.log') && stat.size <= LOG_MAX_BYTES) {
        files[`logs/${f}`] = strToU8(hideUserName(strFromU8(readFileSync(path)), parts.home));
      }
    }
  }
  Object.assign(files, setupPhotoFiles(parts.setupPhotos ?? []));
  for (const f of parts.unreadCards ?? []) {
    // JPEGs are compressed already.
    files[`unread-cards/${f.name}`] = [
      readFileSync(f.path),
      { level: f.name.endsWith('.jpg') ? 0 : 6 },
    ];
  }
  return zipSync(files, { level: 6 });
}
