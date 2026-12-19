/**
 * Checking the reader against real cards whose true scores are known: each card photo read once
 * at its card type's shipped thresholds, and every row counted as read right, sent to a person or
 * read wrong. The pure part: the photos and true scores stay in a private folder outside the
 * repository (real-cards-run.ts reads them), and only counts per card type are kept here.
 */
import type { RowReading } from './reader.js';

/** One card photo's true scores. */
export interface TruthCard {
  /** The photo's file name. */
  readonly file: string;
  /** The card type's id. */
  readonly cardType: string;
  /** Each section's score, section 1 first; null: not one clear score, so a person must decide. */
  readonly scores: readonly (number | null)[];
}

/** In a score file: not punched, and more than one punch or a hole between two scores. */
const FOR_A_PERSON = ['X', 'M'];

/** The fields of one CSV line; a field in double quotes may hold commas. */
function fields(line: string): string[] {
  return [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)]
    .map((m) => m[1] ?? '')
    .map((f) => (f.startsWith('"') ? f.slice(1, -1).replaceAll('""', '"') : f).trim());
}

/**
 * The cards in a score file (the columns of docs/regions/examples/card-truth-example.csv). Throws
 * on anything it doesn't understand, naming the line: a score misread here would hide a fault.
 */
export function parseTruth(csv: string): TruthCard[] {
  const lines = csv.replace(/^\uFEFF/, '').split(/\r?\n/);
  const columns = fields(lines[0] ?? '');
  for (const need of ['file', 'card_profile', 'rows_used', 's1']) {
    if (!columns.includes(need)) throw new Error(`no ${need} column`);
  }
  return lines.slice(1).flatMap((line, i) => {
    if (line.trim() === '') return [];
    const values = fields(line);
    const get = (column: string) => values[columns.indexOf(column)] ?? '';
    const bad = (what: string) => new Error(`line ${i + 2}: ${what}`);
    const used = Number(get('rows_used'));
    if (!Number.isInteger(used) || used < 1) throw bad('rows_used is not a number of sections');
    if (!get('file') || !get('card_profile')) throw bad('no photo or card type');
    const scores = Array.from({ length: used }, (_, k) => {
      const score = columns.includes(`s${k + 1}`) ? get(`s${k + 1}`) : '';
      if (FOR_A_PERSON.includes(score)) return null;
      if (!/^\d+$/.test(score)) throw bad(`s${k + 1} is not a score, X or M`);
      return Number(score);
    });
    return [{ file: get('file'), cardType: get('card_profile'), scores }];
  });
}

/** How a card type's real cards read. */
export interface RealCardTally {
  readonly cards: number;
  /** Cards the reader didn't find or wasn't sure of: every row goes to a person. */
  readonly unread: number;
  readonly rows: number;
  /** Rows with one clear score, which the reader could have read. */
  readonly readable: number;
  readonly right: number;
  readonly toReview: number;
  readonly wrong: number;
}

export const NO_CARDS: RealCardTally = {
  cards: 0,
  unread: 0,
  rows: 0,
  readable: 0,
  right: 0,
  toReview: 0,
  wrong: 0,
};

export function addTallies(a: RealCardTally, b: RealCardTally): RealCardTally {
  return {
    cards: a.cards + b.cards,
    unread: a.unread + b.unread,
    rows: a.rows + b.rows,
    readable: a.readable + b.readable,
    right: a.right + b.right,
    toReview: a.toReview + b.toReview,
    wrong: a.wrong + b.wrong,
  };
}

/** A card's count, and the sections it read wrong (from 1). */
export interface CheckedCard {
  readonly tally: RealCardTally;
  readonly wrongSections: readonly number[];
}

/**
 * Count one card's rows. As at the scan desk, only a score with no flag is taken without a person
 * (a probable score is not), and a card read with another number of rows than its type's, or not
 * read (`rows` null), goes to a person. A score taken where a person had to decide is wrong.
 */
