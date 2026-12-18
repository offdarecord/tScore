import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  acceptedCardTypes,
  cardProfile,
  cardScoreValues,
  checkCardProfile,
  defaultCardType,
  type CardProfile,
} from './card-profiles.js';
import { validateEventSetup } from './setup-validation.js';

const example = (name: string): Record<string, unknown> =>
  JSON.parse(
    readFileSync(new URL(`../../../schemas/examples/${name}`, import.meta.url), 'utf8'),
  ) as Record<string, unknown>;

/** A deep copy of the two-day example, changed by `edit`. */
function twoDay(edit: (s: any) => void): unknown {
  const s = structuredClone(example('event_setup.two-day.json'));
  edit(s);
  return s;
}

function messages(data: unknown): string[] {
  const r = validateEventSetup(data);
  return r.ok ? [] : r.issues.map((i) => `${i.path}: ${i.message}`);
}

describe('validateEventSetup', () => {
  it.each(['event_setup.two-day.json', 'event_setup.minimal.json'])('accepts %s', (file) => {
    expect(messages(example(file))).toEqual([]);
  });

  it('rejects the wrong schema id', () => {
    expect(messages(twoDay((s) => (s.schema = 'tscore.event_setup/2')))).toEqual([
      'schema: must be "tscore.event_setup/1"',
    ]);
  });

  it('reports unknown fields by name', () => {
    expect(messages(twoDay((s) => (s.event.dob = 'x')))).toEqual(['event: unknown field "dob"']);
  });

  it('rejects event codes that would break the label QR code', () => {
    expect(messages(twoDay((s) => (s.event.code = 'ss;r1')))[0]).toMatch(/^event\.code:/);
  });

  it('requires days numbered 1, 2, ...', () => {
    expect(messages(twoDay((s) => (s.days[1].day = 3)))).toContain(
      'days[1].day: should be 2 (days are numbered 1, 2, 3 … in order)',
    );
  });

  it('rejects duplicate class names, ignoring case', () => {
    expect(messages(twoDay((s) => (s.classes[1].name = 'trial 1')))).toContain(
      'classes[1].name: class "trial 1" is listed twice',
    );
  });

  it('rejects an alias shared by two classes', () => {
    expect(messages(twoDay((s) => (s.classes[2].aliases = ['Trial 1 (A+ Grade)'])))).toContain(
      'classes[2].aliases[0]: alias "Trial 1 (A+ Grade)" is also used by class "Trial 1"',
    );
  });

  it('rejects more sections than the regional card has rows', () => {
    expect(messages(twoDay((s) => (s.classes[0].days['2'].sections = 17)))).toEqual([
      'classes[0].days.2.sections: class "Trial 1" has 17 sections on day 2, but the regional-16 card has only 16 rows',
    ]);
  });

  it('rejects laps with no sections', () => {
    expect(messages(twoDay((s) => (s.classes[3].days['1'].sections = 0)))).toContain(
      'classes[3].days.1.sections: class "Beginners" rides 3 lap(s) on day 1 but has no sections',
    );
  });

  it('rejects settings for a day the event does not have', () => {
    expect(messages(twoDay((s) => (s.classes[3].days['3'] = { sections: 8, laps: 2 })))).toContain(
      'classes[3].days.3: class "Beginners" has settings for day 3, but the event has 2 day(s)',
    );
  });

  it('rejects laps for a class that is not scored', () => {
    expect(
      messages(twoDay((s) => (s.classes[5].days = { '1': { sections: 10, laps: 1 } }))),
    ).toContain('classes[5].days.1: class "Minder" is not scored, so it can\'t ride laps');
  });

  it('rejects an unknown card profile', () => {
    expect(messages(twoDay((s) => (s.event.card_profile = 'nsw-20')))).toContain(
      'event.card_profile: unknown card profile "nsw-20"',
    );
  });

  it('requires total as the first tie-break and known score values', () => {
    const m = messages(twoDay((s) => (s.scoring.tie_breaks = ['most_0', 'total', 'most_4'])));
    expect(m).toContain('scoring.tie_breaks[0]: the first tie-break must be "total"');
    expect(m).toContain(
      'scoring.tie_breaks[2]: "most_4" uses score 4, which is not one of the score values',
    );
  });

  it('checks skipped sections against the setup', () => {
    const m = messages(
      twoDay((s) =>
        s.skipped_sections.push(
          { day: 1, section: 11, from_lap: 1 },
          { day: 2, section: 2, from_lap: 4, classes: ['Juniors', 'Nobody'] },
        ),
      ),
    );
    expect(m).toContain("skipped_sections[1].section: section 11 doesn't exist on day 1");
    expect(m).toContain('skipped_sections[2].classes[1]: "Nobody" is not a class in this event');
    expect(m).toContain("skipped_sections[2].from_lap: lap 4 isn't ridden on day 2");
  });

  it('reports every problem, not just the first', () => {
    const m = messages(
      twoDay((s) => {
        s.classes[0].days['1'].sections = 20;
        s.classes[1].days['1'].sections = 20;
      }),
    );
    expect(m).toHaveLength(2);
  });
});

