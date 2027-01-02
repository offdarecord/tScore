import type {
  ClassResults,
  Entry,
  EntryDay,
  Lap,
  Penalty,
  Person,
  Results,
} from '../generated/results.js';
import type {
  CardInput,
  ClassDayInput,
  ClassInput,
  EntryInput,
  EventInput,
  PersonInput,
  ResultsOptions,
  CompetitionStatus,
} from './model.js';
import { makeComparator, rank, type RankKey } from './ranking.js';
import { colourFields } from './lines.js';
import { penaltyEffect, sectionScores } from '../scores.js';

/** Something that stops results being final: a card not in yet, or a score not decided. */
export interface ResultsGap {
  readonly kind: 'missing_card' | 'undecided_score';
  readonly number: number;
  readonly className: string;
  readonly day: number;
  readonly lap: number;
  /** For `undecided_score`: the section, from 1. */
  readonly section?: number;
}

export class ResultsNotFinalError extends Error {
  constructor(readonly gaps: readonly ResultsGap[]) {
    super(
      `Results can't be final yet: ${gaps.length} card(s) or score(s) still missing or undecided.`,
    );
    this.name = 'ResultsNotFinalError';
  }
}

export interface ResultsReport {
  readonly results: Results;
  /** Empty when results could be marked final. */
  readonly gaps: readonly ResultsGap[];
}

/** One entry's scores as counted in one class. */
interface Scored {
  readonly entry: EntryInput;
  readonly days: EntryDay[];
  readonly penalties: Penalty[];
  readonly total: number;
  readonly counts: Map<number, number>;
  readonly key: RankKey;
  /** Every card in and every score decided, for every lap this class rides. */
  readonly complete: boolean;
  /** Laps with a card in, over every day this class rides. */
  readonly lapsIn: number;
}

const cardKey = (number: number, day: number, lap: number) => `${number}:${day}:${lap}`;

/**
 * Work out an event's results as a `tscore.results/1` payload.
 *
 * Pure and deterministic: the same input and options always give the same payload. Throws
 * `RangeError` for input that can't be right (unknown class, duplicate card, invalid score) and
 * {@link ResultsNotFinalError} when `final` is asked for while cards are missing or undecided.
 */
