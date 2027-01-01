/**
 * Series on this laptop: each series is a small JSON file in the events folder's `Series`
 * folder (Documents\tScore\Series), listing its rounds (event folders) and its rules. Each
 * round's results are read straight from its event file, read-only, so working out a tally
 * never changes an event.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  juniorClassesFromSetup,
  type EventSetup,
  type Results,
  type SeriesClassMap,
  type SeriesRiderAnswer,
  type SeriesRules,
} from '@tscore/core';
import { StoreError } from './errors.js';
import { EVENT_FILE } from './event-store.js';
import { SCHEMA_VERSION } from './migrations.js';
import { isInside } from './places.js';

export const SERIES_FORMAT = 'tscore.series_setup/1' as const;
export const SERIES_DIR = 'Series';

export interface SeriesSetup {
  readonly schema: typeof SERIES_FORMAT;
  readonly name: string;
  /** Event folders, one per round. Rounds are numbered by date. */
  readonly rounds: readonly string[];
  readonly rules: SeriesRules;
  /**
   * "Counts as" (#383): a round's class name → the class it's tallied in, e.g.
   * `{ "Masters 35+": "Masters" }`. Optional: files without it (before 0.9.5) still open, and
   * older versions keep it when they save. Never changes the rounds' events.
   */
  readonly classMap?: SeriesClassMap;
  /**
   * The keeper's "Same rider?" answers (#126): two riders' name keys in one class, the same rider
   * or different riders. Optional, like `classMap`. Never licence numbers.
   */
  readonly riders?: readonly SeriesRiderAnswer[];
}

/** The class map as read from a file: only text → text, never itself; anything else is dropped. */
function cleanClassMap(raw: unknown): SeriesClassMap | undefined {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const pairs = Object.entries(raw).filter(
    (p): p is [string, string] => typeof p[1] === 'string' && p[1] !== '' && p[1] !== p[0],
  );
  return pairs.length ? Object.fromEntries(pairs) : undefined;
}

/** The rider answers as read from a file: well-formed ones only, the latest for each pair. */
function cleanRiderAnswers(raw: unknown): SeriesRiderAnswer[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const byPair = new Map<string, SeriesRiderAnswer>();
  for (const a of raw as unknown[]) {
    if (typeof a !== 'object' || a === null) continue;
    const { class: cls, riders, same } = a as Record<string, unknown>;
    if (typeof cls !== 'string' || typeof same !== 'boolean' || !Array.isArray(riders)) continue;
    const [x, y] = riders as unknown[];
    if (riders.length !== 2 || typeof x !== 'string' || typeof y !== 'string' || !x || x === y)
      continue;
    const pair: [string, string] = x < y ? [x, y] : [y, x];
    byPair.set(JSON.stringify([cls, ...pair]), { class: cls, riders: pair, same });
  }
  return byPair.size ? [...byPair.values()] : undefined;
}

/** A round as the series sees it. */
export interface SeriesRoundInfo {
  readonly folder: string;
  readonly name: string;
  readonly code: string;
  readonly date?: string;
  /** final: counted. provisional or reopened: not counted yet. missing: folder not found. */
  readonly state: 'final' | 'provisional' | 'reopened' | 'missing' | 'unreadable';
  readonly revision?: number;
  readonly results?: Results;
  /**
   * With final results: each rider number's licence numbers (one per rider, null for none), from
   * the round's entry list (#125). Only for matching riders across rounds: never shown, saved
   * or logged.
   */
  readonly licences?: ReadonlyMap<number, readonly (string | null)[]>;
  /** The round's junior classes, for surnames as an initial in anything shared. */
  readonly juniorClasses: readonly string[];
  /** The organising club, and its logo as a data URI (#111). */
  readonly club?: string;
  readonly clubLogo?: string;
}

