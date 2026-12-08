import { cardProfile, type CardProfile } from '@tscore/core';
import { blankReferenceFor, paperReference, practiceCard, straightenCard } from '@tscore/vision';
import { describe, expect, it } from 'vitest';
import { deskReader } from '../scan/deskCardTypes';
import { builtInBlankUrl } from './builtInBlanks';

describe('built-in blank cards (#241)', () => {
  it("ships TAS 15 sections' blank card in the app, and nothing for an unknown name", () => {
    const tas = cardProfile('tas-15') as CardProfile;
    expect(builtInBlankUrl(tas.blank_image)).toMatch(/^data:image\/png;base64,/);
    expect(builtInBlankUrl('nothing.blank.png')).toBeUndefined();
    expect(builtInBlankUrl(undefined)).toBeUndefined();
  });

  it('reads a built-in type against its blank card when it has one, keeping its trust (#338)', () => {
    const tas = cardProfile('tas-15') as CardProfile;
    const { frame, corners } = practiceCard(0);
    const blank = straightenCard(frame, corners, tas.card);
    const withBlank = deskReader(tas, true, blank);
    const without = deskReader(tas, true, null);
    if (!withBlank || !without) throw new Error('no reader');
    expect(withBlank.profile.trust).toBe(tas.trust);
    expect(without.reference).toEqual(paperReference(without.reader));
    expect(withBlank.reference.levels).not.toEqual(without.reference.levels);
    // The regional card still reads against its drawn blank.
    const regional = deskReader(cardProfile('regional-16') as CardProfile, true, null);
    expect(regional?.reference).toBe(blankReferenceFor(regional!.reader));
  });
});
