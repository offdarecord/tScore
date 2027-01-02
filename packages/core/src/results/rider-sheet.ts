/**
 * A rider's own score sheet: an A4 page to hand to a rider who asks, with their scores at the
 * top and the scan desk's photo of each of their cards below.
 *
 * Built from the same results payload as the results PDF, so the two always agree. A
 * non-competitive rider's scores are never shown (governing-body rule), so their sheet has their
 * counts only, and no photos.
 *
 * Layout: one or two days fit on one page (side by side up to 3 laps a day, then a row per day);
 * three or more days take a page for the table and day 1, then two days a page. The card photos
 * fill the space left, never bigger than life size.
 */
import type { ClassResults, Entry, Results } from '../generated/results.js';
import { english, type Translate } from '../words.js';
import { countedScores, penaltyEffect } from '../scores.js';
import { CREDIT_CSS, creditHtml } from '../credit.js';
import { LINE_MARK_CSS, lineMarkHtml, lineWords, type ClassColour } from './lines.js';
import { entryName, esc, logoHtml, sponsorsHtml } from './output.js';

/**
 * A section whose score differs from what the card's photo shows, so the rider isn't left to
 * wonder (David, 19 Dec 2026): the camera read one score and the desk or a ruling changed it, a
 * section with no punch was scored, more than one punch was settled, or on a card holding two
 * laps a punch was on the other lap's row. The desk fixing its own typing is never listed.
 */
export interface SheetChange {
  readonly section: number;
  readonly kind: 'changed' | 'no_punch' | 'multi_punch' | 'other_lap';
  /** The score read from the card; only for `changed`. */
  readonly from?: number;
  readonly to: number;
}

/** One of the rider's cards. */
export interface SheetCard {
  readonly day: number;
  readonly lap: number;
  /** The card straightened out of its photo, as a data URI; none when there's no photo. */
  readonly photo?: string;
  /** Typed in on Manual entry (or imported), not scanned. */
  readonly byHand: boolean;
  readonly changes: readonly SheetChange[];
}

export interface RiderSheet {
  readonly cls: ClassResults;
  /**
   * The rider's entry in that class, from the same results payload as the saved results, so the
   * same publishing rules apply (a junior's surname is an initial when the desk ticked that). A
   * sheet may be published: it holds the same information as the published results.
   */
  readonly entry: Entry;
  /** As in the results: "2nd", "3rd=", "NC", "DNF". Empty when not placed yet. */
  readonly place: string;
  /** Riders placed in the class, for "2nd of 9". */
  readonly placed: number;
  readonly machine?: string;
  readonly cards: readonly SheetCard[];
  /**
   * The class's line colour, as on the results (`lineOnResults`): a square before the class name
   * and "Green line" after it. None when the event has line colours off.
   */
  readonly line?: ClassColour;
}

export interface SheetOptions {
  /** For the event's name, venue and scoring. */
  readonly results: Results;
  /** Cards missing or scores undecided anywhere in the event: the sheet says PROVISIONAL. */
  readonly provisional: boolean;
  /** e.g. "Sat 6 Feb 2027 – Sun 7 Feb 2027". */
  readonly dates: string;
  /** e.g. "tScore 0.9.8, printed 7 Feb 2027, 4:12 pm". */
  readonly footer: string;
  /**
   * The card's size in millimetres: the photos are never printed bigger than life, and a gap
   * where a photo would be has the card's shape. A VIC 16 card (43 × 147 mm) when left out.
   */
  readonly cardSize?: { readonly width_mm: number; readonly height_mm: number };
  /**
   * The event's pictures, as on the results PDF (PNG or JPEG data URIs): the club and event logos
   * beside the event's name, and the sponsors along the foot of the rider's last page.
   */
  readonly logos?: {
    readonly event?: string;
    readonly club?: string;
    readonly sponsors?: readonly string[];
  };
  readonly t?: Translate;
  /** The page's language, e.g. "en-AU". */
  readonly lang?: string;
}

/** Which days go on which page, and whether two days sit side by side. */
export interface SheetPlan {
  readonly pages: readonly (readonly number[])[];
  readonly sideBySide: boolean;
}

/** The most laps a day that still sit side by side on a two-day sheet. */
export const SIDE_BY_SIDE_LAPS = 3;

