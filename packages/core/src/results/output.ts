/**
 * Turning a `tscore.results/1` payload into what people read: place labels, table columns, the
 * results CSV and the printable HTML that becomes the PDF.
 *
 * Everything here reads only the payload, so the screen, the PDF and the CSV always agree, and
 * whatever the payload leaves out (a non-competitive rider's scores) can't appear in any of them.
 */
import { CREDIT_CSS, creditHtml } from '../credit.js';
import { textWidthMm } from '../labels/text.js';
import type { ClassResults, Entry, EntryDay, Results } from '../generated/results.js';
import { english, type Translate } from '../words.js';
import { classCountParts } from './counts.js';
import { countedScores, penaltyEffect, type SectionRule } from '../scores.js';
import { LINE_MARK_CSS, colourFrom, lineMarkHtml, lineWords } from './lines.js';
import type { ResultsGap } from './compute.js';
import { COUNT_BACK_MARK, countBackRiders, countBacks } from './countback.js';

type ClassDay = ClassResults['days'][number];

/** "1st", "2nd", "3rd", "4th", "11th", "21st"... */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
}

/**
 * What goes in the Place column for each entry, in order. A shared placing gets "=" on every
 * rider in the tie ("2nd=", "2nd="). NA = No award, NC = Non-competitive.
 */
export function placeLabels(entries: readonly Entry[], t: Translate = english): string[] {
  return entries.map((e, i) => {
    if (e.status === 'dns') return t('core.dns', 'DNS');
    if (e.status === 'dnf') return t('core.dnf', 'DNF');
    if (e.competition_status === 'non_competitive') return t('core.nc', 'NC');
    if (e.competition_status === 'no_award') return t('core.na', 'NA');
    if (e.position === null) return '';
    const tied = e.tied_with_previous === true || entries[i + 1]?.tied_with_previous === true;
    const place = t('core.place', ordinal(e.position), { count: e.position, ordinal: true });
    return `${place}${tied ? '=' : ''}`;
  });
}

/** The days a DNF rider didn't finish (#416), from the payload. Empty when scores aren't published. */
export function dnfDays(e: Entry): number[] {
  return (e.days ?? []).filter((d) => d.dnf === true).map((d) => d.day);
}

/**
 * A DNF rider's status in words: "DNF", or on a multi-day class the days they didn't finish,
 * "DNF day 1" or "DNF days 1, 2" (#416), as their other days' scores still count and show.
 */
export function dnfWords(cls: ClassResults, e: Entry, t: Translate = english): string {
  const days = dnfDays(e);
  if (cls.days.length < 2 || days.length === 0) return t('core.dnf', 'DNF');
  return t('core.dnfOnDays', days.length === 1 ? 'DNF day {{days}}' : 'DNF days {{days}}', {
    count: days.length,
    days: days.join(', '),
  });
}

/**
 * A rider with no card in yet (provisional results only): no place, no total, listed after
 * everyone with scores (#161).
 */
export function noCardYet(e: Entry): boolean {
  return (
    e.status === 'finished' &&
    e.position === null &&
    e.rank_in_competition_status === null &&
    e.days !== undefined &&
    e.days.every((d) => d.laps.every((l) => l.sections === null))
  );
}

export interface LapColumn {
  readonly day: number;
  readonly lap: number;
  /** "Lap 2", or "D1 L2" when the class rides more than one day. */
  readonly label: string;
}

export function lapColumns(cls: ClassResults, t: Translate = english): LapColumn[] {
  const multiDay = cls.days.length > 1;
  return cls.days.flatMap((d) =>
    Array.from({ length: d.laps }, (_, i) => ({
      day: d.day,
      lap: i + 1,
      label: multiDay
        ? t('core.dayLap', 'D{{day}} L{{lap}}', { day: d.day, lap: i + 1 })
        : t('core.lap', 'Lap {{lap}}', { lap: i + 1 }),
    })),
  );
}

/** A lap's total for the table, or null when it isn't in (or isn't published). */
export function lapTotal(e: Entry, col: LapColumn): number | null {
  return e.days?.find((d) => d.day === col.day)?.laps.find((l) => l.lap === col.lap)?.total ?? null;
}

/** What the entry's penalties do to its total: negative in a gate trial, where they take points off. */
export function penaltyPoints(e: Entry, rule?: SectionRule): number {
  return (e.penalties ?? []).reduce((a, p) => a + penaltyEffect(p.points, rule), 0);
}

/** The rider's name, or "Driver & Passenger" for a sidecar. */
export function entryName(e: Entry): string {
  return e.riders.map((p) => p.name).join(' & ');
}

/** "10 sections × 4 laps", or one part per day for a multi-day class ("Day 1: …; Day 2: …"). */
export function classSummary(cls: ClassResults, t: Translate = english): string {
  const one = (d: ClassResults['days'][number]) =>
    t(
      'core.sectionsLaps',
      d.laps === 1
        ? '{{sections}} sections × {{count}} lap'
        : '{{sections}} sections × {{count}} laps',
      { sections: d.sections, count: d.laps },
    ) +
    (d.shortened_from !== undefined
      ? t('core.shortenedFrom', ' (shortened from {{from}})', { from: d.shortened_from })
      : '');
  if (cls.days.length === 1 && cls.days[0]) return one(cls.days[0]);
  return cls.days
    .map((d) => t('core.onDay', 'Day {{day}}: {{what}}', { day: d.day, what: one(d) }))
    .join('; ');
}

/** The tie-break rule in words, e.g. "Ties are split by most 0s, then most 1s… then a ride-off." */
export function tieBreakWords(results: Results, t: Translate = english): string {
  const { tie_breaks, direction } = results.event.scoring;
  const steps = tie_breaks
    .filter((b) => b !== 'total')
    .map((b) => {
      const most = /^most_(\d+)$/.exec(b);
      if (most) return t('core.most', 'most {{value}}s', { value: most[1] ?? '' });
      const fewest = /^fewest_(\d+)$/.exec(b);
      if (fewest) return t('core.fewest', 'fewest {{value}}s', { value: fewest[1] ?? '' });
      if (b === 'ride_off') return t('core.rideOff', 'a ride-off');
      return b;
    });
  const win =
    direction === 'high_wins'
      ? t('core.highestWins', 'Highest total wins.')
      : t('core.lowestWins', 'Lowest total wins.');
  return steps.length
    ? t('core.tiesSplit', '{{win}} Ties are split by {{steps}}.', {
        win,
        steps: steps.join(t('core.then', ', then ')),
      })
    : win;
}

