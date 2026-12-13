/**
 * Import a Trial Result Protocol file (`trials-result/0.x`, published by Entryplace at
 * github.com/entry-place/trials-result-protocol) as a tScore event (#146).
 *
 * A results file describes an event that has already been run: its classes, laps, riders and
 * every section score. This turns one into what tScore holds for an event (an event setup,
 * riders, cards and penalties) so tScore can work its results out again and print them. That
 * lets past events be kept and reprinted in tScore, and gives the results PDF many real-world
 * shapes to be tested against.
 *
 * Only the parts of the protocol tScore can hold are read (see `docs/interop/` for the field
 * mapping). Anything that would make the event wrong stops the import with a plain list of
 * problems; anything that is simply left out (route colours, times, series points …) is listed
 * as a note so the desk knows. The published places are kept, so the places tScore works out
 * can be compared with the sheet ({@link publishedDifferences}).
 *
 * Pure: no file access. The protocol's repository has no licence yet, so nothing of its schema
 * text is copied here; this reads the documented structure.
 */
import type { EventSetup } from '../generated/event-setup.js';
import type { Results } from '../generated/results.js';
import { CARD_PROFILES } from '../card-profiles.js';
import { validateEventSetup } from '../setup-validation.js';
import {
  CLUB_MAX,
  DEFAULT_SCORING,
  MACHINE_MAX,
  NAME_MAX,
  type CardInput,
  type CompetitionStatus,
  type EntryInput,
  type EntryStatus,
  type PenaltyInput,
  type PersonInput,
} from '../results/model.js';
import {
  booleanAt,
  clip,
  isObject,
  listAt,
  numberAt,
  objectAt,
  objectsAt,
  textAt,
  type Json,
  type JsonObject,
} from './read.js';

/** The protocol versions this reads. Draft 0.1 is checked; later 0.x drafts are tried. */
export const RESULTS_FILE_PROTOCOL = /^trials-result\/0\.\d+$/;
const CHECKED_PROTOCOL = 'trials-result/0.1';

/** A place as the results sheet printed it, to compare with the places tScore works out. */
export interface PublishedPlace {
  readonly className: string;
  readonly number: number;
  /** The printed place, or null for none (DNF, DNS, non-competitive …). */
  readonly rank: number | null;
  readonly tied: boolean;
  /** The printed total, when the sheet gives one in marks or points. */
  readonly total: number | null;
  readonly status: 'finished' | 'dnf' | 'dns';
}

/** What a results file holds, as tScore keeps an event. */
export interface ResultsFileImport {
  /** The protocol version the file says it is. */
  readonly protocol: string;
  readonly setup: EventSetup;
  /** Riders, with their penalties (add those with `addPenalty` when saving). */
  readonly entries: readonly EntryInput[];
  readonly cards: readonly CardInput[];
  readonly published: readonly PublishedPlace[];
  /** What the file holds that tScore left out or changed, in the desk's words. */
  readonly notes: readonly string[];
}

/** A results file that can't become a tScore event: every problem found, in plain words. */
export class ResultsFileError extends Error {
  readonly code: 'IMPORT_NOT_RESULTS_FILE' | 'IMPORT_RESULTS_FILE';
  readonly problems: readonly string[];
  /** Lets the app show `message` (the English) in the laptop's language. */
  readonly words: { readonly key: string; readonly values: Record<string, string | number> };
  constructor(code: ResultsFileError['code'], problems: readonly string[]) {
    const shown = problems.slice(0, 5).join(' ');
    const more = problems.length > 5 ? ` (and ${problems.length - 5} more)` : '';
    super(
      code === 'IMPORT_NOT_RESULTS_FILE'
        ? `This isn't a Trial Result Protocol results file. ${shown}`.trim()
        : `This results file can't be imported. ${shown}${more}`,
    );
    this.name = 'ResultsFileError';
    this.code = code;
    this.problems = problems;
    this.words = {
      key: `errors.${code}`,
      values: { problems: `${shown}${more}`, count: problems.length },
    };
  }
}

const MAX_DAYS = 7;
const MAX_LAPS = 10;
const MAX_NUMBER = 9999;
const MAX_SCORE = 99;
/** The most sections a lap can have: the largest built-in scorecard's rows. */
const MAX_SECTIONS = Math.max(...CARD_PROFILES.map((p) => p.rows));

interface Part {
  readonly id: string;
  readonly kind: string;
  readonly parent: string | undefined;
  readonly classes: readonly string[] | undefined;
  readonly date: string | undefined;
  readonly label: string | undefined;
  readonly sortKey: number;
}

interface ClassInfo {
  readonly id: string;
  name: string;
  readonly colour: string | undefined;
  readonly competitive: boolean;
  readonly order: number;
  /** The laps and sections a day, as tScore's own files declare them (`x_days`). */
  readonly declared: ReadonlyMap<number, DeclaredDay>;
}

interface DeclaredDay {
  readonly laps: number;
  readonly sections: number;
  /** Section → the lap it isn't ridden from. */
  readonly skipped: ReadonlyMap<number, number>;
}

interface Grid {
  readonly day: number;
  readonly lap: number;
  readonly values: readonly Json[];
}

interface Rider {
  readonly id: string;
  readonly source: JsonObject;
  readonly label: string;
  number: number;
  readonly classIds: readonly string[];
  readonly status: EntryStatus;
  readonly competitionStatus: CompetitionStatus;
  /** Per class id, the rider's grids with that class's lap numbers. */
  readonly grids: Map<string, Grid[]>;
}

/**
 * Read a parsed results file (`JSON.parse` of the file) as a tScore event. Throws
 * {@link ResultsFileError} listing every problem when it can't be imported.
 */
