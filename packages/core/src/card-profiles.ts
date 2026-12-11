/**
 * Card profiles shipped with tScore (presets/card-profiles/, ADR 0008, issue #105): each
 * scorecard design as data, checked against its schema when loaded.
 */
import cbrV1 from '../../../presets/card-profiles/cbr-v1.json';
import regional16 from '../../../presets/card-profiles/regional-16.json';
import tas15 from '../../../presets/card-profiles/tas-15.json';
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
  // Pen and ink marks are tuned on drawn cards only until real ones arrive (#129): a person
  // confirms every card read with them.
  if (
    p.trust === 'trusted' &&
    p.marking_style !== 'punch' &&
    p.thresholds.tuned_from.source !== 'real'
  ) {
    throw new Error(
      `Card profile ${p.id}: ${p.marking_style} marks aren't tuned on real cards yet, so it can only be assisted.`,
    );
  }
  return p;
}

export type MarkingStyle = CardProfile['marking_style'];

/**
 * Starting thresholds for each way observers mark a card (#104), for a new profile. A cell is
 * read as change from the blank card (0 = as blank, 1 = black right across it), so the printed
 * digit doesn't count.
 *
 * - punch: a hole shows the black backing across the whole cell; the regional card's tuned
 *   values (presets/card-profiles/regional-16.json).
 * - pen-hole: a small, ragged hole covers part of the cell, so less change counts as a mark.
 *   Give the profile a cell radius about the size of a pen hole.
 * - ink: ink is never as dark as the backing. Brightness (luma) sees black, blue and red ink;
 *   a profile can choose one colour instead (red sees blue ink most strongly, but not red ink).
 *
 * Pen-hole and ink values are tuned on drawn cards only; real cards tune them in #129.
 */
export const MARKING_STYLE_THRESHOLDS: Readonly<
  Record<MarkingStyle, Readonly<Pick<Thresholds, 'mark' | 'confidence_gap' | 'colour_channel'>>>
> = {
  punch: { mark: 0.55, confidence_gap: 0.2, colour_channel: 'luma' },
  'pen-hole': { mark: 0.25, confidence_gap: 0.1, colour_channel: 'luma' },
  ink: { mark: 0.35, confidence_gap: 0.12, colour_channel: 'luma' },
};

/**
 * Built-in profiles; the first is the default. VIC 16 sections (`regional-16`) and, from 0.9.0
 * (#241), TAS 15 sections (`tas-15`), trusted since 0.9.5 on its record of 123 real cards with
 * no wrong score (#338). ACT 10 sections (`cbr-v1`), the Trials Club of Canberra's pen-marked
 * card (#398), set up from its white blank card; assisted until it's tested on real cards.
 */
export const CARD_PROFILES: readonly CardProfile[] = [regional16, tas15, cbrV1].map(
  checkCardProfile,
);

export const DEFAULT_CARD_PROFILE = 'regional-16';

/**
 * Ids a built-in card type had before it came with tScore (#241): events and cards saved with
 * the imported copy name it by its old id, and are read as the built-in one.
 */
export const CARD_PROFILE_ALIASES: Readonly<Record<string, string>> = {
  'tmtc-15-sections-take-2': 'tas-15',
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
 * Whether a clearly read card of this profile may be saved without a person looking. Only a
 * trusted profile's cards can be; an assisted profile's reading is a suggestion to confirm.
 */
export function canAutoAccept(profile: Pick<CardProfile, 'trust'>): boolean {
  return profile.trust === 'trusted';
}

/**
 * Real cards a built-in card type must have read, with no wrong score, before it's trusted
 * (#338). A test ties each built-in type's `trust` to its testing record, so the two can't drift.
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

/** Why a card type's clear cards can't save by themselves (#338). */
export type NotTrustedReason = 'wrong-read' | 'drawn-only' | 'few-real' | 'added-here';

/**
 * The true reason a card type isn't trusted, or null when it is: a wrong score in testing,
 * testing on drawn cards only, too few real cards, or (a type added on this laptop) not yet
 * trusted here.
 */
export function notTrustedReason(
  profile: Pick<CardProfile, 'trust' | 'thresholds'>,
  builtIn: boolean,
): NotTrustedReason | null {
  if (profile.trust === 'trusted') return null;
  const tuned = profile.thresholds.tuned_from;
  if (tuned.wrong_auto_accepts > 0) return 'wrong-read';
  if (!builtIn) return 'added-here';
  if (tuned.source !== 'real') return 'drawn-only';
  return 'few-real';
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

/**
 * Cards in a row a person confirmed at the scan desk with no change, every row read with a
 * clear margin, before tScore offers to trust a card type set up on this laptop (#186). Set on
 * real cards as they come in.
 */
export const TRUST_RUN = 20;

/**
 * A row's margin counts as clear for the trust run when it is at least this many times the
 * profile's confidence gap (the least margin a row is read with at all).
 */
export const TRUST_MARGIN_TIMES = 1.5;

/** Whether a reading's rows all have a clear margin for the trust run. */
export function clearForTrust(
  margins: readonly number[],
  profile: Pick<CardProfile, 'thresholds'>,
): boolean {
  const least = profile.thresholds.confidence_gap * TRUST_MARGIN_TIMES;
  return margins.length > 0 && margins.every((m) => m >= least);
}

/**
 * Whether a card type could be trusted to save clear cards by itself: the profile rules allow
 * it (it never read a wrong score where it was tuned, and pen and ink marks need real cards).
 */
export function canBeTrusted(profile: CardProfile): boolean {
  try {
    checkCardProfile({ ...profile, trust: 'trusted' });
    return true;
  } catch {
    return false;
  }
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
