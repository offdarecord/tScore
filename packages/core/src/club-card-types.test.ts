import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CARD_PROFILES } from './card-profiles.js';
import {
  checkClubCardTypes,
  CLUB_CARD_TYPES,
  findClub,
  sameCardTypes,
  startingCardTypes,
  type ShelfCardType,
} from './club-card-types.js';

const builtIn: ShelfCardType[] = CARD_PROFILES.map((profile) => ({ profile }));
const taught = (id: string): ShelfCardType => ({ profile: { id, marking_style: 'punch' } });

/** Invented clubs, one with an Entry Place id. */
const LIST = checkClubCardTypes({
  schema: 'tscore.club_card_types/1',
  region: 'AU',
  clubs: [
    {
      name: 'Example Motorcycle Club',
      also_called: ['EMC'],
      entry_place_id: '57',
      card_types: ['tas-15', 'regional-16'],
    },
    { name: 'Another MCC', card_types: ['nz-south-15'] },
  ],
});
const start = (name: string, entryPlaceId?: string, shelf = builtIn) =>
  startingCardTypes(
    { name, ...(entryPlaceId !== undefined && { entryPlaceId }) },
    shelf,
    null,
    LIST,
  );

describe('the clubs shipped with tScore (#347)', () => {
  it('every list in presets/club-card-types/ is valid', () => {
    const dir = join(import.meta.dirname, '../../../presets/club-card-types');
    for (const f of readdirSync(dir)) {
      expect(() =>
        checkClubCardTypes(JSON.parse(readFileSync(join(dir, f), 'utf8'))),
      ).not.toThrow();
    }
  });

  it("every country's list is loaded", () => {
    const dir = join(import.meta.dirname, '../../../presets/club-card-types');
    const names = readdirSync(dir).flatMap((f) =>
      (JSON.parse(readFileSync(join(dir, f), 'utf8')) as { clubs: { name: string }[] }).clubs.map(
        (c) => c.name,
      ),
    );
    expect(CLUB_CARD_TYPES.clubs.map((c) => c.name).sort()).toEqual(names.sort());
  });

  it.each([
    ['Trials Club of Victoria', ['regional-16']],
    ['omcc', ['regional-16']],
    ['Ballarat  Rovers', ['regional-16']],
    ['TMTC', ['tas-15', 'tas-small-15']],
    ['Tasmanian Motorcycle Trials Club', ['tas-15', 'tas-small-15']],
    ['Moto Trials Queensland', ['regional-16']],
  ])('%s', (name, cardTypes) => {
    expect(startingCardTypes({ name }, builtIn)).toMatchObject({ cardTypes, from: 'club' });
  });

  it.each([
    ['a name listed twice', { also_called: ['another mcc'] }, /listed twice/],
    ['a card type tScore does not have', { card_types: ['nope'] }, /doesn't offer/],
    ['a card type tScore no longer offers', { card_types: ['cbr-v1'] }, /doesn't offer/],
    ['a club with no card types', { card_types: [] }, /not valid/],
  ])('refuses %s', (_what, change, message) => {
    const [first, ...rest] = LIST.clubs;
    expect(() =>
      checkClubCardTypes({ ...LIST, clubs: [{ ...first, ...change }, ...rest] }),
    ).toThrow(message);
  });

  it('refuses an Entry Place id listed twice', () => {
    const clubs = LIST.clubs.map((c) => ({ ...c, entry_place_id: '57' }));
    expect(() => checkClubCardTypes({ ...LIST, clubs })).toThrow(/id 57 is listed twice/);
  });
});

describe('which card types a new event starts with', () => {
  it('finds the club by its Entry Place id first, then by name, then not at all', () => {
    expect(findClub({ name: 'Renamed Club', entryPlaceId: '57' }, LIST)?.name).toBe(
      'Example Motorcycle Club',
    );
    expect(findClub({ name: 'Another MCC', entryPlaceId: '57' }, LIST)?.name).toBe(
      'Example Motorcycle Club',
    );
    expect(findClub({ name: ' another  mcc ', entryPlaceId: '99' }, LIST)?.name).toBe(
      'Another MCC',
    );
    expect(findClub({ name: 'Nobody', entryPlaceId: '99' }, LIST)).toBeUndefined();
  });

  it("a club's first card type is the default, and the laptop's order is kept", () => {
    expect(start('EMC')).toEqual({
      cardTypes: ['regional-16', 'tas-15'],
      defaultCardType: 'tas-15',
      from: 'club',
    });
  });

  it('any other club, or none, starts with none, so the desk chooses', () => {
    expect(start('Nobody')).toMatchObject({ cardTypes: [], from: 'unknown' });
    expect(start('')).toMatchObject({ cardTypes: [], from: 'unknown' });
  });

  it('a card type added on the laptop is left for the desk to choose', () => {
    const shelf = [...builtIn, taught('ours')];
    expect(start('Nobody', undefined, shelf).cardTypes).toEqual([]);
    expect(start('Another MCC', undefined, shelf).cardTypes).toEqual(['nz-south-15']);
  });
});

describe('what the desk chose for the club before', () => {
  const choice = { cardTypes: ['tas-15', 'ours'], defaultCardType: 'ours' };

  it("wins over tScore's list, whatever else has been added to the laptop since", () => {
    const shelf = [...builtIn, taught('ours'), taught('new')];
    expect(startingCardTypes({ name: 'TCV' }, shelf, choice)).toEqual({
      cardTypes: ['tas-15', 'ours'],
      defaultCardType: 'ours',
      from: 'laptop',
    });
  });

  it('leaves out one that has become a pen card, or has gone from the laptop', () => {
    const pen: ShelfCardType = { profile: { id: 'ours', marking_style: 'ink' } };
    for (const shelf of [builtIn, [...builtIn, pen]]) {
      expect(startingCardTypes({ name: 'TCV' }, shelf, choice)).toEqual({
        cardTypes: ['tas-15'],
        defaultCardType: 'tas-15',
        from: 'laptop',
      });
    }
  });

  it('is dropped when none of its card types are on the laptop any more', () => {
    const gone = { cardTypes: ['deleted'], defaultCardType: 'deleted' };
    expect(startingCardTypes({ name: 'TCV' }, builtIn, gone).from).toBe('club');
  });
});

it('compares card types whatever their order, and their default', () => {
  const a = { cardTypes: ['x', 'y'], defaultCardType: 'x' };
  expect(sameCardTypes(a, { cardTypes: ['y', 'x'], defaultCardType: 'x' })).toBe(true);
  expect(sameCardTypes(a, { cardTypes: ['x', 'y'], defaultCardType: 'y' })).toBe(false);
  expect(sameCardTypes(a, { cardTypes: ['x'], defaultCardType: 'x' })).toBe(false);
});
