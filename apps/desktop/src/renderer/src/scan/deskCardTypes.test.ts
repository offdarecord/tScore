import { cardProfile, checkCardProfile, type CardProfile } from '@tscore/core';
import {
  practiceCard,
  readerProfile,
  startingColumns,
  straightenCard,
  syntheticCard,
  syntheticCorners,
  taughtProfile,
  type TeachGrid,
} from '@tscore/vision';
import { describe, expect, it } from 'vitest';
import type { DeskRider } from '../../../shared/ipc';
import {
  chooseReading,
  couldAlsoBe,
  deskReader,
  lookAlikeTypes,
  readAsAccepted,
  readCornersAsAccepted,
} from './deskCardTypes';
import { verdict } from './scanLogic';

// Drawn cards and invented riders only (#150).

const REGIONAL = cardProfile('regional-16') as CardProfile;

/** A second card stock with 15 rows, otherwise like the regional card (as a club might have). */
const FIFTEEN = checkCardProfile({
  ...REGIONAL,
  id: 'example-15',
  name: 'Example club card, 15 sections',
  rows: 15,
  card: { width_mm: 43, height_mm: 165 },
  trust: 'assisted',
});

/** The regional card taught as if it were a club's own, from a drawn blank card (#107). */
function taught(): { profile: CardProfile; blank: ReturnType<typeof straightenCard> } {
  const onCard = REGIONAL.grid.on_card;
  if (!onCard) throw new Error('no grid');
  const grid: TeachGrid = {
    origin_x_mm: onCard.origin_x_mm,
    origin_y_mm: onCard.origin_y_mm,
    unit_mm: onCard.unit_mm,
    row_mm: REGIONAL.grid.row_pitch * onCard.unit_mm,
  };
  const card = { width_mm: 43, height_mm: 145 };
  const profile = taughtProfile(
    {
      id: 'example-club-card',
      name: 'Example club card',
      card,
      rows: 16,
      locator: 'black-column',
      grid,
      columns: startingColumns(grid),
      cell_mm: 1.5,
      correction_rules: 'inverse-all-but-one',
    },
    {
      mark: 0.55,
      confidence_gap: 0.2,
      tuned_from: { source: 'synthetic', cards: 3, rows: 48, rows_read: 1, wrong_auto_accepts: 0 },
    },
  );
  const blank = practiceCard(0);
  return { profile, blank: straightenCard(blank.frame, blank.corners, card) };
}

