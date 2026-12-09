import { cardProfile, checkCardProfile, newEventSetup, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { newOfficial, problems, sectionsOnDay, toDraft, toSetup } from './draft';

const base = { ...newEventSetup('2027-02-06'), event: { name: 'Example Trial', code: 'EXT' } };

describe('section names, observers and officials in Event setup', () => {
  it('saves only what was entered, and reads it back', () => {
    const draft = toDraft(base);
    expect(draft.thanks).toBe(true);
    expect(sectionsOnDay(draft, 0)).toBe(10);
    const day = draft.days[0]!;
    day.sections = [
      { name: 'Creek bed', observer: ' Pat Brown ' },
      { name: '', observer: '' },
      { name: '', observer: 'Sam Lee' },
    ];
    const official = { ...newOfficial(), role: 'Clerk of Course', name: 'Jo Smith' };
    const setup = toSetup({ ...draft, officials: [official, newOfficial()], thanks: false }, base);
    expect(setup.days[0]?.section_details).toEqual([
      { section: 1, name: 'Creek bed', observer: 'Pat Brown' },
      { section: 3, observer: 'Sam Lee' },
    ]);
    expect(setup.officials).toEqual([{ role: 'Clerk of Course', name: 'Jo Smith' }]);
    expect(setup.thanks_on_results).toBe(false);

    const again = toDraft(setup);
    expect(again.days[0]?.sections[2]).toEqual({ name: '', observer: 'Sam Lee' });
    expect(again.officials.map((o) => o.name)).toEqual(['Jo Smith']);
    expect(again.thanks).toBe(false);
  });

  it('leaves the setup as it was when nothing is entered', () => {
    const setup = toSetup(toDraft(base), base);
    expect(setup.days[0]?.section_details).toBeUndefined();
    expect(setup.officials).toBeUndefined();
    expect(setup.thanks_on_results).toBeUndefined();
  });

  it('asks for the missing half of an official', () => {
    const draft = toDraft(base);
    draft.officials = [
      { ...newOfficial(), name: 'Jo Smith' },
      { ...newOfficial(), role: 'Secretary' },
    ];
    const found = problems(draft, base).map((p) => p.field);
    expect(found).toEqual(['officials[0].role', 'officials[1].name']);
  });
});

describe('card types in Event setup (#150)', () => {
  const regional = cardProfile('regional-16') as CardProfile;
  const fifteen = checkCardProfile({ ...regional, id: 'club-15', name: 'Club card', rows: 15 });
  const laptop = [regional, fifteen];

  it('keeps one card type as before, and lists more than one with the default', () => {
    expect(toSetup(toDraft(base), base).event).not.toHaveProperty('card_profiles');
    expect(toSetup(toDraft(base), base).event).not.toHaveProperty('card_profile');
    const two = toSetup(
      { ...toDraft(base), cardTypes: ['regional-16', 'club-15'], defaultCardType: 'club-15' },
      base,
    );
    expect(two.event).toMatchObject({
      card_profile: 'club-15',
      card_profiles: ['regional-16', 'club-15'],
    });
    expect(toDraft(two)).toMatchObject({
      cardTypes: ['regional-16', 'club-15'],
      defaultCardType: 'club-15',
    });
    const taught = toSetup({ ...toDraft(two), cardTypes: ['club-15'] }, two);
    expect(taught.event.card_profile).toBe('club-15');
    expect(taught.event).not.toHaveProperty('card_profiles');
  });

  it('limits sections to the card type with the fewest rows, and needs one card type', () => {
    const draft = toDraft(base);
    draft.cardTypes = ['regional-16', 'club-15'];
    draft.classes[0]!.days[0]!.sections = '16';
    expect(problems(draft, base, laptop).map((p) => p.message)).toContain(
      `${draft.classes[0]!.name} has 16 sections, but the card type “Club card” has only 15 rows. Use 15 or fewer.`,
    );
    draft.cardTypes = [];
    expect(problems(draft, base, laptop).map((p) => p.field)).toContain('event.card_profiles');
  });
});

describe('the results language in Event setup (#310)', () => {
  it('is left out until chosen, and kept once chosen', () => {
    expect(toDraft(base).resultsLanguage).toBe('');
    expect(toSetup(toDraft(base), base).event).not.toHaveProperty('results_language');
    const chosen = toSetup({ ...toDraft(base), resultsLanguage: 'en' }, base);
    expect(chosen.event.results_language).toBe('en');
    expect(toDraft(chosen).resultsLanguage).toBe('en');
    expect(toSetup({ ...toDraft(chosen), resultsLanguage: '' }, chosen).event).not.toHaveProperty(
      'results_language',
    );
  });
});