describe('card types an event accepts (#150)', () => {
  const regional = cardProfile('regional-16') as CardProfile;
  const eleven = checkCardProfile({ ...regional, id: 'club-11', rows: 11, trust: 'assisted' });
  const laptop = [regional, eleven];
  const check = (data: unknown, known?: readonly CardProfile[]) => {
    const r = validateEventSetup(data, known);
    return r.ok ? [] : r.issues.map((i) => `${i.path}: ${i.message}`);
  };

  it('accepts more than one card type, with the default among them', () => {
    const s = twoDay((x) => (x.event.card_profiles = ['regional-16', 'club-11']));
    expect(check(s, laptop)).toEqual([
      'classes[0].days.2.sections: class "Trial 1" has 12 sections on day 2, but the club-11 card has only 11 rows',
      'classes[1].days.2.sections: class "Trial 4 Plus" has 12 sections on day 2, but the club-11 card has only 11 rows',
      'classes[2].days.2.sections: class "Juniors" has 12 sections on day 2, but the club-11 card has only 11 rows',
      'classes[4].days.2.sections: class "Sidecar" has 12 sections on day 2, but the club-11 card has only 11 rows',
    ]);
    expect(
      check(
        twoDay((x) => {
          x.event.card_profiles = ['club-11', 'regional-16'];
          x.event.card_profile = 'nsw-20';
        }),
        laptop,
      ),
    ).toContain('event.card_profile: the default card type "nsw-20" isn\'t one the event accepts');
  });

  it("allows a card type that isn't on this laptop, which may be on another", () => {
    const s = twoDay((x) => (x.event.card_profiles = ['regional-16', 'other-laptop']));
    expect(check(s, laptop)).toEqual([]);
    expect(check(s)).toEqual(['event.card_profiles[1]: unknown card profile "other-laptop"']);
    expect(
      check(
        twoDay((x) => (x.event.card_profile = 'other-laptop')),
        laptop,
      ),
    ).toEqual([]);
  });
});

describe('acceptedCardTypes', () => {
  it('is the list when given, else the one card type, else the regional card', () => {
    expect(acceptedCardTypes({})).toEqual(['regional-16']);
    expect(acceptedCardTypes({ card_profile: 'club-11' })).toEqual(['club-11']);
    expect(acceptedCardTypes({ card_profile: 'a', card_profiles: ['b', 'a'] })).toEqual(['b', 'a']);
    expect(defaultCardType({ card_profiles: ['b', 'a'] })).toBe('b');
    expect(defaultCardType({ card_profile: 'a', card_profiles: ['b', 'a'] })).toBe('a');
  });

  it("offers the scores a card type's columns hold, among the event's", () => {
    const regional = cardProfile('regional-16') as CardProfile;
    const noFive = { columns: regional.columns.filter((c) => c.score !== 5) };
    expect(cardScoreValues(regional, [0, 1, 2, 3, 5])).toEqual([0, 1, 2, 3, 5]);
    expect(cardScoreValues(noFive, [0, 1, 2, 3, 5])).toEqual([0, 1, 2, 3]);
    expect(cardScoreValues(undefined, [0, 1, 2, 3, 5])).toEqual([0, 1, 2, 3, 5]);
  });
});

describe('two laps on one card (#513)', () => {
  const setup = (sections: number, event: Record<string, unknown> = {}) => ({
    schema: 'tscore.event_setup/1',
    event: { name: 'Example', code: 'DEMO1', laps_on_card: 2, ...event },
    days: [{ day: 1 }],
    classes: [
      { name: 'Trial 1', days: { '1': { sections, laps: 3 } } },
      { name: 'Trial 2', days: { '1': { sections, laps: 4 } } },
    ],
  });

  it('takes two 8-section laps on the 16-row card', () => {
    expect(messages(setup(8))).toEqual([]);
  });

  it('refuses two laps that need more rows than the card has', () => {
    expect(messages(setup(10)).join('\n')).toMatch(/two laps of class "Trial 1".*need 20 rows/);
  });

  it('asks where lap 2 starts when a lap is shorter than half the card', () => {
    expect(messages(setup(6)).join('\n')).toMatch(/where lap 2 starts/);
    expect(messages(setup(6, { lap2_start: 'half_card' }))).toEqual([]);
    expect(messages(setup(6, { lap2_start: 'next_row' }))).toEqual([]);
  });

  it('allows only one or two laps on a card', () => {
    expect(messages(setup(8, { laps_on_card: 3 })).length).toBeGreaterThan(0);
  });
});