export function computeResults(input: EventInput, options: ResultsOptions): ResultsReport {
  checkInput(input);
  const compare = makeComparator(input.scoring.tieBreaks, input.scoring.direction);
  // DNF riders didn't ride every lap, so their totals aren't comparable. Those with any lap in
  // come first, so a rider who rode is never below one with no card in (whose empty counts would
  // otherwise win on "fewest 5s"). Then they're ordered by the remaining tie-breaks (most cleans
  // first), as club scoring has always done, not by laps in: past events put a 1-lap DNF with
  // more cleans above a 2-lap DNF with fewer.
  const compareDnfCounts = makeComparator(
    input.scoring.tieBreaks.filter((t) => t !== 'total'),
    input.scoring.direction,
  );
  const rodeALap = (s: Scored) => (s.lapsIn > 0 ? 1 : 0);
  const compareDnf = (a: Scored, b: Scored) =>
    rodeALap(b) - rodeALap(a) || compareDnfCounts(a.key, b.key);
  // Riders with a card missing (provisional results only) are ranked by laps in first, more
  // laps ahead, then on what's in so far (#161): a rider with 1 lap in for 5 doesn't lead one
  // with 4 laps in for 10.
  const compareProvisional = (a: Scored, b: Scored) => b.lapsIn - a.lapsIn || compare(a.key, b.key);
  // Every score a section can have: a gate trial's sections are sums of gates (ADR 0018).
  const scoreValues = new Set(sectionScores(input.scoring.scoreValues, input.scoring.sectionRule));
  const juniors = new Set(options.privacy?.juniorSurnameInitialClasses ?? []);
  const cards = new Map<string, CardInput>();
  for (const c of input.cards) cards.set(cardKey(c.number, c.day, c.lap), c);

  const gaps: ResultsGap[] = [];
  const classes = [...input.classes]
    .filter((c) => c.scored)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
    .map((cls) => classResults(cls));

  if (options.status === 'final' && gaps.length > 0) throw new ResultsNotFinalError(gaps);

  const results: Results = {
    schema: 'tscore.results/1',
    generator: { name: options.generator.name, version: options.generator.version },
    generated_at: options.generatedAt,
    status: options.status,
    revision: options.revision,
    event: {
      id: input.id,
      code: input.code,
      name: input.name,
      ...(input.club !== undefined && { club: input.club }),
      ...(input.venue !== undefined && { venue: input.venue }),
      ...(input.permit !== undefined && { permit: input.permit }),
      days: input.days.map((d) => ({ day: d.day, date: d.date })),
      scoring: {
        score_values: [...scoreValues],
        direction: input.scoring.direction,
        ...(input.scoring.sectionRule === 'sum_of_gates' && { section_rule: 'sum_of_gates' }),
        tie_breaks: [...input.scoring.tieBreaks],
      },
    },
    classes,
  };
  if (juniors.size > 0) results.privacy_applied = ['junior_surname_initial'];
  return { results, gaps };

  function classResults(cls: ClassInput): ClassResults {
    const days = [...cls.days].sort((a, b) => a.day - b.day);
    const members = input.entries.filter((e) => e.classes.includes(cls.name));
    const scored = members.filter((e) => e.status !== 'dns').map((e) => scoreEntry(e, cls, days));

    const byNumber = (a: Scored, b: Scored) => a.entry.number - b.entry.number;
    const competitionStatuses = ['competitive', 'no_award', 'non_competitive'] as const;
    const inCompetitionStatus = (competitionStatus: CompetitionStatus, f: (s: Scored) => boolean) =>
      scored.filter((s) => s.entry.competitionStatus === competitionStatus && f(s));

    // Display order, matching club results (checked against past events' scoring workbooks and
    // published results). For each competition status in turn (competitive, No award, Non-competitive):
    //   1. riders still in with every card in, ranked by the full tie-breaks;
    //   2. riders still in with some cards in but a card missing or a score undecided
    //      (provisional results only), ranked by laps in (more first), then by the full
    //      tie-breaks on what's in so far (#161);
    //   3. riders still in with no card in yet (provisional only): no place, by number (#161);
    //   4. DNF riders: those with a lap in first, then those with none, each ranked by the
    //      tie-breaks without the total (most cleans first), since they didn't ride every lap. On a multi-day event that's a rider who didn't finish any
    //      one day: their other days' scores still show, but they're unplaced overall (#416);
    //   5. DNS riders, by number.
    const out: Entry[] = [];
    const noPlace = { position: null, rankInCompetitionStatus: null, tied: false };
    for (const competitionStatus of competitionStatuses) {
      let placed = 0;
      const riding = (f: (s: Scored) => boolean) =>
        inCompetitionStatus(competitionStatus, (s) => s.entry.status === 'riding' && f(s));
      const groups = [
        rank(
          riding((s) => s.complete),
          (s) => s.key,
          compare,
          byNumber,
        ),
        rank(
          riding((s) => !s.complete && s.lapsIn > 0),
          (s) => s,
          compareProvisional,
          byNumber,
        ),
      ];
      for (const ranked of groups) {
        for (const p of ranked) {
          const place = placed + p.place;
          out.push(
            entryOut(p.item, cls, {
              position: competitionStatus === 'competitive' ? place : null,
              rankInCompetitionStatus: competitionStatus === 'competitive' ? null : place,
              tied: p.tiedWithPrevious,
            }),
          );
        }
        placed += ranked.length;
      }
      for (const s of riding((x) => !x.complete && x.lapsIn === 0).sort(byNumber)) {
        out.push(entryOut(s, cls, noPlace));
      }
      const dnf = inCompetitionStatus(competitionStatus, (s) => s.entry.status === 'dnf');
      for (const p of rank(dnf, (s) => s, compareDnf, byNumber)) {
        out.push(entryOut(p.item, cls, noPlace));
      }
      members
        .filter((e) => e.competitionStatus === competitionStatus && e.status === 'dns')
        .sort((a, b) => a.number - b.number)
        .forEach((e) => out.push(dnsOut(e, cls)));
    }

    return {
      name: cls.name,
      days: days.map((d) => ({
        day: d.day,
        sections: d.sections,
        laps: d.laps,
        ...(d.shortenedFrom !== undefined && { shortened_from: d.shortenedFrom }),
        ...(d.skipped && d.skipped.length > 0
          ? { skipped: d.skipped.map((s) => ({ section: s.section, from_lap: s.fromLap })) }
          : {}),
      })),
      ...colourFields(cls.line),
      ...(cls.note && { note: cls.note.text, note_from_tscore: cls.note.fromTscore }),
      ...(cls.shortened &&
        cls.shortened.length > 0 && {
          shortened: cls.shortened.map((x) => ({
            day: x.day,
            planned_laps: x.plannedLaps,
            laps_counted: x.lapsCounted,
            cards_not_counted: x.cardsNotCounted,
          })),
        }),
      entries: out,
    };
  }

  function scoreEntry(entry: EntryInput, cls: ClassInput, days: ClassDayInput[]): Scored {
    const counts = new Map<number, number>();
    const gapsBefore = gaps.length;
    const dnf = dnfDaysIn(entry, days);
    const entryDays: EntryDay[] = days.map((d) => {
      const laps: Lap[] = [];
      for (let lap = 1; lap <= d.laps; lap++) {
        const card = cards.get(cardKey(entry.number, d.day, lap));
        if (!card) {
          laps.push({ lap, total: null, sections: null });
          // A card is owed for every lap of a day the rider is still riding: a rider who didn't
          // finish day 1 but rides day 2 owes day 2's cards (#416).
          if (entry.status !== 'dns' && !dnf.has(d.day)) {
            gaps.push({
              kind: 'missing_card',
              number: entry.number,
              className: cls.name,
              day: d.day,
              lap,
            });
          }
          continue;
        }
        const sections: (number | null)[] = [];
        for (let s = 1; s <= d.sections; s++) {
          const skipped = d.skipped?.some((k) => k.section === s && k.fromLap <= lap) ?? false;
          const v = card.scores[s - 1];
          if (skipped) {
            sections.push(null);
          } else if (v === null || v === undefined) {
            sections.push(null);
            gaps.push({
              kind: 'undecided_score',
              number: entry.number,
              className: cls.name,
              day: d.day,
              lap,
              section: s,
            });
          } else {
            if (!scoreValues.has(v)) {
              throw new RangeError(
                `Rider ${entry.number}, day ${d.day} lap ${lap} section ${s}: ${v} is not a valid score`,
              );
            }
            sections.push(v);
            counts.set(v, (counts.get(v) ?? 0) + 1);
          }
        }
        laps.push({ lap, total: sum(sections), sections });
      }
      return {
        day: d.day,
        ...(dnf.has(d.day) && { dnf: true }),
        total: sum(laps.map((l) => l.total)),
        laps,
      };
    });

    const penalties: Penalty[] = (entry.penalties ?? [])
      .filter((p) => p.classes === undefined || p.classes.includes(cls.name))
      .map((p) => ({
        points: p.points,
        reason: p.reason,
        ...(p.note !== undefined && { note: p.note }),
        ...(p.day !== undefined && { day: p.day }),
        ...(p.lap !== undefined && { lap: p.lap }),
      }));
    const total =
      sum(entryDays.map((d) => d.total)) +
      sum(penalties.map((p) => penaltyEffect(p.points, input.scoring.sectionRule)));
    return {
      entry,
      days: entryDays,
      penalties,
      total,
      counts,
      key: { total, counts, rideOff: entry.rideOff?.[cls.name] },
      complete: gaps.length === gapsBefore,
      lapsIn: entryDays.reduce((n, d) => n + d.laps.filter((l) => l.sections !== null).length, 0),
    };
  }

  /**
   * The days of this class a DNF rider didn't finish (#416). A DNF that doesn't say which days
   * (event files from before #416, and imports) is each day with a lap's card missing, or the
   * last day when every card is in: what the cards themselves show.
   */
  function dnfDaysIn(entry: EntryInput, days: readonly ClassDayInput[]): Set<number> {
    if (entry.status !== 'dnf') return new Set();
    if (entry.dnfDays) {
      const rides = new Set(days.map((d) => d.day));
      return new Set(entry.dnfDays.filter((d) => rides.has(d)));
    }
    const short = days.filter((d) =>
      Array.from({ length: d.laps }, (_, i) => i + 1).some(
        (lap) => !cards.has(cardKey(entry.number, d.day, lap)),
      ),
    );
    const last = days.at(-1);
    return new Set(short.length > 0 ? short.map((d) => d.day) : last ? [last.day] : []);
  }

  function base(
    e: EntryInput,
    cls: ClassInput,
  ): Pick<Entry, 'number' | 'riders' | 'club' | 'competition_status'> {
    return {
      number: e.number,
      riders: e.riders.map((p) => person(p, juniors.has(cls.name))),
      ...(e.club !== undefined && { club: e.club }),
      competition_status: e.competitionStatus,
    };
  }

  function entryOut(
    s: Scored,
    cls: ClassInput,
    place: { position: number | null; rankInCompetitionStatus: number | null; tied: boolean },
  ): Entry {
    const e = s.entry;
    const rideOff = e.rideOff?.[cls.name];
    const others = e.classes.filter((c) => c !== cls.name);
    // Governing-body rule: a non-competitive rider's scores are never published, only their
    // counts. Leave them out of the payload entirely (not hidden) so no output can leak them.
    const scoresPublic = e.competitionStatus !== 'non_competitive';
    return {
      ...base(e, cls),
      status: e.status === 'dnf' ? 'dnf' : 'finished',
      position: place.position,
      rank_in_competition_status: place.rankInCompetitionStatus,
      ...(place.tied && { tied_with_previous: true }),
      total: scoresPublic ? s.total : null,
      counts: Object.fromEntries([...scoreValues].map((v) => [String(v), s.counts.get(v) ?? 0])),
      ...(scoresPublic && { days: s.days, penalties: s.penalties }),
      ...(rideOff !== undefined && { ride_off: rideOff }),
      ...(others.length > 0 && { also_in: others }),
    };
  }

  function dnsOut(e: EntryInput, cls: ClassInput): Entry {
    return {
      ...base(e, cls),
      status: 'dns',
      position: null,
      rank_in_competition_status: null,
      total: null,
    };
  }
}