export function importResultsFile(data: unknown): ResultsFileImport {
  if (!isObject(data)) throw new ResultsFileError('IMPORT_NOT_RESULTS_FILE', []);
  const protocol = textAt(data, 'protocol');
  if (!protocol || !RESULTS_FILE_PROTOCOL.test(protocol)) {
    throw new ResultsFileError('IMPORT_NOT_RESULTS_FILE', [
      protocol
        ? `It says it is "${clip(protocol, 40)}", and tScore reads "trials-result/0.x".`
        : 'It has no "protocol" saying "trials-result/0.1".',
    ]);
  }

  const problems: string[] = [];
  const notes: string[] = [];
  const problem = (text: string) => {
    if (!problems.includes(text)) problems.push(text);
  };
  const note = (text: string) => {
    if (!notes.includes(text)) notes.push(text);
  };
  if (protocol !== CHECKED_PROTOCOL) {
    note(`The file is ${protocol}; tScore was checked against ${CHECKED_PROTOCOL}.`);
  }

  const document = objectAt(data, 'document');
  const event = objectAt(data, 'event');
  if (!event || !textAt(event, 'name')) problem('The event has no name.');
  const detail = textAt(document, 'detail_level');
  if (detail === 'placings' || detail === 'totals' || detail === 'parts') {
    problem(
      `The file holds only ${detail === 'parts' ? 'lap totals' : detail}, not every section's score. tScore needs each section's score to work results out.`,
    );
  }
  if (!Array.isArray(data['entries'])) problem('The file has no list of riders ("entries").');

  // ---- Scoring ----
  const ruleSets = objectsAt(data, 'rule_sets');
  const scoring = readScoring(ruleSets, problem, note);

  // ---- Days and laps ----
  const parts: Part[] = objectsAt(data, 'parts').flatMap((p, i) => {
    const id = textAt(p, 'id');
    const kind = textAt(p, 'kind');
    if (!id || !kind) return [];
    const classes = listAt(p, 'classes').filter((c): c is string => typeof c === 'string');
    return [
      {
        id,
        kind,
        parent: textAt(p, 'parent'),
        classes: Array.isArray(p['classes']) ? classes : undefined,
        date: textAt(p, 'date'),
        label: textAt(p, 'label'),
        sortKey: (numberAt(p, 'order') ?? 1e6) * 1e4 + i,
      },
    ];
  });
  const partById = new Map(parts.map((p) => [p.id, p]));
  const dayParts = parts.filter((p) => p.kind === 'day').sort((a, b) => a.sortKey - b.sortKey);
  const dayCount = Math.max(1, dayParts.length);
  if (dayCount > MAX_DAYS)
    problem(`The event has ${dayCount} days; tScore holds up to ${MAX_DAYS}.`);
  const dayOfPart = new Map(dayParts.map((p, i) => [p.id, i + 1]));
  const lapKinds = new Set(['lap', 'loop']);
  const lapParts = parts.filter((p) => lapKinds.has(p.kind)).sort((a, b) => a.sortKey - b.sortKey);
  const lapDay = new Map<string, number>();
  for (const p of lapParts) {
    const parent = p.parent === undefined ? undefined : partById.get(p.parent);
    if (parent?.kind === 'day') lapDay.set(p.id, dayOfPart.get(parent.id) ?? 1);
    else if (!parent && dayParts.length <= 1) lapDay.set(p.id, 1);
    else if (!parent) problem(`Lap "${p.label ?? p.id}" doesn't say which day it is on.`);
    else
      problem(
        `Lap "${p.label ?? p.id}" is part of a ${parent.kind}, not a day. tScore holds days of laps only.`,
      );
  }
  const otherKinds = [...new Set(parts.map((p) => p.kind))].filter(
    (k) => k !== 'day' && !lapKinds.has(k),
  );
  if (otherKinds.length > 0) {
    note(
      `The event has ${otherKinds.join(', ')} parts; tScore holds days and laps only, so scores for those parts can't be imported.`,
    );
  }

  /** The lap number a part is for a class: laps are numbered 1, 2 … within the day. */
  function lapOf(
    partId: string | undefined,
    classId: string,
  ): { day: number; lap: number } | string {
    if (partId === undefined) {
      if (lapParts.length === 0 && dayCount === 1) return { day: 1, lap: 1 };
      return 'scores without a lap';
    }
    const part = partById.get(partId);
    if (!part) return `scores for an unknown part "${partId}"`;
    if (part.kind === 'day') {
      const day = dayOfPart.get(part.id) ?? 1;
      const laps = lapParts.filter((l) => lapDay.get(l.id) === day);
      return laps.length === 0 ? { day, lap: 1 } : `scores for the whole of day ${day}`;
    }
    if (!lapKinds.has(part.kind)) return `scores for a ${part.kind} ("${part.label ?? part.id}")`;
    const day = lapDay.get(part.id);
    if (day === undefined) return `scores for lap "${part.label ?? part.id}"`;
    const rides = (l: Part) => l.classes === undefined || l.classes.includes(classId);
    if (!rides(part))
      return `scores for lap "${part.label ?? part.id}", which its class doesn't ride`;
    const lap = lapParts.filter((l) => lapDay.get(l.id) === day && rides(l)).indexOf(part) + 1;
    return { day, lap };
  }

  // ---- Classes ----
  const classes = new Map<string, ClassInfo>();
  objectsAt(data, 'classes').forEach((c, i) => {
    const id = textAt(c, 'id');
    const name = textAt(c, 'name') ?? textAt(c, 'as_printed') ?? id;
    if (!id || !name) return;
    const colour = textAt(c, 'colour');
    classes.set(id, {
      id,
      name: clip(name, 60),
      colour: colour && /^#[0-9a-f]{6}$/i.test(colour) ? colour : undefined,
      competitive: booleanAt(c, 'competitive') ?? true,
      order: (i + 1) * 10,
      declared: declaredDays(c),
    });
    if (textAt(c, 'route') || listAt(c, 'route_by_section').length > 0) {
      note('Routes (line colours) are not kept: tScore scores each class on its own.');
    }
  });
  const NO_CLASS = '\u0000none';
  const classFor = (id: string): ClassInfo => {
    let c = classes.get(id);
    if (!c) {
      c = {
        id,
        name: clip(id === NO_CLASS ? 'Riders' : id, 60),
        colour: undefined,
        competitive: true,
        order: (classes.size + 1) * 10,
        declared: new Map(),
      };
      classes.set(id, c);
      if (id === NO_CLASS)
        note('Some riders have no class; they are put in a class called "Riders".');
      else note(`Class "${id}" isn't listed in the file's classes; its id is used as its name.`);
    }
    return c;
  };

  // ---- Riders ----
  const riders: Rider[] = [];
  const entryObjects = objectsAt(data, 'entries');
  if (Array.isArray(data['entries']) && entryObjects.length === 0)
    problem('The file has no riders.');
  entryObjects.forEach((e, i) => {
    const id = textAt(e, 'id') ?? `#${i + 1}`;
    const kind = textAt(e, 'kind') ?? 'solo';
    const label = riderLabel(e, id);
    if (kind === 'team') {
      problem(`${label} is a team; tScore scores riders and sidecar crews, not teams.`);
      return;
    }
    const classIds = listAt(e, 'classes').filter((c): c is string => typeof c === 'string');
    if (classIds.length > 2) {
      problem(`${label} is in ${classIds.length} classes; tScore allows one or two.`);
      return;
    }
    const ids = classIds.length > 0 ? classIds : [NO_CLASS];
    for (const c of ids) classFor(c);
    const eventTotal = objectsAt(e, 'totals').find((t) => t['part'] === null || !('part' in t));
    const status = riderStatus(textAt(eventTotal, 'status'), label, note);
    const basis = textAt(objectAt(e, 'standing'), 'basis');
    const competitionStatus: CompetitionStatus =
      basis === 'no-award'
        ? 'no_award'
        : basis === 'non-competitive' || basis === 'recreation'
          ? 'non_competitive'
          : basis === 'competition'
            ? 'competitive'
            : ids.every((c) => classFor(c).competitive)
              ? 'competitive'
              : 'non_competitive';

    const grids = new Map<string, Grid[]>();
    for (const cid of ids) {
      const list: Grid[] = [];
      for (const g of objectsAt(e, 'grids')) {
        const layout = textAt(g, 'layout');
        if (layout && layout !== 'one-value-per-section') {
          problem(`${label}'s scores are ${layout.replace(/-/g, ' ')}, not one score per section.`);
          continue;
        }
        const at = lapOf(textAt(g, 'part'), cid);
        if (typeof at === 'string') {
          problem(`${label} has ${at}; tScore holds days of laps only.`);
          continue;
        }
        if (list.some((x) => x.day === at.day && x.lap === at.lap)) {
          problem(`${label} has two sets of scores for day ${at.day} lap ${at.lap}.`);
          continue;
        }
        list.push({ ...at, values: listAt(g, 'values') });
      }
      grids.set(cid, list);
    }
    if (objectsAt(e, 'grids').length === 0 && objectsAt(e, 'rides').length > 0) {
      problem(
        `${label}'s scores are given attempt by attempt; tScore reads one score per section.`,
      );
    }
    riders.push({
      id,
      source: e,
      label,
      number: riderNumber(e['number']),
      classIds: ids,
      status,
      competitionStatus,
      grids,
    });
  });

  // Riding numbers: kept when whole and unique, otherwise numbered after the highest.
  const used = new Set<number>();
  const renumber: Rider[] = [];
  for (const r of riders) {
    if (r.number > 0 && !used.has(r.number)) used.add(r.number);
    else renumber.push(r);
  }
  let next = Math.max(0, ...used) + 1;
  for (const r of renumber) {
    while (used.has(next)) next++;
    r.number = next;
    used.add(next);
  }
  if (renumber.length > 0) {
    note(
      `${renumber.length} rider(s) had no riding number of their own, so tScore numbered them from ${Math.min(...renumber.map((r) => r.number))}.`,
    );
  }
  if (next > MAX_NUMBER) problem(`Riding numbers go above ${MAX_NUMBER}.`);

  // ---- Each class's days: laps, sections, and sections not ridden from a lap on ----
  const rows = new Map<string, Record<string, { sections: number; laps: number }>>();
  const skippedRaw: { day: number; section: number; fromLap: number; classId: string }[] = [];
  /** Per class id and day: which lap each section stops being ridden from. */
  const skipFrom = new Map<string, Map<number, number>>();
  for (const cls of classes.values()) {
    const members = riders.filter((r) => r.classIds.includes(cls.id));
    const days: Record<string, { sections: number; laps: number }> = {};
    for (let day = 1; day <= dayCount; day++) {
      const gridsOf = (r: Rider) => (r.grids.get(cls.id) ?? []).filter((g) => g.day === day);
      // A tScore file says each class's laps and sections, which riders' scores alone can't
      // show when nobody's scores are published (a class of non-competitive riders).
      const declared = cls.declared.get(day);
      const laps =
        declared?.laps ?? Math.max(0, ...members.flatMap((r) => gridsOf(r).map((g) => g.lap)));
      if (laps === 0) continue;
      if (laps > MAX_LAPS)
        problem(
          `Class "${cls.name}" rides ${laps} laps on day ${day}; tScore holds up to ${MAX_LAPS}.`,
        );
      // The lap's shape comes from the finishers where there are any: a rider who stopped
      // part-way would otherwise look like sections that weren't set out.
      const shapeOf = (lap: number) => {
        const all = members.flatMap((r) =>
          gridsOf(r)
            .filter((g) => g.lap === lap)
            .map((g) => ({ r, g })),
        );
        const finishers = all.filter((x) => x.r.status === 'riding');
        return (finishers.length > 0 ? finishers : all).map((x) => x.g.values);
      };
      const shapes = Array.from({ length: laps }, (_, i) => shapeOf(i + 1));
      const perLap = shapes.map((s) =>
        s.length === 0 ? undefined : Math.max(...s.map((v) => v.length)),
      );
      const sections =
        declared?.sections ?? Math.max(0, ...perLap.filter((n): n is number => n !== undefined));
      if (sections === 0) continue;
      if (sections > MAX_SECTIONS) {
        problem(
          `Class "${cls.name}" rides ${sections} sections a lap on day ${day}; tScore's cards hold up to ${MAX_SECTIONS}.`,
        );
        continue;
      }
      days[String(day)] = { sections, laps };
      const from = new Map<number, number>();
      if (declared) {
        for (const [section, fromLap] of declared.skipped) {
          from.set(section, fromLap);
          skippedRaw.push({ day, section, fromLap, classId: cls.id });
        }
        if (from.size > 0) skipFrom.set(`${cls.id}:${day}`, from);
        continue;
      }
      for (let s = 1; s <= sections; s++) {
        const notRidden = shapes.flatMap((lapValues, i) => {
          const n = perLap[i];
          if (n === undefined) return [];
          const off = s > n || lapValues.every((v) => blank(v[s - 1]));
          return off ? [i + 1] : [];
        });
        if (notRidden.length === 0) continue;
        const first = Math.min(...notRidden);
        const ridden = perLap.some(
          (n, i) => n !== undefined && i + 1 > first && !notRidden.includes(i + 1),
        );
        if (ridden) {
          problem(
            `Class "${cls.name}", day ${day}: section ${s} isn't ridden on lap ${first} but is ridden on a later lap. tScore can only drop a section from a lap onwards.`,
          );
          continue;
        }
        from.set(s, first);
        skippedRaw.push({ day, section: s, fromLap: first, classId: cls.id });
      }
      if (from.size > 0) skipFrom.set(`${cls.id}:${day}`, from);
    }
    rows.set(cls.id, days);
  }

  // Unique class names (tScore matches them without case).
  const seenNames = new Set<string>();
  for (const cls of classes.values()) {
    let name = cls.name;
    for (let k = 2; seenNames.has(name.toLowerCase()); k++) name = clip(`${cls.name} (${k})`, 60);
    seenNames.add(name.toLowerCase());
    cls.name = name;
  }
  const skipped: NonNullable<EventSetup['skipped_sections']> = skippedRaw.map((s) => ({
    day: s.day,
    section: s.section,
    from_lap: s.fromLap,
    classes: [classFor(s.classId).name],
  }));

  // ---- Cards ----
  const cards: CardInput[] = [];
  const scoreValues = new Set(scoring.scoreValues);
  const extraValues = new Set<number>();
  for (const r of riders) {
    const primary = r.classIds[0] ?? NO_CLASS;
    const primaryDays = rows.get(primary) ?? {};
    const second = r.classIds[1];
    let grids = r.grids.get(primary) ?? [];
    if (second !== undefined) {
      const other = r.grids.get(second) ?? [];
      const secondDays = rows.get(second) ?? {};
      for (const g of grids) {
        const o = other.find((x) => x.values === g.values);
        const sd = secondDays[String(g.day)];
        const pd = primaryDays[String(g.day)];
        if (o && (o.lap !== g.lap || (sd && pd && sd.sections !== pd.sections))) {
          problem(
            `${r.label} is in two classes that ride different laps or sections on day ${g.day}.`,
          );
        }
      }
    }
    if (grids.length === 0 && r.status !== 'dns') {
      const synthetic = fromCounts(r, primaryDays, skipFrom, primary);
      if (synthetic) {
        grids = synthetic;
        if (r.competitionStatus === 'non_competitive') {
          note(
            `Non-competitive riders' scores aren't published, so their mark counts are kept instead (${r.label}).`,
          );
        } else {
          note(
            `${r.label}'s section scores aren't in the file, so tScore made them up from the mark counts.`,
          );
        }
      }
    }
    for (const g of grids) {
      const shape = primaryDays[String(g.day)];
      if (!shape || g.lap > shape.laps) continue;
      const from = skipFrom.get(`${primary}:${g.day}`);
      const scores: (number | null)[] = [];
      let unscored: string | undefined;
      for (let s = 1; s <= shape.sections; s++) {
        const skip = from?.get(s);
        if (skip !== undefined && skip <= g.lap) {
          scores.push(null);
          continue;
        }
        const v = score(g.values[s - 1]);
        if (typeof v === 'number') {
          if (!scoreValues.has(v)) extraValues.add(v);
          scores.push(v);
        } else {
          unscored ??= `section ${s} (${v})`;
          scores.push(null);
        }
      }
      if (unscored !== undefined) {
        if (r.status === 'riding') {
          problem(
            `${r.label} has no usable score for day ${g.day} lap ${g.lap} ${unscored}. tScore needs a score for every section a finisher rode.`,
          );
        } else {
          note(
            `${r.label} stopped part-way through day ${g.day} lap ${g.lap}; that lap is left out.`,
          );
        }
        continue;
      }
      cards.push({ number: r.number, day: g.day, lap: g.lap, scores });
    }
    if (r.status === 'riding') {
      const missing = Object.entries(primaryDays).flatMap(([day, d]) =>
        Array.from({ length: d.laps }, (_, i) => i + 1)
          .filter(
            (lap) =>
              !cards.some((c) => c.number === r.number && c.day === Number(day) && c.lap === lap),
          )
          .map((lap) => `day ${day} lap ${lap}`),
      );
      if (missing.length > 0) {
        note(
          `${r.label} has no scores for ${missing.join(', ')}, so the results stay provisional.`,
        );
      }
    }
  }
  const badValues = [...extraValues].filter((v) => !Number.isInteger(v) || v < 0 || v > MAX_SCORE);
  if (badValues.length > 0) {
    problem(
      `Scores of ${badValues.join(', ')} can't be held: tScore scores are whole numbers from 0 to ${MAX_SCORE}.`,
    );
  } else if (extraValues.size > 0) {
    note(
      `Scores of ${[...extraValues].sort((a, b) => a - b).join(', ')} are in the file, so tScore allows them for this event.`,
    );
  }
  const finalValues = [...new Set([...scoring.scoreValues, ...extraValues])].sort((a, b) => a - b);

  // ---- Penalties and ride-offs ----
  const penaltiesOf = (r: Rider) => readPenalties(r.source, partById, dayOfPart, lapOf, r, note);

  const published: PublishedPlace[] = [];
  const rideOffs = new Map<Rider, Record<string, number>>();
  const riderById = new Map(riders.map((r) => [r.id, r]));
  const classifications = objectsAt(data, 'classifications');
  const classRows = classifications.filter((c) => {
    const ids = listAt(c, 'classes');
    return (
      (textAt(c, 'kind') ?? 'class') === 'class' &&
      ids.length === 1 &&
      (c['part'] === null || !('part' in c))
    );
  });
  for (const c of classRows) {
    const cid = listAt(c, 'classes')[0];
    if (typeof cid !== 'string' || !classes.has(cid)) continue;
    const className = classFor(cid).name;
    for (const row of objectsAt(c, 'rows')) {
      const r = riderById.get(textAt(row, 'entry') ?? '');
      if (!r) continue;
      const rank = numberAt(row, 'rank');
      const value = numberAt(row, 'value');
      const unit = textAt(row, 'unit');
      const total =
        value !== undefined && (unit === undefined || unit === 'marks' || unit === 'points')
          ? value
          : eventTotalOf(r);
      published.push({
        className,
        number: r.number,
        rank: rank !== undefined && Number.isInteger(rank) ? rank : null,
        tied: booleanAt(row, 'tied') ?? false,
        total: total ?? null,
        status: publishedStatus(textAt(row, 'status') ?? textAt(eventTotalRow(r), 'status'), r),
      });
      const tieBreak = objectAt(row, 'tie_break');
      if (textAt(tieBreak, 'rule') === 'ride-off' && rank !== undefined) {
        rideOffs.set(r, { ...rideOffs.get(r), [className]: rank });
      }
    }
  }
  if (classRows.length === 0) {
    for (const r of riders) {
      const t = eventTotalRow(r);
      if (!t) continue;
      const rank = numberAt(t, 'rank');
      published.push({
        className: classFor(r.classIds[0] ?? NO_CLASS).name,
        number: r.number,
        rank: rank !== undefined && Number.isInteger(rank) ? rank : null,
        tied: false,
        total: eventTotalOf(r) ?? null,
        status: publishedStatus(textAt(t, 'status'), r),
      });
    }
  }
  const otherLists = classifications.length - classRows.length;
  if (otherLists > 0) {
    note(
      `${otherLists} other ranked list(s) (overall, by route, by day …) aren't kept; tScore ranks each class.`,
    );
  }

  const entries: EntryInput[] = riders.map((r) => {
    const penalties = penaltiesOf(r);
    const rideOff = rideOffs.get(r);
    const club = riderClub(r.source);
    const machine = riderMachine(r.source);
    return {
      number: r.number,
      riders: people(r.source, r.label, note),
      ...(club !== undefined && { club }),
      ...(machine !== undefined && { machine }),
      competitionStatus: r.competitionStatus,
      status: r.status,
      classes: r.classIds.map((c) => classFor(c).name),
      ...(penalties.length > 0 && { penalties }),
      ...(rideOff !== undefined && { rideOff }),
    };
  });

  // ---- Everything else the file can hold that tScore doesn't ----
  lostDetail(data, note);

  // ---- The event setup ----
  const eventName = clip(textAt(event, 'name') ?? 'Imported results', 120);
  const startDate = isoDate(textAt(event, 'start_date'));
  const days: EventSetup['days'] = Array.from({ length: dayCount }, (_, i) => {
    const date = isoDate(dayParts[i]?.date) ?? (startDate ? addDays(startDate, i) : undefined);
    if (!date) problem(`Day ${i + 1} has no date.`);
    return { day: i + 1, ...(date && { date }) };
  });
  const officials = objectsAt(data, 'officials').flatMap((o) => {
    const role = textAt(o, 'role');
    const name = textAt(o, 'name');
    return role && name && !textAt(o, 'section')
      ? [{ role: clip(role, 60), name: clip(name, 120) }]
      : [];
  });
  sectionDetails(data, days, dayOfPart, partById);
  const club = textAt(event, 'organiser');
  const venue = textAt(event, 'venue');
  const permit = textAt(event, 'permit');
  const tieBreaks = scoring.tieBreaks.filter((t) => {
    const m = /^(?:most|fewest)_(\d+)$/.exec(t);
    return !m || finalValues.includes(Number(m[1]));
  });
  const setup: EventSetup = {
    schema: 'tscore.event_setup/1',
    event: {
      name: eventName,
      code: eventCode(eventName),
      ...(club && { club: clip(club, 120) }),
      ...(venue && { venue: clip(venue, 120) }),
      ...(permit && { permit: clip(permit, 60) }),
    },
    scoring: { score_values: finalValues, direction: scoring.direction, tie_breaks: tieBreaks },
    days,
    classes: [...classes.values()]
      .sort((a, b) => a.order - b.order)
      .map((c) => ({
        name: c.name,
        order: c.order,
        ...(c.colour && { colour: c.colour }),
        days: rows.get(c.id) ?? {},
      })),
    ...(skipped.length > 0 && { skipped_sections: skipped }),
    ...(officials.length > 0 && { officials: officials.slice(0, 20) }),
  };

  if (problems.length > 0) throw new ResultsFileError('IMPORT_RESULTS_FILE', problems);
  const valid = validateEventSetup(setup);
  if (!valid.ok) {
    throw new ResultsFileError(
      'IMPORT_RESULTS_FILE',
      valid.issues.map((i) => `${i.path ? `${i.path}: ` : ''}${i.message}.`),
    );
  }
  return { protocol, setup: valid.value, entries, cards, published, notes };

  function eventTotalRow(r: Rider): JsonObject | undefined {
    return objectsAt(r.source, 'totals').find((t) => t['part'] === null || !('part' in t));
  }
  function eventTotalOf(r: Rider): number | undefined {
    const t = eventTotalRow(r);
    const unit = textAt(t, 'unit');
    return unit === undefined || unit === 'marks' || unit === 'points'
      ? numberAt(t, 'total')
      : undefined;
  }

  /** Cards made from a rider's mark counts, lowest first, when the counts fill every lap. */
  function fromCounts(
    r: Rider,
    shape: Record<string, { sections: number; laps: number }>,
    skips: Map<string, Map<number, number>>,
    classId: string,
  ): Grid[] | undefined {
    const counts = objectAt(eventTotalRow(r), 'counts');
    if (!counts) return undefined;
    const values = Object.entries(counts)
      .flatMap(([v, n]) =>
        typeof n === 'number' && Number.isInteger(n) && n > 0 && /^\d+$/.test(v)
          ? Array<number>(n).fill(Number(v))
          : [],
      )
      .sort((a, b) => a - b);
    const slots: { day: number; lap: number; section: number }[] = [];
    for (const [day, d] of Object.entries(shape)) {
      const from = skips.get(`${classId}:${day}`);
      for (let lap = 1; lap <= d.laps; lap++) {
        for (let s = 1; s <= d.sections; s++) {
          const f = from?.get(s);
          if (f === undefined || f > lap) slots.push({ day: Number(day), lap, section: s });
        }
      }
    }
    if (values.length === 0 || values.length !== slots.length) return undefined;
    const grids = new Map<string, { day: number; lap: number; values: Json[] }>();
    slots.forEach((slot, i) => {
      const key = `${slot.day}:${slot.lap}`;
      let g = grids.get(key);
      if (!g) {
        g = {
          day: slot.day,
          lap: slot.lap,
          values: Array<Json>(shape[String(slot.day)]?.sections ?? 0).fill(null),
        };
        grids.set(key, g);
      }
      g.values[slot.section - 1] = values[i] ?? null;
    });
    return [...grids.values()];
  }
}

