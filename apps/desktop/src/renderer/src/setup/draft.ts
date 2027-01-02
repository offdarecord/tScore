/**
 * The Event setup form edits a "draft": the setup in the shape the form needs (text boxes hold
 * strings, days are a list). `toSetup` turns it back into `tscore.event_setup/1`, keeping
 * everything the form doesn't show (event id, tie-breaks, labels, aliases …) from the original.
 */
import {
  acceptedCardTypes,
  asksLap2Start,
  CARD_PROFILES,
  cardsOfDay,
  cardProfile,
  classDefaults,
  compareClassNames,
  DEFAULT_CARD_PROFILE,
  DEFAULT_OVERDUE_MARGIN_MINUTES,
  defaultCardType,
  isEventCode,
  isJuniorClassName,
  validateEventSetup,
  type CardProfile,
  type EventSetup,
  type EventSetupTypes,
  type Lap2Start,
  type ValidationIssue,
  rowsForTwoLaps,
  gateTieBreaks,
  colourFields,
  colourFrom,
  type ClassColour,
} from '@tscore/core';
import { DEFAULT_DATE_REGION } from '../../../shared/i18n';
import i18next from '../i18n';

type Class = EventSetupTypes.Class;
type Session = 'full' | 'am' | 'pm';
/** A class's colour as the desk chose it, or "none" for no colour. */
export type ClassLineChoice = ClassColour | 'none';

/** How a choice of colour is kept in the setup. */
export function lineFields(
  line: ClassLineChoice | undefined,
): Pick<Class, 'line' | 'colour' | 'colour_name'> {
  return line === 'none' ? { line } : colourFields(line);
}

export interface DraftClassDay {
  sections: string;
  laps: string;
  session: Session;
}

export interface DraftClass {
  /** Stable key for React while names are being edited. */
  key: string;
  name: string;
  /** Explicitly ticked or unticked; `undefined` follows the class name. */
  junior: boolean | undefined;
  /** The desk's choice of colour ("none" for no colour); `undefined` follows the class name. */
  line: ClassLineChoice | undefined;
  /** One per event day. */
  days: DraftClassDay[];
  /** The class as loaded, so fields the form doesn't show are kept. */
  original?: Class;
  /** Added from the catalogue as a class that isn't scored (minders). */
  unscored?: true;
}

export interface DraftSection {
  name: string;
  observer: string;
}

export interface DraftDay {
  date: string;
  startTime: string;
  /** Section names and observers, index 0 = section 1. Empty strings where nothing's entered. */
  sections: DraftSection[];
}

export interface DraftOfficial {
  /** Stable key for React while rows are being edited. */
  key: string;
  role: string;
  name: string;
}

export interface Draft {
  name: string;
  code: string;
  club: string;
  firstNumber: string;
  direction: 'low_wins' | 'high_wins';
  /** Minutes past the class's average lap before a rider is overdue. */
  overdueMargin: string;
  days: DraftDay[];
  classes: DraftClass[];
  officials: DraftOfficial[];
  /** Print the thank-you block on the results PDF. */
  thanks: boolean;
  /** Use class colours: shown beside each class's name on results. */
  lines: boolean;
  /** The card types the event accepts (#150): profile ids, in the order shown. */
  cardTypes: string[];
  /** The default card type: it wins when a card matches two types equally. */
  defaultCardType: string;
  /** The language the event publishes in (#310); '' for the screens' language. */
  resultsLanguage: string;
  /** The region its printed dates follow (#65), e.g. "AU". */
  dateRegion: string;
  /** Two laps on one card (#513): on, or off for a card per lap (the usual). */
  twoLapsOnCard: boolean;
  /** With two laps on one card: where lap 2's section 1 is punched; '' until it's chosen. */
  lap2Start: Lap2Start | '';
}

export const MAX_DAYS = 3;
const DEFAULT_START = '10:15';
let nextKey = 0;
const newKey = () => `c${++nextKey}`;

/**
 * The form's copy of a setup. `newRegion`: the region a setup without one starts with (#65), the
 * laptop's for a new event; an older event without one keeps printing Australian dates.
 */
