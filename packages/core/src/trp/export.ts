/**
 * Export results as a Trial Result Protocol file (`trials-result/0.1`), the open format Entry
 * Place's results pages read (ADR 0013). It is the same results as the PDF and CSV: built from
 * the `tscore.results/1` payload alone, so the privacy rules already applied there hold here too.
 *
 * - Non-competitive riders: `standing.scores_public: false`, with no grids, no lap or day totals
 *   and a null event total; only their mark counts (the governing-body rule).
 * - Junior surnames are whatever the payload holds (an initial when the desk ticked that box).
 * - Licence numbers and other ids are never written: the payload doesn't hold them.
 *
 * The field mapping is in `docs/interop/trials-result-protocol.md`. tScore's own tie-break order
 * goes in `rule_sets[].x_tie_breaks`, because the protocol has no "fewest fives", and each class's
 * laps and sections a day in `classes[].x_days`. tScore's importer reads both back, so an
 * exported file imports as exactly the same results.
 *
 * Pure: no file access. The protocol's repository has no licence yet, so nothing of its schema
 * text is copied here; this writes the documented structure.
 */
import type { ClassResults, Entry, Penalty, Results } from '../generated/results.js';
import { countBacks } from '../results/countback.js';
import { penaltyEffect, type SectionRule } from '../scores.js';

/** The protocol version written. Entry Place's upload accepts it (and 0.2.0). */
export const EXPORT_PROTOCOL = 'trials-result/0.1';

/**
 * The extension key holding each class's laps and sections a day. The protocol's `laps` and
 * `sections_per_lap` are one number for the event; a class can ride different days differently,
 * and a class of non-competitive riders publishes no scores to read its shape from.
 */
export const TSCORE_DAYS_KEY = 'x_days';

/** The extension key holding tScore's tie-break keys (`most_0`, `fewest_5` …) on a rule set. */
export const TSCORE_TIE_BREAKS_KEY = 'x_tie_breaks';

type Basis = 'competition' | 'no-award' | 'non-competitive';
type RideStatus = 'classified' | 'dnf' | 'dns';

export interface TrpPenalty {
  readonly code: Penalty['reason'];
  readonly value: number;
  readonly unit: 'marks' | 'points';
  readonly reason: string;
}

export interface TrpTotal {
  readonly part: string | null;
  readonly observation?: number | null;
  readonly penalties?: readonly TrpPenalty[];
  readonly total: number | null;
  readonly unit?: 'marks' | 'points';
  readonly counts?: Readonly<Record<string, number>>;
  readonly status?: RideStatus;
  readonly rank?: number | null;
}

export interface TrpPerson {
  readonly name: {
    readonly given?: string;
    readonly family?: string;
    readonly display: string;
    readonly as_printed: string;
  };
  readonly club?: string;
}

export interface TrpEntry {
  readonly id: string;
  readonly number: number;
  readonly kind: 'solo' | 'crew';
  readonly people: readonly {
    readonly role: 'rider' | 'driver' | 'passenger';
    readonly person: TrpPerson;
  }[];
  readonly machine?: { readonly as_printed: string };
  readonly classes: readonly string[];
  readonly standing: { readonly basis: Basis; readonly scores_public?: false };
  readonly grids?: readonly {
    readonly part: string;
    readonly values: readonly (number | null)[];
  }[];
  readonly totals: readonly TrpTotal[];
}

export interface TrpRow {
  readonly entry: string;
  readonly rank: number | null;
  readonly rank_as_printed?: string;
  readonly tied?: true;
  readonly value: number | null;
  readonly unit: 'marks' | 'points';
  readonly status: RideStatus;
  readonly tie_break?: { readonly rule: string; readonly label: string; readonly detail?: string };
}

export interface TrpPart {
  readonly id: string;
  readonly parent?: string;
  readonly kind: 'day' | 'lap';
  readonly label: string;
  readonly order: number;
  readonly date?: string;
  readonly classes?: readonly string[];
}

export interface TrpClass {
  readonly id: string;
  readonly name: string;
  readonly laps?: number;
  readonly sections_per_lap?: number;
  readonly rule_set: string;
  readonly notes?: string;
  /** tScore's own record of the class's laps, sections and dropped sections each day. */
  readonly [TSCORE_DAYS_KEY]: readonly {
    readonly day: number;
    readonly laps: number;
    readonly sections: number;
    readonly skipped?: readonly { readonly section: number; readonly from_lap: number }[];
  }[];
}