/** How a rider's sheet is laid out, from the days their class rides. */
export function sheetPlan(
  days: readonly { readonly day: number; readonly laps: number }[],
): SheetPlan {
  const all = days.map((d) => d.day);
  if (all.length <= 2) {
    return {
      pages: [all],
      sideBySide: all.length === 2 && days.every((d) => d.laps <= SIDE_BY_SIDE_LAPS),
    };
  }
  const pages: number[][] = [all.slice(0, 1)];
  for (let i = 1; i < all.length; i += 2) pages.push(all.slice(i, i + 2));
  return { pages, sideBySide: false };
}

/** Pages one rider's sheet takes. */
export function sheetPages(sheet: Pick<RiderSheet, 'cls' | 'entry'>): number {
  return sheet.entry.days === undefined ? 1 : sheetPlan(sheet.cls.days).pages.length;
}

/** The sheets for one or more riders, as one printable page set: each rider starts a new sheet of paper. */
export function riderSheetsHtml(sheets: readonly RiderSheet[], opts: SheetOptions): string {
  const t = opts.t ?? english;
  const title =
    sheets.length === 1 && sheets[0]
      ? t('core.sheet.titleOne', '{{number}} {{name}}: score sheet', {
          number: sheets[0].entry.number,
          name: entryName(sheets[0].entry),
        })
      : t('core.sheet.title', '{{event}}: rider score sheets', {
          event: opts.results.event.name,
        });
  return `<!doctype html>
<html lang="${esc(opts.lang ?? 'en-AU')}"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>${SHEET_CSS}${LINE_MARK_CSS}${CREDIT_CSS}${SHEET_PICTURES_CSS}</style></head><body>
${sheets.map((s) => sheetHtml(s, opts, t)).join('\n')}
</body></html>`;
}

const SHEET_CSS = `
  @page { size: A4; margin: 12mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9.5pt; color: #111; margin: 0; }
  .page { height: 272mm; display: flex; flex-direction: column; overflow: hidden; break-after: page; }
  .rider { break-after: page; }
  .rider:last-child .page:last-child { break-after: auto; }
  .page:not(:last-child) { break-after: page; }
  .top { display: flex; justify-content: space-between; gap: 6mm; border-bottom: 2px solid #111; padding-bottom: 4px; }
  .who { flex: 1; display: flex; align-items: center; gap: 3mm; min-width: 0; }
  .num { font-size: 30pt; font-weight: 800; line-height: 1; }
  .who h1 { font-size: 15pt; margin: 0; }
  .sub, .ev { color: #333; font-size: 9pt; }
  .ev { text-align: right; flex: none; max-width: 75mm; }
  .ev b { color: #111; font-size: 10pt; }
  .sum { display: flex; gap: 5mm; margin: 4px 0; align-items: stretch; }
  .box { border: 1.5px solid #333; padding: 2px 8px; }
  .box .k { font-size: 7.5pt; color: #333; text-transform: uppercase; letter-spacing: .04em; }
  .box .v { font-size: 15pt; font-weight: 700; }
  .box .v small { font-size: 9pt; font-weight: 400; }
  .provisional { border: 2px solid #b35c00; color: #6b2e00; font-weight: 700; padding: 3px 8px; align-self: center; font-size: 8.5pt; }
  .final { border: 2px solid #1f5f26; color: #123b17; font-weight: 700; padding: 3px 8px; align-self: center; font-size: 8.5pt; }
  table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
  th { font-size: 7.5pt; color: #333; border-bottom: 1.5px solid #333; padding: 2px; text-align: center; font-weight: 600; }
  th.l, td.l { text-align: left; white-space: nowrap; padding-left: 3px; }
  td { text-align: center; padding: 1.5px 2px; border-bottom: 1px solid #ddd; font-size: 9pt; }
  td.s0 { color: #767676; }
  td.s5 { font-weight: 700; }
  td.changed { outline: 1.5px solid #b35c00; outline-offset: -2px; font-weight: 700; }
  td.hand { font-style: italic; }
  td.t { font-weight: 700; border-left: 1.5px solid #999; }
  tr.day td { background: #f1f3f5; font-weight: 700; border-bottom: 1.5px solid #999; }
  tr.tot td { font-weight: 800; border-top: 2px solid #111; border-bottom: none; font-size: 10pt; }
  .notes { font-size: 8pt; color: #333; margin: 3px 0 0; }
  .notes p { margin: 1px 0; }
  .mark { color: #b35c00; font-weight: 700; }
  .cards { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 3mm; margin-top: 3mm; }
  .cards.side { flex-direction: row; gap: 7mm; }
  .daycards { flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; }
  .daycards h2 { font-size: 10pt; margin: 0 0 1.5mm; border-bottom: 1px solid #999; }
  .daycards h2 span { font-weight: 400; color: #333; font-size: 8.5pt; }
  .strip { flex: 1; min-height: 0; display: flex; gap: 3mm; align-items: flex-start; container-type: size; }
  figure { flex: none; margin: 0; }
  figure img { display: block; width: auto; }
  figcaption { font-size: 8pt; color: #333; text-align: center; margin-top: 1mm; }
  .mini { display: flex; justify-content: space-between; border-bottom: 2px solid #111; padding-bottom: 3px; font-size: 10pt; }
  .mini b { font-size: 13pt; }
  footer { font-size: 7.5pt; color: #444; border-top: 1px solid #bbb; padding-top: 2px; margin-top: 2mm; display: flex; justify-content: space-between; align-items: center; gap: 6mm; }
`;

