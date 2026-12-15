import type { CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { cardPrint, outlined, readCardByPrint, type CardPrint } from './card-edges.js';
import { cellMm, foundByPrint, howItsFound, setUpCard } from './card-setup.js';
import { profileFromBlank } from './layout.js';
import { readerProfile, REGIONAL_16, type ReaderProfile, type ReadResult } from './reader.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';
import { blankReferenceFromStraight } from './teach.js';

// Drawn cards only: a card with no black section column, found by its outline and print (#130).

const NO_STRIP = {
  columnShare: 1,
  printedRings: false,
  columnWidth: 60,
  width: 1000,
  height: 1400,
  noise: 3,
};
const TWELVE: ReaderProfile = { ...REGIONAL_16, rows: 12 };
const PUNCHES = [[0], [1], [2], [3], [5], [0, 1, 2, 3], [], [1, 2], [5], [3], [0], [2]];
const WANT = [0, 1, 2, 3, 5, 5, null, null, 5, 3, 0, 2];

interface Type {
  readonly profile: CardProfile;
  readonly print: CardPrint;
  readonly read: (card?: Partial<SyntheticCard>, drawn?: ReaderProfile) => ReadResult;
}

/** The card type, set up from one photo of its drawn blank card. */
function type(): Type {
  const frame = syntheticCard({ punches: [], ...NO_STRIP }, TWELVE);
  const { setup } = setUpCard(frame);
  if (!setup) throw new Error('no setup');
  const profile = profileFromBlank(
    setup,
    {
      id: 'no-strip',
      name: 'No strip',
      columns: setup.columns,
      marking_style: 'punch',
      correction_rules: 'inverse-all-but-one',
      locator: howItsFound(frame, setup, setup).locator,
      cell_mm: cellMm('punch', setup),
    },
    { drawn: true },
  );
  expect(profile.locator).toBe('card-edges');
  expect(foundByPrint(frame, setup.straight, profile, setup.corners)).toBe(true);
  const print = cardPrint(setup.straight, profile);
  if (!print) throw new Error('no print');
  const reader = readerProfile(profile);
  const reference = blankReferenceFromStraight(setup.straight, profile, reader);
  return {
    profile,
    print,
    read: (card = {}, drawn = TWELVE) =>
      readCardByPrint(
        outlined(syntheticCard({ punches: PUNCHES, ...NO_STRIP, ...card }, drawn)),
        print,
        profile,
        reader,
        reference,
      ),
  };
}

const values = (r: ReadResult) => (r.ok ? r.card.rows.map((x) => x.value) : r.reason);

describe('finding a card by its outline and print', () => {
  const card = type();

  it('reads a marked card wherever it lies, every row in its own place', () => {
    expect(values(card.read())).toEqual(WANT);
    expect(values(card.read({ angle: 6 }))).toEqual(WANT);
    expect(values(card.read({ angle: -9, at: { x: 0.45, y: 0.52 } }))).toEqual(WANT);
    expect(values(card.read({ columnWidth: 50 }))).toEqual(WANT);
  }, 60_000);

  it('reads a card lying upside down the right way up', () => {
    expect(values(card.read({ angle: 180, at: { x: 0.5, y: 0.45 } }))).toEqual(WANT);
  }, 60_000);

  it('never takes another design for this one', () => {
    // The regional card with its black column, this design with more rows, and an empty mat.
    expect(values(card.read({ columnShare: 0, columnWidth: 44 }, REGIONAL_16))).toBe('NO_CARD');
    expect(card.read({ punches: [] }, { ...REGIONAL_16, rows: 15 }).ok).toBe(false);
    expect(card.read({ at: { x: 5, y: 5 } })).toEqual({ ok: false, reason: 'NO_CARD' });
  }, 60_000);

  it('doesn’t read a card cut off by the edge of the picture', () => {
    expect(card.read({ at: { x: 0.12, y: 0.5 } }).ok).toBe(false);
    expect(card.read({ at: { x: 0.5, y: 0.8 } }).ok).toBe(false);
  }, 60_000);

  it('learns nothing from a card type that doesn’t say where its grid sits', () => {
    const grid = { ...card.profile.grid };
    delete grid.on_card;
    const blank = { width: 10, height: 10, data: new Uint8Array(100) };
    expect(cardPrint(blank, { ...card.profile, grid })).toBeNull();
  });
});
