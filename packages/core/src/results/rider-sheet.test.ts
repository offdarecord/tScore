import { describe, expect, it } from 'vitest';
import { computeResults } from './compute.js';
import { DEFAULT_SCORING, type EventInput } from './model.js';
import { placeLabels } from './output.js';
import { riderSheetsHtml, sheetPages, sheetPlan, type RiderSheet } from './rider-sheet.js';

// Invented riders only.
const p = (givenName: string, familyName: string) => ({ givenName, familyName });
const TWO_DAYS: EventInput = {
  id: '6a1f0d52-8e3b-4c7a-9d21-0b5e4c3a2f10',
  code: 'DEMO2',
  name: 'Example Two-Day Trial',
  venue: 'Example Park',
  days: [
    { day: 1, date: '2027-02-06' },
    { day: 2, date: '2027-02-07' },
  ],
  scoring: DEFAULT_SCORING,
  classes: [
    {
      name: 'Clubman',
      order: 1,
      scored: true,
      days: [
        { day: 1, sections: 4, laps: 2 },
        { day: 2, sections: 4, laps: 2 },
      ],
    },
  ],
  entries: [
    {
      number: 14,
      riders: [p('Jordan', 'Example <b>')],
      club: 'Example MCC',
      competitionStatus: 'competitive',
      status: 'riding',
      classes: ['Clubman'],
    },
    {
      number: 15,
      riders: [p('Sam', 'Sample')],
      competitionStatus: 'competitive',
      status: 'riding',
      classes: ['Clubman'],
    },
    {
      number: 16,
      riders: [p('Pat', 'Test')],
      competitionStatus: 'non_competitive',
      status: 'riding',
      classes: ['Clubman'],
    },
  ],
  cards: [
    { number: 14, day: 1, lap: 1, scores: [0, 1, 2, 3] },
    { number: 14, day: 1, lap: 2, scores: [5, 0, 0, 0] },
    { number: 14, day: 2, lap: 1, scores: [0, 0, 1, 0] },
    { number: 15, day: 1, lap: 1, scores: [0, 0, 0, 0] },
    { number: 16, day: 1, lap: 1, scores: [3, 3, 3, 3] },
  ],
};

const { results } = computeResults(TWO_DAYS, {
  generator: { name: 'tScore', version: '0.9.8' },
  generatedAt: '2027-02-07T16:12:00+11:00',
  status: 'provisional',
  revision: 1,
});
const cls = results.classes[0]!;

function sheet(number: number, extra: Partial<RiderSheet> = {}): RiderSheet {
  const i = cls.entries.findIndex((e) => e.number === number);
  return {
    cls,
    entry: cls.entries[i]!,
    place: placeLabels(cls.entries)[i] ?? '',
    placed: cls.entries.filter((e) => e.position !== null).length,
    cards: [],
    ...extra,
  };
}

const options = { results, provisional: true, dates: '6–7 Feb 2027', footer: 'tScore 0.9.8' };

describe('how a sheet is laid out', () => {
  it('puts one or two days on one page, side by side up to 3 laps a day', () => {
    expect(sheetPlan([{ day: 1, laps: 4 }])).toEqual({ pages: [[1]], sideBySide: false });
    const two = (laps: number) => [
      { day: 1, laps },
      { day: 2, laps },
    ];
    expect(sheetPlan(two(3))).toEqual({ pages: [[1, 2]], sideBySide: true });
    expect(sheetPlan(two(5))).toEqual({ pages: [[1, 2]], sideBySide: false });
  });

  it('gives day 1 a page with the table, then two days a page', () => {
    const days = (n: number) => Array.from({ length: n }, (_, i) => ({ day: i + 1, laps: 3 }));
    expect(sheetPlan(days(3)).pages).toEqual([[1], [2, 3]]);
    expect(sheetPlan(days(4)).pages).toEqual([[1], [2, 3], [4]]);
  });

  it("counts one page for a non-competitive rider, whose scores aren't shown", () => {
    expect(sheetPages(sheet(14))).toBe(1);
    expect(sheetPages(sheet(16))).toBe(1);
  });
});