export function toDraft(setup: EventSetup, newRegion: string = DEFAULT_DATE_REGION): Draft {
  const days = setup.days.map((d) => {
    const sections: DraftSection[] = [];
    for (const s of d.section_details ?? []) {
      while (sections.length < s.section) sections.push({ name: '', observer: '' });
      sections[s.section - 1] = { name: s.name ?? '', observer: s.observer ?? '' };
    }
    return { date: d.date ?? '', startTime: d.start_time ?? DEFAULT_START, sections };
  });
  return {
    name: setup.event.name,
    code: setup.event.code,
    club: setup.event.club ?? '',
    firstNumber: String(setup.event.first_rider_number ?? 1),
    direction: setup.scoring?.direction ?? 'low_wins',
    overdueMargin: String(setup.overdue_margin_minutes ?? DEFAULT_OVERDUE_MARGIN_MINUTES),
    days,
    classes: setup.classes.map((c) => ({
      key: newKey(),
      name: c.name,
      junior: c.junior,
      line: c.line === 'none' ? 'none' : colourFrom({ ...c, line: c.line }),
      days: days.map((_, i) => {
        const cd = c.days[String(i + 1)];
        return {
          sections: String(cd?.sections ?? 0),
          laps: String(cd?.laps ?? 0),
          session: cd?.session ?? 'full',
        };
      }),
      original: c,
    })),
    officials: (setup.officials ?? []).map((o) => ({ key: newKey(), role: o.role, name: o.name })),
    thanks: setup.thanks_on_results ?? true,
    lines: setup.line_colours_on_results ?? true,
    cardTypes: acceptedCardTypes(setup.event),
    defaultCardType: defaultCardType(setup.event),
    resultsLanguage: setup.event.results_language ?? '',
    dateRegion: setup.event.date_region ?? newRegion,
    twoLapsOnCard: setup.event.laps_on_card === 2,
    lap2Start: setup.event.lap2_start ?? '',
  };
}

export function newOfficial(): DraftOfficial {
  return { key: newKey(), role: '', name: '' };
}

/** How many sections a day has: the most any class rides that day. */
export function sectionsOnDay(draft: Draft, day: number): number {
  return Math.max(0, ...draft.classes.map((c) => whole(c.days[day]?.sections ?? '') || 0));
}

/** Is this class junior, as the tick box shows it? */
export function isJunior(c: DraftClass): boolean {
  return c.junior ?? isJuniorClassName(c.name);
}

/** An empty row for a class, riding what most of the other classes ride. */
export function newClass(draft: Draft): DraftClass {
  return {
    key: newKey(),
    name: '',
    junior: undefined,
    line: undefined,
    days: usualClassDays(draft),
  };
}

/** What a scored class rides each day: what most of the draft's scored classes ride. */
function usualClassDays(draft: Draft): DraftClassDay[] {
  return draft.days.map((_, j) => {
    const seen = new Map<string, { n: number; v: DraftClassDay }>();
    for (const c of draft.classes) {
      const v = c.days[j];
      if (!v || c.unscored || c.original?.scored === false || !(whole(v.laps) > 0)) continue;
      if (Number.isNaN(whole(v.sections))) continue;
      const k = `${whole(v.sections)}/${whole(v.laps)}/${v.session}`;
      seen.set(k, { n: (seen.get(k)?.n ?? 0) + 1, v });
    }
    const best = [...seen.values()].sort((a, b) => b.n - a.n)[0]?.v;
    return best ? { ...best } : { sections: '10', laps: '4', session: 'full' };
  });
}

/**
 * The draft with these catalogue classes added (#380). Each goes before the first class the
 * catalogue puts after it, rides what most of the other classes ride, and takes the catalogue's
 * settings (junior, not scored). A name the draft already has is skipped.
 */
export function withCatalogueClasses(draft: Draft, names: readonly string[]): Draft {
  const have = new Set(draft.classes.map((c) => c.name.trim().toLowerCase()));
  const usual = usualClassDays(draft);
  const classes = [...draft.classes];
  for (const name of [...names].sort((a, b) => compareClassNames(a, b))) {
    if (have.has(name.toLowerCase())) continue;
    have.add(name.toLowerCase());
    const defaults = classDefaults(name);
    const unscored = defaults.scored === false;
    const c: DraftClass = {
      key: newKey(),
      name,
      junior: defaults.junior ? true : undefined,
      line: undefined,
      days: usual.map((u) => (unscored ? { sections: '0', laps: '0', session: 'full' } : { ...u })),
      ...(unscored && { unscored: true }),
    };
    const at = classes.findIndex(
      (x) => x.name.trim() !== '' && compareClassNames(x.name.trim(), name) > 0,
    );
    classes.splice(at === -1 ? classes.length : at, 0, c);
  }
  return { ...draft, classes };
}