/** A `trials-result/0.1` document, as tScore writes it. */
export interface TrialsResultDocument {
  readonly protocol: typeof EXPORT_PROTOCOL;
  readonly document: {
    readonly id: string;
    readonly title: string;
    readonly status: 'provisional' | 'official' | 'amended';
    readonly version: string;
    readonly distribution: 'public';
    readonly detail_level: 'sections';
    readonly published_at: string;
    readonly software: string;
    readonly format: 'json';
    readonly language?: string;
  };
  readonly event: {
    readonly name: string;
    readonly organiser?: string;
    readonly venue?: string;
    readonly permit?: string;
    readonly start_date?: string;
    readonly end_date?: string;
  };
  readonly rule_sets: readonly {
    readonly id: string;
    readonly format: 'observed';
    readonly basis: 'marks-lost' | 'points-earned';
    readonly direction: 'low' | 'high';
    readonly unit: 'marks' | 'points';
    readonly section_scale: { readonly type: 'numeric'; readonly values: readonly number[] };
    readonly tie_breaks: readonly string[];
    readonly [TSCORE_TIE_BREAKS_KEY]: readonly string[];
  }[];
  readonly parts: readonly TrpPart[];
  readonly classes: readonly TrpClass[];
  readonly entries: readonly TrpEntry[];
  readonly classifications: readonly {
    readonly id: string;
    readonly name: string;
    readonly kind: 'class';
    readonly classes: readonly string[];
    readonly metric: 'total';
    readonly direction: 'low' | 'high';
    readonly rows: readonly TrpRow[];
  }[];
}

export interface ResultsFileOptions {
  /** Make and model by rider number, as the results PDF prints them. */
  readonly machines?: ReadonlyMap<number, string>;
  /** The results' language (BCP 47, e.g. `en-AU`), written as `document.language`. */
  readonly language?: string;
}

/** tScore's tie-breaks as the protocol names them; `fewest_N` has no name there yet. */
const TIE_BREAK_NAMES: Readonly<Record<string, string>> = {
  most_0: 'most-cleans',
  most_1: 'most-ones',
  most_2: 'most-twos',
  most_3: 'most-threes',
  ride_off: 'ride-off',
};

