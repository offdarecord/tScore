/**
 * Card profiles shipped with tScore (presets/card-profiles/, ADR 0008, issue #105): each
 * scorecard design as data, checked against its schema when loaded.
 */
import cbrV1 from '../../../presets/card-profiles/cbr-v1.json';
import nzSouth15 from '../../../presets/card-profiles/nz-south-15.json';
import regional16 from '../../../presets/card-profiles/regional-16.json';
import tas15 from '../../../presets/card-profiles/tas-15.json';
import tasSmall15 from '../../../presets/card-profiles/tas-small-15.json';
import type { CardProfile, Thresholds } from './generated/card-profile.js';
import { validateCardProfileSchema } from './generated/validators.js';
import { checkSchema } from './validation.js';

export type {
  CardProfile,
  Column as CardColumn,
  Thresholds as CardThresholds,
  TunedFrom as CardTunedFrom,
} from './generated/card-profile.js';

/** Check a profile against its schema and the rules the schema can't express. */
export function checkCardProfile(data: unknown): CardProfile {
  const r = checkSchema<CardProfile>(validateCardProfileSchema, data);
  if (!r.ok) {
    throw new Error(
      `Card profile is not valid: ${r.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`,
    );
  }
  const p = r.value;
  const scores = p.columns.map((c) => c.score);
  if (new Set(scores).size !== scores.length) {
    throw new Error(`Card profile ${p.id}: two columns stand for the same score.`);
  }
  const across = p.columns.map((c) => c.across);
  if (new Set(across).size !== across.length) {
    throw new Error(`Card profile ${p.id}: two columns are in the same place.`);
  }
  // A wrong auto-accept is the expensive error: a profile that ever made one can't be trusted.
  if (p.trust === 'trusted' && p.thresholds.tuned_from.wrong_auto_accepts > 0) {
    throw new Error(
      `Card profile ${p.id}: its thresholds read a wrong score, so it can only be assisted.`,
    );
  }
  // A card type marked with a pen isn't read by the camera (ADR 0019), so it's never trusted.
  if (p.trust === 'trusted' && !readByCamera(p)) {
    throw new Error(
      `Card profile ${p.id}: its ${p.marking_style} marks aren't read, so it can't be trusted.`,
    );
  }
  return p;
}

export type MarkingStyle = CardProfile['marking_style'];

/**
 * Whether the scan desk reads a card type with the camera: punched cards only (ADR 0019). A card
 * type marked with a pen (`pen-hole` or `ink`, from earlier versions) is kept, so events set up
 * with it still open, but its cards are typed in on Manual entry.
 */
export function readByCamera(profile: Pick<CardProfile, 'marking_style'>): boolean {
  return profile.marking_style === 'punch';
}

/**
 * Starting thresholds for a new card type (#104): a cell is read as change from the blank card
 * (0 = as blank, 1 = black right across it), so the printed digit doesn't count. A punched hole
 * shows the black backing across the whole cell: the regional card's tuned values
 * (presets/card-profiles/regional-16.json).
 */
export const PUNCH_THRESHOLDS: Readonly<
  Pick<Thresholds, 'mark' | 'confidence_gap' | 'colour_channel'>
> = { mark: 0.55, confidence_gap: 0.2, colour_channel: 'luma' };

/**
 * Built-in profiles; the first is the default. VIC 16 sections (`regional-16`) and, from 0.9.0
 * (#241), TAS 15 sections (`tas-15`), trusted since 0.9.5 on its record of 123 real cards with
 * no wrong score (#338). ACT 10 sections (`cbr-v1`), the Trials Club of Canberra's pen-marked
 * card (#398), is retired (see {@link isRetiredCardType}). NZ South Island 15 sections
 * (`nz-south-15`, 0.9.12) is a punched card with no black column, found by its outline and print
 * (#130); assisted until it has a record on real cards. TAS small 15 sections (`tas-small-15`,
 * 0.9.14) is Tasmania's smaller 15-row card with a black column, used beside TAS 15 sections at
 * the same event; assisted until it has a record on real cards.
 */
export const CARD_PROFILES: readonly CardProfile[] = [
  regional16,
  tas15,
  cbrV1,
  nzSouth15,
  tasSmall15,
].map(checkCardProfile);

export const DEFAULT_CARD_PROFILE = 'regional-16';

/**
 * Built-in card types tScore no longer offers: the Canberra card is marked with a pen, which isn't
 * read (ADR 0019). They stay built in, so an event already set up with one still opens and works.
 */
const RETIRED_CARD_TYPES: readonly string[] = ['cbr-v1'];

/** Whether a card type is kept only for the events that already use it, and not offered. */
export function isRetiredCardType(id: string): boolean {
  return RETIRED_CARD_TYPES.includes(canonicalCardType(id));
}

