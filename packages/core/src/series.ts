/**
 * Series points: a tally across the rounds of a series, worked out from each round's final
 * results (`tscore.results/1`), so it's pure and can be golden-tested like round results.
 *
 * Rules seen in past published tallies (issue #14), all settable per series:
 * - round points by place in the class, e.g. 25, 22, 20, 18, 16, 15, 14 … 1;
 * - riders who rode but weren't placed (DNF, No award) get 0 for that round; a round they
 *   didn't ride is blank. Non-competitive riders take no series points and aren't listed;
 * - series total: every round, or the best N rounds;
 * - an equal total shares the place (1, 2, 2, 4), or is split by most round wins, then the
 *   better result in the latest round.
 *
 * One tally per class, matched by class name across rounds. Riders are matched by licence
 * number where the entry has one (#125), otherwise by name (not number, which can change between
 * events); a rider who changes class has a separate line in each class. Licence numbers are used
 * only for matching: they never reach the tally, its checks, the PDF or the CSV.
 *
 * The series keeper can count one class name as another (#383), e.g. "Masters 35+" as "Masters",
 * without editing the rounds. Nothing merges by itself: different names can mean different rules.
 * A merge is refused when one round ran both classes, as each has its own winner.
 *
 * Riders without a licence match by name only, so "Sam Stone" and "Samuel Stone" make two lines.
 * The tally suggests such pairs ("Same rider?", #126) and the keeper answers Same rider or
 * Different riders; the answer is saved with the series and beats licence and name matching.
 * Nothing is joined without an answer: a wrong join would quietly give one rider another's points.
 */
import type { Results } from './generated/results.js';
import { BOM, csvField, esc, headHtml } from './results/output.js';
import { CREDIT_CSS, creditHtml } from './credit.js';
import { english, type Translate } from './words.js';
import { compareClassNames } from './import/catalogue.js';

type Entry = Results['classes'][number]['entries'][number];

/** The scale most published tallies use: 25, 22, 20, 18, 16, then 15 down to 1. */
export const DEFAULT_SERIES_POINTS: readonly number[] = [
  25, 22, 20, 18, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1,
];

export interface SeriesRules {
  /** Points for 1st, 2nd, 3rd … Places past the end score 0. */
  readonly points: readonly number[];
  /** Count only the best N rounds; undefined counts every round. */
  readonly bestOf?: number;
  /** `share`: equal totals share a place. `split`: most round wins, then the latest round. */
  readonly ties: 'share' | 'split';
}

export interface SeriesRound {
  /** Round number, from 1, in date order. */
  readonly round: number;
  readonly results: Results;
  /**
   * Licence numbers by rider number, one per rider on the entry (null where it has none), from
   * the round's entry list. Only for matching riders across rounds; never shown or saved.
   */
  readonly licences?: ReadonlyMap<number, readonly (string | null)[]>;
}

export interface SeriesRow {
  /** Display name (as in the latest round ridden). */
  readonly name: string;
  /** Number in the latest round ridden. */
  readonly number: number;
  readonly club?: string;
  /** Points per round, in round order; null = didn't ride that round. */
  readonly rounds: readonly (number | null)[];
  /** Every round added up. */
  readonly total: number;
  /** The best N rounds (equal to `total` when every round counts). */
  readonly counted: number;
  readonly place: number;
  /** True when the place is shared with another rider. */
  readonly shared: boolean;
}

export interface SeriesClass {
  readonly name: string;
  readonly rows: readonly SeriesRow[];
}

/**
 * Something for the series keeper to check in the entry lists (#125), never guessed at:
 * - `licence_names`: one licence number under different names (matched as one rider);
 * - `name_licences`: one name under different licence numbers (kept as separate lines).
 * Names only: never the licence numbers.
 */
export interface SeriesCheck {
  readonly kind: 'licence_names' | 'name_licences';
  readonly class: string;
  /** The names as entered, in round order; for `name_licences`, the one name. */
  readonly names: readonly string[];
}

export interface SeriesTally {
  readonly rounds: number;
  readonly classes: readonly SeriesClass[];
  /** Riders the keeper should check: matching never guesses past these. */
  readonly checks: readonly SeriesCheck[];
  /** Pairs that may be one rider entered two ways (#126), for the keeper to answer. */
  readonly suggestions: readonly SeriesSuggestion[];
  /** The keeper's answers that apply to these rounds, with the names as shown, for undoing. */
  readonly answers: readonly SeriesAnswered[];
  /**
   * Merges in the class map that weren't applied, because a round ran both classes (e.g. a round
   * re-sent since the merge was made). Those classes stay apart until the keeper changes the map.
   */
  readonly refusedMerges: readonly SeriesMergeClash[];
}