/** Change the number of days, keeping what's entered for the days that stay. */
export function withDayCount(draft: Draft, count: number): Draft {
  const resize = <T>(list: T[], make: (i: number) => T) =>
    Array.from({ length: count }, (_, i) => list[i] ?? make(i));
  return {
    ...draft,
    days: resize(draft.days, (i) => ({
      date: nextDate(draft.days[i - 1]?.date ?? ''),
      startTime: draft.days[0]?.startTime ?? DEFAULT_START,
      sections: [],
    })),
    classes: draft.classes.map((c) => ({
      ...c,
      days: resize(c.days, () => ({
        ...(c.days[0] ?? { sections: '10', laps: '4', session: 'full' }),
      })),
    })),
  };
}

function nextDate(date: string): string {
  const t = Date.parse(`${date}T00:00:00Z`);
  return Number.isNaN(t) ? '' : new Date(t + 86_400_000).toISOString().slice(0, 10);
}

/** A whole number from a text box, or NaN (so validation reports it). */
export function whole(text: string): number {
  return /^\s*\d+\s*$/.test(text) ? Number(text) : Number.NaN;
}

export function toSetup(draft: Draft, base: EventSetup): EventSetup {
  const club = draft.club.trim();
  const event = {
    ...base.event,
    name: draft.name.trim(),
    code: draft.code.trim(),
    first_rider_number: whole(draft.firstNumber),
  };
  if (club) event.club = club;
  else delete event.club;
  if (draft.resultsLanguage) event.results_language = draft.resultsLanguage;
  else delete event.results_language;
  event.date_region = draft.dateRegion;
  // One card type is kept as before (card_profile alone); more than one are listed (#150).
  const preferred = draft.cardTypes.includes(draft.defaultCardType)
    ? draft.defaultCardType
    : (draft.cardTypes[0] ?? DEFAULT_CARD_PROFILE);
  if (preferred !== DEFAULT_CARD_PROFILE || base.event.card_profile !== undefined) {
    event.card_profile = preferred;
  }
  if (draft.cardTypes.length > 1) event.card_profiles = [...draft.cardTypes];
  else delete event.card_profiles;
  // Two laps on one card (#513): off leaves the event as it always was.
  if (draft.twoLapsOnCard) event.laps_on_card = 2;
  else delete event.laps_on_card;
  if (draft.twoLapsOnCard && draft.lap2Start) event.lap2_start = draft.lap2Start;
  else delete event.lap2_start;

  const scoring: NonNullable<EventSetup['scoring']> = { ...base.scoring };
  // A gate trial (ADR 0018): highest total wins, each section is the sum of the gates punched,
  // and ties go to most 11s, working down. Back to a normal trial, the gate tie-breaks go too.
  const gateTies = gateTieBreaks(scoring.score_values ?? [0, 1, 2, 3, 5]);
  const sameTies = (a: readonly string[] | undefined) => a?.join() === gateTies.join();
  if (draft.direction === 'high_wins') {
    scoring.direction = 'high_wins';
    scoring.section_rule = 'sum_of_gates';
    scoring.tie_breaks = gateTies;
  } else {
    delete scoring.direction;
    delete scoring.section_rule;
    if (sameTies(scoring.tie_breaks)) delete scoring.tie_breaks;
  }

  const margin = whole(draft.overdueMargin);
  // Classes keep their orders while those follow the form's rows; otherwise the rows decide.
  const wanted = draft.classes.map((c, i) => c.original?.order ?? (i + 1) * 10);
  const inOrder = wanted.every((o, i) => i === 0 || o > (wanted[i - 1] ?? 0));
  const setup: EventSetup = {
    ...base,
    event,
    scoring,
    overdue_margin_minutes: margin,
    days: draft.days.map((d, i) => {
      const details = d.sections
        .map((s, k) => ({ section: k + 1, name: s.name.trim(), observer: s.observer.trim() }))
        .filter((s) => s.name || s.observer)
        .map((s) => ({
          section: s.section,
          ...(s.name && { name: s.name }),
          ...(s.observer && { observer: s.observer }),
        }));
      return {
        day: i + 1,
        ...(d.date && { date: d.date }),
        start_time: d.startTime,
        ...(details.length > 0 && { section_details: details }),
      };
    }),
    classes: draft.classes.map((c, i) => {
      const days: Class['days'] = {};
      c.days.forEach((d, j) => {
        days[String(j + 1)] = {
          sections: whole(d.sections),
          laps: whole(d.laps),
          ...(d.session !== 'full' && { session: d.session }),
        };
      });
      const ridesLaps = c.days.some((d) => whole(d.laps) > 0);
      const cls: Class = {
        ...c.original,
        name: c.name.trim(),
        order: inOrder ? (wanted[i] ?? (i + 1) * 10) : (i + 1) * 10,
        days,
      };
      // A class that rides no laps (minders) stays unscored; one given laps becomes scored.
      if ((c.original?.scored === false || c.unscored) && !ridesLaps) cls.scored = false;
      else delete cls.scored;
      if (c.junior === undefined) delete cls.junior;
      else cls.junior = c.junior;
      delete cls.line;
      delete cls.colour;
      delete cls.colour_name;
      Object.assign(cls, lineFields(c.line));
      return cls;
    }),
  };
  if (Object.keys(scoring).length === 0) delete setup.scoring;
  const officials = draft.officials
    .map((o) => ({ role: o.role.trim(), name: o.name.trim() }))
    .filter((o) => o.role || o.name);
  if (officials.length) setup.officials = officials;
  else delete setup.officials;
  if (draft.lines) delete setup.line_colours_on_results;
  else setup.line_colours_on_results = false;
  if (draft.thanks) delete setup.thanks_on_results;
  else setup.thanks_on_results = false;
  return setup;
}

