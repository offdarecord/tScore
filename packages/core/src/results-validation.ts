import type { Entry, Results } from './generated/results.js';
import { validateResultsSchema } from './generated/validators.js';
import { penaltyEffect, type SectionRule } from './scores.js';
import { checkSchema, type ValidationIssue, type ValidationResult } from './validation.js';

/**
 * Validate a results payload (`tscore.results/1`): the schema, then that the numbers add up
 * and the placings make sense. Useful to producers (golden-event tests) and to consumers
 * such as a results website.
 */
export function validateResults(data: unknown): ValidationResult<Results> {
  const schema = checkSchema<Results>(validateResultsSchema, data);
  if (!schema.ok) return schema;

  const issues = checkResultsRules(schema.value);
  return issues.length ? { ok: false, issues } : schema;
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

function checkResultsRules(results: Results): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });
  const scoreValues = new Set(results.event.scoring.score_values);
  const eventDays = new Set(results.event.days.map((d) => d.day));

  results.classes.forEach((cls, ci) => {
    const classPath = `classes[${ci}]`;
    const classDays = new Map(cls.days.map((d) => [d.day, d]));
    cls.days.forEach((d, di) => {
      if (!eventDays.has(d.day))
        add(`${classPath}.days[${di}].day`, `day ${d.day} is not an event day`);
    });

    const numbers = new Set<number>();
    cls.entries.forEach((entry, ei) => {
      const path = `${classPath}.entries[${ei}]`;
      if (numbers.has(entry.number))
        add(`${path}.number`, `rider ${entry.number} appears twice in ${cls.name}`);
      numbers.add(entry.number);
      checkPlacing(entry, path, results.status === 'provisional', add);
      checkScores(entry, path, classDays, scoreValues, results.event.scoring.section_rule, add);
    });
  });

  return issues;
}

function checkPlacing(
  entry: Entry,
  path: string,
  provisional: boolean,
  add: (p: string, m: string) => void,
): void {
  const placed = entry.competition_status === 'competitive' && entry.status === 'finished';
  // Provisional results list riders with no card in yet without a place (#161).
  const noCardYet =
    provisional &&
    entry.days !== undefined &&
    entry.days.every((d) => d.laps.every((l) => l.sections === null));
  if (placed && entry.position === null && !noCardYet)
    add(`${path}.position`, 'a competitive finisher needs a position');
  if (!placed && entry.position !== null) {
    add(`${path}.position`, 'only competitive finishers have a position (use null)');
  }
  const ranked = entry.competition_status !== 'competitive' && entry.status === 'finished';
  if (!ranked && entry.rank_in_competition_status != null) {
    add(
      `${path}.rank_in_competition_status`,
      'only No Award and non-competitive finishers have rank_in_competition_status',
    );
  }
  if (entry.competition_status === 'non_competitive' || entry.competition_status === 'no_award') {
    if (entry.ride_off !== undefined)
      add(`${path}.ride_off`, 'ride-offs only decide competitive placings');
  }
}

function checkScores(
  entry: Entry,
  path: string,
  classDays: Map<number, { sections: number; laps: number }>,
  scoreValues: Set<number>,
  rule: SectionRule | undefined,
  add: (p: string, m: string) => void,
): void {
  if (entry.status === 'dns') {
    if (entry.total !== null) add(`${path}.total`, 'a DNS entry has no total (use null)');
    if (entry.days?.length) add(`${path}.days`, 'a DNS entry has no scores');
    return;
  }
  // Governing-body rule: a non-competitive rider's scores are never published, only their
  // 0/1/2/3/5 counts. They're left out of the file, not hidden.
  if (entry.competition_status === 'non_competitive') {
    if (entry.total !== null)
      add(`${path}.total`, 'a non-competitive entry has no total (use null)');
    if (entry.days?.length) add(`${path}.days`, 'a non-competitive entry has no published scores');
    if (entry.penalties?.length) {
      add(`${path}.penalties`, 'a non-competitive entry has no published penalties');
    }
    return;
  }
  if (entry.total === null) {
    add(`${path}.total`, 'needs a total');
    return;
  }

  const tally = new Map<number, number>();
  const dayTotals: number[] = [];
  (entry.days ?? []).forEach((day, di) => {
    const dayPath = `${path}.days[${di}]`;
    const config = classDays.get(day.day);
    if (!config) add(`${dayPath}.day`, `the class doesn't ride day ${day.day}`);
    if (day.dnf && entry.status !== 'dnf')
      add(`${dayPath}.dnf`, 'only a DNF entry has a day it did not finish');
    const lapTotals: number[] = [];
    day.laps.forEach((lap, li) => {
      const lapPath = `${dayPath}.laps[${li}]`;
      if (config && lap.lap > config.laps)
        add(`${lapPath}.lap`, `the class rides only ${config.laps} lap(s) on day ${day.day}`);
      if (lap.sections === null) {
        if (lap.total !== null) add(`${lapPath}.total`, 'a lap not ridden has no total (use null)');
        return;
      }
      if (config && lap.sections.length !== config.sections) {
        add(
          `${lapPath}.sections`,
          `has ${lap.sections.length} scores but the class rides ${config.sections} sections`,
        );
      }
      const scored = lap.sections.filter((s): s is number => s !== null);
      scored.forEach((s) => {
        if (!scoreValues.has(s)) add(`${lapPath}.sections`, `${s} is not a valid score`);
        tally.set(s, (tally.get(s) ?? 0) + 1);
      });
      const expected = sum(scored);
      if (lap.total !== expected)
        add(`${lapPath}.total`, `is ${String(lap.total)} but the sections add up to ${expected}`);
      lapTotals.push(expected);
    });
    if (day.total !== sum(lapTotals))
      add(`${dayPath}.total`, `is ${day.total} but the laps add up to ${sum(lapTotals)}`);
    dayTotals.push(sum(lapTotals));
  });

  // Penalties take points off in a gate trial, where the highest total wins (ADR 0018).
  const penalties = sum((entry.penalties ?? []).map((p) => penaltyEffect(p.points, rule)));
  const expectedTotal = sum(dayTotals) + penalties;
  if (entry.total !== expectedTotal) {
    add(
      `${path}.total`,
      `is ${entry.total} but the days plus penalties add up to ${expectedTotal}`,
    );
  }

  if (entry.counts) {
    for (const value of scoreValues) {
      const stated = entry.counts[String(value)] ?? 0;
      const actual = tally.get(value) ?? 0;
      if (stated !== actual)
        add(`${path}.counts.${value}`, `is ${stated} but the sections contain ${actual}`);
    }
  }
}