/**
 * The keeper's answer about two lines in one class (#126), saved in the series file. Riders are
 * named by their match key (`riderKey`), never by licence number.
 */
export interface SeriesRiderAnswer {
  /** The class they're tallied in (after "counts as"). */
  readonly class: string;
  /** The two riders' name keys, in alphabetical order. */
  readonly riders: readonly [string, string];
  /** Same rider (one line), or different riders (kept apart even with one licence). */
  readonly same: boolean;
}

/** One side of a suggested pair: the line as it shows, and the rounds it rode. */
export interface SeriesSuggestedRider {
  readonly key: string;
  readonly name: string;
  readonly number: number;
  /** Round numbers, ascending. */
  readonly rounds: readonly number[];
}

/**
 * Two lines in one class that may be one rider (#126):
 * - `short_name`: the same surname, and one first name starts the other or is a usual short form
 *   (Sam / Samuel, Bill / William);
 * - `middle_name`: the same first name and surname, one with a middle name or initial;
 * - `one_letter`: the names are one letter apart (Jon / John, Stone / Stones).
 */
export interface SeriesSuggestion {
  readonly class: string;
  readonly riders: readonly [SeriesSuggestedRider, SeriesSuggestedRider];
  readonly why: 'short_name' | 'middle_name' | 'one_letter';
}

/** An answer that applies to the rounds counted, with each rider's name as it shows. */
export interface SeriesAnswered {
  readonly class: string;
  readonly riders: readonly [{ key: string; name: string }, { key: string; name: string }];
  readonly same: boolean;
}

/** "Counts as": a round's class name → the class it's tallied in (#383). Saved with the series. */
export type SeriesClassMap = Readonly<Record<string, string>>;

/** Why a merge can't be made: this round ran both classes, so each has its own places. */
export interface SeriesMergeClash {
  readonly from: string;
  readonly to: string;
  readonly round: number;
  /** The two class names that round ran which would become one. */
  readonly classes: readonly [string, string];
}

/** A class name in the counted rounds, and the rounds it appears in (round numbers, ascending). */
export interface SeriesClassName {
  readonly name: string;
  readonly rounds: readonly number[];
}

/** A round's classes that had riders: a class set up but not run doesn't count. */
const ranClasses = (round: SeriesRound) =>
  round.results.classes.filter((cls) => cls.entries.length > 0);

/**
 * Every class name the rounds ran (with riders), in results order (#377's catalogue), so a
 * kind of a class sits next to it and odd names stand out. Nothing is merged by name here.
 */
export function seriesClassNames(rounds: readonly SeriesRound[]): SeriesClassName[] {
  const found = new Map<string, number[]>();
  for (const round of [...rounds].sort((a, b) => a.round - b.round)) {
    for (const cls of ranClasses(round)) {
      const list = found.get(cls.name) ?? [];
      if (!list.includes(round.round)) list.push(round.round);
      found.set(cls.name, list);
    }
  }
  return [...found]
    .map(([name, list]) => ({ name, rounds: list }))
    .sort((a, b) => compareClassNames(a.name, b.name));
}

/** The class a name is tallied in, following the map (A → B → C); a loop stops where it began. */
function resolveClass(map: SeriesClassMap, name: string): string {
  const seen = new Set<string>();
  let at = name;
  while (Object.hasOwn(map, at) && !seen.has(at)) {
    seen.add(at);
    const next = map[at];
    if (next === undefined || next === name) break;
    at = next;
  }
  return at;
}

/** The first round where two of its classes would be tallied as one under `map`, or null. */
function firstClash(
  rounds: readonly SeriesRound[],
  map: SeriesClassMap,
  from: string,
  to: string,
): SeriesMergeClash | null {
  for (const round of [...rounds].sort((a, b) => a.round - b.round)) {
    const byTarget = new Map<string, string>();
    for (const cls of ranClasses(round)) {
      const target = resolveClass(map, cls.name);
      const other = byTarget.get(target);
      if (other !== undefined && other !== cls.name) {
        return { from, to, round: round.round, classes: [other, cls.name] };
      }
      byTarget.set(target, cls.name);
    }
  }
  return null;
}