/**
 * The logos, sponsors and credit: after the shared styles, and kept small so the cards keep their
 * room. The credit and the footer's words share a line when they fit.
 */
const SHEET_PICTURES_CSS = `
  .logos { display: flex; justify-content: flex-end; align-items: center; gap: 3mm; margin-bottom: 1mm; }
  .logos .event-logo { max-height: 12mm; max-width: 34mm; object-fit: contain; }
  .sponsors { margin-top: 2mm; display: flex; align-items: center; gap: 4mm; overflow: hidden; }
  .sponsors p { margin: 0; color: #444; font-size: 7.5pt; white-space: nowrap; }
  .sponsors div { display: flex; flex-wrap: nowrap; gap: 6mm; align-items: center; }
  .sponsor-logo { max-height: 9mm; max-width: 32mm; object-fit: contain; }
  footer { flex-wrap: wrap; row-gap: 1mm; }
  footer > span { white-space: nowrap; margin-left: auto; }
  footer .credit { margin: 0; gap: 1.5mm; font-size: 7pt; white-space: nowrap; }
  footer .credit img { height: 4.5mm; }
`;

type Day = NonNullable<Entry['days']>[number];
type PenaltyReason = NonNullable<Entry['penalties']>[number]['reason'];

/** A penalty's reason in a few words: the same message keys as Manual entry's list. */
const PENALTY_WORDS: Record<PenaltyReason, readonly [string, string]> = {
  time: ['penalty.timeShort', 'Time'],
  dissent: ['penalty.dissent', 'Dissent / arguing with an observer'],
  outside_assistance: ['penalty.outsideAssistance', 'Outside assistance'],
  course_cutting: ['penalty.courseCutting', 'Course cutting'],
  other: ['penalty.other', 'Other'],
};

function sheetHtml(sheet: RiderSheet, opts: SheetOptions, t: Translate): string {
  const { cls, entry } = sheet;
  const scored = entry.days !== undefined;
  const plan = sheetPlan(cls.days);
  const pages = scored ? plan.pages : [[]];
  const footer = (page: number) =>
    `${page === pages.length ? sponsorsHtml(opts.logos?.sponsors, t) : ''}<footer>${creditHtml(t)}<span>${esc(opts.footer)} · ${esc(t('core.sheet.page', 'page {{page}} of {{pages}}', { page, pages: pages.length }))}</span></footer>`;
  const out = pages.map((days, i) => {
    const head =
      i === 0
        ? headerHtml(sheet, opts, t) + (scored ? tableHtml(sheet, opts, t) : ncHtml(t))
        : miniHtml(sheet, opts, t);
    const cards = scored
      ? `<div class="cards${plan.sideBySide ? ' side' : ''}">${days.map((d) => dayHtml(sheet, d, opts, t)).join('')}</div>`
      : '<div class="cards"></div>';
    return `<section class="page">${head}${cards}${footer(i + 1)}</section>`;
  });
  return `<div class="rider">${out.join('')}</div>`;
}

function classHtml(sheet: RiderSheet, t: Translate): string {
  const { line } = sheet;
  return `${lineMarkHtml(line)}${esc(sheet.cls.name)}${line ? ` · ${esc(lineWords(line, t))}` : ''}`;
}

