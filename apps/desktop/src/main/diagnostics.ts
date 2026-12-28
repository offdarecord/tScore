/**
 * What the diagnostic log (ADR 0012) records besides what tScore does: the laptop it runs on,
 * sleep and power, windows that freeze or fail to load, crashed helper processes, memory, and
 * errors on the screens. So a problem at a venue leaves enough in the log to explain it.
 *
 * The pure parts (the lines' contents, log rotation) are here with no Electron, for the tests;
 * `startDiagnostics` and `watchWindow` hook them up.
 */
import { existsSync, renameSync, rmSync, statfsSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, parse } from 'node:path';

// ---------------------------------------------------------------------------------------------
// Time zone

/** The UTC offset at `d`, as `UTC+11:00`: log times are local, and this says which local. */
export function utcOffset(d: Date): string {
  const mins = -d.getTimezoneOffset();
  const sign = mins >= 0 ? '+' : '-';
  const a = Math.abs(mins);
  return `UTC${sign}${String(Math.floor(a / 60)).padStart(2, '0')}:${String(a % 60).padStart(2, '0')}`;
}

/** The local time zone's name and offset, e.g. `Australia/Sydney UTC+11:00`. */
export function timeZone(d: Date): string {
  let name = '';
  try {
    name = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    // No name: the offset still says it.
  }
  return `${name ? `${name} ` : ''}${utcOffset(d)}`.trim();
}

// ---------------------------------------------------------------------------------------------
// Log rotation

/** The log file grows to this before it's set aside... */
export const LOG_MAX_BYTES = 5 * 1024 * 1024;
/** ...and this many older files are kept: `main.1.log` (newest) to `main.3.log`. */
export const LOG_KEEP = 3;

/**
 * Set the full log aside as `main.1.log`, moving older ones up and dropping the oldest, so a
 * busy event day doesn't push the days before it out of the problem report. Returns why it
 * couldn't, or null (electron-log then crops the file instead).
 */
export function rotateLog(path: string, keep = LOG_KEEP): string | null {
  const p = parse(path);
  const nth = (n: number) => join(p.dir, `${p.name}.${n}${p.ext}`);
  try {
    if (existsSync(nth(keep))) rmSync(nth(keep), { force: true });
    for (let n = keep - 1; n >= 1; n--) {
      if (existsSync(nth(n))) renameSync(nth(n), nth(n + 1));
    }
    renameSync(path, nth(1));
    return null;
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    return `${e.code ?? 'error'}: ${e.message}`;
  }
}

// ---------------------------------------------------------------------------------------------
// The laptop

const mb = (bytes: number) => Math.round(bytes / (1024 * 1024));

/** Free and total space on the drive holding `dir`, in MB, or null if it can't be read. */
export function diskSpace(dir: string): { freeMb: number; totalMb: number } | null {
  try {
    // The events folder is made with the first event: until then, the drive it will be on.
    let at = dir;
    while (!existsSync(at) && dirname(at) !== at) at = dirname(at);
    const s = statfsSync(at);
    return { freeMb: mb(s.bavail * s.bsize), totalMb: mb(s.blocks * s.bsize) };
  } catch {
    // The drive won't say: the log line shows null.
    return null;
  }
}

export interface Screen {
  readonly width: number;
  readonly height: number;
  readonly scaleFactor: number;
}

/** What the start of a session says about the laptop: versions, memory, screens, language. */
export function laptopLine(p: {
  readonly versions: Readonly<Record<string, string | undefined>>;
  readonly packaged: boolean;
  readonly locale: string;
  /** The laptop's region, for dates on screen and a new event's region (#65), e.g. "AU". */
  readonly region?: string;
  readonly screens: readonly Screen[];
  readonly eventsDisk: { freeMb: number; totalMb: number } | null;
  readonly now: Date;
}): Record<string, unknown> {
  return {
    os: `${os.version()} (${os.release()})`,
    arch: process.arch,
    cpus: os.cpus().length,
    cpu: os.cpus()[0]?.model?.trim().slice(0, 80) ?? '',
    memoryMb: mb(os.totalmem()),
    freeMemoryMb: mb(os.freemem()),
    electron: p.versions['electron'] ?? '',
    chrome: p.versions['chrome'] ?? '',
    node: p.versions['node'] ?? '',
    installed: p.packaged,
    locale: p.locale,
    ...(p.region && { region: p.region }),
    timeZone: timeZone(p.now),
    screens: p.screens.map((s) => `${s.width}x${s.height}@${s.scaleFactor}`),
    eventsDisk: p.eventsDisk,
  };
}

// ---------------------------------------------------------------------------------------------
// Memory

export interface ProcessMemory {
  readonly type: string;
  /** Kilobytes, as Electron reports them. */
  readonly workingSetSize: number;
}

/** Memory now: each kind of process in MB, the main process's heap, and the laptop's free. */
export function memoryLine(processes: readonly ProcessMemory[]): Record<string, unknown> {
  const byType: Record<string, number> = {};
  for (const p of processes) {
    byType[p.type] = (byType[p.type] ?? 0) + Math.round(p.workingSetSize / 1024);
  }
  const m = process.memoryUsage();
  return {
    processesMb: byType,
    totalMb: Object.values(byType).reduce((a, b) => a + b, 0),
    mainHeapMb: mb(m.heapUsed),
    freeMemoryMb: mb(os.freemem()),
    uptimeMinutes: Math.round(process.uptime() / 60),
  };
}

/** Memory is logged this often. */
export const MEMORY_EVERY_MS = 30 * 60_000;

// ---------------------------------------------------------------------------------------------
// Errors on the screens

/** Quoted text in an error could be something typed (a rider's name): it's left out. */
function withoutQuotes(text: string): string {
  return text.replace(/(["'`‘“])(?:(?!\1).){1,200}\1/g, '$1…$1');
}

/** A stack's frames: file, line and column only (no quoted text, no folders above the app). */
function frames(stack: string): string[] {
  return stack
    .split('\n')
    .slice(1, 9)
    .map((l) => {
      const at = /\(?([^()\s]*?([^/\\()\s]+\.[cm]?[jt]sx?(?::\d+){0,2}))\)?\s*$/.exec(l.trim());
      const fn = /^\s*at\s+([\w$.<>]+)\s/.exec(l)?.[1];
      return at ? `${fn ? `${fn} ` : ''}${at[2]}` : '';
    })
    .filter(Boolean);
}

export interface RendererErrorLine {
  readonly kind: 'error' | 'rejection' | 'react';
  readonly screen: string;
  readonly name: string;
  readonly message: string;
  readonly at: readonly string[];
}

/** An error from a screen, checked and cut down for the log; null if it isn't one. */
export function rendererErrorLine(info: unknown): RendererErrorLine | null {
  const i = (info ?? {}) as Record<string, unknown>;
  const kind = i['kind'];
  if (kind !== 'error' && kind !== 'rejection' && kind !== 'react') return null;
  const text = (x: unknown, n: number) => (typeof x === 'string' ? x.slice(0, n) : '');
  const name = text(i['name'], 40);
  return {
    kind,
    screen: text(i['screen'], 40).replace(/[^\w#/-]/g, ''),
    name: /^[\w$]*$/.test(name) ? name : '',
    message: withoutQuotes(text(i['message'], 300)),
    at: frames(text(i['stack'], 4000)),
  };
}