/**
 * Can `from` be counted as `to`, given the merges already made? Null if so, or the round that ran
 * both. Counting a class as itself, or as a class that counts as it (a loop), is never a merge.
 */
export function checkClassMerge(
  rounds: readonly SeriesRound[],
  map: SeriesClassMap,
  from: string,
  to: string,
): SeriesMergeClash | null {
  return firstClash(rounds, { ...map, [from]: to }, from, to);
}

/** Whether `to` ends up back at `from` (a loop), which is never a merge. */
export function isClassLoop(map: SeriesClassMap, from: string, to: string): boolean {
  return to === from || resolveClass(map, to) === from;
}

/** The merges that can be made, in the map's order; the rest are refused with the round why. */
export function applicableMerges(
  rounds: readonly SeriesRound[],
  map: SeriesClassMap,
): { map: SeriesClassMap; refused: SeriesMergeClash[] } {
  const applied: Record<string, string> = {};
  const refused: SeriesMergeClash[] = [];
  for (const [from, to] of Object.entries(map)) {
    if (isClassLoop(applied, from, to)) continue;
    const clash = checkClassMerge(rounds, applied, from, to);
    if (clash) refused.push(clash);
    else applied[from] = to;
  }
  return { map: applied, refused };
}

/** Points for one entry in one round, or null if it isn't in the series. */
export function roundPoints(e: Entry, rules: SeriesRules): number | null {
  if (e.competition_status === 'non_competitive' || e.status === 'dns') return null;
  if (e.competition_status !== 'competitive' || e.status !== 'finished' || e.position === null) {
    return 0;
  }
  return rules.points[e.position - 1] ?? 0;
}

/** How riders are matched across rounds: names, ignoring case, spacing and accents. */
export function riderKey(e: Entry): string {
  return e.riders
    .map((r) =>
      r.name
        .normalize('NFD')
        .replace(/\p{Diacritic}/gu, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, ' ')
        .trim(),
    )
    .join(' & ');
}

/** A licence number as compared: no spaces, upper case; null if it has no digit ("N/A"). */
function licenceKey(raw: string | null | undefined): string | null {
  const s = raw?.replace(/\s+/g, '').toUpperCase();
  return s && /\d/.test(s) ? s : null;
}

/** The entry's licences, joined: only when every rider on it has one (both of a sidecar pair). */
function entryLicence(
  e: Entry,
  licences: ReadonlyMap<number, readonly (string | null)[]> | undefined,
): string | null {
  const found = licences?.get(e.number);
  if (!found || found.length !== e.riders.length) return null;
  const keys = found.map(licenceKey);
  return keys.every((k) => k !== null) ? keys.join(' & ') : null;
}

const bestSum = (points: readonly (number | null)[], n: number | undefined) => {
  const ridden = points.filter((p): p is number => p !== null).sort((a, b) => b - a);
  return (n === undefined ? ridden : ridden.slice(0, n)).reduce((s, p) => s + p, 0);
};

/** For anything shared: classes whose surnames become an initial (any round's junior classes). */
export interface SeriesPrivacy {
  readonly juniorSurnameInitialClasses?: readonly string[];
}

function displayName(e: Entry, initial: boolean): string {
  return e.riders
    .map((r) =>
      initial && r.given_name !== undefined && r.family_name
        ? `${r.given_name} ${r.family_name.trim().charAt(0).toUpperCase()}.`.trim()
        : r.name,
    )
    .join(' & ');
}

/** One scoring entry in one round, as matched. */
interface Item {
  readonly index: number;
  readonly entry: Entry;
  readonly pts: number;
  /** Every rider's licence, joined, or null when any rider on the entry has none. */
  readonly licence: string | null;
  /** The name key (`riderKey`). */
  readonly key: string;
  /** The name as shown. */
  readonly shown: string;
}

/**
 * One class's entries grouped into riders (#125), each group in round order:
 * 1. entries with licence numbers are one rider per licence (both riders' for a sidecar),
 *    whatever the names;
 * 2. an entry without one joins the licensed rider of the same name, when exactly one has it.
 *    When two licences share the name it isn't guessed, and it matches by name alone;
 * 3. otherwise entries match by name, as before licence numbers were used.
 * A licence under two names, or a name under two licences, goes to `check`.
 */
