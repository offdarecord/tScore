/**
 * Step 2 of rider import: turn the entry list into numbered riders for this event.
 *
 * A pure function of the entry list, the event setup, the riders already entered and the
 * desk's choices, so the screen can show the result of every choice straight away, and the
 * main process can work out exactly the same thing again before saving.
 */
import type { EventSetup } from '../generated/event-setup.js';
import { classesFromSetup } from '../results/from-setup.js';
import {
  MACHINE_MAX,
  type CompetitionStatus,
  type EntryInput,
  type PersonInput,
} from '../results/model.js';
import type { EntryList, SourceRow } from './extract.js';
import { english, type Translate } from '../words.js';
import { IMPORT_PRESETS, matcher, norm, type ImportMapping } from './presets.js';
import { isNearMiss, tidyClassName } from './catalogue.js';
import { withNewClasses } from './new-classes.js';

/** The longest class name the event setup takes. */
const CLASS_NAME_MAX = 60;

/** What the desk changed. With no choices, every class name becomes a class. */
export interface ImportChoices {
  /**
   * Entry-list class name → the class to merge it into (one of the event's classes, or a class
   * this import adds), or null to leave those riders out.
   */
  readonly classes?: Readonly<Record<string, string | null>>;
  /** Entry-list class names kept as a class of their own, undoing a proposed merge. */
  readonly own?: readonly string[];
  /** Entry-list class name → the name of the class it becomes (when it's a class of its own). */
  readonly renames?: Readonly<Record<string, string>>;
  /** Entry-list class names whose merge is not saved as an alias (saved by default). */
  readonly dontKeep?: readonly string[];
  /** For a person entered in more than one class: the one class they ride, or two (second class). */
  readonly duplicates?: Readonly<Record<string, readonly string[]>>;
}

export type MatchedBy =
  | 'name' // the event's class name
  | 'event_alias' // an alias saved in this event's setup
  | 'preset' // the entry system's known class names
  | 'tidy' // a decorated form of the name, tidied by the class catalogue
  | 'new' // a class of its own, added to the event
  | 'near' // one or two letters from another class: merged, until the desk says otherwise
  | 'chosen' // the desk merged it into another class
  | 'left_out'; // the desk chose to leave these riders out

export interface ClassMatch {
  /** The class name as the entry list has it. */
  readonly raw: string;
  readonly riders: number;
  /** The class these riders go in (null when left out). */
  readonly className: string | null;
  readonly by: MatchedBy;
  /** The class goes in the event with this import (it isn't in the event yet). */
  readonly isNew: boolean;
  /** The name it has as a class of its own: tidied, or as the desk renamed it. */
  readonly ownName: string;
  /** A class the desk is offered to merge it into (not done unless chosen). */
  readonly suggestion?: string;
}

/** A class the import adds to the event. */
export interface NewClassPlan {
  readonly name: string;
  readonly riders: number;
  /** Entry-list names merged into it, or renamed to it, saved so the next import matches. */
  readonly aliases: readonly string[];
}

/** Someone entered in two or more classes: one class, or a second-class entry? */
export interface Duplicate {
  readonly key: string;
  readonly name: string;
  readonly classes: readonly string[];
  readonly chosen: readonly string[] | null;
}

export interface ImportPlan {
  readonly source: string;
  /** Rows with a rider's name on them. */
  readonly rowsRead: number;
  /** Rows that aren't riders, by reason ("observers", "crew", …). */
  readonly skipped: readonly { readonly reason: string; readonly count: number }[];
  readonly classes: readonly ClassMatch[];
  /** Extra rows for the same person in the same class, merged into one. */
  readonly merged: number;
  readonly duplicates: readonly Duplicate[];
  /** People already in the event (same licence, or same name), left as they are. */
  readonly alreadyEntered: number;
  /** The new riders, numbered, in number order. */
  readonly entries: readonly EntryInput[];
  readonly numbering: 'generated' | 'from_file';
  /** Things worth knowing that don't stop the import. */
  readonly notes: readonly string[];
  /** Aliases to save in the event setup: entry-list name → event class. */
  readonly newAliases: readonly { readonly className: string; readonly alias: string }[];
  /** Classes to add to the event, saved with the riders. */
  readonly newClasses: readonly NewClassPlan[];
  /** Nothing left for the desk to decide, and at least one rider to add. */
  readonly ready: boolean;
}

