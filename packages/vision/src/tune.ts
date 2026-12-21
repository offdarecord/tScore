/**
 * Tuning a card profile's thresholds from real cards (#286): each card photo re-read once, its
 * rows' measured change kept, then every pair of `mark` and `confidence_gap` tried on them
 * against the scores as finally kept in the event (scanned, decided in Review, or typed). The
 * values chosen read no row wrong, read as many rows as any that read none wrong, and sit the
 * furthest from a pair that would read one wrong. Only counts and the chosen numbers leave the
 * maintainer's laptop: the photos and scores have riders' names.
 */
import { decideCard, type ReaderProfile } from './reader.js';
import { adaptiveLimits, type AdaptiveSettings } from './thresholds.js';

/** One real card: its rows' measured change (as the reader measured it) and the true scores. */
export interface TuneCard {
  /** Each section's value cells' change from the blank card (0–1), section 1 first. */
  readonly darkness: readonly (readonly number[])[];
  /**
   * The true scores, section 1 first; only sections the rider rode. Null (from a truth file,
   * #515): no one clear score, so the row must go to a person; reading any score there is wrong.
   */
  readonly truth: readonly (number | null)[];
  /**
   * For each score, whether a person decided it (in Review, by amending, or typed) rather than
   * keeping the scanner's own reading. Those are the rows that test the reader: a re-read
   * agreeing with the scanner's earlier reading of the same photo shows little.
   */
  readonly byPerson?: readonly boolean[];
}

type Decider = Pick<ReaderProfile, 'values' | 'inverseCorrections'>;

/** How a pair of thresholds reads the cards. */
export interface TuneCheck {
  readonly mark: number;
  readonly gap: number;
  readonly rows: number;
  /** Rows read with the right score. */
  readonly right: number;
  /** Rows left to a person. */
  readonly toPerson: number;
  /** Rows read with a wrong score: never allowed in what is chosen. */
  readonly wrong: number;
  /** The least margin a row read right had (1 when none was read). */
  readonly leastMargin: number;
  /** Of the rows, those a person decided; and of them, read right and read wrong. */
  readonly personRows: number;
  readonly personRight: number;
  readonly personWrong: number;
}

/** Read the cards with these thresholds, the profile's adaptive settings as the desk uses them. */
export function checkTune(
  cards: readonly TuneCard[],
  reader: Decider,
  mark: number,
  gap: number,
  adaptive: AdaptiveSettings = {},
): TuneCheck {
  const profile = {
    ...reader,
    markThreshold: mark,
    minMargin: gap,
    adaptive: adaptiveLimits(mark, adaptive),
  };
  let rows = 0;
  let right = 0;
  let toPerson = 0;
  let wrong = 0;
  let leastMargin = 1;
  let personRows = 0;
  let personRight = 0;
  let personWrong = 0;
  for (const card of cards) {
    const readings = decideCard(card.darkness.slice(0, card.truth.length), profile);
    readings.forEach((r, k) => {
      const truth = card.truth[k];
      if (truth === undefined) return;
      const person = card.byPerson?.[k] === true;
      rows++;
      if (person) personRows++;
      if (r.value === null) toPerson++;
      else if (truth !== null && r.value === truth) {
        right++;
        if (person) personRight++;
        leastMargin = Math.min(leastMargin, r.margin);
      } else {
        wrong++;
        if (person) personWrong++;
      }
    });
  }
  return {
    mark,
    gap,
    rows,
    right,
    toPerson,
    wrong,
    leastMargin,
    personRows,
    personRight,
    personWrong,
  };
}

/** The thresholds tried: `mark` 0.20–0.85 and `confidence_gap` 0.05–0.40, in hundredths. */
export const MARKS: readonly number[] = range(20, 85);
export const GAPS: readonly number[] = range(5, 40);

function range(from: number, to: number): number[] {
  const out: number[] = [];
  for (let i = from; i <= to; i++) out.push(i / 100);
  return out;
}

/**
 * Rows read may be this share of all rows fewer than the most read with none wrong, and still
 * count as reading as well: a little read rate is worth giving up for a wider margin.
 */
export const AS_GOOD = 0.005;

/**
 * The thresholds as shipped are kept when they read none wrong, read as well as the best, and
 * `mark` can move at least this far either way before a row reads wrong.
 */
export const KEEP_MARGIN = 0.1;

const near = (a: number, b: number) => Math.abs(a - b) < 0.005;

/** What tuning found for one card profile. */
export interface TuneResult {
  readonly cards: number;
  readonly rows: number;
  /** The profile's thresholds as shipped, read the same way. */
  readonly current: TuneCheck;
  /** Whether the thresholds as shipped were kept (see {@link KEEP_MARGIN}). */
  readonly kept: boolean;
  /** The pair chosen; null when every pair read a row wrong. */
  readonly chosen: TuneCheck | null;
  /**
   * How far `mark` can move either way, at the chosen gap, before a row reads wrong (the
   * nearer side), and the run of marks with none wrong.
   */
  readonly markMargin: number;
  readonly safeMarks: { readonly from: number; readonly to: number } | null;
  /** How far `confidence_gap` can come down from the chosen before a row reads wrong. */
  readonly gapMargin: number;
  /** The most rows any pair read with none wrong. */
  readonly bestRight: number;
}

/**
 * Try every pair of thresholds on the cards and choose (#286): none read wrong; then as many
 * rows read as the best (within {@link AS_GOOD}); then the widest margin on `mark` (the
 * nearer of a wrong reading on either side, at that gap), then on `confidence_gap` (how far
 * it can come down), then the most rows read.
 */