function matchRiders(
  items: readonly Item[],
  check: (c: Omit<SeriesCheck, 'class'>) => void,
): Item[][] {
  const groups: Item[][] = [];
  const add = (index: Map<string, Item[]>, key: string, item: Item) => {
    let group = index.get(key);
    if (!group) {
      index.set(key, (group = []));
      groups.push(group);
    }
    group.push(item);
  };
  const byLicence = new Map<string, Item[]>();
  for (const item of items) if (item.licence !== null) add(byLicence, item.licence, item);

  // Licensed riders by name key: who an entry without a licence could be.
  const licensedNames = new Map<string, Item[][]>();
  for (const group of byLicence.values()) {
    const keys = [...new Set(group.map((i) => i.key))];
    const names = [...new Set(group.map((i) => i.shown))];
    if (keys.length > 1 && names.length > 1) check({ kind: 'licence_names', names });
    for (const key of keys) licensedNames.set(key, [...(licensedNames.get(key) ?? []), group]);
  }
  for (const [key, found] of licensedNames) {
    if (found.length < 2) continue;
    const shown = found[0]?.find((i) => i.key === key)?.shown ?? key;
    check({ kind: 'name_licences', names: [shown] });
  }

  const byName = new Map<string, Item[]>();
  for (const item of items) {
    if (item.licence !== null) continue;
    const found = licensedNames.get(item.key);
    if (found?.length === 1 && found[0]) found[0].push(item);
    else add(byName, item.key, item);
  }
  return groups.map((g) => g.sort((a, b) => a.index - b.index));
}

/** The two keys of a pair, in the order answers are saved. */
export const pairKey = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

const samePair = (answer: SeriesRiderAnswer, a: string, b: string) => {
  const [x, y] = pairKey(a, b);
  return answer.riders[0] === x && answer.riders[1] === y;
};

/**
 * The keeper's answers over the matched lines (#126). "Different riders" first: a line holding
 * both names (one licence under two names) is split by name. Then "Same rider": the line with one
 * name joins the line with the other, when each name is on exactly one line and no "Different
 * riders" answer is between them. Each line stays in round order.
 */
function applyAnswers(groups: Item[][], answers: readonly SeriesRiderAnswer[]): Item[][] {
  let out = groups.map((g) => [...g]);
  const differ = answers.filter((a) => !a.same);
  for (const answer of differ) {
    const [a, b] = answer.riders;
    out = out.flatMap((g) => {
      if (!g.some((i) => i.key === a) || !g.some((i) => i.key === b)) return [g];
      return [g.filter((i) => i.key !== b), g.filter((i) => i.key === b)];
    });
  }
  const apart = (x: Item[], y: Item[]) =>
    differ.some((d) => x.some((i) => y.some((j) => samePair(d, i.key, j.key) && i.key !== j.key)));
  for (const answer of answers.filter((a) => a.same)) {
    const [a, b] = answer.riders;
    const withA = out.filter((g) => g.some((i) => i.key === a));
    const withB = out.filter((g) => g.some((i) => i.key === b));
    const [x] = withA;
    const [y] = withB;
    if (withA.length !== 1 || withB.length !== 1 || !x || !y || x === y || apart(x, y)) continue;
    out = out.filter((g) => g !== y);
    x.push(...y);
    x.sort((p, q) => p.index - q.index);
  }
  return out;
}

/** The answers whose two names are both in this class's rounds, with the latest names shown. */
function answeredIn(
  cls: string,
  items: readonly Item[],
  answers: readonly SeriesRiderAnswer[],
): SeriesAnswered[] {
  const shown = (key: string) => items.findLast((i) => i.key === key)?.shown;
  return answers.flatMap((a) => {
    const [x, y] = [shown(a.riders[0]), shown(a.riders[1])];
    return x === undefined || y === undefined
      ? []
      : [
          {
            class: cls,
            riders: [
              { key: a.riders[0], name: x },
              { key: a.riders[1], name: y },
            ],
            same: a.same,
          },
        ];
  });
}

/**
 * Usual short forms of first names that don't start the same way (Bill / William). A name that
 * starts the other (Sam / Samuel) needs no entry. Lower case, as in `riderKey`.
 */
