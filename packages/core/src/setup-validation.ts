import {
  acceptedCardTypes,
  CARD_PROFILES,
  canonicalCardType,
  cardProfile,
  DEFAULT_CARD_PROFILE,
  type CardProfile,
} from './card-profiles.js';
import { lapsOnCard, rowsForTwoLaps, setupAsksLap2Start } from './card-laps.js';
import type { EventSetup } from './generated/event-setup.js';
import { validateEventSetupSchema } from './generated/validators.js';
import { sectionScores } from './scores.js';
import {
  checkSchema,
  joinPath,
  type ValidationIssue,
  type ValidationResult,
} from './validation.js';

/**
 * Section rows on each known card profile (presets/card-profiles/). A class can't ride more
 * sections per lap than the card has rows.
 */
export const CARD_PROFILE_ROWS: Readonly<Record<string, number>> = Object.fromEntries(
  CARD_PROFILES.map((p) => [p.id, p.rows]),
);

export { DEFAULT_CARD_PROFILE };

/**
 * Validate an event setup (`tscore.event_setup/1`): first against the schema, then the rules
 * that span fields. Returns every problem found, not just the first.
 *
 * `laptop`: the card types on this laptop (built in, taught and imported, #150). A card type the
 * setup names that isn't among them is allowed, as it may be kept on another laptop; the scan
 * desk says so when the event is opened here. Without it, only the built-in card types are known
 * and any other is a problem.
 */
export function validateEventSetup(
  data: unknown,
  laptop?: readonly CardProfile[],
): ValidationResult<EventSetup> {
  const schema = checkSchema<EventSetup>(validateEventSetupSchema, data);
  if (!schema.ok) return schema;

  const issues = checkSetupRules(schema.value, laptop);
  return issues.length ? { ok: false, issues } : schema;
}