// ---- Helpers ----

/** A class's laps and sections each day, from tScore's own `x_days`; empty when absent or odd. */
function declaredDays(c: JsonObject): Map<number, DeclaredDay> {
  const out = new Map<number, DeclaredDay>();
  const whole = (v: number | undefined, max: number): v is number =>
    v !== undefined && Number.isInteger(v) && v >= 1 && v <= max;
  for (const d of objectsAt(c, 'x_days')) {
    const day = numberAt(d, 'day');
    const laps = numberAt(d, 'laps');
    const sections = numberAt(d, 'sections');
    if (!whole(day, MAX_DAYS) || !whole(laps, MAX_LAPS) || !whole(sections, MAX_SECTIONS)) {
      return new Map();
    }
    const skipped = new Map<number, number>();
    for (const k of objectsAt(d, 'skipped')) {
      const section = numberAt(k, 'section');
      const fromLap = numberAt(k, 'from_lap');
      if (!whole(section, sections) || !whole(fromLap, laps)) return new Map();
      skipped.set(section, fromLap);
    }
    out.set(day, { laps, sections, skipped });
  }
  return out;
}

function readScoring(
  ruleSets: readonly JsonObject[],
  problem: (t: string) => void,
  note: (t: string) => void,
): { scoreValues: number[]; direction: 'low_wins' | 'high_wins'; tieBreaks: string[] } {
  const rs = ruleSets[0];
  if (ruleSets.length > 1) {
    const directions = new Set(ruleSets.map((r) => textAt(r, 'direction')));
    if (directions.size > 1)
      problem(
        'Some classes are won on the lowest score and others on the highest; tScore uses one for the whole event.',
      );
    else note('The file has several rule sets; tScore uses the first for the whole event.');
  }
  const basis = textAt(rs, 'basis');
  const format = textAt(rs, 'format');
  if (
    basis === 'time' ||
    format === 'timed-test' ||
    basis === 'award-standard' ||
    basis === 'placing-points'
  ) {
    problem(
      `The event is scored on ${basis === 'time' || format === 'timed-test' ? 'time' : (basis ?? '').replace(/-/g, ' ')}; tScore scores sections.`,
    );
  }
  if (objectAt(rs, 'gates')) note("Gate values aren't kept; each section's score is.");
  if (booleanAt(objectAt(rs, 'time'), 'scored'))
    note("Time limits and time marks per minute aren't kept; time penalties are.");
  const direction = textAt(rs, 'direction') === 'high' ? 'high_wins' : 'low_wins';
  const scale = objectAt(rs, 'section_scale');
  const declared = listAt(scale, 'values').filter((v): v is number => typeof v === 'number');
  const scoreValues =
    declared.length >= 2 && declared.every((v) => Number.isInteger(v) && v >= 0 && v <= MAX_SCORE)
      ? [...new Set(declared)].sort((a, b) => a - b)
      : [...DEFAULT_SCORING.scoreValues];

  // tScore's own files carry its tie-break order as an extension, "fewest fives" included.
  const own = listAt(rs, 'x_tie_breaks');
  const ownKeys = own.filter(
    (t): t is string => typeof t === 'string' && /^(?:total|ride_off|(?:most|fewest)_\d+)$/.test(t),
  );
  if (ownKeys.length > 0 && ownKeys.length === own.length && ownKeys[0] === 'total') {
    return { scoreValues, direction, tieBreaks: [...new Set(ownKeys)] };
  }
  const named = listAt(rs, 'tie_breaks').filter((t): t is string => typeof t === 'string');
  const map: Record<string, string> = {
    'most-cleans': 'most_0',
    'most-ones': 'most_1',
    'most-twos': 'most_2',
    'most-threes': 'most_3',
    'ride-off': 'ride_off',
  };
  let tieBreaks: string[];
  if (named.length === 0) {
    tieBreaks = [...DEFAULT_SCORING.tieBreaks];
    if (rs)
      note("The file doesn't say how ties were split, so tScore's usual tie-breaks are used.");
  } else {
    tieBreaks = ['total'];
    const dropped: string[] = [];
    for (const t of named) {
      if (t === 'shared-position') break;
      if (t === 'most-of-each-value') {
        for (const v of scoreValues) {
          if (v !== Math.max(...scoreValues)) tieBreaks.push(`most_${v}`);
        }
        continue;
      }
      const m = map[t];
      if (m) tieBreaks.push(m);
      else dropped.push(t);
    }
    if (dropped.length > 0) {
      note(`Tie-breaks tScore can't apply are left out: ${dropped.join(', ')}.`);
    }
  }
  return { scoreValues, direction, tieBreaks: [...new Set(tieBreaks)] };
}