const SHORT_FORMS: readonly (readonly string[])[] = [
  ['william', 'bill', 'billy', 'will', 'liam'],
  ['robert', 'bob', 'bobby', 'rob', 'robbie'],
  ['richard', 'rick', 'ricky', 'dick', 'rich'],
  ['edward', 'ed', 'eddie', 'ted', 'ned'],
  ['james', 'jim', 'jimmy', 'jamie'],
  ['john', 'jack', 'johnny', 'jono'],
  ['jonathan', 'jon', 'jono'],
  ['michael', 'mick', 'mike', 'mikey', 'micky'],
  ['anthony', 'tony'],
  ['andrew', 'andy', 'drew'],
  ['henry', 'harry', 'hank'],
  ['charles', 'charlie', 'chuck', 'chas'],
  ['margaret', 'maggie', 'meg', 'peggy'],
  ['elizabeth', 'liz', 'lizzie', 'beth', 'betty', 'eliza'],
  ['katherine', 'kate', 'katie', 'kath', 'kathy'],
  ['catherine', 'cate', 'cathy', 'kate', 'katie'],
  ['rebecca', 'bec', 'becky', 'becca'],
  ['angus', 'gus'],
  ['patrick', 'paddy', 'pat'],
  ['lachlan', 'lachie', 'lockie'],
  ['oliver', 'ollie', 'olly'],
  ['zachary', 'zac', 'zach', 'zack'],
  ['joseph', 'joe', 'joey'],
  ['stephen', 'steve', 'stevie'],
  ['steven', 'steve', 'stevie'],
  ['alexander', 'alex', 'xander', 'sandy'],
  ['christopher', 'chris', 'kit'],
  ['nicholas', 'nick', 'nicky'],
  ['thomas', 'tom', 'tommy'],
  ['frederick', 'fred', 'freddie', 'freddy'],
  ['jacob', 'jake'],
  ['joshua', 'josh'],
  ['benjamin', 'ben', 'benji'],
  ['samuel', 'sam', 'sammy'],
  ['matthew', 'matt', 'matty'],
  ['daniel', 'dan', 'danny'],
  ['david', 'dave', 'davey'],
  ['peter', 'pete'],
  ['timothy', 'tim', 'timmy'],
  ['gregory', 'greg'],
  ['phillip', 'phil'],
  ['philip', 'phil'],
  ['jessica', 'jess', 'jessie'],
];

/** Whether two first names are one person's: one starts the other, or a usual short form. */
function sameFirstName(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= 2 && long.startsWith(short)) return true;
  return SHORT_FORMS.some((forms) => forms.includes(a) && forms.includes(b));
}

/** Whether two strings are one letter apart: one changed, added or taken away. */
function oneLetterApart(a: string, b: string): boolean {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1);
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  return short.slice(i) === long.slice(i + 1);
}

/** Why two single riders' name keys may be one rider, or null. */
function similarNames(a: string, b: string): SeriesSuggestion['why'] | null {
  if (a === b || a.includes(' & ') || b.includes(' & ')) return null;
  const x = a.split(' ');
  const y = b.split(' ');
  const [xFirst, xLast] = [x[0] ?? '', x.at(-1) ?? ''];
  const [yFirst, yLast] = [y[0] ?? '', y.at(-1) ?? ''];
  if (x.length > 1 && y.length > 1 && xLast === yLast) {
    if (xFirst === yFirst && x.length !== y.length) return 'middle_name';
    if (x.length === y.length && x.slice(1).join(' ') === y.slice(1).join(' ')) {
      if (sameFirstName(xFirst, yFirst)) return 'short_name';
    }
  }
  // One name one letter out, the rest the same. A letter added or dropped is usually a slip
  // (Jon / John, Stone / Stones); a letter changed in a short name is usually another name
  // (Ali / Alf, Tim / Tom), so that needs five letters or more (Smyth / Smith).
  if (x.length !== y.length) return null;
  const differ = x.flatMap((w, i) => (w === y[i] ? [] : [[w, y[i] ?? ''] as const]));
  const [pair] = differ;
  if (differ.length !== 1 || !pair || !oneLetterApart(pair[0], pair[1])) return null;
  return pair[0].length !== pair[1].length || pair[0].length >= 5 ? 'one_letter' : null;
}

/**
 * Pairs of lines in one class that may be one rider (#126). Never two lines that rode the same
 * round (one rider can't ride a class twice in a round), never a pair the keeper has answered,
 * and never a name on more than one line (one name, two licences: the checks list that one).
 */