function checkSetupRules(setup: EventSetup, laptop?: readonly CardProfile[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });

  // Days are numbered 1, 2, 3 ... in order.
  const dayNumbers = setup.days.map((d) => d.day);
  dayNumbers.forEach((n, i) => {
    if (n !== i + 1)
      add(
        joinPath(joinPath('days', i), 'day'),
        `should be ${i + 1} (days are numbered 1, 2, 3 … in order)`,
      );
  });
  const days = new Set(dayNumbers);

  // The scorecard limits sections per lap: every card type the event accepts must fit them, so
  // the smallest known one decides (#150).
  const accepted = acceptedCardTypes(setup.event);
  const defaultType = canonicalCardType(setup.event.card_profile ?? DEFAULT_CARD_PROFILE);
  if (setup.event.card_profiles && !accepted.includes(defaultType)) {
    add('event.card_profile', `the default card type "${defaultType}" isn't one the event accepts`);
  }
  let profile = defaultType;
  let cardRows: number | undefined;
  accepted.forEach((id, i) => {
    const known = cardProfile(id, laptop ?? CARD_PROFILES);
    if (!known) {
      if (laptop) return;
      add(
        setup.event.card_profiles ? `event.card_profiles[${i}]` : 'event.card_profile',
        `unknown card profile "${id}"`,
      );
      return;
    }
    if (cardRows === undefined || known.rows < cardRows) {
      cardRows = known.rows;
      profile = id;
    }
  });

  // Score values used by tie-breaks must exist.
  // In a gate trial a section scores any sum of gates, so a tie-break can count any of them.
  const scoreValues = new Set(
    sectionScores(setup.scoring?.score_values ?? [0, 1, 2, 3, 5], setup.scoring?.section_rule),
  );
  const tieBreaks = setup.scoring?.tie_breaks;
  if (tieBreaks) {
    if (tieBreaks[0] !== 'total')
      add('scoring.tie_breaks[0]', 'the first tie-break must be "total"');
    tieBreaks.forEach((t, i) => {
      const m = /^(?:most|fewest)_(\d+)$/.exec(t);
      if (m && !scoreValues.has(Number(m[1]))) {
        add(
          `scoring.tie_breaks[${i}]`,
          `"${t}" uses score ${m[1]}, which is not one of the score values`,
        );
      }
    });
  }

  // Classes: unique names, unambiguous aliases, sensible laps and sections per day.
  const nameOwner = new Map<string, string>();
  setup.classes.forEach((c, i) => {
    const key = c.name.trim().toLowerCase();
    if (nameOwner.has(key))
      add(joinPath(joinPath('classes', i), 'name'), `class "${c.name}" is listed twice`);
    else nameOwner.set(key, c.name);
  });
  setup.classes.forEach((c, i) => {
    (c.aliases ?? []).forEach((alias, j) => {
      const owner = nameOwner.get(alias.trim().toLowerCase());
      if (owner !== undefined && owner.toLowerCase() !== c.name.trim().toLowerCase()) {
        add(`classes[${i}].aliases[${j}]`, `"${alias}" is already the name of class "${owner}"`);
      }
    });
  });
  const aliasOwner = new Map<string, string>();
  setup.classes.forEach((c, i) => {
    (c.aliases ?? []).forEach((alias, j) => {
      const key = alias.trim().toLowerCase();
      const owner = aliasOwner.get(key);
      if (owner !== undefined && owner !== c.name) {
        add(`classes[${i}].aliases[${j}]`, `alias "${alias}" is also used by class "${owner}"`);
      } else aliasOwner.set(key, c.name);
    });
  });

  let anyLapsRidden = false;
  setup.classes.forEach((c, i) => {
    for (const [dayKey, cd] of Object.entries(c.days)) {
      const path = `classes[${i}].days.${dayKey}`;
      if (!days.has(Number(dayKey))) {
        add(
          path,
          `class "${c.name}" has settings for day ${dayKey}, but the event has ${days.size} day(s)`,
        );
        continue;
      }
      if (cd.laps === 0) continue;
      if (c.scored === false) {
        add(path, `class "${c.name}" is not scored, so it can't ride laps`);
        continue;
      }
      anyLapsRidden = true;
      if (cd.sections < 1) {
        add(
          joinPath(path, 'sections'),
          `class "${c.name}" rides ${cd.laps} lap(s) on day ${dayKey} but has no sections`,
        );
      } else if (cardRows !== undefined && cd.sections > cardRows) {
        add(
          joinPath(path, 'sections'),
          `class "${c.name}" has ${cd.sections} sections on day ${dayKey}, but the ${profile} card has only ${cardRows} rows`,
        );
      }
    }
  });
  if (!anyLapsRidden) add('classes', 'no class rides any laps');

  // Two laps on one card (#513): both laps must fit the card, and where lap 2 starts is asked,
  // never assumed, when a lap is shorter than half the card.
  if (lapsOnCard(setup.event) === 2 && cardRows !== undefined) {
    const rows = cardRows;
    setup.classes.forEach((c, i) => {
      if (c.scored === false) return;
      for (const [dayKey, cd] of Object.entries(c.days)) {
        if (cd.laps < 2 || cd.sections < 1 || cd.sections > rows) continue;
        const needed = rowsForTwoLaps(cd.sections, rows, setup.event.lap2_start);
        if (needed > rows) {
          add(
            joinPath(`classes[${i}].days.${dayKey}`, 'sections'),
            `two laps of class "${c.name}" on day ${dayKey} need ${needed} rows, but the ${profile} card has only ${rows}`,
          );
        }
      }
    });
    if (setup.event.lap2_start === undefined && setupAsksLap2Start(setup, rows)) {
      add('event.lap2_start', 'choose the row where lap 2 starts on the card');
    }
  }

  // Skipped sections must point at a real day, class, section and lap.
  (setup.skipped_sections ?? []).forEach((s, i) => {
    const path = `skipped_sections[${i}]`;
    if (!days.has(s.day)) {
      add(joinPath(path, 'day'), `day ${s.day} is not an event day`);
      return;
    }
    const affected = s.classes
      ? s.classes.flatMap((name, j) => {
          const cls = setup.classes.find(
            (c) => c.name.trim().toLowerCase() === name.trim().toLowerCase(),
          );
          if (!cls) add(`${path}.classes[${j}]`, `"${name}" is not a class in this event`);
          return cls ? [cls] : [];
        })
      : setup.classes;
    const riding = affected
      .map((c) => c.days[String(s.day)])
      .filter((cd): cd is NonNullable<typeof cd> => cd !== undefined && cd.laps > 0);
    if (riding.length === 0) {
      if (affected.length) add(path, `no affected class rides on day ${s.day}`);
      return;
    }
    const maxSections = Math.max(...riding.map((cd) => cd.sections));
    const maxLaps = Math.max(...riding.map((cd) => cd.laps));
    if (s.section > maxSections)
      add(joinPath(path, 'section'), `section ${s.section} doesn't exist on day ${s.day}`);
    if (s.from_lap > maxLaps)
      add(joinPath(path, 'from_lap'), `lap ${s.from_lap} isn't ridden on day ${s.day}`);
  });

  return issues;
}