function person(p: PersonInput, initialOnly: boolean): Person {
  const family = initialOnly ? `${p.familyName.trim().charAt(0).toUpperCase()}.` : p.familyName;
  return { name: `${p.givenName} ${family}`.trim(), given_name: p.givenName, family_name: family };
}

function sum(xs: readonly (number | null)[]): number {
  return xs.reduce<number>((a, b) => a + (b ?? 0), 0);
}

function checkInput(input: EventInput): void {
  const names = new Set<string>();
  for (const c of input.classes) {
    if (names.has(c.name)) throw new RangeError(`Class "${c.name}" is listed twice`);
    names.add(c.name);
  }
  const numbers = new Set<number>();
  for (const e of input.entries) {
    if (numbers.has(e.number)) throw new RangeError(`Rider number ${e.number} is used twice`);
    numbers.add(e.number);
    if (e.classes.length < 1 || e.classes.length > 2) {
      throw new RangeError(`Rider ${e.number} must be in one or two classes`);
    }
    for (const c of e.classes) {
      if (!names.has(c)) throw new RangeError(`Rider ${e.number}: unknown class "${c}"`);
    }
  }
  const seen = new Set<string>();
  for (const c of input.cards) {
    const k = cardKey(c.number, c.day, c.lap);
    if (seen.has(k)) {
      throw new RangeError(`Two cards for rider ${c.number}, day ${c.day}, lap ${c.lap}`);
    }
    seen.add(k);
    if (!numbers.has(c.number)) throw new RangeError(`Card for unknown rider ${c.number}`);
  }
}