/** Read one round from its event folder without changing anything. */
export function readSeriesRound(folder: string): SeriesRoundInfo {
  const file = join(folder, EVENT_FILE);
  const blank = { folder, name: '', code: '', juniorClasses: [] };
  if (!existsSync(file)) return { ...blank, state: 'missing' };
  let db: DatabaseSync | undefined;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    const { user_version: version } = db.prepare('PRAGMA user_version').get() as {
      user_version: number;
    };
    if (version > SCHEMA_VERSION) return { ...blank, state: 'unreadable' };
    const row = db.prepare('SELECT setup_json FROM event').get() as
      { setup_json: string } | undefined;
    if (!row) return { ...blank, state: 'unreadable' };
    const setup = JSON.parse(row.setup_json) as EventSetup;
    const info = {
      folder,
      name: setup.event.name,
      code: setup.event.code,
      ...(setup.days[0]?.date !== undefined && { date: setup.days[0].date }),
      juniorClasses: juniorClassesFromSetup(setup),
      ...(setup.event.club && { club: setup.event.club }),
      ...clubLogoOf(db, version),
    };
    // Files from before results could be marked final (schema 6) have no final results.
    if (version < 6) return { ...info, state: 'provisional' };
    const final = db
      .prepare(
        'SELECT revision, results_json, reopened_at FROM results_final ORDER BY revision DESC LIMIT 1',
      )
      .get() as { revision: number; results_json: string; reopened_at: string | null } | undefined;
    if (!final) return { ...info, state: 'provisional' };
    if (final.reopened_at) return { ...info, state: 'reopened', revision: final.revision };
    return {
      ...info,
      state: 'final',
      revision: final.revision,
      results: JSON.parse(final.results_json) as Results,
      licences: licencesOf(db),
    };
  } catch {
    return { ...blank, state: 'unreadable' };
  } finally {
    db?.close();
  }
}

/**
 * Rider number → licence numbers, from the entry list (each rider in `riders_json` may carry a
 * `licence`; files from before licences were imported simply have none). A rider whose names
 * can't be read has none, so it matches by name.
 */
function licencesOf(db: DatabaseSync): Map<number, (string | null)[]> {
  const rows = db.prepare('SELECT number, riders_json FROM entry').all() as {
    number: number;
    riders_json: string;
  }[];
  const licences = new Map<number, (string | null)[]>();
  for (const { number, riders_json } of rows) {
    try {
      const riders = JSON.parse(riders_json) as { licence?: unknown }[];
      if (!Array.isArray(riders)) continue;
      licences.set(
        number,
        riders.map((r) => (typeof r?.licence === 'string' && r.licence.trim() ? r.licence : null)),
      );
    } catch {
      // Not readable: matched by name.
    }
  }
  return licences;
}

/** A round's club logo, from files new enough to have one (schema 8). */
function clubLogoOf(db: DatabaseSync, version: number): { clubLogo?: string } {
  if (version < 8) return {};
  const row = db.prepare("SELECT mime, data FROM logo WHERE role = 'club'").get() as
    { mime: string; data: Uint8Array } | undefined;
  return row
    ? { clubLogo: `data:${row.mime};base64,${Buffer.from(row.data).toString('base64')}` }
    : {};
}

/** The series saved on this laptop, by name. */
export function listSeries(eventsDir: string): { file: string; setup: SeriesSetup }[] {
  const dir = join(eventsDir, SERIES_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => {
      try {
        const read = JSON.parse(readFileSync(join(dir, f), 'utf8')) as SeriesSetup;
        if (read.schema !== SERIES_FORMAT) return [];
        const { classMap, riders, ...rest } = read;
        const map = cleanClassMap(classMap);
        const answers = cleanRiderAnswers(riders);
        const setup: SeriesSetup = {
          ...rest,
          ...(map && { classMap: map }),
          ...(answers && { riders: answers }),
        };
        return [{ file: join(dir, f), setup }];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.setup.name.localeCompare(b.setup.name));
}

/** Whether `file` is a series file in this laptop's Series folder. */
const isSeriesFile = (eventsDir: string, file: string): boolean =>
  file.endsWith('.json') && isInside(file, join(eventsDir, SERIES_DIR));

/** Save a series (a new file, or over `file`). Returns its file. */
export function saveSeries(eventsDir: string, setup: SeriesSetup, file?: string): string {
  const name = setup.name.trim();
  if (!name)
    throw new StoreError('STORE_SERIES_NAME', 'Give the series a name.', {
      key: 'errors.STORE_SERIES_NAME',
    });
  const dir = join(eventsDir, SERIES_DIR);
  mkdirSync(dir, { recursive: true });
  let target = file && isSeriesFile(eventsDir, file) ? file : undefined;
  if (!target) {
    const base = name.replace(/[<>:"/\\|?*]/g, '_').slice(0, 80);
    target = join(dir, `${base}.json`);
    for (let n = 2; existsSync(target); n++) target = join(dir, `${base} (${n}).json`);
  }
  const tmp = `${target}.tmp`;
  writeFileSync(tmp, JSON.stringify({ ...setup, name }, null, 2));
  renameSync(tmp, target);
  return target;
}

/** Delete a series file (never its rounds' events). */
export function deleteSeries(eventsDir: string, file: string): void {
  if (isSeriesFile(eventsDir, file)) rmSync(file, { force: true });
}