function suggestPairs(
  cls: string,
  groups: readonly Item[][],
  answers: readonly SeriesRiderAnswer[],
  roundNumber: (index: number) => number,
): SeriesSuggestion[] {
  const lines = groups.map((g) => ({
    keys: [...new Set(g.map((i) => i.key))],
    rounds: new Set(g.map((i) => i.index)),
    last: g.at(-1),
  }));
  const linesOf = new Map<string, number>();
  for (const l of lines) for (const k of l.keys) linesOf.set(k, (linesOf.get(k) ?? 0) + 1);
  const out: SeriesSuggestion[] = [];
  lines.forEach((p, i) => {
    lines.slice(i + 1).forEach((q) => {
      if ([...p.rounds].some((r) => q.rounds.has(r)) || !p.last || !q.last) return;
      for (const a of p.keys) {
        for (const b of q.keys) {
          if (linesOf.get(a) !== 1 || linesOf.get(b) !== 1) continue;
          if (answers.some((ans) => samePair(ans, a, b))) continue;
          const why = similarNames(a, b);
          if (!why) continue;
          const side = (l: typeof p, key: string): SeriesSuggestedRider => ({
            key,
            name: l.last?.shown ?? key,
            number: l.last?.entry.number ?? 0,
            rounds: [...l.rounds].sort((m, n) => m - n).map(roundNumber),
          });
          // Earlier rounds first, so the pair reads in the order it happened.
          const pair: [SeriesSuggestedRider, SeriesSuggestedRider] =
            Math.min(...p.rounds) <= Math.min(...q.rounds)
              ? [side(p, a), side(q, b)]
              : [side(q, b), side(p, a)];
          out.push({ class: cls, riders: pair, why });
          return;
        }
      }
    });
  });
  return out;
}

/**
 * The tally after the given rounds (round numbers from 1, any order in). `classMap` counts one
 * class name as another (#383); a merge that would join two classes of one round isn't applied,
 * and is listed in `refusedMerges`. `answers` are the keeper's "Same rider?" answers (#126).
 */
export function computeSeries(
  rounds: readonly SeriesRound[],
  rules: SeriesRules,
  privacy: SeriesPrivacy = {},
  classMap: SeriesClassMap = {},
  answers: readonly SeriesRiderAnswer[] = [],
): SeriesTally {
  const merges = applicableMerges(rounds, classMap);
  const classOf = (name: string) => resolveClass(merges.map, name);
  // A merged class is a junior class if any of its round classes was.
  const juniors = new Set((privacy.juniorSurnameInitialClasses ?? []).map(classOf));
  const ordered = [...rounds].sort((a, b) => a.round - b.round);
  const count = ordered.length;
  const winPoints = rules.points[0];
  // Class order: as first seen, in round order. A merged class takes the place of the class it
  // counts as (or of its first member, if that class has no scoring entries of its own).
  const order = new Map<string, number>();
  for (const round of ordered) {
    for (const cls of round.results.classes) {
      if (!order.has(cls.name)) order.set(cls.name, order.size);
    }
  }
  // Every scoring entry, by the class it's tallied in.
  const entries = new Map<string, Item[]>();
  ordered.forEach((round, index) => {
    for (const cls of round.results.classes) {
      const name = classOf(cls.name);
      for (const e of cls.entries) {
        const pts = roundPoints(e, rules);
        if (pts === null) continue;
        let items = entries.get(name);
        if (!items) entries.set(name, (items = []));
        items.push({
          index,
          entry: e,
          pts,
          licence: entryLicence(e, round.licences),
          key: riderKey(e),
          shown: displayName(e, juniors.has(name)),
        });
      }
    }
  });
  const place = (name: string) =>
    order.get(name) ??
    Math.min(...[...order].flatMap(([n, i]) => (classOf(n) === name ? [i] : [])));

  type Row = { name: string; number: number; club?: string; rounds: (number | null)[] };
  const checks: SeriesCheck[] = [];
  const suggestions: SeriesSuggestion[] = [];
  const answered: SeriesAnswered[] = [];
  const roundNumber = (index: number) => ordered[index]?.round ?? index + 1;
  const classes = [...entries]
    .sort(([a], [b]) => place(a) - place(b))
    .map(([cls, items]): [string, Row[]] => {
      const mine = answers.filter((a) => a.class === cls);
      const groups = applyAnswers(
        matchRiders(items, (c) => checks.push({ ...c, class: cls })),
        mine,
      );
      answered.push(...answeredIn(cls, items, mine));
      suggestions.push(...suggestPairs(cls, groups, mine, roundNumber));
      return [
        cls,
        groups.map((group) => {
          const row: Row = { name: '', number: 0, rounds: Array<number | null>(count).fill(null) };
          // In round order, so the name, number and club shown are the latest round's.
          for (const { index, entry: e, pts, shown } of group) {
            // Two entries for one rider in a round (unlikely): keep the better.
            row.rounds[index] = Math.max(row.rounds[index] ?? 0, pts);
            row.name = shown;
            row.number = e.number;
            if (e.club !== undefined) row.club = e.club;
            else delete row.club;
          }
          return row;
        }),
      ];
    });

  return {
    rounds: count,
    checks,
    suggestions,
    answers: answered,
    refusedMerges: merges.refused,
    classes: classes.map(([name, riders]) => {
      const rows = riders.map((r) => ({
        ...r,
        total: bestSum(r.rounds, undefined),
        counted: bestSum(r.rounds, rules.bestOf),
      }));
      const wins = (r: (typeof rows)[number]) =>
        winPoints === undefined ? 0 : r.rounds.filter((p) => p === winPoints).length;
      const latest = (r: (typeof rows)[number]) => {
        for (let i = r.rounds.length - 1; i >= 0; i--) {
          const p = r.rounds[i];
          if (p !== null && p !== undefined) return p;
        }
        return 0;
      };
      const compare = (a: (typeof rows)[number], b: (typeof rows)[number]) =>
        b.counted - a.counted ||
        (rules.ties === 'split' ? wins(b) - wins(a) || latest(b) - latest(a) : 0);
      rows.sort((a, b) => compare(a, b) || b.total - a.total || a.name.localeCompare(b.name));
      const placed: SeriesRow[] = [];
      rows.forEach((r, i) => {
        const prev = rows[i - 1];
        const place = prev && compare(prev, r) === 0 ? (placed[i - 1]?.place ?? i + 1) : i + 1;
        placed.push({ ...r, place, shared: false });
      });
      return {
        name,
        rows: placed.map((r) => ({
          ...r,
          shared: placed.filter((o) => o.place === r.place).length > 1,
        })),
      };
    }),
  };
}