export function tuneProfile(
  cards: readonly TuneCard[],
  reader: Decider,
  current: { readonly mark: number; readonly confidence_gap: number },
  adaptive: AdaptiveSettings = {},
): TuneResult {
  const grid = GAPS.map((gap) =>
    MARKS.map((mark) => checkTune(cards, reader, mark, gap, adaptive)),
  );
  const all = grid.flat();
  const rows = all[0]?.rows ?? 0;
  const now = checkTune(cards, reader, current.mark, current.confidence_gap, adaptive);
  const clean = all.filter((c) => c.wrong === 0);
  const bestRight = Math.max(0, ...clean.map((c) => c.right));
  const enough = bestRight - Math.floor(AS_GOOD * rows);
  const markMarginOf = (c: TuneCheck) => {
    const line = grid[GAPS.indexOf(c.gap)] ?? [];
    const i = MARKS.indexOf(c.mark);
    let lo = i;
    while (lo > 0 && line[lo - 1]?.wrong === 0) lo--;
    let hi = i;
    while (hi < line.length - 1 && line[hi + 1]?.wrong === 0) hi++;
    // A run reaching the end of the marks tried is only as wide as was tried.
    return {
      margin: round(Math.min(c.mark - (MARKS[lo] ?? c.mark), (MARKS[hi] ?? c.mark) - c.mark)),
      from: MARKS[lo] ?? c.mark,
      to: MARKS[hi] ?? c.mark,
    };
  };
  const gapMarginOf = (c: TuneCheck) => {
    const m = MARKS.indexOf(c.mark);
    let g = GAPS.indexOf(c.gap);
    while (g > 0 && grid[g - 1]?.[m]?.wrong === 0) g--;
    return round(c.gap - (GAPS[g] ?? c.gap));
  };
  const candidates = clean
    .filter((c) => c.right >= enough)
    .map((c) => ({ c, mark: markMarginOf(c), gap: gapMarginOf(c) }));
  candidates.sort(
    (a, b) => b.mark.margin - a.mark.margin || b.gap - a.gap || b.c.right - a.c.right,
  );
  // The thresholds as shipped stay when they do as well with room to spare: when every pair
  // reads alike, the widest margin is only the middle of the range tried, not what cards say.
  const shipped = candidates.find(
    (k) => near(k.c.mark, current.mark) && near(k.c.gap, current.confidence_gap),
  );
  const keep = shipped !== undefined && shipped.mark.margin >= KEEP_MARGIN;
  const pick = keep ? shipped : candidates[0];
  return {
    cards: cards.length,
    rows,
    current: now,
    kept: keep,
    chosen: pick?.c ?? null,
    markMargin: pick?.mark.margin ?? 0,
    safeMarks: pick ? { from: pick.mark.from, to: pick.mark.to } : null,
    gapMargin: pick?.gap ?? 0,
    bestRight,
  };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

const share = (n: number, of: number) => (of ? `${((100 * n) / of).toFixed(1)}%` : '–');

/** The tuning report, in markdown: counts and thresholds only, never a name or a photo. */
export function tuneReport(
  results: readonly { readonly profile: string; readonly result: TuneResult }[],
  meta: {
    readonly date: string;
    readonly events: number;
    readonly photos: number;
    readonly skipped: Readonly<Record<string, number>>;
  },
): string {
  const lines = [
    `# Card profile tuning from real cards (${meta.date})`,
    '',
    meta.events > 0
      ? `${meta.photos} card photos from ${meta.events} events, re-read and compared with the scores as finally kept.`
      : `${meta.photos} card photos, read and compared with the eye-checked scores in a truth file.`,
    '',
  ];
  for (const { profile, result: r } of results) {
    const row = (label: string, c: TuneCheck) =>
      `| ${label} | ${c.mark.toFixed(2)} | ${c.gap.toFixed(2)} | ${share(c.right, c.rows)} | ${share(c.toPerson, c.rows)} | ${c.wrong} | ${c.leastMargin.toFixed(2)} | ${c.personRight} / ${c.personWrong} |`;
    lines.push(
      `## ${profile}`,
      '',
      `${r.cards} cards, ${r.rows} rows; ${r.current.personRows} of the rows were decided by a person, the rest are the scanner's own reading as kept.`,
      '',
      '| Thresholds | mark | confidence_gap | Read right | To a person | Read wrong | Least margin read | Person-decided rows read right / wrong |',
      '| --- | --- | --- | --- | --- | --- | --- | --- |',
      row('As shipped', r.current),
      ...(r.chosen && !r.kept ? [row('Chosen', r.chosen)] : []),
      '',
      r.chosen
        ? `${r.kept ? 'Kept as shipped' : 'Chosen'}: no row read wrong, and ${share(r.chosen.right, r.rows)} read (the most any pair read with none wrong: ${share(r.bestRight, r.rows)}). ` +
            `\`mark\` can move ${r.markMargin.toFixed(2)} either way before a row reads wrong (none wrong from ${r.safeMarks?.from.toFixed(2)} to ${r.safeMarks?.to.toFixed(2)} at this gap); ` +
            `\`confidence_gap\` can come down ${r.gapMargin.toFixed(2)}.`
        : 'Every pair of thresholds tried read at least one row wrong: nothing chosen.',
      '',
    );
  }
  const skipped = Object.entries(meta.skipped).filter(([, n]) => n > 0);
  if (skipped.length) {
    lines.push('## Not used', '', ...skipped.map(([why, n]) => `- ${why}: ${n}`), '');
  }
  return lines.join('\n');
}