/**
 * Each count-back in words, for the PDF: "2nd and 3rd were level on 14: 2nd had more 0s (9 to 7)."
 * Places are the ones printed in the Place column, without the mark.
 */
export function countBackWords(
  cls: ClassResults,
  results: Results,
  t: Translate = english,
): string[] {
  const labels = placeLabels(cls.entries, t);
  const label = new Map(cls.entries.map((e, i) => [e.number, labels[i] ?? '']));
  return countBacks(cls, results.event.scoring.tie_breaks).map((c) => {
    const ahead = label.get(c.ahead) ?? '';
    const values = { ahead, a: c.aheadValue, b: c.behindValue };
    const most = /^most_(\d+)$/.exec(c.decidedBy);
    const fewest = /^fewest_(\d+)$/.exec(c.decidedBy);
    const reason = most
      ? t('core.cbMore', '{{ahead}} had more {{value}}s ({{a}} to {{b}})', {
          ...values,
          value: most[1] ?? '',
        })
      : fewest
        ? t('core.cbFewer', '{{ahead}} had fewer {{value}}s ({{a}} to {{b}})', {
            ...values,
            value: fewest[1] ?? '',
          })
        : t('core.cbRideOff', '{{ahead}} placed higher in the ride-off', values);
    return t('core.cbLevel', '{{ahead}} and {{behind}} were level on {{total}}: {{reason}}.', {
      ahead,
      behind: label.get(c.behind) ?? '',
      total: c.total,
      reason,
    });
  });
}

/** Gaps in plain words: "2 cards still missing and 1 score undecided." Empty when complete. */
export function gapWords(gaps: readonly ResultsGap[], t: Translate = english): string {
  const missing = gaps.filter((g) => g.kind === 'missing_card');
  // A rider in two classes is listed once per class; count each card once.
  const cards = new Set(missing.map((g) => `${g.number}:${g.day}:${g.lap}`)).size;
  const scores = new Set(
    gaps
      .filter((g) => g.kind === 'undecided_score')
      .map((g) => `${g.number}:${g.day}:${g.lap}:${g.section ?? 0}`),
  ).size;
  const parts: string[] = [];
  if (cards) {
    const words = cards === 1 ? '{{count}} card still missing' : '{{count}} cards still missing';
    parts.push(t('core.cardsMissing', words, { count: cards }));
  }
  if (scores) {
    const words = scores === 1 ? '{{count}} score undecided' : '{{count}} scores undecided';
    parts.push(t('core.scoresUndecided', words, { count: scores }));
  }
  return parts.length
    ? t('core.gaps', '{{parts}}.', { parts: parts.join(t('core.and', ' and ')) })
    : '';
}

// ---- CSV ----

/** UTF-8 byte-order mark: tells Excel the CSV is UTF-8, so accented names come through. */
export const BOM = String.fromCharCode(0xfeff);

/** How a skipped (cancelled) section is shown in the PDF and the section-scores CSV. */
export const SKIPPED = '-';