/** "25, 22, 20" → numbers, or null if it isn't a list of whole numbers that don't go up. */
export function parsePointsScale(text: string): number[] | null {
  const parts = text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0 || parts.length > 100) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 1000)) return null;
  if (nums.some((n, i) => i > 0 && n > (nums[i - 1] ?? Infinity))) return null;
  return nums;
}

// ---- Saved to share: PDF and CSV ----

export interface SeriesPrintOptions {
  readonly name: string;
  /** One label per round, e.g. "Rd 1 (6 Feb)". */
  readonly roundLabels: readonly string[];
  readonly rules: SeriesRules;
  /** e.g. "Produced by tScore 0.7.0 on 6 Feb 2027." */
  readonly footer: string;
  /** Rounds in the series not counted yet (not final), in words. */
  readonly notCounted?: string;
  /** The PDF's and CSV's words in the app's language (#64, #310). English if omitted. */
  readonly t?: Translate;
  /** The page's language, e.g. "en-AU". */
  readonly lang?: string;
  /** The organising club's logo (#111), when every round is the same club's. */
  readonly clubLogo?: string;
}

const placeWords = (r: SeriesRow) => `${r.place}${r.shared ? '=' : ''}`;

/** The tally as CSV for Excel (UTF-8 with BOM). */
export function seriesCsv(tally: SeriesTally, opts: SeriesPrintOptions): string {
  const t = opts.t ?? english;
  const best = opts.rules.bestOf !== undefined;
  const rows: (string | number | null)[][] = [
    [
      t('core.csvClass', 'Class'),
      t('core.csvPlace', 'Place'),
      t('core.csvName', 'Name'),
      t('core.csvNumber', 'Number'),
      t('core.csvClub', 'Club'),
      ...opts.roundLabels,
      t('core.csvTotal', 'Total'),
      ...(best ? [t('core.csvBest', 'Best {{best}}', { best: opts.rules.bestOf ?? 0 })] : []),
    ],
  ];
  for (const cls of tally.classes) {
    for (const r of cls.rows) {
      rows.push([
        cls.name,
        placeWords(r),
        r.name,
        r.number,
        r.club ?? '',
        ...r.rounds,
        r.total,
        ...(best ? [r.counted] : []),
      ]);
    }
  }
  return `${BOM}${rows.map((r) => r.map(csvField).join(',')).join('\r\n')}\r\n`;
}