describe("a rider's score sheet", () => {
  const html = riderSheetsHtml(
    [
      sheet(14, {
        cards: [
          { day: 1, lap: 1, photo: 'data:image/jpeg;base64,AAAA', byHand: false, changes: [] },
          {
            day: 1,
            lap: 2,
            photo: 'data:image/jpeg;base64,BBBB',
            byHand: false,
            changes: [
              { section: 1, kind: 'changed', from: 3, to: 5 },
              { section: 3, kind: 'no_punch', to: 5 },
            ],
          },
          { day: 2, lap: 1, byHand: true, changes: [] },
        ],
      }),
    ],
    options,
  );

  it('shows the rider, their place and total, and says the results are provisional', () => {
    expect(html).toContain('<div class="num">14</div>');
    expect(html).toContain('Jordan Example &lt;b&gt;');
    expect(html).not.toContain('Example <b>');
    expect(html).toMatch(/Place in Clubman.*1st <small>of 2<\/small>/s);
    expect(html).toContain('PROVISIONAL: may change until results are final');
    expect(html).toContain('Example Two-Day Trial');
  });

  it('has a row for every lap, a day total for each day, and the event total', () => {
    expect(html).toContain('<td class="l">Day 1 lap 1</td>');
    expect(html).toContain(
      '<td class="l">Day 2 lap 2</td><td colspan="4" class="l">Not in yet</td>',
    );
    expect(html).toMatch(/<tr class="day"><td class="l">Day 1<\/td>/);
    expect(html).toMatch(/<tr class="tot">.*<td class="t">12<\/td>/);
  });

  it('marks a score that differs from the card photo, and a card typed in', () => {
    expect(html).toContain('<td class="s5 changed">5</td>');
    expect(html).toContain('Day 1 lap 2, section 1: changed at the desk from 3 to 5.');
    expect(html).toContain('Day 1 lap 2, section 3: no punch on the card, scored 5.');
    expect(html).toContain('Entered by hand at the desk, so there is no card photo.');
    expect(html).toContain('<td class="s0 hand">0</td>');
  });

  it('never lists the desk fixing its own typing on a card typed in', () => {
    const typed = riderSheetsHtml(
      [
        sheet(14, {
          cards: [
            {
              day: 1,
              lap: 1,
              byHand: true,
              changes: [{ section: 1, kind: 'changed', from: 3, to: 5 }],
            },
          ],
        }),
      ],
      options,
    );
    expect(typed).not.toContain('changed at the desk');
    expect(typed).not.toContain('changed">');
  });

  it('shows each card photo under its day, and a gap where there is none', () => {
    expect(html).toContain('<img src="data:image/jpeg;base64,AAAA" alt="Card photo, Day 1 lap 1"');
    expect(html.match(/data:image\/svg\+xml/g)).toHaveLength(2);
    // Never bigger than life: a VIC 16 card is 147 mm tall.
    expect(html).toContain('147mm)');
    expect(html).toContain('<div class="cards side">');
    expect(html).toContain('tScore 0.9.8 · page 1 of 1');
  });

  it("never shows a non-competitive rider's scores", () => {
    const nc = riderSheetsHtml(
      [sheet(16, { cards: [{ day: 1, lap: 1, photo: 'data:x', byHand: false, changes: [] }] })],
      options,
    );
    expect(nc).toContain('Non-competitive: scores are never shown');
    expect(nc).not.toContain('<table');
    expect(nc).not.toContain('<figure');
    expect(nc).not.toContain('data:x');
  });

  it("shows the class's line colour when the event prints them, and nothing when it doesn't", () => {
    const coloured = riderSheetsHtml([sheet(14, { line: 'green' })], options);
    expect(coloured).toContain(
      '<i class="line" style="background: #2e8540"></i>Clubman · Green line',
    );
    expect(coloured).toContain('.line {');
    expect(riderSheetsHtml([sheet(14)], options)).not.toContain('<i class="line"');
  });

  it("has the event's logos by its name, the sponsors on the last page and tScore's credit", () => {
    const png = 'data:image/png;base64,iVBORw0KGgo=';
    const jpg = 'data:image/jpeg;base64,/9j/4AAQ';
    const out = riderSheetsHtml([sheet(14)], {
      ...options,
      logos: { club: png, event: jpg, sponsors: [png, 'data:text/html;base64,PHNjcmlwdD4='] },
    });
    expect(out).toContain(
      `<div class="ev"><div class="logos"><img class="event-logo" src="${png}" alt=""><img class="event-logo" src="${jpg}" alt=""></div><b>Example Two-Day Trial`,
    );
    expect(out).toContain(
      `Supported by</p><div><img class="sponsor-logo" src="${png}" alt=""></div>`,
    );
    expect(out).not.toContain('data:text/html');
    expect(out).toMatch(/<footer><div class="credit">.*Results brought to you by/);
    expect(riderSheetsHtml([sheet(14)], options)).not.toContain('Supported by');
  });

  it('starts each rider on a new sheet of paper', () => {
    const two = riderSheetsHtml([sheet(14), sheet(15)], { ...options, provisional: false });
    expect(two.match(/<div class="rider">/g)).toHaveLength(2);
    expect(two).not.toContain('PROVISIONAL');
  });
});