/**
 * Ids a built-in card type had before it came with tScore (#241): events and cards saved with
 * the imported copy name it by its old id, and are read as the built-in one.
 */
export const CARD_PROFILE_ALIASES: Readonly<Record<string, string>> = {
  'tmtc-15-sections-take-2': 'tas-15',
  // Set up from one photo before it came built in (17 Dec 2026).
  'nz-south-15-sections': 'nz-south-15',
  // Set up from one photo before it came built in (19 Dec 2026).
  'tmtc-small-15-sections': 'tas-small-15',
};

/** The id a card type goes by now: a built-in's old id (see {@link CARD_PROFILE_ALIASES}) is its own. */
export function canonicalCardType(id: string): string {
  return Object.hasOwn(CARD_PROFILE_ALIASES, id) ? (CARD_PROFILE_ALIASES[id] as string) : id;
}

/** The profile with this id (the default when not set), or undefined when it's unknown. */
export function cardProfile(
  id: string | undefined,
  profiles: readonly CardProfile[] = CARD_PROFILES,
): CardProfile | undefined {
  const want = canonicalCardType(id ?? DEFAULT_CARD_PROFILE);
  return profiles.find((p) => p.id === want);
}

/**
 * Real cards a built-in card type must have read, with no wrong score, before it's trusted
 * (#338). A test ties each built-in type's `trust` to its testing record, so the two can't drift.
 * `trust` is a record of testing only: whether clear cards save by themselves is the scan desk's
 * choice (its automatic saving switch), the same for every card type.
 */
export const REAL_CARDS_TO_TRUST = 100;

/**
 * Built-in card types that keep their trusted flag until a real-card run is recorded (#338).
 * VIC 16 was tuned on drawn cards before the evidence rule, and isn't locked without a real run.
 */
export const AWAITING_REAL_RUN: readonly string[] = ['regional-16'];

/** What a built-in card type's testing record earns it (#338). */
export function trustFromRecord(
  tuned: CardProfile['thresholds']['tuned_from'],
): CardProfile['trust'] {
  return tuned.source === 'real' &&
    tuned.cards >= REAL_CARDS_TO_TRUST &&
    tuned.wrong_auto_accepts === 0
    ? 'trusted'
    : 'assisted';
}

/** The part of an event's setup that says which card types it accepts. */
export interface EventCardTypes {
  readonly card_profile?: string;
  readonly card_profiles?: readonly string[];
}

/**
 * The card types an event accepts (#150): its list when observers may use more than one card
 * stock, or else just its one card type. In the order the setup gives them, each by the id it
 * goes by now.
 */
export function acceptedCardTypes(event: EventCardTypes): string[] {
  const ids = event.card_profiles?.length
    ? event.card_profiles
    : [event.card_profile ?? DEFAULT_CARD_PROFILE];
  return [...new Set(ids.map(canonicalCardType))];
}

/** The event's default card type: it wins when a card matches two accepted types equally. */
export function defaultCardType(event: EventCardTypes): string {
  return event.card_profile
    ? canonicalCardType(event.card_profile)
    : (acceptedCardTypes(event)[0] ?? DEFAULT_CARD_PROFILE);
}

/**
 * The scores a card of this type can hold, among the event's score values (in their order): what
 * Manual entry and the review queue offer for it. All the event's values when the card's columns
 * match none of them.
 */
export function cardScoreValues(
  profile: Pick<CardProfile, 'columns'> | undefined,
  eventValues: readonly number[],
): number[] {
  if (!profile) return [...eventValues];
  const onCard = new Set(profile.columns.map((c) => c.score));
  const values = eventValues.filter((v) => onCard.has(v));
  return values.length ? values : [...eventValues];
}

/** The longest name a card type can have (the profile schema's limit). */
export const CARD_TYPE_NAME_MAX = 120;

/**
 * What's wrong with a new name for a card type (#153), or null when it will do: names must be
 * non-empty, fit the profile, and differ from every other card type's on this laptop (ignoring
 * case and spaces at the ends). `id` is the card type being renamed: its own name is no clash.
 */
export function cardTypeNameProblem(
  name: string,
  known: readonly { readonly profile: Pick<CardProfile, 'id' | 'name'> }[],
  id: string,
): 'empty' | 'tooLong' | 'taken' | null {
  const trimmed = name.trim();
  if (!trimmed) return 'empty';
  if (trimmed.length > CARD_TYPE_NAME_MAX) return 'tooLong';
  const key = trimmed.toLocaleLowerCase();
  const taken = known.some(
    (k) => k.profile.id !== id && k.profile.name.trim().toLocaleLowerCase() === key,
  );
  return taken ? 'taken' : null;
}