const rider: DeskRider = {
  number: 12,
  riders: [{ givenName: 'Avery', familyName: 'Stone' }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: ['Trial 3'],
  rides: { 1: { sections: 15, laps: 3 } },
};
const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;
const SCORES = [0, 1, 2, 3, 5] as const;
const punches = (rows: number): number[][] =>
  Array.from({ length: rows }, (_, k) => [SCORES[k % 5] ?? 0]);
const place = { width: 640, height: 900, columnWidth: 36, angle: 4 } as const;

describe('card types at the scan desk', () => {
  it('reads each card as the accepted type its rows match', () => {
    const regional = deskReader(REGIONAL, true, null);
    const fifteen = deskReader(FIFTEEN, false, null);
    if (!regional || !fifteen) throw new Error('no reader');
    const types = [regional, fifteen];

    const sixteenRows = syntheticCard({ ...place, punches: punches(16) });
    const r16 = readAsAccepted(sixteenRows, types);
    expect(r16.ok && r16.reading.type.profile.id).toBe('regional-16');

    const fifteenRows = syntheticCard({ ...place, punches: punches(15) }, readerProfile(FIFTEEN));
    const r15 = readAsAccepted(fifteenRows, types);
    expect(r15.ok && r15.reading.type.profile.id).toBe('example-15');
    if (!r15.ok) return;
    expect(r15.reading.card.rows).toHaveLength(15);
    expect(r15.reading.card.rows.map((r) => r.value)).toEqual(punches(15).map((p) => p[0]));
  });

  it('saves a clear card of every accepted card type by itself with automatic saving on', () => {
    const types = [deskReader(REGIONAL, true, null), deskReader(FIFTEEN, false, null)].filter(
      (t) => t !== null,
    );
    // Fifteen sections ridden on the regional card: its last row is left blank.
    const a = readAsAccepted(syntheticCard({ ...place, punches: punches(15) }), types);
    const b = readAsAccepted(
      syntheticCard({ ...place, punches: punches(15) }, readerProfile(FIFTEEN)),
      types,
    );
    if (!a.ok || !b.ok) throw new Error('not read');
    // With automatic saving on (#314).
    expect(verdict(a.reading.card, id, [rider], [], a.reading.type.profile, true).kind).toBe(
      'save',
    );
    // A card type added on this laptop too: the desk decides, not the card type.
    expect(verdict(b.reading.card, id, [rider], [], b.reading.type.profile, true).kind).toBe(
      'save',
    );
    expect(verdict(b.reading.card, id, [rider], [], b.reading.type.profile)).toMatchObject({
      kind: 'review',
      confirm: true,
    });
  });

  it('knows a card another of its types could be, with a row wrong and every row clear (#658)', () => {
    // A club's card with its 2, 3 and 5 one step further out than the regional card's.
    const further = checkCardProfile({
      ...REGIONAL,
      id: 'further-out',
      name: 'Further out',
      trust: 'assisted',
      columns: REGIONAL.columns.map((c) => ({
        ...c,
        across: c.across + (c.score >= 2 ? 0.52 : 0),
      })),
    });
    const regional = deskReader(REGIONAL, true, null);
    const fifteen = deskReader(FIFTEEN, false, null);
    const other = deskReader(further, false, null);
    if (!regional || !fifteen || !other) throw new Error('no reader');
    const types = [regional, fifteen, other];
    const scores = Array.from({ length: 16 }, (_, k) => [k % 2 ? 2 : 3]);
    const frame = syntheticCard({ ...place, punches: scores }, readerProfile(further));
    const r = readAsAccepted(frame, types);
    if (!r.ok) throw new Error('not read');
    // Read as the regional card, its scores all clear and all wrong: nothing else could tell.
    expect(r.reading.type.profile.id).toBe('regional-16');
    expect(r.reading.card.rows.map((x) => x.value)).toEqual(scores.map(([v]) => (v === 2 ? 3 : 5)));
    expect(r.reading.card.rows.every((x) => x.flag === undefined)).toBe(true);
    expect(couldAlsoBe(r.reading.type, types)).toEqual(['Further out']);
    expect(couldAlsoBe(other, types)).toEqual([REGIONAL.name]);
    // A type like no other still saves by itself.
    expect(couldAlsoBe(fifteen, types)).toEqual([]);
    expect(lookAlikeTypes(types).map((set) => set.map((p) => p.id))).toEqual([
      ['regional-16', 'further-out'],
    ]);
  });

  it('gives the default card type a card two types match equally', () => {
    const copy = checkCardProfile({ ...REGIONAL, id: 'regional-copy', trust: 'assisted' });
    const regional = deskReader(REGIONAL, true, null);
    const other = deskReader(copy, false, null);
    if (!regional || !other) throw new Error('no reader');
    const frame = syntheticCard({ ...place, punches: punches(16) });
    const first = readAsAccepted(frame, [regional, other]);
    const second = readAsAccepted(frame, [other, regional]);
    expect(first.ok && first.reading.type.profile.id).toBe('regional-16');
    expect(second.ok && second.reading.type.profile.id).toBe('regional-copy');
    expect(chooseReading([])).toBeNull();
  });

  it('remembers how it found each card type, and reads the same with it tried first (#444)', () => {
    const regional = deskReader(REGIONAL, true, null);
    if (!regional) throw new Error('no reader');
    const frame = syntheticCard({ ...place, punches: punches(16) });
    const looks = new Map<string, number>();
    const first = readAsAccepted(frame, [regional], {}, looks);
    expect(looks.has(REGIONAL.id)).toBe(true);
    // Whichever way is tried first, a card that reads gives the same scores.
    for (const look of [0, 3, 6]) {
      const again = readAsAccepted(frame, [regional], {}, new Map([[REGIONAL.id, look]]));
      expect(again.ok && again.reading.card.rows.map((r) => r.value)).toEqual(
        first.ok && first.reading.card.rows.map((r) => r.value),
      );
    }
  });

  it('never reads a card of another row count as the type (#210)', () => {
    const fifteen = deskReader(FIFTEEN, false, null);
    if (!fifteen) throw new Error('no reader');
    const r = readAsAccepted(syntheticCard({ ...place, punches: punches(16) }), [fifteen]);
    expect(r).toMatchObject({ ok: false, reason: 'UNSURE' });
  });

  it('says why when no accepted type reads the card', () => {
    const fifteen = deskReader(FIFTEEN, false, null);
    if (!fifteen) throw new Error('no reader');
    const r = readAsAccepted(syntheticCard({ ...place, punches: [], at: { x: 5, y: 5 } }), [
      fifteen,
    ]);
    // With every card type tried and its result, kept with an unread frame (#203).
    expect(r).toEqual({
      ok: false,
      reason: 'NO_CARD',
      tried: [{ cardType: FIFTEEN.id, result: 'NO_CARD' }],
    });
  });

  it('never reads a card type marked with a pen: its cards are typed in (ADR 0019)', () => {
    expect(
      deskReader({ ...REGIONAL, id: 'club-ink', marking_style: 'ink' }, false, null),
    ).toBeNull();
    expect(
      deskReader({ ...REGIONAL, id: 'club-pen', marking_style: 'pen-hole' }, false, null),
    ).toBeNull();
    expect(deskReader(REGIONAL, true, null)).not.toBeNull();
  });

  it('reads a taught card against its blank card, and saves it by itself only when the desk says so', () => {
    const { profile, blank } = taught();
    // A taught card type is "assisted" in its file: that no longer decides how its cards save.
    const type = deskReader({ ...profile, trust: 'assisted' }, false, blank);
    if (!type) throw new Error('no reader');
    const marked = practiceCard(1, false);
    const r = readAsAccepted(marked.frame, [type]);
    if (!r.ok) throw new Error(r.reason);
    expect(r.reading.type.profile.id).toBe('example-club-card');
    const sections = marked.answers.filter((a) => a !== null).length;
    expect(r.reading.card.rows.slice(0, sections).map((x) => x.value)).toEqual(
      marked.answers.slice(0, sections),
    );
    const riders = [{ ...rider, rides: { 1: { sections, laps: 3 } } }];
    const v = verdict(r.reading.card, id, riders, [], r.reading.type.profile);
    expect(v).toMatchObject({ kind: 'review', confirm: true });
    const auto = verdict(r.reading.card, id, riders, [], r.reading.type.profile, true);
    expect(auto).toMatchObject({ kind: 'save' });
  });

  it('reads a card from its corners as the type whose layout fits', () => {
    const regional = deskReader(REGIONAL, true, null);
    const fifteen = deskReader(FIFTEEN, false, null);
    if (!regional || !fifteen) throw new Error('no reader');
    const frame = syntheticCard({ ...place, punches: punches(16) });
    const r = readCornersAsAccepted(frame, syntheticCorners(REGIONAL, place), [fifteen, regional]);
    expect(r.ok && r.reading.type.profile.id).toBe('regional-16');
  });
});