export function checkCard(
  rows: readonly Pick<RowReading, 'value' | 'flag'>[] | null,
  truth: readonly (number | null)[],
  typeRows: number,
): CheckedCard {
  const read = rows?.length === typeRows ? rows : null;
  const taken = truth.map((_, i) => {
    const row = read?.[i];
    return row && !row.flag ? row.value : null;
  });
  const wrongSections = truth.flatMap((score, i) =>
    taken[i] !== null && taken[i] !== score ? [i + 1] : [],
  );
  const toReview = taken.filter((score) => score === null).length;
  return {
    wrongSections,
    tally: {
      cards: 1,
      unread: read ? 0 : 1,
      rows: truth.length,
      readable: truth.filter((score) => score !== null).length,
      right: truth.length - toReview - wrongSections.length,
      toReview,
      wrong: wrongSections.length,
    },
  };
}

/** One card type's line in the baseline file: counts and a rate only. */
export interface BaselineEntry {
  readonly cards: number;
  readonly rows: number;
  readonly read_right: number;
  readonly to_review: number;
  readonly wrong: number;
  /** Rows read right, as a share of the rows with one clear score. */
  readonly read_rate: number;
}

export type Baseline = Readonly<Record<string, BaselineEntry>>;

/** The share of readable rows read right, to four places. */
export function readRate(t: RealCardTally): number {
  return t.readable ? Math.round((t.right / t.readable) * 1e4) / 1e4 : 0;
}

/** The baseline these results would set. */
export function baselineOf(results: ReadonlyMap<string, RealCardTally>): Baseline {
  return Object.fromEntries(
    [...results]
      .sort(([a], [b]) => a.localeCompare(b, 'en'))
      .map(([type, t]) => [
        type,
        {
          cards: t.cards,
          rows: t.rows,
          read_right: t.right,
          to_review: t.toReview,
          wrong: t.wrong,
          read_rate: readRate(t),
        },
      ]),
  );
}

/**
 * Why these results fail, if they do: any row read wrong, a card type reading a smaller share of
 * its rows than the baseline, or fewer cards than the baseline was set on (a folder not fully
 * synced would pass by leaving out the hard ones).
 */
export function problemsWith(
  results: ReadonlyMap<string, RealCardTally>,
  baseline: Baseline,
): string[] {
  const percent = (rate: number) => `${(rate * 100).toFixed(2)}%`;
  const wrong = [...results].flatMap(([type, t]) =>
    t.wrong > 0 ? [`${type}: ${t.wrong} rows read WRONG`] : [],
  );
  const behind = Object.entries(baseline).flatMap(([type, was]) => {
    const now = results.get(type) ?? NO_CARDS;
    if (now.cards < was.cards)
      return [`${type}: ${now.cards} cards, the baseline has ${was.cards}`];
    return readRate(now) < was.read_rate
      ? [`${type}: ${percent(readRate(now))} read right, the baseline is ${percent(was.read_rate)}`]
      : [];
  });
  return [...wrong, ...behind];
}

/** The results as a table, for the terminal: counts only. */
export function realCardReport(
  results: ReadonlyMap<string, RealCardTally>,
  baseline: Baseline,
): string {
  const head = ['Card type', 'Cards', 'Unread', 'Rows', 'Right', 'Review', 'WRONG', 'Read', 'Was'];
  const rate = (r: number | undefined) => (r === undefined ? 'new' : `${(r * 100).toFixed(2)}%`);
  const lines = [...results]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([type, t]) => [
      type,
      ...[t.cards, t.unread, t.rows, t.right, t.toReview, t.wrong].map(String),
      rate(readRate(t)),
      rate(baseline[type]?.read_rate),
    ]);
  const widths = head.map((h, i) => Math.max(h.length, ...lines.map((l) => (l[i] ?? '').length)));
  return [head, ...lines]
    .map((l) =>
      l.map((c, i) => (i ? c.padStart(widths[i] ?? 0) : c.padEnd(widths[i] ?? 0))).join('  '),
    )
    .join('\n');
}