function riderStatus(
  status: string | undefined,
  label: string,
  note: (t: string) => void,
): EntryStatus {
  switch (status) {
    case undefined:
    case 'classified':
    case 'unknown':
      return 'riding';
    case 'dns':
    case 'withdrawn':
      return 'dns';
    case 'dnf':
    case 'retired':
      return 'dnf';
    default:
      note(`${label} is "${status}" in the file; tScore shows that as DNF.`);
      return 'dnf';
  }
}

function publishedStatus(status: string | undefined, r: Rider): PublishedPlace['status'] {
  if (status === 'dns' || status === 'withdrawn') return 'dns';
  if (status && status !== 'classified' && status !== 'unknown') return 'dnf';
  return r.status === 'riding' ? 'finished' : r.status;
}

function riderNumber(v: Json | undefined): number {
  const n =
    typeof v === 'number' ? v : typeof v === 'string' && /^\s*\d+\s*$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= MAX_NUMBER ? n : 0;
}

function personName(p: JsonObject | undefined): { given: string; family: string } | undefined {
  const name = objectAt(p, 'name');
  const given = textAt(name, 'given');
  const family = textAt(name, 'family');
  if (given !== undefined || family !== undefined)
    return { given: given ?? '', family: family ?? '' };
  const printed = textAt(name, 'display') ?? textAt(name, 'as_printed');
  if (!printed) return undefined;
  // "Family, Given" or "Given Family".
  const at = printed.indexOf(',');
  if (at > 0 && at < printed.length - 1) {
    return { given: printed.slice(at + 1).trim(), family: printed.slice(0, at).trim() };
  }
  const cut = printed.lastIndexOf(' ');
  return cut < 0
    ? { given: '', family: printed }
    : { given: printed.slice(0, cut), family: printed.slice(cut + 1) };
}