/** A complete HTML page for A4 printing: one table per class. */
export function seriesHtml(tally: SeriesTally, opts: SeriesPrintOptions): string {
  const best = opts.rules.bestOf !== undefined;
  const t = opts.t ?? english;
  const points = `${opts.rules.points.slice(0, 6).join(', ')}${opts.rules.points.length > 6 ? ' …' : ''}`;
  const bestOf = opts.rules.bestOf ?? 0;
  const rule = [
    t('core.seriesPoints', 'Points by place: {{points}}.', { points }),
    best
      ? t(
          'core.seriesBest',
          bestOf === 1 ? 'Best 1 round counts.' : 'Best {{count}} rounds count.',
          { count: bestOf },
        )
      : t('core.seriesEvery', 'Every round counts.'),
    opts.rules.ties === 'share'
      ? t('core.seriesTiesShare', 'Equal totals share a place (=).')
      : t(
          'core.seriesTiesSplit',
          'Equal totals are split by most round wins, then the latest round; = if still equal.',
        ),
    t(
      'core.seriesZero',
      'DNF and No award score 0. A blank is a round not ridden. Non-competitive riders take no series points.',
    ),
  ].join(' ');
  const bestHead = t('core.seriesBestHead', 'Best {{rounds}}', { rounds: bestOf });
  const classes = tally.classes
    .map(
      (cls) => `
<section>
  <h2>${esc(cls.name)}</h2>
  <table>
    <thead><tr><th>${esc(t('core.headPlace', 'Place'))}</th><th>${esc(t('core.headRider', 'Rider'))}</th><th class="n">${esc(t('core.headNumber', 'No.'))}</th><th>${esc(t('core.headClub', 'Club'))}</th>${opts.roundLabels
      .map((l) => `<th class="n">${esc(l)}</th>`)
      .join(
        '',
      )}<th class="n">${esc(t('core.headTotal', 'Total'))}</th>${best ? `<th class="n">${esc(bestHead)}</th>` : ''}</tr></thead>
    <tbody>${cls.rows
      .map(
        (r) =>
          `<tr><td class="place">${esc(placeWords(r))}</td><td>${esc(r.name)}</td><td class="n">${r.number}</td><td>${esc(r.club)}</td>${r.rounds
            .map((p) => `<td class="n">${p ?? ''}</td>`)
            .join(
              '',
            )}<td class="n${best ? '' : ' total'}">${r.total}</td>${best ? `<td class="n total">${r.counted}</td>` : ''}</tr>`,
      )
      .join('')}</tbody>
  </table>
</section>`,
    )
    .join('');
  return `<!doctype html>
<html lang="${esc(opts.lang ?? 'en-AU')}"><head><meta charset="utf-8"><title>${esc(opts.name)}</title>
<style>
  @page { size: A4; margin: 14mm 12mm; }
  body { font-family: "Segoe UI", Arial, sans-serif; font-size: 9.5pt; color: #111; margin: 0; overflow-wrap: break-word; hyphens: auto; }
  h1 { font-size: 17pt; margin: 0; }
  .sub { color: #444; margin: 2px 0 8px; }
  .note { border: 2px solid #b35c00; color: #6b2e00; padding: 6px 10px; margin: 6px 0 10px; font-weight: 700; }
  section { break-inside: avoid; margin-top: 12px; }
  h2 { font-size: 12pt; margin: 0 0 4px; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-size: 8.5pt; color: #333; border-bottom: 1.5px solid #333; padding: 3px 4px; }
  td { border-bottom: 0.5px solid #ccc; padding: 3px 4px; }
  .n { text-align: right; }
  .place { font-weight: 700; width: 3.5em; }
  .total { font-weight: 700; }
  footer { margin-top: 14px; color: #444; font-size: 8pt; }
  .head { display: flex; align-items: center; gap: 12px; margin-bottom: 8px; }
  .event-logo { max-height: 20mm; max-width: 45mm; object-fit: contain; }${CREDIT_CSS}
</style></head><body>
${headHtml(
  opts.clubLogo ? { club: opts.clubLogo } : undefined,
  `<h1>${esc(opts.name)}</h1>
<div class="sub">${esc(
    t(
      'core.seriesAfter',
      tally.rounds === 1 ? 'Series points after 1 round' : 'Series points after {{count}} rounds',
      { count: tally.rounds },
    ),
  )}</div>`,
)}
${opts.notCounted ? `<div class="note">${esc(opts.notCounted)}</div>` : ''}
${classes}
<footer>${esc(rule)}<br>${esc(opts.footer)}</footer>
${creditHtml(t)}
</body></html>`;
}
