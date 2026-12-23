/**
 * Reading Entry Place's scoring API (ADR 0017, #58). Pure checks on its answers: the main process
 * fetches them and passes the parsed JSON here.
 *
 * The entrants call returns the columns of Entry Place's basic export, so its rows go through the
 * same Entryplace preset as an exported file. Only the columns that preset declares are copied
 * out; every other field in the answer is dropped here and never goes further.
 */
import { ImportError, readEntryList, type EntryList, type ImportMessageRef } from './extract.js';
import { isEventCode, suggestEventCode } from '../setup-defaults.js';
import { IMPORT_PRESETS, type ImportMapping } from './presets.js';

/** What the event's riders are called as a source, in the audit log and on screen. */
export const ENTRY_PLACE_SOURCE = 'Entry Place';

/** One event the signed-in person can import from. */
export interface EntryPlaceEvent {
  readonly id: string;
  readonly name: string;
  /** YYYY-MM-DD. */
  readonly startDate: string;
  readonly endDate: string;
  /** The club running it. */
  readonly organisation: string;
  /** The club's id on Entry Place, when it gave one: it outlives a change of name (#347). */
  readonly organisationId?: string;
  /** The event's own code on Entry Place, as written there. */
  readonly code?: string;
}

export interface EntryPlaceEventPage {
  readonly events: readonly EntryPlaceEvent[];
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

function badAnswer(what: string): ImportError {
  const words: ImportMessageRef = { key: 'errors.ENTRY_PLACE_BAD_ANSWER' };
  return new ImportError(
    'ENTRY_PLACE_BAD_ANSWER',
    `Entry Place sent an answer tScore doesn't understand (${what}).`,
    words,
  );
}

/** A page of the signed-in person's events (`{"events": [...]}`). Events lacking an id are left out. */
export function readEntryPlaceEvents(body: unknown): EntryPlaceEventPage {
  if (!isObject(body) || !Array.isArray(body['events'])) throw badAnswer('no list of events');
  const events: EntryPlaceEvent[] = [];
  for (const row of body['events']) {
    if (!isObject(row)) continue;
    const { id, name, start_date: start, end_date: end, organisation, code } = row;
    if (!isText(id) || !isText(name) || !isDate(start) || !isDate(end)) continue;
    events.push({
      id,
      name: name.trim(),
      startDate: start,
      endDate: end,
      organisation:
        isObject(organisation) && isText(organisation['name']) ? organisation['name'] : '',
      ...(isObject(organisation) &&
        isText(organisation['id']) && { organisationId: organisation['id'] }),
      ...(isText(code) && { code: code.trim() }),
    });
  }
  return { events };
}

/** What an Entry Place event fills in on a new event's setup (#339), for the desk to check. */
export interface EntryPlaceDetails {
  readonly name: string;
  readonly code: string;
  readonly club: string;
  /** Each day's date, YYYY-MM-DD, in order. */
  readonly dates: readonly string[];
}

/** An event's details, fitted to event setup: its limits on length, and at most `maxDays` days. */
export function entryPlaceDetails(event: EntryPlaceEvent, maxDays: number): EntryPlaceDetails {
  const name = event.name.slice(0, 120).trim();
  const own = (event.code ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '')
    .replace(/^-+/, '')
    .slice(0, 16);
  const dates: string[] = [];
  const first = Date.parse(`${event.startDate}T00:00:00Z`);
  const last = Date.parse(`${event.endDate}T00:00:00Z`);
  for (let day = first; day <= last && dates.length < maxDays; day += 86_400_000) {
    dates.push(new Date(day).toISOString().slice(0, 10));
  }
  return {
    name,
    code: isEventCode(own) ? own : suggestEventCode(name),
    club: event.organisation.trim().slice(0, 120).trim(),
    dates: dates.length ? dates : [event.startDate],
  };
}

/** The Entryplace preset, recognised by the API's own columns (it has no "Entry Form Reference"). */
function apiPreset(): ImportMapping {
  const file = IMPORT_PRESETS.find((p) => p.id === 'entryplace');
  if (!file) throw new Error('The Entryplace import preset is missing.');
  return { ...file, detect: { headers: ['Entry Group', 'Class', 'Competitive'] } };
}

export interface EntryPlaceEntrants {
  readonly list: EntryList;
  /** How many fields the answer held that tScore doesn't read: dropped, counted for the log. */
  readonly dropped: number;
}

/**
 * An event's basic entry list (`{"entrants": [...]}`), as an entry list ready for `planImport`.
 * Each entrant is an object of column name to text; only the preset's columns are kept.
 */
export function readEntryPlaceEntrants(body: unknown): EntryPlaceEntrants {
  if (!isObject(body) || !Array.isArray(body['entrants'])) throw badAnswer('no list of entrants');
  const preset = apiPreset();
  const header = [...new Set(Object.values(preset.columns).flat())];
  const keep = new Set(header);
  let dropped = 0;
  const rows = body['entrants'].map((entrant, i) => {
    if (!isObject(entrant)) throw badAnswer(`entrant ${i + 1} is not a record`);
    for (const key of Object.keys(entrant)) if (!keep.has(key)) dropped++;
    return header.map((column) => {
      const value = entrant[column];
      if (value === undefined || value === null) return '';
      if (typeof value === 'string') return value;
      if (typeof value === 'number' || typeof value === 'boolean') return String(value);
      throw badAnswer(`entrant ${i + 1} has a value that isn't text`);
    });
  });
  const list = readEntryList([{ rows: [header, ...rows] }], [preset]);
  return { list: { ...list, source: ENTRY_PLACE_SOURCE }, dropped };
}