function riderLabel(e: JsonObject, id: string): string {
  const n = riderNumber(e['number']);
  if (n > 0) return `Rider ${n}`;
  const first = objectsAt(e, 'people')[0];
  const name = personName(objectAt(first, 'person'));
  return name ? `${`${name.given} ${name.family}`.trim()}` : `Entry "${id}"`;
}

function people(e: JsonObject, label: string, note: (t: string) => void): PersonInput[] {
  const roles = ['rider', 'driver', 'passenger', 'partner', 'member', undefined];
  const list = objectsAt(e, 'people')
    .filter((p) => roles.includes(textAt(p, 'role')))
    .sort(
      (a, b) =>
        (textAt(a, 'role') === 'passenger' ? 1 : 0) - (textAt(b, 'role') === 'passenger' ? 1 : 0),
    );
  if (objectsAt(e, 'people').some((p) => textAt(p, 'role') === 'minder')) {
    note("Minders listed with riders aren't kept.");
  }
  const out = list.slice(0, 2).flatMap((p) => {
    const n = personName(objectAt(p, 'person'));
    return n && (n.given || n.family)
      ? [{ givenName: clip(n.given, NAME_MAX), familyName: clip(n.family, NAME_MAX) }]
      : [];
  });
  if (list.length > 2) note(`${label} has more than two people; tScore keeps the first two.`);
  if (out.length === 0) {
    note(`${label} has no name in the file.`);
    return [{ givenName: '', familyName: label }];
  }
  return out;
}