function headerHtml(sheet: RiderSheet, opts: SheetOptions, t: Translate): string {
  const { entry, cls } = sheet;
  const ev = opts.results.event;
  // The rider's own sheet keeps their club (David, #371); only the event results drop it.
  const sub = [classHtml(sheet, t), entry.club, sheet.machine]
    .filter((x): x is string => Boolean(x))
    .map((x, i) => (i === 0 ? x : esc(x)))
    .join(' · ');
  const where = [ev.venue, opts.dates].filter(Boolean).map(esc).join(' · ');
  const days = cls.days.length;
  const laps = Math.max(...cls.days.map((d) => d.laps), 0);
  const sections = Math.max(...cls.days.map((d) => d.sections), 0);
  const shape =
    days === 1
      ? t('core.sheet.shapeOneDay', '{{laps}} laps · {{sections}} sections', { laps, sections })
      : t('core.sheet.shapeDays', '{{days}} days · {{laps}} laps a day · {{sections}} sections', {
          days,
          laps,
          sections,
        });
  const final = opts.results.status === 'final' && !opts.provisional;
  // The count beside the total: cleans, or in a gate trial the top score's count (ADR 0018).
  const scoring = opts.results.event.scoring;
  const top = Math.max(...scoring.score_values);
  const best =
    scoring.section_rule === 'sum_of_gates'
      ? { value: top, label: t('core.headCount', '{{value}}s', { value: top }) }
      : { value: 0, label: t('core.sheet.cleans', 'Cleans') };
  const status = opts.provisional
    ? `<div class="provisional">${esc(t('core.sheet.provisional', 'PROVISIONAL: may change until results are final'))}</div>`
    : final
      ? `<div class="final">${esc(opts.results.revision > 1 ? t('core.finalRevision', 'FINAL RESULTS · REVISION {{revision}}', { revision: opts.results.revision }) : t('core.final', 'FINAL RESULTS'))}</div>`
      : '';
  const placeBox = sheet.place
    ? `<div class="box"><div class="k">${esc(t('core.sheet.placeIn', 'Place in {{class}}', { class: cls.name }))}</div><div class="v">${esc(sheet.place)}${
        sheet.placed > 0 && /\d/.test(sheet.place)
          ? ` <small>${esc(t('core.sheet.of', 'of {{count}}', { count: sheet.placed }))}</small>`
          : ''
      }</div></div>`
    : '';
  const totals =
    entry.total !== null
      ? `<div class="box"><div class="k">${esc(t('core.headTotal', 'Total'))}</div><div class="v">${esc(entry.total)}</div></div><div class="box"><div class="k">${esc(best.label)}</div><div class="v">${esc(entry.counts?.[String(best.value)] ?? 0)}</div></div>`
      : '';
  return `<div class="top"><div class="who"><div class="num">${esc(entry.number)}</div><div><h1>${esc(entryName(entry))}</h1><div class="sub">${sub}</div></div></div>
<div class="ev">${logosHtml(opts.logos)}<b>${esc(ev.name)}</b><br>${where}<br>${esc(shape)}</div></div>
<div class="sum">${placeBox}${totals}${status}</div>`;
}

/** The club's and the event's logos, side by side above the event's name; nothing without them. */
function logosHtml(logos: SheetOptions['logos']): string {
  const imgs = logoHtml(logos?.club, 'event-logo') + logoHtml(logos?.event, 'event-logo');
  return imgs ? `<div class="logos">${imgs}</div>` : '';
}

function miniHtml(sheet: RiderSheet, opts: SheetOptions, t: Translate): string {
  const { entry } = sheet;
  return `<div class="mini"><span><b>${esc(entry.number)}</b>&nbsp; ${esc(entryName(entry))} · ${classHtml(sheet, t)}</span><span>${esc(opts.results.event.name)}${
    entry.total !== null
      ? ` · ${esc(t('core.sheet.total', 'total {{total}}', { total: entry.total }))}`
      : ''
  }</span></div>`;
}

function ncHtml(t: Translate): string {
  return `<div class="notes"><p>${esc(t('core.sheet.nc', 'Non-competitive: scores are never shown, on the results or here. Counts only.'))}</p></div>`;
}

const dayLapWords = (multiDay: boolean, day: number, lap: number, t: Translate) =>
  multiDay
    ? t('core.sheet.dayLap', 'Day {{day}} lap {{lap}}', { day, lap })
    : t('core.lap', 'Lap {{lap}}', { lap });

