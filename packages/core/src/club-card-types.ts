/**
 * The card types a new event starts with (#347): what the desk last chose for the club on this
 * laptop, or else what tScore knows its observers use (presets/club-card-types/), or else the
 * default card type. The desk sees them ticked on Event setup and can change them.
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

/** The clubs shipped with tScore. */
export const CLUB_CARD_TYPES: ClubCardTypes = checkClubCardTypes(au);

/** How an event names its organising club: in words, and by its Entry Place id when it has one. */
export interface EventClub {
  readonly name: string;
  readonly entryPlaceId?: string;
}

/** The club in the list: by its Entry Place id first, which outlives a change of name. */
export function findClub(club: EventClub, list: ClubCardTypes = CLUB_CARD_TYPES): Club | undefined {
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
  /** Every card type on the laptop at the time: one added since is ticked, as for any club. */
  readonly known: readonly string[];
}

/** The card types a new event starts with, and where they came from. */
export interface StartingCardTypes {
  readonly cardTypes: readonly string[];
  readonly defaultCardType: string;
  /** `laptop`: chosen here before; `club`: tScore's list; `usual`: neither knows the club. */
  readonly from: 'laptop' | 'club' | 'usual';
}

/** A card type on this laptop. */
export interface ShelfCardType {
  readonly profile: Pick<CardProfile, 'id' | 'marking_style'>;
  readonly builtIn: boolean;
}

/**
 * The card types a new event for this club starts with, in the laptop's order. Card types set up
 * or imported on the laptop are ticked whatever the club, unless the desk left one out before.
 */
export function startingCardTypes(
  club: EventClub,
  shelf: readonly ShelfCardType[],
  remembered?: ClubCardChoice | null,
  list: ClubCardTypes = CLUB_CARD_TYPES,
): StartingCardTypes {
  const offered = shelf.filter(
    ({ profile }) => readByCamera(profile) && !isRetiredCardType(profile.id),
  );
  const pick = (
    from: StartingCardTypes['from'],
    preferred: string,
    want: (id: string, added: boolean) => boolean,
  ): StartingCardTypes => {
    const cardTypes = offered
      .filter((k) => want(k.profile.id, !k.builtIn))
      .map((k) => k.profile.id);
    const defaultCardType = cardTypes.includes(preferred)
      ? preferred
      : (cardTypes[0] ?? DEFAULT_CARD_PROFILE);
    return { cardTypes, defaultCardType, from };
  };
  if (remembered) {
    const chosen = remembered.cardTypes.map(canonicalCardType);
    // Nothing the desk chose is on this laptop any more: start again.
    if (offered.some((k) => chosen.includes(k.profile.id))) {
      return pick(
        'laptop',
        canonicalCardType(remembered.defaultCardType),
        (id, added) => chosen.includes(id) || (added && !remembered.known.includes(id)),
      );
    }
  }
  const found = findClub(club, list);
  const own = found?.card_types ?? [DEFAULT_CARD_PROFILE];
  return pick(
    found ? 'club' : 'usual',
    own[0] ?? DEFAULT_CARD_PROFILE,
    (id, added) => added || own.includes(id),
  );
}

/** Whether two starts tick the same card types with the same default. */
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