interface Person {
  key: string;
  given: string;
  family: string;
  club?: string;
  machine?: string;
  licence?: string;
  competitionStatus: CompetitionStatus;
  classes: string[];
  number?: number;
}

export function planImport(
  list: EntryList,
  setup: EventSetup,
  existing: readonly EntryInput[],
  choices: ImportChoices = {},
  presets: readonly ImportMapping[] = IMPORT_PRESETS,
  t: Translate = english,
): ImportPlan {
  const preset = presets.find((p) => p.id === list.presetId);
  if (!preset) throw new Error(`Unknown import preset ${list.presetId}`);
  const has = new Set(list.fields);
  const skipRules = (preset.skip_rows ?? [])
    .filter((r) => has.has(r.field))
    .map((r) => ({ reason: r.reason, m: matcher(r) }));
  const competitionStatusRules = (preset.competition_status_rules ?? [])
    .filter((r) => has.has(r.field))
    .map((r) => ({ competitionStatus: r.competition_status, m: matcher(r) }));

  // 1. Rows that aren't riders.
  const skipped = new Map<string, number>();
  const skip = (reason: string) => skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
  const riders: SourceRow[] = [];
  let rowsRead = 0;
  for (const row of list.rows) {
    if (!row.given_name && !row.family_name) continue;
    rowsRead++;
    const rule = skipRules.find((r) => r.m.test(row[r.m.field] ?? ''));
    if (rule) skip(rule.reason);
    else if (!row.class) skip('no class');
    else riders.push(row);
  }

  // 2. Classes. Each name is a class: an event class it matches, or a new one.
  const resolver = classResolver(setup, preset);
  const counts = new Map<string, number>();
  for (const r of riders) counts.set(r.class ?? '', (counts.get(r.class ?? '') ?? 0) + 1);
  // Choices come from the window: anything that isn't a string is ignored.
  const find = <T>(m: Readonly<Record<string, T>> | undefined, raw: string) =>
    Object.entries(m ?? {}).find(([k]) => norm(k) === norm(raw));
  const isIn = (list: readonly string[] | undefined, raw: string) =>
    (Array.isArray(list) ? list : []).some((x) => typeof x === 'string' && norm(x) === norm(raw));
  type Row = {
    raw: string;
    riders: number;
    className: string | null;
    by: MatchedBy;
    ownName: string;
  };
  const rows: Row[] = [...counts].map(([raw, n]) => {
    const rename: unknown = find(choices.renames, raw)?.[1];
    const renamed = typeof rename === 'string' ? rename.replace(/\s+/g, ' ').trim() : undefined;
    const ownName =
      renamed && renamed.length <= CLASS_NAME_MAX
        ? renamed
        : (resolver.presetName(raw) ?? tidyClassName(raw)).slice(0, CLASS_NAME_MAX).trim();
    const auto = renamed ? undefined : resolver.resolve(raw);
    const named = resolver.exact(ownName);
    if (auto) return { raw, riders: n, className: auto.name, by: auto.by, ownName };
    if (named) return { raw, riders: n, className: named, by: 'chosen', ownName: named };
    return { raw, riders: n, className: ownName, by: 'new', ownName };
  });
  // Classes this import would add, by name, before any merges.
  const ownClasses = () =>
    new Map(rows.filter((r) => r.by === 'new').map((r) => [norm(r.ownName), r.ownName]));
  // The desk's merges and leave-outs.
  const before = ownClasses();
  for (const r of rows) {
    const choice = find(choices.classes, r.raw);
    if (!choice) continue;
    const picked: unknown = choice[1];
    if (picked === null) Object.assign(r, { className: null, by: 'left_out' });
    else if (typeof picked === 'string') {
      const target = resolver.exact(picked) ?? before.get(norm(picked));
      if (target && norm(target) !== norm(r.className ?? '')) {
        Object.assign(r, { className: target, by: 'chosen' });
      }
    }
  }
  // A new class one or two letters from another class is merged into it, until undone.
  const size = (name: string) =>
    rows.filter((r) => norm(r.className ?? '') === norm(name)).reduce((a, r) => a + r.riders, 0);
  for (const r of [...rows].sort((a, b) => a.riders - b.riders)) {
    if (r.by !== 'new' || isIn(choices.own, r.raw)) continue;
    const candidates = [
      ...setup.classes.map((c) => c.name),
      ...[...ownClasses().values()].filter(
        (n) => norm(n) !== norm(r.ownName) && size(n) >= r.riders,
      ),
    ];
    const near = candidates.find((n) => isNearMiss(r.ownName, n));
    if (near) Object.assign(r, { className: near, by: 'near' });
  }
  // A merge into a class that is itself merged away keeps its own class instead.
  const finalOwn = ownClasses();
  const eventNames = new Set(setup.classes.map((c) => norm(c.name)));
  for (const r of rows) {
    const c = norm(r.className ?? '');
    if ((r.by === 'chosen' || r.by === 'near') && !eventNames.has(c) && !finalOwn.has(c)) {
      Object.assign(r, { className: r.ownName, by: 'new' });
    }
  }
  const added = ownClasses();
  // Merges offered, not made: the entry system's suggestion, or the name without "(…)".
  const suggestFor = (r: Row): string | undefined => {
    if (r.by !== 'new') return undefined;
    const exists = (n: string) => resolver.exact(n) ?? added.get(norm(n));
    const fromPreset = find(preset.class_suggestions, r.raw)?.[1].map(exists).find(Boolean);
    const plain = exists(tidyClass(r.raw));
    const s = fromPreset ?? (plain && norm(plain) !== norm(r.ownName) ? plain : undefined);
    return s && norm(s) !== norm(r.ownName) ? s : undefined;
  };
  const classes: ClassMatch[] = rows.map((r) => {
    const suggestion = suggestFor(r);
    return {
      raw: r.raw,
      riders: r.riders,
      className: r.className,
      by: r.by,
      isNew: r.className !== null && !eventNames.has(norm(r.className)),
      ownName: r.ownName,
      ...(suggestion && { suggestion }),
    };
  });
  const classOf = new Map(classes.map((c) => [norm(c.raw), c]));
  const keep = (c: ClassMatch) => !isIn(choices.dontKeep, c.raw);
  const newAliases = classes
    .filter((c) => (c.by === 'chosen' || c.by === 'near') && c.className && keep(c))
    .map((c) => ({ className: c.className ?? '', alias: c.raw }));
  const newClasses: NewClassPlan[] = [...added.values()].map((name) => {
    const members = classes.filter((c) => c.className === name);
    return {
      name,
      riders: members.reduce((a, c) => a + c.riders, 0),
      // Renamed: the entry-list name wouldn't find the class next time without an alias.
      aliases: members
        .filter(
          (c) =>
            c.by === 'new' &&
            norm(tidyClassName(c.raw)) !== norm(name) &&
            norm(resolver.presetName(c.raw) ?? '') !== norm(name),
        )
        .map((c) => c.raw),
    };
  });

  // 3. People: one per licence number (or name, without one), with their classes.
  const people = new Map<string, Person>();
  let merged = 0;
  for (const row of riders) {
    const match = classOf.get(norm(row.class ?? ''));
    if (match?.by === 'left_out') {
      skip('classes left out');
      continue;
    }
    const given = tidyName(row.given_name ?? '');
    const family = tidyName(row.family_name ?? '');
    const licence = cleanLicence(row.licence);
    const key = licence ? `L:${norm(licence)}` : `N:${norm(given)}|${norm(family)}`;
    const cls = match?.className ?? `?${row.class ?? ''}`;
    const number = parseNumber(row.number);
    const p = people.get(key);
    if (!p) {
      people.set(key, {
        key,
        given,
        family,
        ...(row.club ? { club: row.club } : {}),
        ...machineOf(row),
        ...(licence ? { licence } : {}),
        competitionStatus:
          competitionStatusRules.find((t) => t.m.test(row[t.m.field] ?? ''))?.competitionStatus ??
          'competitive',
        classes: [cls],
        ...(number !== undefined ? { number } : {}),
      });
    } else if (p.classes.includes(cls)) {
      merged++;
    } else {
      p.classes.push(cls);
    }
  }

  // 4. People entered in more than one class.
  const duplicates: Duplicate[] = [];
  for (const p of people.values()) {
    if (p.classes.length < 2 || p.classes.some((c) => c.startsWith('?'))) continue;
    const pick = choices.duplicates?.[p.key];
    const valid =
      pick !== undefined &&
      pick.length >= 1 &&
      pick.length <= 2 &&
      new Set(pick).size === pick.length &&
      pick.every((c) => p.classes.includes(c));
    duplicates.push({
      key: p.key,
      name: `${p.given} ${p.family}`.trim(),
      classes: [...p.classes],
      chosen: valid ? [...pick] : null,
    });
    if (valid) p.classes = [...pick];
  }

  // 5. People already in the event stay as they are.
  const known = new Set<string>();
  for (const e of existing) {
    for (const r of e.riders) {
      if (r.licence) known.add(`L:${norm(r.licence)}`);
      known.add(`N:${norm(r.givenName)}|${norm(r.familyName)}`);
    }
  }
  let alreadyEntered = 0;
  const toAdd: Person[] = [];
  for (const p of people.values()) {
    if (known.has(p.key) || known.has(`N:${norm(p.given)}|${norm(p.family)}`)) {
      alreadyEntered++;
    } else if (p.classes.every((c) => !c.startsWith('?'))) {
      // One class, or a duplicate the desk has decided (its classes are now the choice).
      if (p.classes.length === 1 || duplicates.some((d) => d.key === p.key && d.chosen)) {
        toAdd.push(p);
      }
    }
  }

  // 6. Numbers, in class order with the new classes in place.
  const after = withNewClasses(setup, newClasses);
  const order = new Map(classesFromSetup(after).map((c) => [c.name, c.order]));
  toAdd.sort(
    (a, b) =>
      (order.get(a.classes[0] ?? '') ?? 9000) - (order.get(b.classes[0] ?? '') ?? 9000) ||
      (a.classes[0] ?? '').localeCompare(b.classes[0] ?? '') ||
      a.family.localeCompare(b.family, 'en', { sensitivity: 'base' }) ||
      a.given.localeCompare(b.given, 'en', { sensitivity: 'base' }),
  );
  const notes: string[] = [];
  const taken = new Set(existing.map((e) => e.number));
  let numbering: ImportPlan['numbering'] = 'generated';
  if (preset.keep_numbers && toAdd.length > 0) {
    const nums = toAdd.map((p) => p.number);
    const ok =
      nums.every((n) => n !== undefined && !taken.has(n)) && new Set(nums).size === nums.length;
    if (ok) numbering = 'from_file';
    else
      notes.push(
        t(
          'core.importRenumbered',
          "The file's rider numbers are missing, repeated or already used, so tScore numbered the riders.",
        ),
      );
  }
  let next =
    existing.length > 0
      ? Math.max(...existing.map((e) => e.number)) + 1
      : (setup.event.first_rider_number ?? 1);
  const entries: EntryInput[] = toAdd.map((p) => {
    let number: number;
    if (numbering === 'from_file' && p.number !== undefined) number = p.number;
    else {
      while (taken.has(next)) next++;
      number = next++;
    }
    taken.add(number);
    const rider: PersonInput = {
      givenName: p.given,
      familyName: p.family,
      ...(p.licence ? { licence: p.licence } : {}),
    };
    return {
      number,
      riders: [rider],
      ...(p.club ? { club: p.club } : {}),
      ...(p.machine ? { machine: p.machine } : {}),
      competitionStatus: p.competitionStatus,
      status: 'riding',
      classes: p.classes,
    };
  });
  entries.sort((a, b) => a.number - b.number);

  if (existing.length > 0) {
    for (const c of newClasses) {
      notes.push(
        t(
          'core.importAddedClass',
          c.riders === 1
            ? 'Added class {{name}}, 1 rider.'
            : 'Added class {{name}}, {{count}} riders.',
          { name: c.name, count: c.riders },
        ),
      );
    }
  }
  const undecided = duplicates.filter((d) => d.chosen === null);
  return {
    source: list.source,
    rowsRead,
    // Reasons come from the presets (and 'no class'): a message key each, the English as fallback.
    skipped: [...skipped].map(([reason, count]) => ({
      reason: t(`core.skipReason_${reason.replace(/\W+/g, '_')}`, reason),
      count,
    })),
    classes,
    merged,
    duplicates,
    alreadyEntered,
    entries,
    numbering,
    notes,
    newAliases,
    newClasses,
    ready: undecided.length === 0 && entries.length > 0,
  };
}