function tableHtml(sheet: RiderSheet, opts: SheetOptions, t: Translate): string {
  const { entry, cls, cards } = sheet;
  const values = countedScores(opts.results.event.scoring);
  const n = Math.max(...cls.days.map((d) => d.sections), 0);
  const multiDay = cls.days.length > 1;
  const card = (day: number, lap: number) => cards.find((c) => c.day === day && c.lap === lap);
  const counts = (scores: readonly (number | null)[]) =>
    values.map((v) => `<td>${scores.filter((s) => s === v).length}</td>`).join('');
  const blank = (k: number) => '<td></td>'.repeat(k);
  const rows: string[] = [];
  const all: (number | null)[] = [];
  for (const d of cls.days) {
    const day: Day | undefined = entry.days?.find((x) => x.day === d.day);
    const dayScores: (number | null)[] = [];
    for (let lap = 1; lap <= d.laps; lap++) {
      const got = day?.laps.find((l) => l.lap === lap);
      const c = card(d.day, lap);
      const scores = got?.sections ?? [];
      dayScores.push(...scores);
      const cells = Array.from({ length: n }, (_, i) => {
        const v = scores[i];
        if (v === null || v === undefined) return '<td></td>';
        const changed = c !== undefined && !c.byHand && c.changes.some((x) => x.section === i + 1);
        const cl = [`s${v}`, changed ? 'changed' : '', c?.byHand ? 'hand' : '']
          .filter(Boolean)
          .join(' ');
        return `<td class="${cl}">${v}</td>`;
      }).join('');
      const label = `${esc(dayLapWords(multiDay, d.day, lap, t))}${c?.byHand ? ' <span class="mark">✱</span>' : ''}`;
      rows.push(
        got?.sections
          ? `<tr><td class="l">${label}</td>${cells}<td class="t">${esc(got.total ?? '')}</td>${counts(scores)}</tr>`
          : `<tr><td class="l">${label}</td><td colspan="${n}" class="l">${esc(t('core.sheet.notIn', 'Not in yet'))}</td><td class="t"></td>${blank(values.length)}</tr>`,
      );
    }
    all.push(...dayScores);
    if (multiDay) {
      rows.push(
        `<tr class="day"><td class="l">${esc(t('core.sheet.day', 'Day {{day}}', { day: d.day }))}${day?.dnf ? ` · ${esc(t('core.dnf', 'DNF'))}` : ''}</td>${blank(n)}<td class="t">${esc(day?.total ?? '')}</td>${counts(dayScores)}</tr>`,
      );
    }
  }
  const pens = entry.penalties ?? [];
  const rule = opts.results.event.scoring.section_rule;
  const penTotal = pens.reduce((a, p) => a + penaltyEffect(p.points, rule), 0);
  if (penTotal) {
    rows.push(
      `<tr><td class="l">${esc(t('core.sheet.penalties', 'Penalties'))}</td>${blank(n)}<td class="t">${esc(penTotal)}</td>${blank(values.length)}</tr>`,
    );
  }
  rows.push(
    `<tr class="tot"><td class="l">${esc(t('core.headTotal', 'Total'))}</td>${blank(n)}<td class="t">${esc(entry.total ?? '')}</td>${counts(all)}</tr>`,
  );
  const head = `<tr><th class="l"></th>${Array.from({ length: n }, (_, i) => `<th>${i + 1}</th>`).join('')}<th>${esc(t('core.headTotal', 'Total'))}</th>${values.map((v) => `<th>${esc(t('core.headCount', '{{value}}s', { value: v }))}</th>`).join('')}</tr>`;
  return `<table><thead>${head}</thead><tbody>${rows.join('')}</tbody></table>${notesHtml(sheet, t)}`;
}

/** One line under the table for a section whose score differs from its card's photo. */
function changeWords(x: SheetChange, where: string, t: Translate): string {
  const values = { where, section: x.section, to: x.to };
  switch (x.kind) {
    case 'no_punch':
      return t(
        'core.sheet.noPunch',
        '{{where}}, section {{section}}: no punch on the card, scored {{to}}.',
        values,
      );
    case 'multi_punch':
      return t(
        'core.sheet.multiPunch',
        '{{where}}, section {{section}}: more than one punch on the card, scored {{to}}.',
        values,
      );
    case 'other_lap':
      return t(
        'core.sheet.otherLap',
        "{{where}}, section {{section}}: punched on the other lap's row, scored {{to}}.",
        values,
      );
    case 'changed':
      return t(
        'core.sheet.changed',
        '{{where}}, section {{section}}: changed at the desk from {{from}} to {{to}}.',
        { ...values, from: x.from ?? '–' },
      );
  }
}