function riderClub(e: JsonObject): string | undefined {
  const person = objectAt(objectsAt(e, 'people')[0], 'person');
  const rep = objectAt(e, 'representing');
  const club =
    textAt(person, 'club') ?? (textAt(rep, 'type') === 'club' ? textAt(rep, 'name') : undefined);
  return club && clip(club, CLUB_MAX);
}

function riderMachine(e: JsonObject): string | undefined {
  const m = objectAt(e, 'machine');
  const text =
    textAt(m, 'as_printed') ??
    ([textAt(m, 'make'), textAt(m, 'model')].filter(Boolean).join(' ') || undefined);
  return text && clip(text, MACHINE_MAX);
}

/** A grid value as a score: a number, or why it isn't one. */
function score(v: Json | undefined): number | string {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const t = v.trim();
    if (/^\d+$/.test(t)) return Number(t);
    return t === '' || t === '-' ? 'blank' : `"${clip(t, 12)}"`;
  }
  return 'blank';
}

function blank(v: Json | undefined): boolean {
  return (
    v === null ||
    v === undefined ||
    (typeof v === 'string' && (v.trim() === '' || v.trim() === '-'))
  );
}

/** tScore's own penalty reasons, which its exported files give as each penalty's `code`. */
const PENALTY_CODES: readonly PenaltyInput['reason'][] = [
  'dissent',
  'outside_assistance',
  'time',
  'course_cutting',
  'other',
];

