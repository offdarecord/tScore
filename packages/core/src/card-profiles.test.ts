import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  acceptedCardTypes,
  AWAITING_REAL_RUN,
  REAL_CARDS_TO_TRUST,
  trustFromRecord,
  CARD_PROFILES,
  canonicalCardType,
  isRetiredCardType,
  cardProfile,
  cardTypeNameProblem,
  checkCardProfile,
  DEFAULT_CARD_PROFILE,
  defaultCardType,
  readByCamera,
  type CardProfile,
} from './card-profiles.js';
import { CARD_PROFILE_ROWS } from './setup-validation.js';

const dir = join(import.meta.dirname, '../../../presets/card-profiles');
const regional = cardProfile('regional-16') as CardProfile;

/** A profile that uses every field, invented for the test. */
const EVERY_FIELD: CardProfile = {
  schema: 'tscore.card_profile/1',
  id: 'example-12',
  name: 'Example card, 12 sections',
  card: { width_mm: 60, height_mm: 150 },
  rows: 12,
  grid: {
    unit: 'column-width',
    row_pitch: 0.8,
    cell_radius: 0.2,
    on_card: { unit_mm: 10, origin_x_mm: 22, origin_y_mm: 12 },
  },
  columns: [
    { score: 5, across: -2 },
    { score: 3, across: -1.4 },
    { score: 0, across: 1 },
    { score: 1, across: 1.5 },
    { score: 2, across: 2 },
  ],
  locator: 'corner-markers',
  marking_style: 'punch',
  correction_rules: 'crossed-out',
  thresholds: {
    mark: 0.5,
    confidence_gap: 0.25,
    colour_channel: 'red',
    tuned_from: {
      source: 'real',
      cards: 40,
      rows: 480,
      rows_read: 0.97,
      wrong_auto_accepts: 0,
      date: '2026-11-20',
    },
  },
  trust: 'assisted',
  blank_image: 'example-12.blank.png',
  credit: { club: 'Example Trials Club', state: 'Example State' },
};

/** A copy of a profile with one change (a value of undefined removes the field). */
function changed(base: object, change: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...structuredClone(base), ...change };
  return Object.fromEntries(Object.entries(copy).filter(([, v]) => v !== undefined));
}

/** A card type's shipped blank card: a PNG the shape of the card. */
function expectBlankPicture(profile: CardProfile): void {
  const png = readFileSync(join(dir, profile.blank_image as string));
  expect([...png.subarray(1, 4)].map((b) => String.fromCharCode(b)).join('')).toBe('PNG');
  const ratio = png.readUInt32BE(20) / png.readUInt32BE(16);
  expect(ratio).toBeCloseTo(profile.card.height_mm / profile.card.width_mm, 2);
}