function notesHtml(sheet: RiderSheet, t: Translate): string {
  const multiDay = sheet.cls.days.length > 1;
  const lines: string[] = [];
  // A card typed in has no photo to disagree with: the desk fixing its own typing isn't listed.
  for (const c of sheet.cards.filter((x) => !x.byHand)) {
    for (const x of c.changes) {
      lines.push(
        `<span class="mark">▢</span> ${esc(changeWords(x, dayLapWords(multiDay, c.day, c.lap, t), t))}`,
      );
    }
  }
  if (sheet.cards.some((c) => c.byHand)) {
    lines.push(
      `<span class="mark">✱</span> ${esc(t('core.sheet.byHandNote', 'Entered by hand at the desk, so there is no card photo.'))}`,
    );
  }
  for (const p of sheet.entry.penalties ?? []) {
    lines.push(
      esc(
        t('core.sheet.penalty', 'Penalty: {{points}} ({{reason}}){{note}}', {
          points: p.points,
          reason: t(PENALTY_WORDS[p.reason][0], PENALTY_WORDS[p.reason][1]),
          note: p.note ? `: ${p.note}` : '',
        }),
      ),
    );
  }
  return lines.length ? `<div class="notes">${lines.map((l) => `<p>${l}</p>`).join('')}</div>` : '';
}

function dayHtml(sheet: RiderSheet, day: number, opts: SheetOptions, t: Translate): string {
  const d = sheet.cls.days.find((x) => x.day === day);
  if (!d) return '';
  const multiDay = sheet.cls.days.length > 1;
  const got = sheet.entry.days?.find((x) => x.day === day);
  const size = opts.cardSize ?? VIC_16;
  // As tall as the space allows (less the caption), as wide as a share of the row allows, and
  // never bigger than life.
  const share = `(100cqw - ${(d.laps - 1) * 3}mm) / ${d.laps}`;
  const height = `height: min(100cqh - 5mm, ${share} * ${(size.height_mm / size.width_mm).toFixed(4)}, ${size.height_mm}mm)`;
  const figs = Array.from({ length: d.laps }, (_, i) => {
    const lap = i + 1;
    const c = sheet.cards.find((x) => x.day === day && x.lap === lap);
    const total = got?.laps.find((l) => l.lap === lap)?.total;
    const caption = `${esc(t('core.lap', 'Lap {{lap}}', { lap }))}${total !== null && total !== undefined ? ` · ${esc(total)}` : ''}${c?.byHand ? ' ✱' : ''}`;
    const alt = esc(
      t('core.sheet.photoOf', 'Card photo, {{where}}', {
        where: dayLapWords(multiDay, day, lap, t),
      }),
    );
    const [first, second] = !c
      ? [t('core.sheet.notIn', 'Not in yet'), '']
      : c.byHand
        ? [t('core.sheet.byHand', 'Entered by hand'), t('core.sheet.noPhoto', 'No card photo')]
        : [t('core.sheet.noPhoto', 'No card photo'), ''];
    const src = c?.photo ?? noPhoto(first, second, size.width_mm / size.height_mm);
    return `<figure><img src="${esc(src)}" alt="${alt}" style="${height}"><figcaption>${caption}</figcaption></figure>`;
  }).join('');
  const title = multiDay
    ? `${esc(t('core.sheet.dayCards', 'Day {{day}} cards', { day }))}${got ? ` <span>· ${esc(t('core.sheet.points', got.total === 1 ? '{{count}} point' : '{{count}} points', { count: got.total }))}</span>` : ''}`
    : `${esc(t('core.sheet.cards', 'Cards'))} <span>· ${esc(t('core.sheet.fromDesk', 'photos taken at the scan desk'))}</span>`;
  return `<div class="daycards"><h2>${title}</h2><div class="strip">${figs}</div></div>`;
}

/** The usual card, when the sheet isn't told the event's. */
const VIC_16 = { width_mm: 43, height_mm: 147 };

/** A card-shaped gap with a dashed edge and a few words, where a photo would be. */
function noPhoto(line1: string, line2: string, aspect: number): string {
  const h = 300;
  const w = Math.round(h * aspect);
  const text = (s: string, y: number) =>
    s
      ? `<text x="${w / 2}" y="${y}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#444">${esc(s)}</text>`
      : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="#fafafa" stroke="#888" stroke-width="1.5" stroke-dasharray="5 4"/>${text(line1, h / 2 - 4)}${text(line2, h / 2 + 9)}</svg>`;
  return `data:image/svg+xml;base64,${toBase64(svg)}`;
}

/** Base64 of a UTF-8 string, without Node's Buffer (core runs anywhere). */
function toBase64(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
