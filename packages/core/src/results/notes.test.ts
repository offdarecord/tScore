import { describe, expect, it } from 'vitest';
import { validateResults } from '../results-validation.js';
import { computeResults } from './compute.js';
import { DEMO_OPTIONS } from './demo-event.test-fixture.js';
import { DEFAULT_SCORING, type EntryInput, type EventInput } from './model.js';
import {
  cardsNotCounted,
  classNotes,
  suggestedNote,
  withClassNotes,
  type Shortening,
} from './notes.js';
import { classNoteHtml, classSummary, resultsCsv, resultsHtml } from './output.js';

// Calling an event early (#164) and class notes (#165). Invented riders only.

const rider = (number: number, cls = 'Trial 1', extra: Partial<EntryInput> = {}): EntryInput => ({
  number,
  riders: [{ givenName: 'Rider', familyName: String(number) }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: [cls],
  ...extra,
});

/** Trial 1 shortened to 3 laps on day 1 (planned 4); riders 1 and 49 handed in lap 4. */
const INPUT: EventInput = {
  id: '00000000-0000-4000-8000-000000000000',
  code: 'NOTE',
  name: 'Notes test',
  days: [{ day: 1, date: '2027-02-06' }],
  scoring: DEFAULT_SCORING,
  classes: [
    { name: 'Trial 1', order: 1, scored: true, days: [{ day: 1, sections: 2, laps: 3 }] },
    { name: 'Juniors', order: 2, scored: true, days: [{ day: 1, sections: 2, laps: 3 }] },
    { name: 'Minder', order: 3, scored: false, days: [{ day: 1, sections: 2, laps: 3 }] },
  ],
  entries: [
    rider(1),
    rider(2),
    rider(49),
    rider(5, 'Trial 1', { status: 'dns' }),
    rider(30, 'Juniors'),
  ],
  cards: [
    ...[1, 2, 3, 4].map((lap) => ({ number: 1, day: 1, lap, scores: [0, 1] })),
    ...[1, 2, 3].map((lap) => ({ number: 2, day: 1, lap, scores: [0, 0] })),
    ...[1, 2, 3, 4].map((lap) => ({ number: 49, day: 1, lap, scores: [5, 5] })),
    { number: 30, day: 1, lap: 4, scores: [0, 0] }, // a junior: not Trial 1's
  ],
};
const SHORT: Shortening = {
  className: 'Trial 1',
  day: 1,
  fromLaps: 4,
  toLaps: 3,
  calledEarly: true,
  at: '2026-11-29T02:42:00Z',
};
const WHEN = () => 'Sun 29 Nov, 1:42 pm';

describe('the suggested note (#164, #165)', () => {
  it('reads as in the issue, with the reason and time in brackets', () => {
    expect(
      suggestedNote([{ ...SHORT, reason: 'decided by the clerk of course' }], INPUT, WHEN),
    ).toBe(
      'Day 1 shortened from 4 laps to 3. The event was called at the end of lap 3 (decided by the clerk of course, Sun 29 Nov, 1:42 pm). Results use laps 1–3 for day 1.\n' +
        '2 lap 4 cards handed in before the call are not counted.',
    );
  });

  it('has just the time without a reason, singular for one card, and no line for none', () => {
    const one = { ...INPUT, cards: INPUT.cards.filter((c) => !(c.number === 49 && c.lap === 4)) };
    expect(suggestedNote([SHORT], one, WHEN).split('\n')).toEqual([
      expect.stringContaining('(Sun 29 Nov, 1:42 pm)'),
      '1 lap 4 card handed in before the call is not counted.',
    ]);
    const none = { ...INPUT, cards: INPUT.cards.filter((c) => c.lap < 4) };
    expect(suggestedNote([SHORT], none, WHEN)).not.toContain('\n');
  });

  it('counts per lap when more than one lap is cancelled, and says "lap 1" when one is left', () => {
    const note = suggestedNote([{ ...SHORT, toLaps: 1 }], INPUT, WHEN).split('\n');
    expect(note[0]).toContain('Results use lap 1 for day 1.');
    expect(note.slice(1)).toEqual([
      '3 lap 2 cards handed in before the call are not counted.',
      '3 lap 3 cards handed in before the call are not counted.',
      '2 lap 4 cards handed in before the call are not counted.',
    ]);
  });

  it('is empty for a setup mistake', () => {
    expect(suggestedNote([{ ...SHORT, calledEarly: false }], INPUT, WHEN)).toBe('');
  });

  it("counts only the class's own riders' cards for the cancelled laps, not DNS riders'", () => {
    expect(cardsNotCounted(INPUT, SHORT).map((c) => [c.number, c.lap])).toEqual([
      [1, 4],
      [49, 4],
    ]);
  });
});

describe('class notes (#165)', () => {
  const note = (edits = {}, shortenings = [SHORT]) =>
    classNotes(INPUT, shortenings, edits, WHEN).find((n) => n.className === 'Trial 1')!;

  it('gives every scored class a note, filled in only for a class called early', () => {
    const all = classNotes(INPUT, [SHORT], {}, WHEN);
    expect(all.map((n) => n.className)).toEqual(['Trial 1', 'Juniors']);
    expect(all[0]).toMatchObject({
      edited: false,
      changed: false,
      marker: true,
      calledEarly: true,
    });
    expect(all[0]!.text).toBe(all[0]!.suggested);
    expect(all[1]).toMatchObject({ text: '', suggested: '', calledEarly: false, shortened: false });
  });

  it("keeps the desk's wording, and flags it when the facts change", () => {
    const suggested = note().suggested;
    expect(note({ 'Trial 1': { text: 'Rain.', basis: suggested } })).toMatchObject({
      text: 'Rain.',
      edited: true,
      changed: false,
    });
    expect(note({ 'Trial 1': { text: 'Rain.', basis: 'older wording' } }).changed).toBe(true);
  });

  it('prints nothing once cleared, and the marker can be unticked', () => {
    expect(note({ 'Trial 1': { text: '', basis: 'x' } }).text).toBe('');
    expect(note({ 'Trial 1': { marker: false } }).marker).toBe(false);
  });

  it('adds the heading marker, note and data to the results, which still validate', () => {
    const input = withClassNotes(INPUT, classNotes(INPUT, [SHORT], {}, WHEN));
    const { results } = computeResults(input, { ...DEMO_OPTIONS, status: 'provisional' });
    const cls = results.classes[0]!;
    expect(cls.days[0]!.shortened_from).toBe(4);
    expect(cls.shortened).toEqual([
      { day: 1, planned_laps: 4, laps_counted: 3, cards_not_counted: 2 },
    ]);
    expect(cls.note_from_tscore).toBe(true);
    expect(results.classes[1]).not.toHaveProperty('note');
    const v = validateResults(results);
    expect(v.ok ? [] : v.issues).toEqual([]);
    // Laps 1–3 only: rider 49's lap 4 never counts or shows.
    const r49 = cls.entries.find((e) => e.number === 49)!;
    expect(r49.total).toBe(30);
    expect(r49.days![0]!.laps).toHaveLength(3);
  });

  it('leaves the marker off when unticked, and everything off for a setup mistake', () => {
    const unticked = withClassNotes(
      INPUT,
      classNotes(INPUT, [SHORT], { 'Trial 1': { marker: false } }, WHEN),
    );
    expect(unticked.classes[0]!.days[0]!.shortenedFrom).toBeUndefined();
    expect(unticked.classes[0]!.note).toBeDefined();
    const mistake = withClassNotes(
      INPUT,
      classNotes(INPUT, [{ ...SHORT, calledEarly: false }], {}, WHEN),
    );
    expect(mistake.classes[0]).toEqual(INPUT.classes[0]);
  });
});

describe('class notes on the PDF and CSV (#165)', () => {
  const input = withClassNotes(
    INPUT,
    classNotes(INPUT, [{ ...SHORT, reason: 'weather' }], {}, WHEN),
  );
  const { results, gaps } = computeResults(input, { ...DEMO_OPTIONS, status: 'provisional' });
  const cls = results.classes[0]!;

  it('says "(shortened from 4)" in the class heading', () => {
    expect(classSummary(cls)).toBe('2 sections × 3 laps (shortened from 4)');
    expect(classSummary(results.classes[1]!)).toBe('2 sections × 3 laps');
  });

  it("prints tScore's note in grey under the heading, first sentence bold, lines kept", () => {
    expect(classNoteHtml(cls)).toBe(
      '<div class="class-note"><strong>Day 1 shortened from 4 laps to 3.</strong> The event was called at the end of lap 3 (weather, Sun 29 Nov, 1:42 pm). Results use laps 1–3 for day 1.<br>2 lap 4 cards handed in before the call are not counted.</div>',
    );
    const html = resultsHtml(results, { gaps, dates: '', footer: '' });
    expect(html.indexOf('<div class="class-note">')).toBeGreaterThan(html.indexOf('<h2>Trial 1'));
    expect(html.indexOf('<div class="class-note">')).toBeLessThan(
      html.indexOf('<table class="scores'),
    );
  });

  it("prints the desk's note as typed, escaped, never bold", () => {
    expect(classNoteHtml({ ...cls, note: 'Rain. <b>Wet</b>', note_from_tscore: false })).toBe(
      '<div class="class-note">Rain. &lt;b&gt;Wet&lt;/b&gt;</div>',
    );
    expect(classNoteHtml({ ...cls, note: undefined } as never)).toBe('');
  });

  it('puts a Notes line before the class in the CSV', () => {
    const lines = resultsCsv(results).trimEnd().split('\r\n');
    expect(lines[1]).toMatch(/^Trial 1,Notes,"Day 1 shortened from 4 laps to 3\. /);
    expect(lines.filter((l) => l.includes(',Notes,'))).toHaveLength(1);
  });
});
