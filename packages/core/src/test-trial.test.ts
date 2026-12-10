import { describe, expect, it } from 'vitest';
import { computeResults } from './results/compute.js';
import { DEMO_EVENT, DEMO_OPTIONS } from './results/demo-event.test-fixture.js';
import { resultsHtml, thanksFromSetup } from './results/output.js';
import { newEventSetup } from './setup-defaults.js';
import { withUsualClasses } from './import/new-classes.js';
import {
  checkTestTrial,
  isTestTrialEvent,
  isTestTrialKey,
  PRACTICE_CARD_MM,
  TEST_TRIAL_EVENT,
  TEST_TRIAL_OBSERVERS,
  TEST_TRIAL_RIDERS,
  testTrialKey,
  withTestTrialPeople,
  type CheckCard,
} from './test-trial.js';
import type { EventSetup } from './generated/event-setup.js';

const riders = TEST_TRIAL_RIDERS.map((r, i) => ({ ...r, number: i + 1 }));
const recordedFromKey = (): CheckCard[] =>
  testTrialKey().cards.map((c) => ({
    number: TEST_TRIAL_RIDERS.findIndex((r) => r.givenName === c.givenName) + 1,
    day: c.day,
    lap: c.lap,
    scores: [...c.scores],
  }));

describe('the Test trial kit', () => {
  it('has a card for every rider and lap, with every value used in every section', () => {
    const key = testTrialKey();
    expect(isTestTrialKey(key)).toBe(true);
    expect(key.cards).toHaveLength(TEST_TRIAL_RIDERS.length * TEST_TRIAL_EVENT.laps);
    for (let s = 0; s < TEST_TRIAL_EVENT.sections; s++) {
      const used = new Set(key.cards.map((c) => c.scores[s]));
      expect([...used].sort()).toEqual([0, 1, 2, 3, 5]);
    }
    expect(testTrialKey()).toEqual(key);
  });

  it("uses the default setup's class names", () => {
    const classes = withUsualClasses(newEventSetup('2027-01-01')).classes.map((c) => c.name);
    for (const r of TEST_TRIAL_RIDERS) expect(classes).toContain(r.className);
  });

  it('prints cards at the regional card size', () => {
    expect(PRACTICE_CARD_MM.width).toBe(43);
    expect(PRACTICE_CARD_MM.height).toBe(145);
    // 16 rows plus the header cell, 0.675 column widths each, fit between grid bottom and label.
    const gridTop = PRACTICE_CARD_MM.gridBottom + 17 * 0.675 * PRACTICE_CARD_MM.unit;
    expect(PRACTICE_CARD_MM.height - gridTop).toBeGreaterThan(21.2);
  });
});

