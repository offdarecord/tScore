/**
 * Turning a `tscore.results/1` payload into what people read: place labels, table columns, the
 * results CSV and the printable HTML that becomes the PDF.
 *
 * Everything here reads only the payload, so the screen, the PDF and the CSV always agree, and
 * whatever the payload leaves out (a non-competitive rider's scores) can't appear in any of them.
 */
import { CREDIT_CSS, creditHtml } from '../credit.js';
import type { ClassResults, Entry, Results } from '../generated/results.js';
import { english, type Translate } from '../words.js';
import type { ResultsGap } from './compute.js';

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

export function penaltyPoints(e: Entry): number {
  return (e.penalties ?? []).reduce((a, p) => a + p.points, 0);
}

/** The rider's name, or "Driver & Passenger" for a sidecar. */
export function entryName(e: Entry): string {
  return e.riders.map((p) => p.name).join(' & ');
}

/** "10 sections × 4 laps", or one part per day for a multi-day class. */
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
    .map((d) => t('core.onDay', 'day {{day}}: {{what}}', { day: d.day, what: one(d) }))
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

export function csvField(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  // Text that a spreadsheet would run as a formula gets a leading apostrophe.
  const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * One row per entry per class, in results order. Non-competitive riders have no lap scores,
 * penalties or total (never published). Starts with a byte-order mark so Excel reads it as UTF-8.
 */
export function resultsCsv(results: Results): string {
  const values = results.event.scoring.score_values;
  const maxLaps = Math.max(0, ...results.classes.map((c) => lapColumns(c).length));
  const head = [
    'Class',
    'Place',
    'Number',
    'Name',
    'Club',
    'Status',
    ...Array.from({ length: maxLaps }, (_, i) => `Lap ${i + 1}`),
    'Penalties',
    'Total',
    ...values.map((v) => `${v}s`),
  ];
  const rows: (string | number | null)[][] = [head];
  for (const cls of results.classes) {
    // The class's note (#165), on its own line before its riders.
    if (cls.note) rows.push([cls.name, 'Notes', null, cls.note]);
    const cols = lapColumns(cls);
    const places = placeLabels(cls.entries);
    cls.entries.forEach((e, i) => {
      const published = e.days !== undefined;
      const laps = Array.from({ length: maxLaps }, (_, k) => {
        const col = cols[k];
        return col ? lapTotal(e, col) : null;
      });
      rows.push([
        cls.name,
        places[i] ?? '',
        e.number,
        entryName(e),
        e.club ?? '',
        e.status === 'finished' ? '' : e.status.toUpperCase(),
        ...laps,
        published && penaltyPoints(e) ? penaltyPoints(e) : null,
        e.total,
        ...values.map((v) => (e.status === 'dns' ? null : (e.counts?.[String(v)] ?? 0))),
      ]);
    });
  }
  return `${BOM}${rows.map((r) => r.map(csvField).join(',')).join('\r\n')}\r\n`;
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
  /** The wording's language (English when left out). */
  readonly t?: Translate;
  /** The page's language, e.g. "en-AU". */
  readonly lang?: string;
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
const logo = (uri: string | undefined, cls: string) =>
  uri && LOGO_URI.test(uri) ? `<img class="${cls}" src="${uri}" alt="">` : '';

/** A complete HTML page for A4 printing: one table per class, provisional marked plainly. */
export function resultsHtml(results: Results, opts: PrintOptions): string {
  const t = opts.t ?? english;
  const values = results.event.scoring.score_values;
  const ev = results.event;
  // Missing cards always win: results are never printed FINAL while any are missing.
  const provisional = opts.gaps.length > 0;
  const final = results.status === 'final' && !provisional;
  const note = opts.revisionNote;
  const sub = [ev.club, ev.venue, opts.dates].filter(Boolean).map(esc).join(' · ');

  const classes = results.classes
    .filter((c) => c.entries.length > 0)
    .map((cls) => {
      const cols = lapColumns(cls, t);
      const places = placeLabels(cls.entries, t);
      const rows = cls.entries
        .map((e, i) => {
          const muted = e.competition_status !== 'competitive' || e.status !== 'finished';
          const pen = penaltyPoints(e);
          const cells = [
            `<td class="place">${esc(places[i])}</td>`,
            `<td class="num">${e.number}</td>`,
            `<td>${esc(entryName(e))}</td>`,
            `<td>${esc(e.club)}</td>`,
            ...cols.map((c) => `<td class="n">${esc(lapTotal(e, c))}</td>`),
            `<td class="n">${pen ? pen : ''}</td>`,
            `<td class="n total">${esc(e.total)}</td>`,
            ...values.map(
              (v) =>
                `<td class="n count">${e.status === 'dns' ? '' : (e.counts?.[String(v)] ?? 0)}</td>`,
            ),
          ];
          return `<tr${muted ? ' class="muted"' : ''}>${cells.join('')}</tr>`;
        })
        .join('');
      return `
<section>
  <h2>${esc(cls.name)} <span>${esc(classSummary(cls, t))} · ${esc(t('core.entries', cls.entries.length === 1 ? '{{count}} entry' : '{{count}} entries', { count: cls.entries.length }))}</span></h2>
  ${classNoteHtml(cls)}
  <table>
    <thead><tr><th>${esc(t('core.headPlace', 'Place'))}</th><th class="num">${esc(t('core.headNumber', 'No.'))}</th><th>${esc(t('core.headRider', 'Rider'))}</th><th>${esc(t('core.headClub', 'Club'))}</th>${cols
      .map((c) => `<th class="n">${esc(c.label)}</th>`)
      .join(
        '',
      )}<th class="n">${esc(t('core.headPen', 'Pen.'))}</th><th class="n">${esc(t('core.headTotal', 'Total'))}</th>${values.map((v) => `<th class="n">${esc(t('core.headCount', '{{value}}s', { value: v }))}</th>`).join('')}</tr></thead>
    <tbody>${rows}</tbody>
  </table>
</section>`;
    })
    .join('');

  return `<!doctype html>
<html lang="${esc(opts.lang ?? 'en-AU')}"><head><meta charset="utf-8"><title>${esc(t('core.pageTitle', '{{event}} results', { event: ev.name }))}</title>
<style>
  @page { size: A4; margin: 14mm 12mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9.5pt; color: #111; margin: 0; }
  h1 { font-size: 17pt; margin: 0; }
  .sub { color: #444; margin: 2px 0 8px; }
  .provisional { border: 2px solid #b35c00; color: #6b2e00; padding: 6px 10px; margin: 6px 0 10px; font-weight: 700; }
  .final { border: 2px solid #1f5f26; color: #123b17; padding: 6px 10px; margin: 6px 0 10px; }
  .final strong { font-size: 11pt; }
  .final ul { margin: 4px 0 0 18px; padding: 0; }
  section { break-inside: avoid; margin-top: 12px; }
  h2 { font-size: 12pt; margin: 0 0 4px; }
  h2 span { font-size: 9pt; font-weight: 400; color: #444; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 8.5pt; color: #333; border-bottom: 1.5px solid #333; padding: 3px 4px; }
  td { border-bottom: 0.5px solid #ccc; padding: 3px 4px; }
  .n { text-align: right; }
  .num { text-align: right; width: 3em; }
  .place { font-weight: 700; width: 3.5em; }
  .total { font-weight: 700; }
  .count { color: #444; }
  .head { display: flex; align-items: center; gap: 12px; }
  .head .title { flex: 1; }
  .event-logo { max-height: 20mm; max-width: 45mm; object-fit: contain; }
  .sponsors { margin-top: 14px; break-inside: avoid; }
  .sponsors p { margin: 0 0 4px; color: #444; font-size: 8.5pt; }
  .sponsors div { display: flex; flex-wrap: wrap; gap: 8mm; align-items: center; }
  .sponsor-logo { max-height: 14mm; max-width: 40mm; object-fit: contain; }
  tr.muted td { color: #555; }
  .class-note { color: #444; background: #f2f2f2; padding: 4px 6px; margin: 2px 0 6px; font-size: 8.5pt; }
  .thanks { margin-top: 14px; break-inside: avoid; }
  .thanks ul { margin: 2px 0 6px; padding: 0; list-style: none; columns: 2; column-gap: 10mm; }
  .thanks li { break-inside: avoid; padding: 1px 0; }
  .thanks li span { font-weight: 700; }
  footer { margin-top: 14px; color: #444; font-size: 8pt; }${CREDIT_CSS}
</style></head><body>
${headHtml(
  opts.logos,
  `<h1>${esc(ev.name)}</h1>
<div class="sub">${sub}</div>`,
)}
${provisional ? `<div class="provisional">${esc(t('core.provisional', 'PROVISIONAL: {{gaps}} Positions may change.', { gaps: gapWords(opts.gaps, t) }))}</div>` : ''}
${final ? `<div class="final"><strong>${esc(results.revision > 1 ? t('core.finalRevision', 'FINAL RESULTS · REVISION {{revision}}', { revision: results.revision }) : t('core.final', 'FINAL RESULTS'))}</strong>${note ? `<div>${esc(t('core.replaces', 'Replaces revision {{revision}} of {{when}}. Reason: {{reason}}', { revision: note.replaces, when: note.replacedAt, reason: note.reason }))}</div>${note.changes.length ? `<ul>${note.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : `<div>${esc(t('core.noChanges', 'No places changed.'))}</div>`}` : ''}</div>` : ''}
${classes}
${thanksHtml(opts.thanks, t)}
${sponsorsHtml(opts.logos?.sponsors, t)}
<footer>${esc(tieBreakWords(results, t))} ${esc(t('core.footnote', 'NA = No award (scored, not placed). NC = Non-competitive (counts only; scores are not published). DNF = did not finish. DNS = did not start.'))}<br>${esc(opts.footer)}</footer>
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
  const club = logo(logos?.club, 'event-logo');
  const event = logo(logos?.event, 'event-logo');
  return club && event
    ? `<div class="head">${club}<div class="title">${title}</div>${event}</div>`
    : `<div class="head">${club || event}<div>${title}</div></div>`;
}

function sponsorsHtml(sponsors: readonly string[] | undefined, t: Translate): string {
  const imgs = (sponsors ?? []).map((u) => logo(u, 'sponsor-logo')).filter(Boolean);
  return imgs.length
    ? `<div class="sponsors"><p>${esc(t('core.supportedBy', 'Supported by'))}</p><div>${imgs.join('')}</div></div>`
    : '';
}