/** One problem, said for the desk, and which field it belongs to. */
export interface Problem {
  /** e.g. `event.name`, `days[0].date`, `classes[2].days.1.sections`. */
  readonly field: string;
  readonly message: string;
}

/**
 * Everything wrong with the draft, in plain words. The form's own checks come first (they speak
 * the form's language); then whatever else the full setup validation finds.
 */
export function problems(
  draft: Draft,
  base: EventSetup,
  /** The card types on this laptop (#150). */
  laptop: readonly CardProfile[] = CARD_PROFILES,
): Problem[] {
  const out: Problem[] = [];
  const add = (field: string, message: string) => out.push({ field, message });
  const t = i18next.t;

  if (!draft.name.trim()) add('event.name', t('setupProblems.name'));
  if (!isEventCode(draft.code.trim())) add('event.code', t('setupProblems.code'));
  const first = whole(draft.firstNumber);
  if (!(first >= 1 && first <= 9999))
    add('event.first_rider_number', t('setupProblems.firstNumber'));
  const margin = whole(draft.overdueMargin);
  if (!(margin >= 5 && margin <= 240)) add('overdue_margin_minutes', t('setupProblems.overdue'));
  draft.days.forEach((d, i) => {
    if (!d.date)
      add(
        `days[${i}].date`,
        draft.days.length > 1
          ? t('setupProblems.dayDate', { day: i + 1 })
          : t('setupProblems.date'),
      );
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.startTime))
      add(`days[${i}].start_time`, t('setupProblems.start'));
  });
  if (draft.cardTypes.length === 0) add('event.card_profiles', t('setupProblems.noCardType'));
  // Every card type the event accepts must have a row for each section: the smallest decides.
  const smallest = smallestCard(draft.cardTypes, laptop);
  const rows = smallest?.rows ?? 16;
  // Two laps on one card (#513): where lap 2 starts is asked when a lap is shorter than half.
  if (draft.twoLapsOnCard && !draft.lap2Start && lap2Asked(draft, rows))
    add('event.lap2_start', t('setupProblems.lap2Start'));
  const card =
    !smallest || smallest.id === DEFAULT_CARD_PROFILE
      ? t('setupProblems.regionalCard')
      : t('setupProblems.namedCard', { name: smallest.name });
  if (draft.classes.length === 0) add('classes', t('setupProblems.noClasses'));
  const seen = new Set<string>();
  draft.classes.forEach((c, i) => {
    const name = c.name.trim();
    const label = name || t('setupProblems.classN', { n: i + 1 });
    if (!name) add(`classes[${i}].name`, t('setupProblems.className', { label }));
    else if (seen.has(name.toLowerCase()))
      add(`classes[${i}].name`, t('setupProblems.twice', { name }));
    seen.add(name.toLowerCase());
    c.days.forEach((d, j) => {
      const day = draft.days.length > 1 ? t('setupProblems.onDay', { day: j + 1 }) : '';
      const laps = whole(d.laps);
      const sections = whole(d.sections);
      if (!(laps >= 0 && laps <= 10))
        add(`classes[${i}].days.${j + 1}.laps`, t('setupProblems.laps', { label, day }));
      else if (laps > 0 && !(sections >= 1))
        add(
          `classes[${i}].days.${j + 1}.sections`,
          t('setupProblems.noSections', { label, laps, day }),
        );
      // Until a card type is chosen there are no rows to count.
      else if (draft.cardTypes.length > 0 && laps > 0 && sections > rows)
        add(
          `classes[${i}].days.${j + 1}.sections`,
          t('setupProblems.tooMany', { label, sections, day, card, rows }),
        );
      else if (
        draft.twoLapsOnCard &&
        laps >= 2 &&
        rowsForTwoLaps(sections, rows, draft.lap2Start || undefined) > rows
      )
        add(
          `classes[${i}].days.${j + 1}.sections`,
          t('setupProblems.twoLapsTooMany', {
            label,
            sections,
            day,
            card,
            rows,
            needed: rowsForTwoLaps(sections, rows, draft.lap2Start || undefined),
          }),
        );
    });
  });
  draft.officials.forEach((o, i) => {
    const role = o.role.trim();
    const name = o.name.trim();
    if (name && !role) add(`officials[${i}].role`, t('setupProblems.role', { name }));
    if (role && !name) add(`officials[${i}].name`, t('setupProblems.officialName', { role }));
  });
  if (out.length === 0 && !draft.classes.some((c) => c.days.some((d) => whole(d.laps) > 0)))
    add('classes', t('setupProblems.noLaps'));
  if (out.length) return out;

  // Anything else (rare: rules the form doesn't check itself).
  const r = validateEventSetup(toSetup(draft, base), laptop);
  return r.ok
    ? []
    : r.issues.map((i: ValidationIssue) => ({ field: i.path, message: sentence(i.message) }));
}