const PENALTY_REASONS: readonly [RegExp, PenaltyInput['reason']][] = [
  [/time|late|clock/i, 'time'],
  [/dissent|abuse|conduct/i, 'dissent'],
  [/assist/i, 'outside_assistance'],
  [/cut|course/i, 'course_cutting'],
];

function readPenalties(
  e: JsonObject,
  partById: Map<string, Part>,
  dayOfPart: Map<string, number>,
  lapOf: (part: string | undefined, classId: string) => { day: number; lap: number } | string,
  r: Rider,
  note: (t: string) => void,
): PenaltyInput[] {
  const totals = objectsAt(e, 'totals');
  const event = totals.find((t) => t['part'] === null || !('part' in t));
  const out: PenaltyInput[] = [];
  const add = (p: JsonObject, where: { day?: number; lap?: number }) => {
    const value = numberAt(p, 'value');
    const unit = textAt(p, 'unit');
    if (value === undefined || value === 0) return;
    if (unit === 'seconds' || !Number.isInteger(value)) {
      note(
        `${r.label} has a penalty tScore can't hold (${textAt(p, 'as_printed') ?? `${value} ${unit ?? ''}`.trim()}).`,
      );
      return;
    }
    const words = [textAt(p, 'reason'), textAt(p, 'code'), textAt(p, 'as_printed')]
      .filter(Boolean)
      .join(' ');
    const code = textAt(p, 'code');
    const reason =
      PENALTY_CODES.find((c) => c === code) ??
      PENALTY_REASONS.find(([re]) => re.test(words))?.[1] ??
      'other';
    out.push({
      points: value,
      reason,
      note: clip(
        textAt(p, 'reason') ?? textAt(p, 'as_printed') ?? textAt(p, 'code') ?? 'Penalty',
        200,
      ),
      ...where,
    });
  };
  const timeMarks = (t: JsonObject | undefined, where: { day?: number; lap?: number }) => {
    const v = numberAt(t, 'time_marks');
    if (v !== undefined && v !== 0) add({ value: v, reason: 'Time marks' }, where);
  };
  const adjust = (t: JsonObject | undefined) => {
    if (objectsAt(t, 'adjustments').some((a) => (numberAt(a, 'value') ?? 0) !== 0)) {
      note(
        `${r.label} has a handicap or adjustment; tScore leaves it out, so their total may differ from the sheet.`,
      );
    }
  };
  if (event && (objectsAt(event, 'penalties').length > 0 || numberAt(event, 'time_marks'))) {
    for (const p of objectsAt(event, 'penalties')) add(p, {});
    timeMarks(event, {});
  } else {
    // Penalties given on a lap or day instead.
    const classId = r.classIds[0] ?? '';
    for (const t of totals) {
      const part = textAt(t, 'part');
      if (part === undefined) continue;
      const kind = partById.get(part)?.kind;
      const at = kind === 'day' ? { day: dayOfPart.get(part) ?? 1 } : lapOf(part, classId);
      const where = typeof at === 'string' ? {} : at;
      for (const p of objectsAt(t, 'penalties')) add(p, where);
      timeMarks(t, where);
    }
  }
  adjust(event);
  return out;
}