export function csvField(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  // Text that a spreadsheet would run as a formula gets a leading apostrophe. A lone "-" (a
  // skipped section) is plain text in every spreadsheet, so it stays as it is.
  const formula = typeof v === 'string' && v !== SKIPPED && /^[=+\-@\t\r]/.test(v);
  const s = formula ? `'${v}` : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * The summary: one row per entry per class, in results order. Non-competitive riders have no lap
 * scores, penalties or total (never published). No rider number: it's the event's own running
 * number, not needed on published results (#163). Starts with a byte-order mark so Excel reads
 * it as UTF-8. Headings and words in the results language (#310), English if `t` is omitted.
 */
export function resultsCsv(results: Results, t: Translate = english): string {
  const values = countedScores(results.event.scoring);
  const rule = results.event.scoring.section_rule;
  const maxLaps = Math.max(0, ...results.classes.map((c) => lapColumns(c).length));
  const head = [
    t('core.csvClass', 'Class'),
    t('core.csvPlace', 'Place'),
    t('core.csvName', 'Name'),
    t('core.csvClub', 'Club'),
    t('core.csvStatus', 'Status'),
    ...Array.from({ length: maxLaps }, (_, i) => t('core.csvLap', 'Lap {{lap}}', { lap: i + 1 })),
    t('core.csvPenalties', 'Penalties'),
    t('core.csvTotal', 'Total'),
    ...values.map((v) => t('core.csvCount', '{{value}}s', { value: v })),
  ];
  const rows: (string | number | null)[][] = [head];
  for (const cls of results.classes) {
    // The class's note (#165), on its own line before its riders.
    if (cls.note) rows.push([cls.name, t('core.csvNotes', 'Notes'), cls.note]);
    const cols = lapColumns(cls);
    const places = placeLabels(cls.entries, t);
    cls.entries.forEach((e, i) => {
      const published = e.days !== undefined;
      const laps = Array.from({ length: maxLaps }, (_, k) => {
        const col = cols[k];
        return col ? lapTotal(e, col) : null;
      });
      rows.push([
        cls.name,
        places[i] ?? '',
        entryName(e),
        e.club ?? '',
        e.status === 'dnf'
          ? dnfWords(cls, e, t)
          : e.status === 'dns'
            ? t('core.dns', 'DNS')
            : noCardYet(e)
              ? t('core.csvNoCard', 'No card in yet')
              : '',
        ...laps,
        published && penaltyPoints(e, rule) ? penaltyPoints(e, rule) : null,
        noCardYet(e) ? null : e.total,
        ...values.map((v) => (e.status === 'dns' ? null : (e.counts?.[String(v)] ?? 0))),
      ]);
    });
  }
  return toCsv(rows);
}

const toCsv = (rows: readonly (readonly (string | number | null)[])[]) =>
  `${BOM}${rows.map((r) => r.map(csvField).join(',')).join('\r\n')}\r\n`;

/** Is this section cancelled for the class on this day, from this lap on? */
export function isSkipped(day: ClassDay, section: number, lap: number): boolean {
  return day.skipped?.some((k) => k.section === section && k.from_lap <= lap) ?? false;
}

/** The most sections any day of the class has: the section columns its table needs. */
export function sectionColumns(cls: ClassResults): number {
  return Math.max(0, ...cls.days.map((d) => d.sections));
}

/**
 * Every section's score (#163): one row per rider per lap, in results order, with columns
 * `class, place, rider, club, day, lap, S1 … Sn, lap_total`: fixed names, the same in every
 * language, as a spreadsheet or script may look them up (#310). A skipped section is "-". A lap with
 * no card yet, a lap not ridden (DNF) or a score still undecided is left empty. Riders whose
 * scores aren't published (non-competitive) and riders who didn't start have no rows.
 */
export function sectionsCsv(results: Results): string {
  const n = Math.max(0, ...results.classes.map(sectionColumns));
  const head = [
    'class',
    'place',
    'rider',
    'club',
    'day',
    'lap',
    ...Array.from({ length: n }, (_, i) => `S${i + 1}`),
    'lap_total',
  ];
  const rows: (string | number | null)[][] = [head];
  for (const cls of results.classes) {
    const places = placeLabels(cls.entries);
    cls.entries.forEach((e, i) => {
      for (const d of e.days ?? []) {
        const day = cls.days.find((x) => x.day === d.day);
        for (const lap of d.laps) {
          const sections = lap.sections;
          const scores = Array.from({ length: n }, (_, k) => {
            if (!day || k >= day.sections || sections === null) return null;
            return isSkipped(day, k + 1, lap.lap) ? SKIPPED : (sections[k] ?? null);
          });
          rows.push([
            cls.name,
            places[i] ?? '',
            entryName(e),
            e.club ?? '',
            d.day,
            lap.lap,
            ...scores,
            sections === null ? null : lap.total,
          ]);
        }
      }
    });
  }
  return toCsv(rows);
}

/** The section-scores file saved beside the summary: "… results.csv" → "… results sections.csv". */
export function sectionsCsvPath(summaryPath: string): string {
  return /\.csv$/i.test(summaryPath)
    ? summaryPath.replace(/\.csv$/i, ' sections.csv')
    : `${summaryPath} sections.csv`;
}

// ---- Changes between revisions ----

/**
 * What changed for each rider between two sets of results, in plain words, e.g.
 * "Trial 3: rider 12, 4th → 3rd". Riders added or removed are listed too. By number only, so
 * nothing here can undo the junior-surname rule or show more than the results themselves.
 */
export function placeChanges(before: Results, after: Results, t: Translate = english): string[] {
  const out: string[] = [];
  const noPlace = t('core.noPlace', 'no place');
  for (const cls of after.classes) {
    const prev = before.classes.find((c) => c.name === cls.name);
    const placesNow = placeLabels(cls.entries, t);
    const placesThen = prev ? placeLabels(prev.entries, t) : [];
    const then = new Map((prev?.entries ?? []).map((e, i) => [e.number, placesThen[i] ?? '']));
    cls.entries.forEach((e, i) => {
      const was = then.get(e.number);
      const now = placesNow[i] ?? '';
      if (was === undefined) {
        out.push(
          t('core.riderAdded', '{{class}}: rider {{number}} added, {{place}}', {
            class: cls.name,
            number: e.number,
            place: now || noPlace,
          }),
        );
      } else if (was !== now) {
        out.push(
          t('core.riderMoved', '{{class}}: rider {{number}}, {{was}} → {{now}}', {
            class: cls.name,
            number: e.number,
            was: was || noPlace,
            now: now || noPlace,
          }),
        );
      }
    });
    const nowNumbers = new Set(cls.entries.map((e) => e.number));
    for (const e of prev?.entries ?? []) {
      if (!nowNumbers.has(e.number)) {
        out.push(
          t('core.riderRemoved', '{{class}}: rider {{number}} removed', {
            class: cls.name,
            number: e.number,
          }),
        );
      }
    }
  }
  for (const prev of before.classes) {
    if (!after.classes.some((c) => c.name === prev.name) && prev.entries.length > 0) {
      out.push(t('core.classRemoved', '{{class}}: class removed', { class: prev.name }));
    }
  }
  return out;
}

// ---- Printable HTML (becomes the PDF) ----

export const esc = (s: string | number | null | undefined) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

/** For a revised final: what it replaces, why, and which places changed. */
export interface RevisionNote {
  readonly replaces: number;
  /** When the replaced revision was marked final, in words, e.g. "Sat 6 Feb 2027 17:05". */
  readonly replacedAt: string;
  readonly reason: string;
  readonly changes: readonly string[];
}

export interface PrintOptions {
  /** Cards missing or scores undecided: printed as PROVISIONAL with the reason. */
  readonly gaps: readonly ResultsGap[];
  /** A revised final: printed under the FINAL banner. */
  readonly revisionNote?: RevisionNote;
  /** e.g. "Sat 6 Feb 2027". */
  readonly dates: string;
  /** e.g. "tScore 0.5.0, 24 Nov 2026 3:15 pm". */
  readonly footer: string;
  /** Pictures as `data:image/png;base64,…` or JPEG: the event logo by the title, sponsors at the end. */
  readonly logos?: {
    readonly event?: string;
    /** The organising club's logo (#111): left of the title, with the event logo on the right. */
    readonly club?: string;
    readonly sponsors?: readonly string[];
  };
  /** Observers and officials to thank, at the end (from thanksFromSetup). */
  readonly thanks?: Thanks;
  /**
   * Each rider's machine by rider number, printed under the name (#163). Not part of the results
   * payload, so it's never in the CSV or sent to a results site. The rider's club isn't printed:
   * entry lists carry one club per rider, often not the one they ride for (#371).
   */
  readonly machines?: ReadonlyMap<number, string>;
  /** The wording's language (English when left out). */
  readonly t?: Translate;
  /** The page's language, e.g. "en-AU". */
  readonly lang?: string;
  /**
   * `full` (the default): every section's score, a block per rider. `summary`: one line per rider
   * with lap totals and counts, for the noticeboard and the presentation.
   */
  readonly layout?: 'full' | 'summary';
  /**
   * `print` (the default): an A4 page for the PDF. `phone` (#96): one self-contained page to share
   * by message or email, read on a phone: larger type, a link to each class, and tables that
   * scroll sideways rather than shrink. Same content, so the publishing rules are the same.
   */
  readonly medium?: 'print' | 'phone';
}

/** Who to thank at the end of the results. */
export interface Thanks {
  /** Sections with a name or an observer, in order. `day` only for a multi-day event. */
  readonly sections: readonly {
    readonly day?: number;
    readonly section: number;
    readonly name?: string;
    readonly observer?: string;
  }[];
  readonly officials: readonly { readonly role: string; readonly name: string }[];
}

/**
 * The thank-you block's contents from the event setup, or undefined when it's turned off or
 * no names are entered.
 */
export function thanksFromSetup(setup: {
  readonly days: readonly {
    readonly day: number;
    readonly section_details?: readonly { section: number; name?: string; observer?: string }[];
  }[];
  readonly officials?: readonly { role: string; name: string }[];
  readonly thanks_on_results?: boolean;
}): Thanks | undefined {
  if (setup.thanks_on_results === false) return undefined;
  const multiDay = setup.days.length > 1;
  const sections = setup.days.flatMap((d) =>
    (d.section_details ?? [])
      .filter((s) => s.name || s.observer)
      .map((s) => ({
        ...(multiDay && { day: d.day }),
        section: s.section,
        ...(s.name && { name: s.name }),
        ...(s.observer && { observer: s.observer }),
      })),
  );
  const officials = (setup.officials ?? []).filter((o) => o.role && o.name);
  // Only section names, nobody to thank: nothing to print.
  if (!sections.some((s) => s.observer) && officials.length === 0) return undefined;
  return { sections, officials };
}

function thanksHtml(thanks: Thanks | undefined, t: Translate): string {
  if (!thanks) return '';
  const sections = thanks.sections
    .map((s) => {
      const where = `${s.day !== undefined ? esc(t('core.thanksDay', 'Day {{day}} · ', { day: s.day })) : ''}${esc(t('core.thanksSection', 'Section {{section}}', { section: s.section }))}${s.name ? ` · ${esc(s.name)}` : ''}`;
      return `<li><span>${where}</span>${s.observer ? `: ${esc(s.observer)}` : ''}</li>`;
    })
    .join('');
  const officials = thanks.officials
    .map((o) => `<li><span>${esc(o.role)}</span>: ${esc(o.name)}</li>`)
    .join('');
  return `<div class="thanks"><h2>${esc(t('core.thanksTitle', 'Thanks to our observers and officials'))}</h2>${
    sections ? `<ul>${sections}</ul>` : ''
  }${officials ? `<ul>${officials}</ul>` : ''}</div>`;
}

/** Only PNG or JPEG data URIs go into the page, never anything that could run or load. */
const LOGO_URI = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/;
export const logoHtml = (uri: string | undefined, cls: string) =>
  uri && LOGO_URI.test(uri) ? `<img class="${cls}" src="${uri}" alt="">` : '';

/** "L2", or "D1 L2" when the class rides more than one day: the label on a rider's lap line. */
export function lapLineLabel(cls: ClassResults, day: number, lap: number, t: Translate): string {
  return cls.days.length > 1
    ? t('core.dayLap', 'D{{day}} L{{lap}}', { day, lap })
    : t('core.lapShort', 'L{{lap}}', { lap });
}

/** Printable width inside the page margins (A4 portrait, 12 mm each side), in mm. */
const PAGE_MM = 186;

/** The narrowest column that shows a heading whole: its words at the heading size, plus padding. */
const headingMm = (...labels: string[]) =>
  Math.max(...labels.map((l) => textWidthMm(l, HEADING_PT, true))) + HEADING_PAD_MM;
/** Headings print at 8.5 pt, bold, with 4 px (about 1.1 mm) each side. */
const HEADING_PT = 8.5;
const HEADING_PAD_MM = 2.2;

/** The headings of a class table's fixed columns, in the PDF's language. */
interface Headings {
  readonly place: string;
  readonly lap: string;
  readonly day: string;
  readonly pen: string;
  readonly total: string;
  readonly counts: readonly string[];
}

/**
 * Column widths for a class table, in mm, and how small its type must be so every section fits
 * across portrait A4. Up to about 15 sections print at the normal size; 30 still fit, smaller.
 * A column is never narrower than its heading, so a longer word in another language (#310)
 * takes its room from the section columns rather than running into the next column.
 */
function tableLayout(sections: number, multiDay: boolean, values: number, h?: Headings) {
  const atLeast = (mm: number, ...labels: string[]) =>
    h ? Math.max(mm, Math.ceil(headingMm(...labels) * 2) / 2) : mm;
  const fixed = {
    place: atLeast(11, h?.place ?? ''),
    lap: atLeast(multiDay ? 10 : 6, h?.lap ?? ''),
    lapTotal: atLeast(7.5, h?.lap ?? ''),
    day: multiDay ? atLeast(8, h?.day ?? '') : 0,
    pen: atLeast(7, h?.pen ?? ''),
    total: atLeast(9, h?.total ?? ''),
    count: atLeast(5, ...(h?.counts ?? [''])),
  };
  const others =
    fixed.place +
    fixed.lap +
    fixed.lapTotal +
    fixed.day +
    fixed.pen +
    fixed.total +
    fixed.count * values;
  // The rider column gives up some room before the section scores get too small to read.
  const fit = (rider: number) => (PAGE_MM - others - rider) / Math.max(1, sections);
  const section = Math.min(7, fit(36) >= 4 ? fit(36) : fit(28));
  const size = section >= 5.5 ? '' : section >= 4 ? ' wide' : ' widest';
  return { ...fixed, section: Math.floor(section * 10) / 10, size };
}

/** One class: a block per rider, one line per lap with every section's score (layout A, #163). */
function classHtml(
  cls: ClassResults,
  results: Results,
  t: Translate,
  machines: ReadonlyMap<number, string> | undefined,
): string {
  const values = countedScores(results.event.scoring);
  const gates = results.event.scoring.section_rule === 'sum_of_gates';
  const multiDay = cls.days.length > 1;
  const n = sectionColumns(cls);
  const w = tableLayout(n, multiDay, values.length, {
    place: t('core.headPlace', 'Place'),
    lap: t('core.headLap', 'Lap'),
    day: t('core.headDay', 'Day'),
    pen: t('core.headPen', 'Pen.'),
    total: t('core.headTotal', 'Total'),
    counts: values.map((v) => t('core.headCount', '{{value}}s', { value: v })),
  });
  // Count-backs (#417) are marked and explained as soon as every rider in the tie has every card
  // in and every score decided, final or not: nothing still to come can change who is ahead.
  const places = markedPlaces(cls, t);
  const top = Math.max(...results.event.scoring.score_values);
  const blank = (c: string) => `<td class="${c}"></td>`;

  const score = (day: ClassDay, lap: number, section: number, v: number | null | undefined) => {
    if (section > day.sections) return blank('s');
    if (isSkipped(day, section, lap)) return `<td class="s skip">${SKIPPED}</td>`;
    // Not decided yet (provisional only).
    if (v === null || v === undefined) return `<td class="s">?</td>`;
    // A gate trial's best section is its top score, and nothing in it is a fail (ADR 0018).
    const style = gates
      ? v === top
        ? ' clean'
        : ''
      : v === 0
        ? ' clean'
        : v === top
          ? ' fail'
          : '';
    return `<td class="s${style}">${v}</td>`;
  };

  const blocks = cls.entries.map((e, i) => {
    const noCard = noCardYet(e);
    const muted = e.competition_status !== 'competitive' || e.status !== 'finished' || noCard;
    const pen = penaltyPoints(e, results.event.scoring.section_rule);
    const lines = (e.days ?? []).flatMap((d: EntryDay) =>
      d.laps.map((lap, k) => ({ d, lap, firstOfDay: k === 0 })),
    );
    const span = Math.max(1, lines.length);
    const rs = span > 1 ? ` rowspan="${span}"` : '';
    // The machine only: never the rider's club, which the entry list often gets wrong (#371).
    const machine = machines?.get(e.number);
    const lead = [
      `<td class="place"${rs}>${esc(places[i])}</td>`,
      `<td class="who"${rs}><div class="name">${esc(entryName(e))}</div>${machine ? `<div class="machine">${esc(machine)}</div>` : ''}</td>`,
    ].join('');
    const tail = [
      `<td class="n"${rs}>${pen ? pen : ''}</td>`,
      // No card in yet: each lap line already says so, and there's no total to show.
      `<td class="n total"${rs}>${noCard ? '' : esc(e.total)}</td>`,
      ...values.map(
        (v) =>
          `<td class="n count"${rs}>${e.status === 'dns' ? '' : (e.counts?.[String(v)] ?? 0)}</td>`,
      ),
    ].join('');

    const rows = lines.length
      ? lines.map(({ d, lap, firstOfDay }, k) => {
          const day = cls.days.find((x) => x.day === d.day);
          let scores: string;
          if (lap.sections === null) {
            // A rider still riding that day with no card for this lap yet (a DNF rider too, on a
            // day they're still riding: #416); a lap not ridden on a day they didn't finish.
            const words =
              e.status !== 'dns' && d.dnf !== true
                ? esc(t('core.noCardYet', 'No card in yet'))
                : '';
            scores = `<td class="s nocard" colspan="${n}">${words}</td>`;
          } else {
            const sections = lap.sections;
            scores = Array.from({ length: n }, (_, s) =>
              day ? score(day, lap.lap, s + 1, sections[s]) : blank('s'),
            ).join('');
          }
          const cells = [
            k === 0 ? lead : '',
            `<td class="lap">${esc(lapLineLabel(cls, d.day, lap.lap, t))}</td>`,
            scores,
            `<td class="n laptotal">${lap.sections === null ? '' : esc(lap.total)}</td>`,
            multiDay && firstOfDay
              ? `<td class="n daytotal"${d.laps.length > 1 ? ` rowspan="${d.laps.length}"` : ''}>${d.dnf === true ? esc(t('core.dnf', 'DNF')) : d.laps.some((l) => l.sections !== null) ? esc(d.total) : ''}</td>`
              : '',
            k === 0 ? tail : '',
          ];
          const newDay = firstOfDay && k > 0;
          return `<tr${newDay ? ' class="newday"' : ''}>${cells.join('')}</tr>`;
        })
      : [
          // No published scores (non-competitive, or didn't start): one line, counts only.
          `<tr>${lead}${blank('lap')}<td class="s" colspan="${n}"></td>${blank('n')}${multiDay ? blank('n') : ''}${tail}</tr>`,
        ];
    const rowClass = `rider${i % 2 ? ' band' : ''}${muted ? ' muted' : ''}`;
    return `<tbody class="${rowClass}">${rows.join('')}</tbody>`;
  });

  const head = (label: string, c = '') => `<th${c ? ` class="${c}"` : ''}>${esc(label)}</th>`;
  const col = (mm: number) => `<col style="width:${mm}mm">`;
  return `
<section>
  ${classHeadHtml(cls, t)}
  <table class="scores${w.size}">
    <colgroup>${col(w.place)}<col>${col(w.lap)}${Array.from({ length: n }, () => col(w.section)).join('')}${col(w.lapTotal)}${multiDay ? col(w.day) : ''}${col(w.pen)}${col(w.total)}${values.map(() => col(w.count)).join('')}</colgroup>
    <thead><tr>${head(t('core.headPlace', 'Place'))}${head(t('core.headRider', 'Rider'))}${head(t('core.headLap', 'Lap'))}${Array.from(
      { length: n },
      (_, s) => head(String(s + 1), 's'),
    ).join(
      '',
    )}${head(t('core.headLap', 'Lap'), 'n')}${multiDay ? head(t('core.headDay', 'Day'), 'n') : ''}${head(t('core.headPen', 'Pen.'), 'n')}${head(t('core.headTotal', 'Total'), 'n')}${values.map((v) => head(t('core.headCount', '{{value}}s', { value: v }), 'n')).join('')}</tr></thead>
    ${blocks.join('')}
  </table>${classFootHtml(cls, results, t)}
</section>`;
}

/** A class's heading: its name and line, sections and laps, rider counts and note. */
function classHeadHtml(cls: ClassResults, t: Translate): string {
  // How many riders entered, started, finished and were placed, each number in bold.
  const counts = classCountParts(cls, t)
    .map((p) => {
      const n = String(p.count);
      const words = esc(p.words);
      const at = words.indexOf(n);
      return at < 0 ? words : `${words.slice(0, at)}<b>${n}</b>${words.slice(at + n.length)}`;
    })
    .join(' · ');
  const line = colourFrom(cls);
  return `<h2>${lineMarkHtml(line)}${esc(cls.name)}<span> · ${[...(line ? [lineWords(line, t)] : []), classSummary(cls, t)].map(esc).join(' · ')}</span></h2>
  <p class="counts">${counts}</p>${classNoteHtml(cls)}`;
}

/** Under a class's table: sections cancelled, and places decided on count-back. */
function classFootHtml(cls: ClassResults, results: Results, t: Translate): string {
  const multiDay = cls.days.length > 1;
  const skipped = cls.days.flatMap((d) =>
    (d.skipped ?? []).map((k) =>
      multiDay
        ? t('core.skippedOnDay', 'Day {{day}} section {{section}} from lap {{lap}}', {
            day: d.day,
            section: k.section,
            lap: k.from_lap,
          })
        : t('core.skippedSection', 'section {{section}} from lap {{lap}}', {
            section: k.section,
            lap: k.from_lap,
          }),
    ),
  );
  const countBackNotes = countBackWords(cls, results, t);
  return `${
    skipped.length
      ? `
  <p class="skipnote">${esc(t('core.skippedNote', '{{mark}} = section not scored (cancelled): {{sections}}.', { mark: SKIPPED, sections: skipped.join('; ') }))}</p>`
      : ''
  }${
    countBackNotes.length
      ? `
  <p class="skipnote cbnote">${esc(t('core.cbNote', '{{mark}} Placed on count-back. {{notes}}', { mark: COUNT_BACK_MARK, notes: countBackNotes.join(' ') }))}</p>`
      : ''
  }`;
}

/** Each entry's Place label, with the count-back mark where a tie was split that way (#417). */
function markedPlaces(cls: ClassResults, t: Translate): string[] {
  const marked = countBackRiders(cls);
  return placeLabels(cls.entries, t).map((p, i) =>
    marked.has(cls.entries[i]?.number ?? -1) ? `${p}${COUNT_BACK_MARK}` : p,
  );
}

/**
 * One class in the summary layout: a line per rider with each lap's total, penalties, the total
 * and the count of each score, so a class fits on far less paper. Every section's score is in the
 * full layout.
 */
function classSummaryHtml(
  cls: ClassResults,
  results: Results,
  t: Translate,
  machines: ReadonlyMap<number, string> | undefined,
  /** Only these riders (a picture's share, #547), placed as in the whole class. */
  part?: { readonly from: number; readonly to: number; readonly last: boolean },
): string {
  const values = countedScores(results.event.scoring);
  const cols = lapColumns(cls, t);
  const places = markedPlaces(cls, t);
  const head = (label: string, c = '') => `<th${c ? ` class="${c}"` : ''}>${esc(label)}</th>`;
  const col = (mm: number) => `<col style="width:${mm}mm">`;
  const from = part?.from ?? 0;
  const rows = cls.entries.slice(from, part?.to).map((e, k) => {
    const i = from + k;
    const noCard = noCardYet(e);
    const muted = e.competition_status !== 'competitive' || e.status !== 'finished' || noCard;
    const pen = penaltyPoints(e, results.event.scoring.section_rule);
    const machine = machines?.get(e.number);
    const laps = cols.map((c) => {
      const lap = lapTotal(e, c);
      return `<td class="n">${lap === null ? '' : esc(lap)}</td>`;
    });
    const cells = [
      `<td class="place">${esc(places[i])}</td>`,
      `<td class="who"><span class="name">${esc(entryName(e))}</span>${machine ? ` <span class="machine">${esc(machine)}</span>` : ''}</td>`,
      ...laps,
      `<td class="n">${pen ? pen : ''}</td>`,
      `<td class="n total">${noCard ? '' : esc(e.total)}</td>`,
      ...values.map(
        (v) => `<td class="n count">${e.status === 'dns' ? '' : (e.counts?.[String(v)] ?? 0)}</td>`,
      ),
    ];
    return `<tr class="rider${i % 2 ? ' band' : ''}${muted ? ' muted' : ''}">${cells.join('')}</tr>`;
  });
  return `
<section>
  ${classHeadHtml(cls, t)}
  <table class="summary">
    <colgroup>${col(12)}<col>${cols.map(() => col(11)).join('')}${col(9)}${col(11)}${values.map(() => col(7)).join('')}</colgroup>
    <thead><tr>${head(t('core.headPlace', 'Place'))}${head(t('core.headRider', 'Rider'))}${cols
      .map((c) => head(lapLineLabel(cls, c.day, c.lap, t), 'n'))
      .join(
        '',
      )}${head(t('core.headPen', 'Pen.'), 'n')}${head(t('core.headTotal', 'Total'), 'n')}${values.map((v) => head(t('core.headCount', '{{value}}s', { value: v }), 'n')).join('')}</tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table>${part && !part.last ? '' : classFootHtml(cls, results, t)}
</section>`;
}

/** At most this many riders on one picture, so its type stays big enough to read on a phone. */
export const PICTURE_RIDERS = 20;

/** How a class's riders share its pictures (#547): evenly, at most `per` on each. */
export function pictureParts(
  riders: number,
  per = PICTURE_RIDERS,
): { readonly from: number; readonly to: number }[] {
  const count = Math.max(1, Math.ceil(riders / per));
  const size = Math.ceil(riders / count);
  return Array.from({ length: count }, (_, i) => ({
    from: i * size,
    to: Math.min(riders, (i + 1) * size),
  }));
}

/** What a class picture needs besides the results. */
export interface PictureOptions {
  readonly gaps: readonly ResultsGap[];
  /** e.g. "Sat 6 Feb 2027". */
  readonly dates: string;
  readonly machines?: ReadonlyMap<number, string>;
  readonly t?: Translate;
  readonly lang?: string;
}

/**
 * One picture of one class's results (#547), to share in a chat: the summary layout at about
 * 1080 px wide in big type, with the event's name and date, PROVISIONAL or FINAL, and the credit.
 * A long class takes more than one picture ("Trial 2 (2 of 2)"); `part` counts from 0.
 */
export function classPictureHtml(
  results: Results,
  cls: ClassResults,
  part: number,
  opts: PictureOptions,
): string {
  const t = opts.t ?? english;
  const parts = pictureParts(cls.entries.length);
  const share = parts[Math.min(part, parts.length - 1)] ?? { from: 0, to: 0 };
  const provisional = opts.gaps.length > 0;
  const final = results.status === 'final' && !provisional;
  const status = provisional
    ? `<div class="provisional">${esc(t('core.provisionalShort', 'PROVISIONAL: positions may change.'))}</div>`
    : final
      ? `<div class="final"><strong>${esc(results.revision > 1 ? t('core.finalRevision', 'FINAL RESULTS · REVISION {{revision}}', { revision: results.revision }) : t('core.final', 'FINAL RESULTS'))}</strong></div>`
      : '';
  const of =
    parts.length > 1
      ? ` <span class="part">${esc(t('core.pictureOf', '({{part}} of {{count}})', { part: part + 1, count: parts.length }))}</span>`
      : '';
  const table = classSummaryHtml(cls, results, t, opts.machines, {
    ...share,
    last: part >= parts.length - 1,
  }).replace('</h2>', `${of}</h2>`);
  return `<!doctype html>
<html lang="${esc(opts.lang ?? 'en-AU')}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<style>
  html, body { margin: 0; background: #fff; }
  body { width: 1080px; box-sizing: border-box; padding: 40px 44px 32px; font-family: "Segoe UI", Arial, sans-serif; font-size: 27px; color: #111; overflow-wrap: break-word; }
  h1 { font-size: 40px; margin: 0; }
  .sub { color: #444; margin: 4px 0 16px; font-size: 26px; }
  .provisional { border: 3px solid #b35c00; color: #6b2e00; padding: 10px 16px; margin: 0 0 18px; font-weight: 700; }
  .final { border: 3px solid #1f5f26; color: #123b17; padding: 10px 16px; margin: 0 0 18px; }
  h2 { font-size: 34px; margin: 0 0 6px; }
  h2 span { font-size: 24px; font-weight: 400; color: #444; }
  h2 span.part { font-size: 30px; font-weight: 700; color: #111; }
  ${LINE_MARK_CSS}
  .line { width: 26px; height: 26px; margin-right: 12px; vertical-align: -3px; border-radius: 4px; }
  .counts { font-size: 22px; color: #333; margin: 0 0 12px; }
  .class-note { color: #444; background: #f2f2f2; padding: 8px 12px; margin: 4px 0 12px; font-size: 22px; }
  table { width: 100%; border-collapse: collapse; table-layout: auto; }
  col { width: auto !important; }
  th { text-align: left; font-size: 21px; color: #333; border-bottom: 3px solid #333; padding: 6px 8px; white-space: nowrap; }
  td { padding: 8px 8px; vertical-align: top; }
  tr.rider td { border-bottom: 1px solid #bbb; }
  tr.band td { background: #f1f3f5; }
  tr.muted td { color: #555; }
  .n { text-align: right; }
  .place, .total { font-weight: 700; }
  .count { color: #444; }
  td.who .machine { display: block; font-size: 19px; color: #555; }
  .skipnote { margin: 8px 0 0; font-size: 20px; color: #444; }
  ${CREDIT_CSS}
  .credit { margin-top: 22px; font-size: 20px; gap: 12px; }
  .credit img { height: 44px; }
  .credit span:first-child { white-space: nowrap; }
</style></head><body>
<h1>${esc(results.event.name)}</h1>
<div class="sub">${[results.event.club, opts.dates].filter(Boolean).map(esc).join(' · ')}</div>
${status}
${table}
${creditHtml(t)}
</body></html>`;
}

/**
 * The phone page (#96) loads nothing and runs nothing: its pictures are already inside it, and the
 * policy says so to whatever opens it.
 */
const PHONE_META =
  '<meta name="viewport" content="width=device-width, initial-scale=1">' +
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">`;

/** On a phone: readable type, no page margins, and tables that keep their columns and scroll. */
const PHONE_CSS = `
  @media screen {
    body { font-size: 16px; margin: 0 auto; padding: 12px; max-width: 1100px; }
    h1 { font-size: 24px; }
    h2 { font-size: 19px; margin-top: 8px; }
    h2 span, .counts, .class-note, .skipnote, .sub { font-size: 14px; }
    th { font-size: 13px; }
    nav { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 12px; }
    nav a { padding: 8px 12px; border: 1px solid #888; border-radius: 18px; color: #111; text-decoration: none; }
    section { scroll-margin-top: 8px; margin-top: 20px; }
    .scroll { overflow-x: auto; }
    .scroll table, .scroll table.wide, .scroll table.widest { width: auto; min-width: 100%; table-layout: auto; font-size: 15px; }
    .scroll col { width: auto !important; }
    .scroll th, .scroll td, .scroll table.widest th.s { font-size: 14px; padding: 4px 6px; }
    .scroll td.who { min-width: 9em; }
    .event-logo { max-height: 64px; max-width: 140px; }
    .sponsor-logo { max-height: 48px; max-width: 130px; }
    .thanks ul { columns: 1; }
    footer { font-size: 13px; }
  }`;

/** A complete HTML page for A4 printing (or a phone, #96): one table per class, provisional marked plainly. */
export function resultsHtml(results: Results, opts: PrintOptions): string {
  const t = opts.t ?? english;
  const ev = results.event;
  // Missing cards always win: results are never printed FINAL while any are missing.
  const provisional = opts.gaps.length > 0;
  const final = results.status === 'final' && !provisional;
  const note = opts.revisionNote;
  const summary = opts.layout === 'summary';
  const sub = [
    ev.club,
    ev.venue,
    opts.dates,
    ...(summary ? [t('core.summaryTitle', 'Summary results')] : []),
  ]
    .filter(Boolean)
    .map(esc)
    .join(' · ');

  const phone = opts.medium === 'phone';
  const shown = results.classes.filter((c) => c.entries.length > 0);
  const classes = shown
    .map((cls, i) => {
      const html = summary
        ? classSummaryHtml(cls, results, t, opts.machines)
        : classHtml(cls, results, t, opts.machines);
      // On a phone a wide table scrolls sideways in its own box, and each class can be linked to.
      return phone
        ? html
            .replace('<section>', `<section id="class-${i + 1}">`)
            .replace('<table', '<div class="scroll"><table')
            .replace('</table>', '</table></div>')
        : html;
    })
    .join('');
  const jump = phone
    ? `<nav aria-label="${esc(t('core.classes', 'Classes'))}">${shown.map((c, i) => `<a href="#class-${i + 1}">${esc(c.name)}</a>`).join('')}</nav>`
    : '';

  return `<!doctype html>
<html lang="${esc(opts.lang ?? 'en-AU')}"><head><meta charset="utf-8">${phone ? PHONE_META : ''}<title>${esc(t('core.pageTitle', '{{event}} results', { event: ev.name }))}</title>
<style>
  @page { size: A4; margin: 14mm 12mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9.5pt; color: #111; margin: 0; overflow-wrap: break-word; hyphens: auto; }
  h1 { font-size: 17pt; margin: 0; }
  .sub { color: #444; margin: 2px 0 8px; }
  .provisional { border: 2px solid #b35c00; color: #6b2e00; padding: 6px 10px; margin: 6px 0 10px; font-weight: 700; }
  .final { border: 2px solid #1f5f26; color: #123b17; padding: 6px 10px; margin: 6px 0 10px; }
  .final strong { font-size: 11pt; }
  .final ul { margin: 4px 0 0 18px; padding: 0; }
  section { margin-top: 12px; }
  h2 { font-size: 12pt; margin: 0 0 4px; break-after: avoid; }
  h2 span { font-size: 9pt; font-weight: 400; color: #444; }
  table.summary td.who .machine { font-size: 8pt; color: #555; }
  table.summary tr.band td { background: #f1f3f5; }
  table.summary tr.rider td { border-bottom: 0.5px solid #bbb; }
  table.summary tr.muted td { color: #555; }
  table.summary tr { break-inside: avoid; }
  .counts { font-size: 8.5pt; color: #333; margin: -2px 0 4px; break-after: avoid; }
  ${LINE_MARK_CSS}
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  th { text-align: left; font-size: 8.5pt; color: #333; border-bottom: 1.5px solid #333; padding: 3px 4px; }
  td { padding: 2px 4px; vertical-align: top; }
  .n { text-align: right; }
  .place { font-weight: 700; }
  .total { font-weight: 700; }
  .count { color: #444; }
  /* Layout A (#163): a block per rider, one line per lap. A block never splits across pages. */
  tbody.rider { break-inside: avoid; border-bottom: 0.5px solid #bbb; }
  tbody.band td { background: #f1f3f5; }
  tr.newday td { border-top: 0.75px dashed #777; }
  td.who { overflow-wrap: anywhere; }
  td.who .machine { font-size: 8pt; color: #555; }
  th.s, td.s { text-align: center; padding-left: 0; padding-right: 0; }
  td.s.clean { color: #8c8c8c; }
  td.s.fail { font-weight: 700; color: #111; }
  td.skip { color: #555; }
  td.nocard { font-style: italic; color: #555; text-align: left; padding-left: 4px; }
  td.laptotal { font-weight: 700; }
  td.lap { color: #444; white-space: nowrap; }
  .skipnote { margin: 3px 0 0; font-size: 8pt; color: #444; }
  /* Wide classes (more than about 15 sections) print smaller so every section fits on A4. */
  table.wide { font-size: 8pt; }
  table.wide th { font-size: 7.5pt; padding: 2px 2px; }
  table.wide td { padding: 2px 2px; }
  table.widest { font-size: 7pt; }
  table.widest th { font-size: 6.5pt; padding: 2px 1px; }
  table.widest th.s { font-size: 5.5pt; letter-spacing: -0.2pt; }
  table.widest td { padding: 1.5px 1px; }
  table.wide td.who .machine, table.widest td.who .machine { font-size: 6.5pt; }
  .head { display: flex; align-items: center; gap: 12px; }
  .head .title { flex: 1; }
  .event-logo { max-height: 20mm; max-width: 45mm; object-fit: contain; }
  .sponsors { margin-top: 14px; break-inside: avoid; }
  .sponsors p { margin: 0 0 4px; color: #444; font-size: 8.5pt; }
  .sponsors div { display: flex; flex-wrap: wrap; gap: 8mm; align-items: center; }
  .sponsor-logo { max-height: 14mm; max-width: 40mm; object-fit: contain; }
  tbody.muted td { color: #555; }
  .class-note { color: #444; background: #f2f2f2; padding: 4px 6px; margin: 2px 0 6px; font-size: 8.5pt; }
  .thanks { margin-top: 14px; break-inside: avoid; }
  .thanks ul { margin: 2px 0 6px; padding: 0; list-style: none; columns: 2; column-gap: 10mm; }
  .thanks li { break-inside: avoid; padding: 1px 0; }
  .thanks li span { font-weight: 700; }
  footer { margin-top: 14px; color: #444; font-size: 8pt; }${CREDIT_CSS}${phone ? PHONE_CSS : ''}
</style></head><body>
${headHtml(
  opts.logos,
  `<h1>${esc(ev.name)}</h1>
<div class="sub">${sub}</div>`,
)}
${provisional ? `<div class="provisional">${esc(t('core.provisional', 'PROVISIONAL: {{gaps}} Positions may change.', { gaps: gapWords(opts.gaps, t) }))}</div>` : ''}
${jump}
${final ? `<div class="final"><strong>${esc(results.revision > 1 ? t('core.finalRevision', 'FINAL RESULTS · REVISION {{revision}}', { revision: results.revision }) : t('core.final', 'FINAL RESULTS'))}</strong>${note ? `<div>${esc(t('core.replaces', 'Replaces revision {{revision}} of {{when}}. Reason: {{reason}}', { revision: note.replaces, when: note.replacedAt, reason: note.reason }))}</div>${note.changes.length ? `<ul>${note.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : `<div>${esc(t('core.noChanges', 'No places changed.'))}</div>`}` : ''}</div>` : ''}
${classes}
${thanksHtml(opts.thanks, t)}
${sponsorsHtml(opts.logos?.sponsors, t)}
<footer>${esc(tieBreakWords(results, t))} ${esc(t('core.footnote', 'NA = No award (scored, not placed). NC = Non-competitive (counts only; scores are not published). DNF = did not finish. DNS = did not start.'))}${summary ? ` ${esc(t('core.summaryFootnote', "This summary shows each lap's total. Every section's score is in the full results."))}` : ''}<br>${esc(opts.footer)}</footer>
${creditHtml(t)}
</body></html>`;
}

/**
 * The note under a class heading (#165), in grey. tScore's own wording has its first sentence in
 * bold; the desk's is printed as typed. Plain text only: lines kept, nothing else.
 */
export function classNoteHtml(cls: ClassResults): string {
  const text = cls.note?.trim();
  if (!text) return '';
  const lines = (s: string) => esc(s).split('\n').join('<br>');
  const cut = cls.note_from_tscore ? text.indexOf('. ') : -1;
  const body =
    cut > 0
      ? `<strong>${lines(text.slice(0, cut + 1))}</strong>${lines(text.slice(cut + 1))}`
      : lines(text);
  return `<div class="class-note">${body}</div>`;
}

/**
 * The page header: the club logo on the left and the event logo on the right of the title; with
 * only one of them, it sits just left of the title.
 */
export function headHtml(
  logos: { readonly event?: string; readonly club?: string } | undefined,
  title: string,
): string {
  const club = logoHtml(logos?.club, 'event-logo');
  const event = logoHtml(logos?.event, 'event-logo');
  return club && event
    ? `<div class="head">${club}<div class="title">${title}</div>${event}</div>`
    : `<div class="head">${club || event}<div>${title}</div></div>`;
}

/** The sponsors' logos under "Supported by", or nothing when there are none. */
export function sponsorsHtml(sponsors: readonly string[] | undefined, t: Translate): string {
  const imgs = (sponsors ?? []).map((u) => logoHtml(u, 'sponsor-logo')).filter(Boolean);
  return imgs.length
    ? `<div class="sponsors"><p>${esc(t('core.supportedBy', 'Supported by'))}</p><div>${imgs.join('')}</div></div>`
    : '';
}