function classResolver(setup: EventSetup, preset: ImportMapping) {
  const byName = new Map(setup.classes.map((c) => [norm(c.name), c.name]));
  const byAlias = new Map<string, string>();
  for (const c of setup.classes) for (const a of c.aliases ?? []) byAlias.set(norm(a), c.name);
  const presetAliases = new Map(
    Object.entries(preset.class_aliases ?? {}).map(([k, v]) => [norm(k), v]),
  );
  const exact = (name: string) => byName.get(norm(name));
  return {
    exact,
    /** The entry system's name for this class, for a new class (the event has none of its names). */
    presetName: (raw: string): string | undefined => presetAliases.get(norm(raw))?.[0],
    resolve(raw: string): { name: string; by: MatchedBy } | undefined {
      const n = norm(raw);
      const direct = byName.get(n);
      if (direct) return { name: direct, by: 'name' };
      const alias = byAlias.get(n);
      if (alias) return { name: alias, by: 'event_alias' };
      const fromPreset = presetAliases
        .get(n)
        ?.map(exact)
        .find((x) => x !== undefined);
      if (fromPreset) return { name: fromPreset, by: 'preset' };
      const tidy = byName.get(norm(tidyClassName(raw)));
      if (tidy) return { name: tidy, by: 'tidy' };
      return undefined;
    },
  };
}