/** What a count's figure is called in a tie-break label: "12 cleans", "3 fives". */
const COUNT_WORDS: Readonly<Record<string, string>> = {
  '0': 'cleans',
  '1': 'ones',
  '2': 'twos',
  '3': 'threes',
  '5': 'fives',
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const dayId = (day: number) => `d${day}`;
const lapId = (day: number, lap: number) => `d${day}-l${lap}`;
const entryId = (number: number) => `n${number}`;

const STATUS: Readonly<Record<Entry['status'], RideStatus>> = {
  finished: 'classified',
  dnf: 'dnf',
  dns: 'dns',
};

const BASIS: Readonly<Record<Entry['competition_status'], Basis>> = {
  competitive: 'competition',
  no_award: 'no-award',
  non_competitive: 'non-competitive',
};

/** The results as a `trials-result/0.1` document, ready for `JSON.stringify`. */
export function resultsFile(
  results: Results,
  options: ResultsFileOptions = {},
): TrialsResultDocument {
  const { event } = results;
  const low = event.scoring.direction === 'low_wins';
  const unit = low ? 'marks' : 'points';
  const classId = new Map(results.classes.map((c, i) => [c.name, `c${i + 1}`]));
  const idOf = (name: string) => classId.get(name) ?? name;

  const dates = event.days
    .map((d) => d.date)
    .filter((d) => DATE.test(d))
    .sort();
  const first = dates[0];
  const last = dates.at(-1);
  const multiDay = event.days.length > 1;

  return {
    protocol: EXPORT_PROTOCOL,
    document: {
      id: event.id,
      title: `${event.name} results`,
      status:
        results.status === 'provisional'
          ? 'provisional'
          : results.revision > 1
            ? 'amended'
            : 'official',
      version: String(results.revision),
      distribution: 'public',
      detail_level: 'sections',
      published_at: results.generated_at,
      software: `${results.generator.name} ${results.generator.version}`,
      format: 'json',
      ...(options.language !== undefined && { language: options.language }),
    },
    event: {
      name: event.name,
      ...(event.club !== undefined && { organiser: event.club }),
      ...(event.venue !== undefined && { venue: event.venue }),
      ...(event.permit !== undefined && { permit: event.permit }),
      ...(first !== undefined && last !== undefined && { start_date: first, end_date: last }),
    },
    rule_sets: [
      {
        id: 'rs',
        format: 'observed',
        basis: low ? 'marks-lost' : 'points-earned',
        direction: low ? 'low' : 'high',
        unit,
        section_scale: { type: 'numeric', values: [...event.scoring.score_values] },
        tie_breaks: event.scoring.tie_breaks
          .filter((t) => t !== 'total')
          .map((t) => TIE_BREAK_NAMES[t] ?? 'other'),
        [TSCORE_TIE_BREAKS_KEY]: [...event.scoring.tie_breaks],
      },
    ],
    parts: partsOf(results, idOf, multiDay),
    classes: results.classes.map((c) => classOf(c, idOf(c.name))),
    entries: entriesOf(results, idOf, unit, options.machines),
    classifications: results.classes.map((c) => ({
      id: `k-${idOf(c.name)}`,
      name: c.name,
      kind: 'class',
      classes: [idOf(c.name)],
      metric: 'total',
      direction: low ? 'low' : 'high',
      rows: rowsOf(results, c, unit),
    })),
  };
}

/**
 * One `day` part per day, and its laps under it. Laps are numbered within the day for each
 * class: when classes ride different numbers of laps, a lap part lists the classes that ride it.
 */
function partsOf(results: Results, idOf: (name: string) => string, multiDay: boolean): TrpPart[] {
  return results.event.days.flatMap(({ day, date }) => {
    const riding = results.classes.flatMap((c) => {
      const d = c.days.find((x) => x.day === day);
      return d && d.laps > 0 ? [{ id: idOf(c.name), laps: d.laps }] : [];
    });
    const laps = Math.max(0, ...riding.map((r) => r.laps));
    const dayPart: TrpPart = {
      id: dayId(day),
      kind: 'day',
      label: `Day ${day}`,
      order: day,
      ...(DATE.test(date) && { date }),
    };
    const lapParts = Array.from({ length: laps }, (_, i): TrpPart => {
      const lap = i + 1;
      const who = riding.filter((r) => r.laps >= lap).map((r) => r.id);
      return {
        id: lapId(day, lap),
        parent: dayId(day),
        kind: 'lap',
        label: multiDay ? `Day ${day} lap ${lap}` : `Lap ${lap}`,
        order: lap,
        ...(who.length < riding.length && { classes: who }),
      };
    });
    return [dayPart, ...lapParts];
  });
}

function classOf(c: ClassResults, id: string): TrpClass {
  // Laps and sections are the class's own only when every day it rides is the same.
  const shapes = new Set(c.days.map((d) => `${d.laps}x${d.sections}`));
  const only = shapes.size === 1 ? c.days[0] : undefined;
  return {
    id,
    name: c.name,
    ...(only && { laps: only.laps, sections_per_lap: only.sections }),
    rule_set: 'rs',
    ...(c.note !== undefined && { notes: c.note }),
    [TSCORE_DAYS_KEY]: c.days.map((d) => ({
      day: d.day,
      laps: d.laps,
      sections: d.sections,
      ...(d.skipped !== undefined && d.skipped.length > 0 && { skipped: [...d.skipped] }),
    })),
  };
}

/**
 * Each rider once, however many classes they're in. A rider in two classes appears in both
 * classes' results with the same scores; their first class in the results is their own.
 */
function entriesOf(
  results: Results,
  idOf: (name: string) => string,
  unit: 'marks' | 'points',
  machines: ReadonlyMap<number, string> | undefined,
): TrpEntry[] {
  // Every class each rider is listed in (a DNS rider's entry has no `also_in`).
  const classesOf = new Map<number, string[]>();
  for (const cls of results.classes) {
    for (const e of cls.entries)
      classesOf.set(e.number, [...(classesOf.get(e.number) ?? []), cls.name]);
  }
  const seen = new Set<number>();
  const out: TrpEntry[] = [];
  for (const cls of results.classes) {
    for (const e of cls.entries) {
      if (seen.has(e.number)) continue;
      seen.add(e.number);
      const machine = machines?.get(e.number)?.trim();
      const classes = (classesOf.get(e.number) ?? [cls.name]).map(idOf);
      out.push({
        id: entryId(e.number),
        number: e.number,
        kind: e.riders.length > 1 ? 'crew' : 'solo',
        people: e.riders.map((p, i) => ({
          role: e.riders.length > 1 ? (i === 0 ? 'driver' : 'passenger') : 'rider',
          person: {
            name: {
              ...(p.given_name !== undefined && { given: p.given_name }),
              ...(p.family_name !== undefined && { family: p.family_name }),
              display: p.name,
              as_printed: p.name,
            },
            ...(e.club !== undefined && { club: e.club }),
          },
        })),
        ...(machine && { machine: { as_printed: machine } }),
        classes,
        standing: {
          basis: BASIS[e.competition_status],
          ...(e.competition_status === 'non_competitive' && { scores_public: false as const }),
        },
        ...(e.days !== undefined && { grids: gridsOf(e) }),
        totals: totalsOf(e, unit, classes.length === 1, results.event.scoring.section_rule),
      });
    }
  }
  return out;
}

function gridsOf(e: Entry): NonNullable<TrpEntry['grids']> {
  return (e.days ?? []).flatMap((d) =>
    d.laps.flatMap((l) =>
      l.sections === null ? [] : [{ part: lapId(d.day, l.lap), values: [...l.sections] }],
    ),
  );
}

function totalsOf(
  e: Entry,
  unit: 'marks' | 'points',
  oneClass: boolean,
  rule: SectionRule | undefined,
): TrpTotal[] {
  const laps: TrpTotal[] = (e.days ?? []).flatMap((d) =>
    d.laps.flatMap((l) =>
      l.total === null ? [] : [{ part: lapId(d.day, l.lap), total: l.total, unit }],
    ),
  );
  const days: TrpTotal[] =
    (e.days ?? []).length > 1
      ? (e.days ?? []).map((d) => ({
          part: dayId(d.day),
          total: d.total,
          unit,
          ...(d.dnf === true && { status: 'dnf' as const }),
        }))
      : [];
  const penalties = (e.penalties ?? []).map((p): TrpPenalty => ({
    code: p.reason,
    value: p.points,
    unit,
    reason: p.note ?? p.reason,
  }));
  // What the penalties did to the total: taken off in a gate trial (ADR 0018).
  const penaltyPoints = penalties.reduce((a, p) => a + penaltyEffect(p.value, rule), 0);
  const eventTotal: TrpTotal = {
    part: null,
    ...(e.total !== null && { observation: e.total - penaltyPoints }),
    ...(penalties.length > 0 && { penalties }),
    total: e.total,
    unit,
    ...(e.counts !== undefined && { counts: { ...e.counts } }),
    status: STATUS[e.status],
    // A rider in two classes has a place in each: those are on the class lists only.
    ...(oneClass && { rank: e.position }),
  };
  return [...laps, ...days, eventTotal];
}

/** One class's list, in the order printed, with why level riders were split. */
function rowsOf(results: Results, cls: ClassResults, unit: 'marks' | 'points'): TrpRow[] {
  const splits = new Map<number, { rule: string; label: string; detail?: string }>();
  for (const cb of countBacks(cls, results.event.scoring.tie_breaks)) {
    const rule = TIE_BREAK_NAMES[cb.decidedBy] ?? 'other';
    const label = (value: number) => {
      if (cb.decidedBy === 'ride_off') return `ride-off place ${value}`;
      const n = /_(\d+)$/.exec(cb.decidedBy)?.[1] ?? '';
      return `${value} ${COUNT_WORDS[n] ?? `× ${n}`}`;
    };
    const detail = rule === 'other' ? { detail: cb.decidedBy.replace('_', ' ') } : {};
    splits.set(cb.ahead, { rule, label: label(cb.aheadValue), ...detail });
    splits.set(cb.behind, { rule, label: label(cb.behindValue), ...detail });
  }
  return cls.entries.map((e, i) => {
    // A shared place marks every rider on it, the first included.
    const tied = e.tied_with_previous === true || cls.entries[i + 1]?.tied_with_previous === true;
    const asPrinted =
      e.position === null && e.status === 'finished'
        ? e.competition_status === 'no_award'
          ? 'NA'
          : e.competition_status === 'non_competitive'
            ? 'NC'
            : undefined
        : undefined;
    const split = splits.get(e.number);
    return {
      entry: entryId(e.number),
      rank: e.position,
      ...(asPrinted !== undefined && { rank_as_printed: asPrinted }),
      ...(tied && { tied: true as const }),
      value: e.total,
      unit,
      status: STATUS[e.status],
      ...(split && { tie_break: split }),
    };
  });
}