describe('checking a rehearsal against the key', () => {
  it('says every card was read correctly', () => {
    const r = checkTestTrial(testTrialKey(), riders, recordedFromKey());
    expect(r.right).toBe(24);
    expect(r.cards).toBe(24);
    expect(r.hints).toEqual([]);
  });

  it('names a wrong cell, a missing card and an undecided score', () => {
    const cards = recordedFromKey();
    const wrong = cards[0]!;
    cards[0] = { ...wrong, scores: wrong.scores.map((s, i) => (i === 2 ? (s === 5 ? 3 : 5) : s)) };
    cards[1] = { ...cards[1]!, scores: [null, ...cards[1]!.scores.slice(1)] };
    cards.pop();
    const r = checkTestTrial(testTrialKey(), riders, cards);
    expect(r.right).toBe(21);
    expect(r.results[0]).toMatchObject({ outcome: 'wrong', name: 'Avery Practice', lap: 1 });
    expect(r.results[0]!.wrong).toEqual([
      { section: 3, expected: testTrialKey().cards[0]!.scores[2], read: expect.any(Number) },
    ]);
    expect(r.results[1]!.wrong[0]).toMatchObject({ section: 1, read: null });
    expect(r.results.at(-1)).toMatchObject({ outcome: 'missing' });
    expect(r.hints.join(' ')).toMatch(/missing/);
    expect(r.hints.join(' ')).toMatch(/undecided/);
    expect(r.hints.join(' ')).toMatch(/glare/);
  });

  it('points at framing when the mistakes sit in one section', () => {
    const cards = recordedFromKey().map((c, i) =>
      i < 4 ? { ...c, scores: c.scores.map((s, k) => (k === 5 ? (s === 0 ? 5 : 0) : s)) } : c,
    );
    const r = checkTestTrial(testTrialKey(), riders, cards);
    expect(r.hints[0]).toMatch(/section 6: the card may be cut off/);
  });

  it('says when the riders were never imported', () => {
    const r = checkTestTrial(testTrialKey(), [], []);
    expect(r.right).toBe(0);
    expect(r.hints[0]).toMatch(/import the kit's entry list/);
  });
});

/** The setup the kit's instructions make: the default classes, Trial 2–4 at 6 × 2. */
function kitSetup(days = 1): EventSetup {
  const setup = withUsualClasses(newEventSetup('2027-02-06'));
  setup.event = { name: TEST_TRIAL_EVENT.name, code: TEST_TRIAL_EVENT.code };
  setup.days = Array.from({ length: days }, (_, i) => ({ day: i + 1 }));
  for (const c of setup.classes) {
    c.days = {};
    if (!['Trial 2', 'Trial 3', 'Trial 4'].includes(c.name)) continue;
    for (let d = 1; d <= days; d++) {
      c.days[String(d)] = { sections: TEST_TRIAL_EVENT.sections, laps: TEST_TRIAL_EVENT.laps };
    }
  }
  return setup;
}

describe("the Test trial's observers and officials", () => {
  it('knows a Test trial by its name', () => {
    expect(isTestTrialEvent(TEST_TRIAL_EVENT.name)).toBe(true);
    expect(isTestTrialEvent('Example Club Trial')).toBe(false);
  });

  it('has 15 observers a day, men on day 1 and women on day 2', () => {
    expect(TEST_TRIAL_OBSERVERS[1]).toHaveLength(15);
    expect(TEST_TRIAL_OBSERVERS[2]).toHaveLength(15);
    expect(TEST_TRIAL_OBSERVERS[1][0]).toBe('Pat Cummins');
    expect(TEST_TRIAL_OBSERVERS[2][0]).toBe('Alyssa Healy');
  });

  it('fills in an observer for every section and both officials', () => {
    const setup = withTestTrialPeople(kitSetup());
    expect(setup.days[0]?.section_details).toEqual([
      { section: 1, observer: 'Pat Cummins' },
      { section: 2, observer: 'Steve Smith' },
      { section: 3, observer: 'Travis Head' },
      { section: 4, observer: 'Marnus Labuschagne' },
      { section: 5, observer: 'Alex Carey' },
      { section: 6, observer: 'Cameron Green' },
    ]);
    expect(setup.officials).toEqual([
      { role: 'Coach', name: 'Andrew McDonald' },
      { role: 'Selector', name: 'George Bailey' },
    ]);
  });

  it('thanks them on the results PDF', () => {
    const thanks = thanksFromSetup(withTestTrialPeople(kitSetup()));
    expect(thanks?.sections).toHaveLength(TEST_TRIAL_EVENT.sections);
    const { results } = computeResults(DEMO_EVENT, DEMO_OPTIONS);
    const html = resultsHtml(results, {
      gaps: [],
      dates: '',
      footer: '',
      ...(thanks && { thanks }),
    });
    expect(html).toContain('Thanks to our observers and officials');
    expect(html).toContain('<span>Section 1</span>: Pat Cummins');
    expect(html).toContain('<span>Section 6</span>: Cameron Green');
    expect(html).toContain('<span>Coach</span>: Andrew McDonald');
    expect(html).toContain('<span>Selector</span>: George Bailey');
  });

  it('uses the women on day 2 of a two-day Test trial, and its day 2 coach', () => {
    const setup = withTestTrialPeople(kitSetup(2));
    expect(setup.days[1]?.section_details?.map((s) => s.observer)).toEqual(
      TEST_TRIAL_OBSERVERS[2].slice(0, 6),
    );
    expect(setup.officials).toEqual([
      { role: 'Coach', name: 'Andrew McDonald' },
      { role: 'Selector', name: 'George Bailey' },
      { role: 'Coach (day 2)', name: 'Shelley Nitschke' },
    ]);
  });

  it('keeps names the desk has entered, and stops at 15 sections', () => {
    const entered = kitSetup();
    entered.days[0] = {
      day: 1,
      section_details: [{ section: 2, name: 'Creek bed', observer: 'Jo Smith' }],
    };
    entered.officials = [{ role: 'Clerk of Course', name: 'Sam Lee' }];
    for (const c of entered.classes) {
      if (c.days['1']) c.days['1'] = { sections: 20, laps: 2 };
    }
    const setup = withTestTrialPeople(entered);
    const details = setup.days[0]?.section_details ?? [];
    expect(details).toHaveLength(15);
    expect(details[1]).toEqual({ section: 2, name: 'Creek bed', observer: 'Jo Smith' });
    expect(details[14]).toEqual({ section: 15, observer: 'Jake Weatherald' });
    expect(setup.officials).toEqual([{ role: 'Clerk of Course', name: 'Sam Lee' }]);
  });
});