/**
 * "Trial 4+ (C+ Grade)" → "Trial 4 Plus": the name with every "(…)" taken out. Only used to
 * offer a merge: "Veterans (55 Plus)" is a class of its own, not Veterans.
 */
export function tidyClass(raw: string): string {
  return withoutBracketed(raw)
    .replace(/\b(\d)\s*\+/g, '$1 Plus')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Text with every "(...)" group taken out, nested groups included; a "(" that is never closed
 * stays. One pass, so an entry list's cell full of "(" can't stall the import the way a
 * backtracking regex would (code scanning alert 1).
 */
function withoutBracketed(raw: string): string {
  const out: string[] = [];
  const opens: number[] = [];
  for (const ch of raw) {
    if (ch === '(') {
      opens.push(out.length);
      out.push(ch);
    } else if (ch === ')' && opens.length > 0) {
      out.length = opens.pop() ?? out.length;
    } else {
      out.push(ch);
    }
  }
  return out.join('');
}

/** Spaces tidied; a name typed all in capitals or all in lower case gets capitals. */
/**
 * The rider's machine from an entry-list row: the machine column, or make and model joined
 * ("Beta" + "Evo 300"), without repeating the make when the model already starts with it.
 */
export function machineOf(row: Pick<SourceRow, 'machine' | 'machine_make' | 'machine_model'>): {
  machine?: string;
} {
  const tidy = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
  let machine = tidy(row.machine);
  if (!machine) {
    const make = tidy(row.machine_make);
    const model = tidy(row.machine_model);
    machine =
      make && model.toLowerCase().startsWith(make.toLowerCase())
        ? model
        : `${make} ${model}`.trim();
  }
  machine = machine.slice(0, MACHINE_MAX).trim();
  return machine ? { machine } : {};
}

export function tidyName(raw: string): string {
  const s = raw.trim().replace(/\s+/g, ' ');
  if (!/[a-z]/i.test(s) || (s !== s.toUpperCase() && s !== s.toLowerCase())) return s;
  return s
    .toLowerCase()
    .replace(/(^|[\s'’-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/** A licence number has a digit in it; "None", "N/A" and blanks don't count. */
function cleanLicence(raw: string | undefined): string | undefined {
  const s = raw?.trim().replace(/\s+/g, '');
  return s && /\d/.test(s) ? s : undefined;
}

function parseNumber(raw: string | undefined): number | undefined {
  if (!raw || !/^\d{1,5}$/.test(raw.trim())) return undefined;
  const n = Number(raw.trim());
  return n >= 1 ? n : undefined;
}