function lostDetail(data: JsonObject, note: (t: string) => void): void {
  const entries = objectsAt(data, 'entries');
  const anyTime = entries.some(
    (e) =>
      objectsAt(e, 'totals').some((t) => objectAt(t, 'time') !== undefined) ||
      objectAt(e, 'start') !== undefined,
  );
  if (anyTime) note("Start, finish and lap times aren't kept.");
  if (
    entries.some((e) => objectsAt(e, 'totals').some((t) => numberAt(t, 'points') !== undefined))
  ) {
    note("Championship points aren't kept.");
  }
  if (objectsAt(data, 'awards').length > 0) note("Awards and trophies aren't kept.");
  const event = objectAt(data, 'event');
  if (listAt(event, 'series').length > 0)
    note("Series details aren't kept; add the event to a series in tScore instead.");
  if (
    entries.some((e) =>
      objectsAt(e, 'people').some((p) => {
        const person = objectAt(p, 'person');
        return (
          listAt(person, 'identifiers').length > 0 ||
          textAt(person, 'prin') !== undefined ||
          numberAt(person, 'birth_year') !== undefined
        );
      }),
    )
  ) {
    note("Licence numbers, rider ids and ages aren't kept.");
  }
  if (entries.some((e) => objectsAt(e, 'grids').length > 0 && objectsAt(e, 'rides').length > 0)) {
    note("Attempt-by-attempt detail (times, gates, codes) isn't kept; each section's score is.");
  }
}

/** Section names and observers, where the file gives each section's number and day. */
function sectionDetails(
  data: JsonObject,
  days: EventSetup['days'],
  dayOfPart: Map<string, number>,
  partById: Map<string, Part>,
): void {
  const observers = new Map<string, string>();
  for (const o of objectsAt(data, 'officials')) {
    const section = textAt(o, 'section');
    const name = textAt(o, 'name');
    if (section && name) observers.set(section, name);
  }
  for (const s of objectsAt(data, 'sections')) {
    const number = numberAt(s, 'number');
    if (number === undefined || !Number.isInteger(number) || number < 1 || number > 30) continue;
    const part = textAt(s, 'part');
    const day =
      part === undefined
        ? days.length === 1
          ? 1
          : undefined
        : partById.get(part)?.kind === 'day'
          ? dayOfPart.get(part)
          : undefined;
    const target = days.find((d) => d.day === day);
    if (!target) continue;
    const name = textAt(s, 'name');
    const id = textAt(s, 'id');
    const observer =
      (id && observers.get(id)) ??
      listAt(s, 'observers').find((o): o is string => typeof o === 'string');
    if (!name && !observer) continue;
    const list = (target.section_details ??= []);
    if (list.some((d) => d.section === number) || list.length >= 30) continue;
    list.push({
      section: number,
      ...(name && { name: clip(name, 40) }),
      ...(observer && { observer: clip(observer, 120) }),
    });
  }
  for (const d of days) d.section_details?.sort((a, b) => a.section - b.section);
}

function isoDate(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(text);
  if (!m?.[1]) return undefined;
  const d = new Date(`${m[1]}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== m[1] ? undefined : m[1];
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** A short event code from the name's initials, e.g. "Tasmanian Classic Trial" → "TCT". */
export function eventCode(name: string): string {
  const words = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  let code = words
    .map((w) => (/^\d+$/.test(w) ? w : w.charAt(0)))
    .join('')
    .toUpperCase()
    .slice(0, 10);
  if (code.length < 2) code = `${code}RESULTS`.slice(0, 10);
  if (!/^[A-Z0-9]/.test(code)) code = `R${code}`.slice(0, 10);
  return code;
}

/**
 * Where the places tScore worked out differ from the places the sheet printed, in plain words.
 * Empty when they all agree. A difference usually means the event used a rule tScore doesn't
 * (a handicap, a tie-break it can't apply), or the sheet has a mistake.
 */
export function publishedDifferences(
  results: Results,
  published: readonly PublishedPlace[],
): string[] {
  const out: string[] = [];
  for (const p of published) {
    const cls = results.classes.find((c) => c.name === p.className);
    const e = cls?.entries.find((x) => x.number === p.number);
    if (!cls || !e) continue;
    const where = `${p.className}, rider ${p.number}`;
    const status = e.status === 'finished' ? 'finished' : e.status;
    if (status !== p.status) {
      out.push(`${where}: ${status.toUpperCase()} here, ${p.status.toUpperCase()} on the sheet.`);
      continue;
    }
    if (p.status !== 'finished') continue;
    if (p.total !== null && e.total !== null && e.total !== p.total) {
      out.push(`${where}: total ${e.total} here, ${p.total} on the sheet.`);
    }
    const place = e.position ?? e.rank_in_competition_status;
    if (p.rank !== null && place !== null && place !== p.rank) {
      out.push(`${where}: placed ${place} here, ${p.rank} on the sheet.`);
    }
  }
  return out;
}
