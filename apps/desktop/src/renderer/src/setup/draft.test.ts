import {
  cardProfile,
  checkCardProfile,
  newEventSetup,
  withUsualClasses,
  type CardProfile,
} from '@tscore/core';
import { describe, expect, it } from 'vitest';
import {
  newOfficial,
  problems,
  sectionsOnDay,
  toDraft,
  toSetup,
  withCatalogueClasses,
  withDayCount,
} from './draft';

const base = {
  ...withUsualClasses(newEventSetup('2027-02-06')),
  event: { name: 'Example Trial', code: 'EXT' },
};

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

describe('classes from the catalogue in Event setup (#380)', () => {
  const empty = { ...newEventSetup('2027-02-06'), event: { name: 'Example Trial', code: 'EXT' } };

  it('starts with no classes, and asks for one', () => {
    const draft = toDraft(empty);
    expect(draft.classes).toEqual([]);
    expect(problems(draft, empty).map((p) => p.field)).toContain('classes');
  });

  it('adds the usual classes in results order, saved valid', () => {
    const draft = withCatalogueClasses(toDraft(empty), ['Juniors', 'Trial 1', 'Masters']);
    expect(draft.classes.map((c) => c.name)).toEqual(['Trial 1', 'Masters', 'Juniors']);
    expect(draft.classes.find((c) => c.name === 'Juniors')?.junior).toBe(true);
    expect(problems(draft, empty)).toEqual([]);
    expect(toSetup(draft, empty).classes.map((c) => [c.name, c.order])).toEqual([
      ['Trial 1', 10],
      ['Masters', 20],
      ['Juniors', 30],
    ]);
  });

  it('fits a picked class among the others, riding what they ride', () => {
    const two = withDayCount(toDraft(base), 2);
    for (const c of two.classes) c.days = c.days.map((d) => ({ ...d, sections: '8', laps: '3' }));
    const draft = withCatalogueClasses(two, ['Sidecar', 'Twinshock', 'Trial 1']);
    const names = draft.classes.map((c) => c.name);
    expect(names.filter((n) => n === 'Trial 1')).toHaveLength(1);
    expect(names.indexOf('Twinshock')).toBe(names.indexOf('Veterans') + 1);
    expect(names.at(-1)).toBe('Sidecar');
    expect(draft.classes.find((c) => c.name === 'Twinshock')?.days).toEqual([
      { sections: '8', laps: '3', session: 'full' },
      { sections: '8', laps: '3', session: 'full' },
    ]);
    // The rows' order is the results order once saved.
    const orders = toSetup(draft, base).classes.map((c) => c.order ?? 0);
    expect(orders).toEqual([...orders].sort((a, b) => a - b));
  });

  it('adds a minder unscored, and scores it once given laps', () => {
    const draft = withCatalogueClasses(toDraft(empty), ['Trial 2', 'Minder']);
    expect(toSetup(draft, empty).classes.at(-1)).toMatchObject({
      name: 'Minder',
      scored: false,
      days: { '1': { sections: 0, laps: 0 } },
    });
    const minder = draft.classes.at(-1)!;
    minder.days = [{ sections: '10', laps: '2', session: 'full' }];
    expect(toSetup(draft, empty).classes.at(-1)?.scored).toBeUndefined();
  });
});

describe('class line colours in Event setup (0.9.8)', () => {
  it('follow the class name until chosen, and keep the choice', () => {
    const draft = toDraft(base);
    expect(draft.lines).toBe(true);
    expect(draft.classes.every((c) => c.line === undefined)).toBe(true);
    const saved = toSetup(draft, base);
    expect(saved).not.toHaveProperty('line_colours_on_results');
    expect(saved.classes.some((c) => 'line' in c)).toBe(false);

    const chosen = toSetup(
      {
        ...draft,
        classes: draft.classes.map((c, i) => (i === 0 ? { ...c, line: 'none' as const } : c)),
      },
      base,
    );
    expect(chosen.classes[0]?.line).toBe('none');
    expect(toDraft(chosen).classes[0]?.line).toBe('none');
  });

  it('can be turned off for the results', () => {
    const off = toSetup({ ...toDraft(base), lines: false }, base);
    expect(off.line_colours_on_results).toBe(false);
    expect(toDraft(off).lines).toBe(false);
    expect(toSetup({ ...toDraft(off), lines: true }, off)).not.toHaveProperty(
      'line_colours_on_results',
    );
  });
});