/** The accepted card type with the fewest rows: it decides how many sections fit. */
export function smallestCard(
  cardTypes: readonly string[],
  laptop: readonly CardProfile[] = CARD_PROFILES,
): CardProfile | undefined {
  let smallest: CardProfile | undefined;
  for (const id of cardTypes) {
    const p = cardProfile(id, laptop);
    if (p && (!smallest || p.rows < smallest.rows)) smallest = p;
  }
  return smallest;
}

function sentence(s: string): string {
  const t = s.charAt(0).toUpperCase() + s.slice(1);
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

/**
 * Labels the event needs for this class: riders × cards over all days, a card being a lap, or
 * two laps with two laps on one card (#513).
 */
export function labelsFor(c: DraftClass, riders: number, twoLapsOnCard = false): number {
  return (
    riders *
    c.days.reduce((n, d) => n + cardsOfDay(whole(d.laps) || 0, twoLapsOnCard ? 2 : 1).length, 0)
  );
}

/**
 * With two laps on one card (#513): a class riding two or more laps whose lap is shorter than
 * half the card, so lap 2 could start on either of two rows. The first such class's sections, or
 * null when there's nothing to ask.
 */
export function lap2Asked(draft: Draft, rows: number): number | null {
  for (const c of draft.classes) {
    for (const d of c.days) {
      const sections = whole(d.sections);
      if (whole(d.laps) >= 2 && asksLap2Start(sections, rows)) return sections;
    }
  }
  return null;
}