describe('card profiles', () => {
  it('ships every file in presets/card-profiles/, each valid', () => {
    const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
    expect(files.map((f) => f.replace(/\.json$/, '')).sort()).toEqual(
      CARD_PROFILES.map((p) => p.id).sort(),
    );
    for (const f of files) {
      const data: unknown = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      expect(checkCardProfile(data)).toEqual(data);
    }
  });

  it('describes the regional card as measured on a real blank VIC card', () => {
    expect(DEFAULT_CARD_PROFILE).toBe('regional-16');
    expect(cardProfile(undefined)).toBe(regional);
    expect(regional).toMatchObject({
      rows: 16,
      // The row height measured on the real card: 3% taller than the drawn one it started from.
      grid: { unit: 'column-width', row_pitch: 0.694, cell_radius: 0.15 },
      columns: [
        { score: 0, across: -1.53 },
        { score: 1, across: -1.01 },
        { score: 2, across: 0.99 },
        { score: 3, across: 1.52 },
        { score: 5, across: 2.02 },
      ],
      locator: 'black-column',
      marking_style: 'punch',
      correction_rules: 'inverse-all-but-one',
      thresholds: { mark: 0.55, confidence_gap: 0.2, colour_channel: 'luma' },
      trust: 'trusted',
    });
    expect(CARD_PROFILE_ROWS).toEqual({
      'regional-16': 16,
      'tas-15': 15,
      'cbr-v1': 10,
      'nz-south-15': 15,
      'tas-small-15': 15,
    });
    // The real card is 147 mm long, and its blank card is shipped beside it.
    expect(regional.card).toEqual({ width_mm: 43, height_mm: 147 });
    expectBlankPicture(regional);
  });

  it('ships VIC 16 sections and TAS 15 sections (#241), both trusted (#338)', () => {
    expect(CARD_PROFILES.map((p) => [p.id, p.name, p.trust])).toEqual([
      ['regional-16', 'VIC 16 sections', 'trusted'],
      ['tas-15', 'TAS 15 sections', 'trusted'],
      ['cbr-v1', 'ACT 10 sections', 'assisted'],
      ['nz-south-15', 'NZ South Island 15 sections', 'assisted'],
      ['tas-small-15', 'TAS small 15 sections', 'assisted'],
    ]);
    const tas = cardProfile('tas-15') as CardProfile;
    expect(tas).toMatchObject({ rows: 15, locator: 'black-column', marking_style: 'punch' });
    // The real card is 150 mm long; its grid is measured in millimetres on that card.
    expect(tas.card.height_mm).toBe(150);
    expect(tas.grid.on_card?.unit_mm).toBeCloseTo(7.32, 2);
    // Its blank card is shipped beside it, a PNG the shape of the card.
    expectBlankPicture(tas);
  });

  it('ships NZ South Island 15 sections: punched, found by its print, assisted', () => {
    const nz = cardProfile('nz-south-15') as CardProfile;
    expect(nz).toMatchObject({
      rows: 15,
      locator: 'card-edges',
      marking_style: 'punch',
      correction_rules: 'inverse-all-but-one',
      trust: 'assisted',
      credit: { state: 'South Island, New Zealand' },
    });
    expect(nz.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
    expect(isRetiredCardType('nz-south-15')).toBe(false);
    // The copy set up from one photo before it came built in is read as the built-in one.
    expect(cardProfile('nz-south-15-sections')).toBe(nz);
    // Found by its outline and print, so its blank card must ship with it.
    expectBlankPicture(nz);
  });

  it('ships TAS small 15 sections: punched, with a black column, assisted', () => {
    const small = cardProfile('tas-small-15') as CardProfile;
    expect(small).toMatchObject({
      rows: 15,
      locator: 'black-column',
      marking_style: 'punch',
      correction_rules: 'inverse-all-but-one',
      trust: 'assisted',
      credit: { state: 'Tasmania' },
    });
    expect(small.columns.map((c) => c.score)).toEqual([0, 1, 2, 3, 5]);
    expect(isRetiredCardType('tas-small-15')).toBe(false);
    // The copy set up from one photo before it came built in is read as the built-in one.
    expect(cardProfile('tmtc-small-15-sections')).toBe(small);
    // Its rows are shorter than TAS 15 sections' for the width of its column, which tells the two
    // apart at an event that takes both.
    const tas = cardProfile('tas-15') as CardProfile;
    expect(small.grid.row_pitch).toBeLessThan(tas.grid.row_pitch * 0.85);
    expectBlankPicture(small);
  });

  it('no longer offers ACT 10 sections, but still knows it for events that use it', () => {
    expect(CARD_PROFILES.filter((p) => isRetiredCardType(p.id)).map((p) => p.id)).toEqual([
      'cbr-v1',
    ]);
    expect(isRetiredCardType(DEFAULT_CARD_PROFILE)).toBe(false);
    const act = cardProfile('cbr-v1') as CardProfile;
    expect(act).toMatchObject({
      rows: 10,
      locator: 'black-column',
      marking_style: 'ink',
      trust: 'assisted',
      credit: { club: 'Trials Club of Canberra', state: 'ACT' },
    });
    // Marked with a pen: kept so its events open, but never read by the camera (ADR 0019).
    expect(readByCamera(act)).toBe(false);
    expectBlankPicture(act);
  });

  it("reads the Tasmanian card's old imported id as the built-in one (#241)", () => {
    expect(canonicalCardType('tmtc-15-sections-take-2')).toBe('tas-15');
    expect(canonicalCardType('regional-16')).toBe('regional-16');
    expect(canonicalCardType('constructor')).toBe('constructor');
    expect(cardProfile('tmtc-15-sections-take-2')?.id).toBe('tas-15');
    const old = {
      card_profile: 'tmtc-15-sections-take-2',
      card_profiles: ['tmtc-15-sections-take-2', 'tas-15', 'regional-16'],
    };
    expect(acceptedCardTypes(old)).toEqual(['tas-15', 'regional-16']);
    expect(defaultCardType(old)).toBe('tas-15');
    expect(acceptedCardTypes({ card_profile: 'tmtc-15-sections-take-2' })).toEqual(['tas-15']);
  });

  it('accepts a profile using every field, in any column order', () => {
    expect(checkCardProfile(EVERY_FIELD)).toEqual(EVERY_FIELD);
  });

  it('accepts every allowed value of each choice', () => {
    for (const locator of ['black-column', 'card-edges', 'corner-markers', 'manual-corners']) {
      expect(() => checkCardProfile(changed(EVERY_FIELD, { locator }))).not.toThrow();
    }
    // Pen-hole and ink, from earlier versions, still load: an event set up with one still opens.
    for (const marking_style of ['punch', 'pen-hole', 'ink']) {
      expect(() => checkCardProfile(changed(EVERY_FIELD, { marking_style }))).not.toThrow();
    }
    for (const correction_rules of ['inverse-all-but-one', 'none', 'crossed-out']) {
      expect(() => checkCardProfile(changed(EVERY_FIELD, { correction_rules }))).not.toThrow();
    }
    for (const trust of ['trusted', 'assisted']) {
      expect(() => checkCardProfile(changed(EVERY_FIELD, { trust }))).not.toThrow();
    }
    for (const colour_channel of ['luma', 'red', 'green', 'blue']) {
      const thresholds = { ...EVERY_FIELD.thresholds, colour_channel };
      expect(() => checkCardProfile(changed(EVERY_FIELD, { thresholds }))).not.toThrow();
    }
    for (const source of ['synthetic', 'real']) {
      const thresholds = {
        ...EVERY_FIELD.thresholds,
        tuned_from: { ...EVERY_FIELD.thresholds.tuned_from, source },
      };
      expect(() => checkCardProfile(changed(EVERY_FIELD, { thresholds }))).not.toThrow();
    }
  });

  it('leaves the blank card image and the credit optional', () => {
    expect(() =>
      checkCardProfile(changed(EVERY_FIELD, { blank_image: undefined, credit: undefined })),
    ).not.toThrow();
    expect(() =>
      checkCardProfile(changed(EVERY_FIELD, { credit: { club: 'A club' } })),
    ).not.toThrow();
  });

  it.each([
    'schema',
    'id',
    'name',
    'card',
    'rows',
    'grid',
    'columns',
    'locator',
    'marking_style',
    'correction_rules',
    'thresholds',
    'trust',
  ])('needs %s', (field) => {
    expect(() => checkCardProfile(changed(EVERY_FIELD, { [field]: undefined }))).toThrow(
      /not valid/,
    );
  });

  it.each([
    ['another schema', { schema: 'tscore.card_profile/2' }],
    ['an id with capitals', { id: 'Regional-16' }],
    ['an empty name', { name: '' }],
    ['a card with no width', { card: { height_mm: 150 } }],
    ['a card of no size', { card: { width_mm: 0, height_mm: 150 } }],
    ['no rows', { rows: 0 }],
    ['part of a row', { rows: 12.5 }],
    ['an unknown grid unit', { grid: { unit: 'inch', row_pitch: 0.8, cell_radius: 0.2 } }],
    ['no row pitch', { grid: { unit: 'column-width', row_pitch: 0, cell_radius: 0.2 } }],
    [
      'a grid placed on the card without its unit',
      {
        grid: {
          unit: 'column-width',
          row_pitch: 0.8,
          cell_radius: 0.2,
          on_card: { origin_x_mm: 22, origin_y_mm: 12 },
        },
      },
    ],
    [
      'only two columns',
      {
        columns: [
          { score: 0, across: 1 },
          { score: 1, across: 2 },
        ],
      },
    ],
    ['a column without its score', { columns: [{ across: 1 }, { score: 1, across: 2 }] }],
    [
      'a negative score',
      {
        columns: [
          { score: -1, across: 1 },
          { score: 1, across: 2 },
          { score: 2, across: 3 },
        ],
      },
    ],
    ['an unknown locator', { locator: 'qr-code' }],
    ['an unknown marking style', { marking_style: 'stamp' }],
    ['an unknown correction rule', { correction_rules: 'initialled' }],
    ['an unknown trust level', { trust: 'certain' }],
    ['a blank image that is not a picture', { blank_image: 'blank.pdf' }],
    ['a blank image outside the folder', { blank_image: '../blank.png' }],
    ['an empty credit', { credit: {} }],
    ['credit with a person', { credit: { observer: 'Sam' } }],
    ['an unknown field', { licence: '12345' }],
  ])('rejects %s', (_, change) => {
    expect(() => checkCardProfile(changed(EVERY_FIELD, change))).toThrow(/not valid/);
  });

  it.each([
    ['a mark threshold of 1', { mark: 1 }],
    ['a confidence gap over 1', { confidence_gap: 1.2 }],
    ['an unknown colour channel', { colour_channel: 'infrared' }],
    ['no tuning record', { tuned_from: undefined }],
    [
      'a share of rows read over 1',
      { tuned_from: { ...EVERY_FIELD.thresholds.tuned_from, rows_read: 1.5 } },
    ],
    [
      'a tuning date that is not a date',
      { tuned_from: { ...EVERY_FIELD.thresholds.tuned_from, date: 'last week' } },
    ],
  ])('rejects thresholds with %s', (_, change) => {
    const thresholds = changed(EVERY_FIELD.thresholds, change);
    expect(() => checkCardProfile(changed(EVERY_FIELD, { thresholds }))).toThrow(/not valid/);
  });

  it('rejects two columns for one score, or two in one place', () => {
    const columns = [
      { score: 0, across: 1 },
      { score: 0, across: 2 },
      { score: 1, across: 3 },
    ];
    expect(() => checkCardProfile(changed(EVERY_FIELD, { columns }))).toThrow(/same score/);
    const sameplace = [
      { score: 0, across: 1 },
      { score: 1, across: 1 },
      { score: 2, across: 3 },
    ];
    expect(() => checkCardProfile(changed(EVERY_FIELD, { columns: sameplace }))).toThrow(
      /same place/,
    );
  });

  it('never trusts thresholds that read a wrong score', () => {
    const thresholds = {
      ...EVERY_FIELD.thresholds,
      tuned_from: { ...EVERY_FIELD.thresholds.tuned_from, wrong_auto_accepts: 1 },
    };
    expect(() => checkCardProfile(changed(EVERY_FIELD, { thresholds }))).not.toThrow();
    expect(() => checkCardProfile(changed(EVERY_FIELD, { thresholds, trust: 'trusted' }))).toThrow(
      /only be assisted/,
    );
  });

  it("ties each built-in card type's trust to its testing record (#338)", () => {
    for (const p of CARD_PROFILES) {
      if (AWAITING_REAL_RUN.includes(p.id)) {
        // Kept trusted until its real-card run is recorded; then it must leave this list.
        expect(trustFromRecord(p.thresholds.tuned_from), p.id).toBe('assisted');
        continue;
      }
      expect(p.trust, p.id).toBe(trustFromRecord(p.thresholds.tuned_from));
    }
    expect(AWAITING_REAL_RUN.every((id) => cardProfile(id))).toBe(true);
  });

  it('trusts a testing record only with enough real cards and no wrong score (#338)', () => {
    const real = {
      source: 'real',
      cards: REAL_CARDS_TO_TRUST,
      rows: 1500,
      rows_read: 0.96,
      wrong_auto_accepts: 0,
    } as const;
    expect(trustFromRecord(real)).toBe('trusted');
    expect(trustFromRecord({ ...real, cards: REAL_CARDS_TO_TRUST - 1 })).toBe('assisted');
    expect(trustFromRecord({ ...real, wrong_auto_accepts: 1 })).toBe('assisted');
    expect(trustFromRecord({ ...real, source: 'synthetic' })).toBe('assisted');
  });

  it('checks a new card type name (#153): non-empty, short enough, not taken', () => {
    const known = [
      { profile: { id: 'regional-16', name: 'VIC 16 sections' } },
      { profile: { id: 'example-12', name: 'Example card' } },
    ];
    expect(cardTypeNameProblem('Our card', known, 'example-12')).toBeNull();
    expect(cardTypeNameProblem(' Example card ', known, 'example-12')).toBeNull();
    expect(cardTypeNameProblem('  ', known, 'example-12')).toBe('empty');
    expect(cardTypeNameProblem('x'.repeat(121), known, 'example-12')).toBe('tooLong');
    expect(cardTypeNameProblem('vic 16 SECTIONS', known, 'example-12')).toBe('taken');
  });

  it('finds no profile for an unknown id', () => {
    expect(cardProfile('nsw-20')).toBeUndefined();
  });
});
