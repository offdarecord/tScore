/**
 * The card types a new event starts with (#347): what the desk last chose for the club on this
 * laptop, or else what tScore knows its observers use (presets/club-card-types/), or else none:
 * the desk chooses, rather than tScore guessing. Event setup shows them, and the desk can change them.
 */
import au from '../../../presets/club-card-types/au.json';
import {
  canonicalCardType,
  cardProfile,
  DEFAULT_CARD_PROFILE,
  isRetiredCardType,
  readByCamera,
  type CardProfile,
} from './card-profiles.js';
import type { Club, ClubCardTypes } from './generated/club-card-types.js';
import { validateClubCardTypesSchema } from './generated/validators.js';
import { norm } from './import/presets.js';
import { checkSchema } from './validation.js';

/** Check a list against its schema and the rules the schema can't express. */
export function checkClubCardTypes(data: unknown): ClubCardTypes {
  const r = checkSchema<ClubCardTypes>(validateClubCardTypesSchema, data);
  if (!r.ok) {
    throw new Error(
      `Club card types are not valid: ${r.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`,
    );
  }
  const names = new Set<string>();
  const ids = new Set<string>();
  for (const club of r.value.clubs) {
    for (const name of [club.name, ...(club.also_called ?? [])].map(norm)) {
      if (names.has(name)) throw new Error(`Club card types: "${name}" is listed twice.`);
      names.add(name);
    }
    if (club.entry_place_id !== undefined) {
      if (ids.has(club.entry_place_id)) {
        throw new Error(`Club card types: Entry Place id ${club.entry_place_id} is listed twice.`);
      }
      ids.add(club.entry_place_id);
    }
    for (const id of club.card_types) {
      const p = cardProfile(id);
      if (!p || isRetiredCardType(id) || !readByCamera(p)) {
        throw new Error(`Club card types: ${club.name} uses "${id}", which tScore doesn't offer.`);
      }
    }
  }
  return r.value;
}

/** Every country's list in presets/club-card-types/. Add a new country's file here. */
const LISTS = [au];

/** The clubs shipped with tScore, whatever their country: no two may share a name or an id. */
export const CLUB_CARD_TYPES: Pick<ClubCardTypes, 'clubs'> = checkClubCardTypes({
  ...au,
  clubs: LISTS.flatMap((l) => l.clubs),
});

/** How an event names its organising club: in words, and by its Entry Place id when it has one. */
export interface EventClub {
  readonly name: string;
  readonly entryPlaceId?: string;
}

/** The club in the list: by its Entry Place id first, which outlives a change of name. */
export function findClub(
  club: EventClub,
  list: Pick<ClubCardTypes, 'clubs'> = CLUB_CARD_TYPES,
): Club | undefined {
  const byId =
    club.entryPlaceId !== undefined &&
    list.clubs.find((c) => c.entry_place_id === club.entryPlaceId);
  if (byId) return byId;
  const name = norm(club.name);
  return list.clubs.find((c) => [c.name, ...(c.also_called ?? [])].some((n) => norm(n) === name));
}

/** The card types the desk chose for a club, as kept on this laptop. */
export interface ClubCardChoice {
  readonly cardTypes: readonly string[];
  readonly defaultCardType: string;
}

/** The card types a new event starts with (none: the desk must choose), and where they came from. */
export interface StartingCardTypes {
  readonly cardTypes: readonly string[];
  readonly defaultCardType: string;
  /** `laptop`: chosen here before; `club`: tScore's list; `unknown`: neither knows the club. */
  readonly from: 'laptop' | 'club' | 'unknown';
}

/** A card type on this laptop. */
export interface ShelfCardType {
  readonly profile: Pick<CardProfile, 'id' | 'marking_style'>;
}

/**
 * The card types a new event for this club starts with, in the laptop's order. A card type added
 * on the laptop is left for the desk to choose: once chosen for a club, it's remembered.
 */
export function startingCardTypes(
  club: EventClub,
  shelf: readonly ShelfCardType[],
  remembered?: ClubCardChoice | null,
  list: Pick<ClubCardTypes, 'clubs'> = CLUB_CARD_TYPES,
): StartingCardTypes {
  const offered = shelf
    .filter(({ profile }) => readByCamera(profile) && !isRetiredCardType(profile.id))
    .map((k) => k.profile.id);
  const pick = (
    from: StartingCardTypes['from'],
    wanted: readonly string[],
    preferred: string | undefined,
  ): StartingCardTypes => {
    const cardTypes = offered.filter((id) => wanted.includes(id));
    const defaultCardType =
      preferred !== undefined && cardTypes.includes(preferred)
        ? preferred
        : (cardTypes[0] ?? DEFAULT_CARD_PROFILE);
    return { cardTypes, defaultCardType, from };
  };
  if (remembered) {
    const chosen = pick(
      'laptop',
      remembered.cardTypes.map(canonicalCardType),
      canonicalCardType(remembered.defaultCardType),
    );
    // Nothing the desk chose is on this laptop any more: start again.
    if (chosen.cardTypes.length > 0) return chosen;
  }
  const found = findClub(club, list);
  return found
    ? pick('club', found.card_types, found.card_types[0])
    : pick('unknown', [], undefined);
}

/** Whether two starts have the same card types with the same default. */
export function sameCardTypes(
  a: Pick<StartingCardTypes, 'cardTypes' | 'defaultCardType'>,
  b: Pick<StartingCardTypes, 'cardTypes' | 'defaultCardType'>,
): boolean {
  return (
    a.defaultCardType === b.defaultCardType &&
    a.cardTypes.length === b.cardTypes.length &&
    a.cardTypes.every((id) => b.cardTypes.includes(id))
  );
}
