/**
 * Report a problem (ADR 0012): one zip to send the maintainers, made offline. It holds the
 * diagnostic logs (rider numbers, never names) and a short note of the versions. The card setup
 * photos (#193) and the scan desk's unread frames (#203) go in only when the person ticks the
 * box: a photo can show a rider's name.
 *
 * Kept free of Electron so it can be tested with plain Node; the app passes in its folders.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { strToU8, zipSync, type Zippable } from 'fflate';

/** A log file bigger than this is left out (electron-log keeps them near 1 MB). */
const LOG_MAX_BYTES = 20 * 1024 * 1024;

export interface ProblemReportParts {
  /** The note of versions and the system, as text. */
  readonly about: string;
  /** The diagnostic log folder. */
  readonly logs: string;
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

/** The report's zip. */
export function packProblemReport(parts: ProblemReportParts): Uint8Array {
  const files: Zippable = { 'about.txt': strToU8(parts.about.replace(/\r?\n/g, '\r\n')) };
  if (existsSync(parts.logs)) {
    for (const f of readdirSync(parts.logs).sort()) {
      const path = join(parts.logs, f);
      const stat = statSync(path);
      if (stat.isFile() && f.endsWith('.log') && stat.size <= LOG_MAX_BYTES) {
        files[`logs/${f}`] = readFileSync(path);
      }
    }
  }
  for (const f of parts.setupPhotos ?? []) {
    // PNGs are compressed already.
    files[`card-setup/${f.name}`] = [
      readFileSync(f.path),
      { level: f.name.endsWith('.png') ? 0 : 6 },
    ];
  }
  for (const f of parts.unreadCards ?? []) {
    // JPEGs are compressed already.
    files[`unread-cards/${f.name}`] = [
      readFileSync(f.path),
      { level: f.name.endsWith('.jpg') ? 0 : 6 },
    ];
  }
  return zipSync(files, { level: 6 });
}
