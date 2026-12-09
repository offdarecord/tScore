import {
  cardProfile,
  checkCardProfile,
  REAL_CARDS_TO_TRUST,
  TRUST_RUN,
  type CardProfile,
} from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { untrustedNotes } from './autoSavingNotes';
import { deskReader, type DeskReader } from './deskCardTypes';

// Drawn card types and invented names only.

const REGIONAL = cardProfile('regional-16') as CardProfile;
const TAS = cardProfile('tas-15') as CardProfile;

/** A copy of the regional card type with its own name and testing record. */
function example(id: string, tuned: Partial<CardProfile['thresholds']['tuned_from']>): CardProfile {
  return checkCardProfile({
    ...REGIONAL,
    id,
    name: `Example ${id}`,
    thresholds: {
      ...REGIONAL.thresholds,
      tuned_from: { ...REGIONAL.thresholds.tuned_from, ...tuned },
    },
    trust: 'assisted',
  });
}

const reader = (p: CardProfile, builtIn: boolean, trustedHere = false) =>
  deskReader(p, builtIn, null, trustedHere) as DeskReader;

describe('why a card type cannot save by itself (#338)', () => {
  it('says nothing for the built-in card types, both trusted', () => {
    expect(untrustedNotes([reader(REGIONAL, true), reader(TAS, true)])).toEqual([]);
  });

  it('gives each untrusted type its true reason', () => {
    const notes = untrustedNotes([
      reader(example('wrong', { source: 'real', cards: 300, wrong_auto_accepts: 1 }), true),
      reader(example('drawn', { source: 'synthetic', cards: 29, wrong_auto_accepts: 0 }), true),
      reader(example('few', { source: 'real', cards: 40, wrong_auto_accepts: 0 }), true),
      reader(example('taught', { source: 'real', cards: 3, wrong_auto_accepts: 0 }), false),
    ]);
    expect(notes.map((n) => [n.id, n.key])).toEqual([
      ['wrong', 'wrongRead'],
      ['drawn', 'drawnOnly'],
      ['few', 'fewReal'],
      ['taught', 'addedHere'],
    ]);
    expect(notes[2]?.values).toMatchObject({
      name: 'Example few',
      cards: 40,
      needed: REAL_CARDS_TO_TRUST,
    });
    expect(notes[3]?.values).toMatchObject({ count: TRUST_RUN });
  });

  it('says nothing for a type added on this laptop and trusted here (#186)', () => {
    const taught = example('taught', { source: 'real', cards: 3, wrong_auto_accepts: 0 });
    expect(untrustedNotes([reader({ ...taught, trust: 'trusted' }, false, true)])).toEqual([]);
  });
});
