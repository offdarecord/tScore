import {
  computeResults,
  placeLabels,
  resultsHtml,
  riderSheetsHtml,
  type EventInput,
} from '@tscore/core';
import { expect, test } from '@playwright/test';
import i18next from 'i18next';
import {
  DEMO_EVENT,
  DEMO_OPTIONS,
} from '../../../packages/core/src/results/demo-event.test-fixture';
import { coreTranslator, LANGUAGES, resourcesFor } from '../src/shared/i18n';
import { launchApp, type Launched } from './app';
import { FitReport } from './fit';

// The results PDF fits in every shipped language (#310): column headings, the provisional and
// final boxes, notes and the footer, laid out at the printed page's width. A class with many
// sections prints its narrowest columns, where a longer heading runs out first.
// The big screen is checked on every screen walk (layout-fit.spec.ts); labels in
// src/shared/output-fit.test.ts. Invented riders only.

/** A4 less the PDF's 12 mm side margins, at 96 dots per inch. */
const A4_TEXT = { width: Math.round(((210 - 24) / 25.4) * 96), height: 1000 };

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

function coreT(lang: string) {
  const instance = i18next.createInstance();
  void instance.init({
    lng: lang,
    fallbackLng: 'en',
    resources: resourcesFor(lang),
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  return coreTranslator((key, options) => String(instance.t(key as never, options as never)));
}

/** The demo event, with a class riding 25 sections over 3 laps whose cards aren't in yet. */
const WIDE: EventInput = {
  ...DEMO_EVENT,
  classes: [
    ...DEMO_EVENT.classes,
    { name: 'Expert', order: 100, scored: true, days: [{ day: 1, sections: 25, laps: 3 }] },
  ],
  entries: [
    ...DEMO_EVENT.entries,
    {
      number: 90,
      riders: [{ givenName: 'Casey', familyName: 'Example' }],
      club: 'Example Motorcycle Club',
      competitionStatus: 'competitive',
      status: 'riding',
      classes: ['Expert'],
    },
  ],
};

test('the results PDF fits its page in every shipped language', async () => {
  run = await launchApp();
  const { window } = run;
  const lines: string[] = [];
  for (const lang of Object.keys(LANGUAGES)) {
    const t = coreT(lang);
    for (const [what, event, status] of [
      ['final', DEMO_EVENT, 'final'],
      ['provisional, 25 sections', WIDE, 'provisional'],
    ] as const) {
      const report = computeResults(event, { ...DEMO_OPTIONS, status });
      await window.setContent(
        resultsHtml(report.results, {
          t,
          lang,
          gaps: report.gaps,
          dates: '6.2.2027',
          footer: 'tScore',
        }),
      );
      const fit = new FitReport(lang, window);
      await fit.check(`results PDF (${what})`, window, [A4_TEXT]);
      lines.push(...fit.lines);
    }
  }
  expect(lines, lines.join('\n')).toEqual([]);
});

/** Two days of 3 laps over 16 sections, a lap typed in, and scores that differ from the card's photo. */
const TWO_DAYS: EventInput = {
  ...DEMO_EVENT,
  days: [
    { day: 1, date: '2027-02-06' },
    { day: 2, date: '2027-02-07' },
  ],
  classes: [
    {
      name: 'Intermediate',
      order: 1,
      scored: true,
      days: [
        { day: 1, sections: 16, laps: 3 },
        { day: 2, sections: 16, laps: 3 },
      ],
    },
  ],
  entries: [
    {
      number: 41,
      riders: [{ givenName: 'Casey', familyName: 'Placeholder-Example' }],
      club: 'Example Motorcycle Club',
      competitionStatus: 'competitive',
      status: 'riding',
      classes: ['Intermediate'],
      penalties: [{ points: 5, reason: 'outside_assistance', day: 2, lap: 1 }],
    },
  ],
  cards: [1, 2].flatMap((day) =>
    [1, 2, 3].map((lap) => ({
      number: 41,
      day,
      lap,
      scores: Array.from({ length: 16 }, (_, i) => [0, 1, 2, 3, 5][(i + lap) % 5] ?? 0),
    })),
  ),
};

/** A plain 80 × 40 blue picture, standing in for a club, event or sponsor logo. */
const LOGO =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAAAoCAIAAADmAupWAAAARElEQVR42u3PQQ0AAAgEoEtiNaNazRZ+ZKMAqZ5XIiwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsfGsBZ1xu4lgbx6EAAAAASUVORK5CYII=';

test("a rider's score sheet fits its page in every shipped language", async () => {
  run = await launchApp();
  const { window } = run;
  const lines: string[] = [];
  const { results } = computeResults(TWO_DAYS, { ...DEMO_OPTIONS, status: 'provisional' });
  const cls = results.classes[0];
  const entry = cls?.entries[0];
  if (!cls || !entry) throw new Error('no rider');
  for (const lang of Object.keys(LANGUAGES)) {
    const t = coreT(lang);
    await window.setContent(
      riderSheetsHtml(
        [
          {
            cls,
            entry,
            place: placeLabels(cls.entries, t)[0] ?? '',
            placed: 12,
            machine: 'Example Evo 300',
            line: 'red_white', // the longest line name, beside the class
            cards: TWO_DAYS.cards.map((c, i) => ({
              day: c.day,
              lap: c.lap,
              byHand: i === 4,
              changes:
                i === 1
                  ? [
                      { section: 7, kind: 'changed' as const, from: 3, to: 2 },
                      { section: 9, kind: 'multi_punch' as const, to: 3 },
                      { section: 12, kind: 'no_punch' as const, to: 5 },
                    ]
                  : [],
            })),
          },
        ],
        {
          results,
          provisional: true,
          t,
          lang,
          dates: '6.2.2027 – 7.2.2027',
          footer: 'tScore 0.9.8, 07.02.2027, 16:12',
          logos: { club: LOGO, event: LOGO, sponsors: Array.from({ length: 6 }, () => LOGO) },
        },
      ),
    );
    const fit = new FitReport(lang, window);
    await fit.check('rider score sheet', window, [A4_TEXT]);
    lines.push(...fit.lines);
  }
  expect(lines, lines.join('\n')).toEqual([]);
});

/** A class of `sections` with one rider whose name and machine are both long. Invented rider. */
function longNames(sections: number): EventInput {
  return {
    ...DEMO_EVENT,
    classes: [{ name: 'Expert', order: 1, scored: true, days: [{ day: 1, sections, laps: 1 }] }],
    entries: [
      {
        number: 7,
        riders: [{ givenName: 'Maximiliana', familyName: 'Placeholder-Worthington' }],
        club: 'Example Motorcycle Club',
        competitionStatus: 'competitive',
        status: 'riding',
        classes: ['Expert'],
      },
    ],
    cards: [{ number: 7, day: 1, lap: 1, scores: Array.from({ length: sections }, () => 3) }],
  };
}

// #371: with the club gone, a long name wraps at the space and the machine wraps under it, inside
// the rider column at its narrowest (36 mm at 15 sections, 28 mm at 30), never over the scores.
test('a long name and machine wrap inside the rider column at 15 and 30 sections', async () => {
  run = await launchApp();
  const { window } = run;
  await window.setViewportSize(A4_TEXT);
  for (const sections of [15, 30]) {
    const report = computeResults(longNames(sections), { ...DEMO_OPTIONS, status: 'final' });
    await window.setContent(
      resultsHtml(report.results, {
        gaps: report.gaps,
        dates: '6.2.2027',
        footer: 'tScore',
        machines: new Map([[7, 'Examplecycles Trialmaster Evo 300 Racing']]),
      }),
    );
    const who = window.locator('td.who').first();
    await expect(who).toContainText('Examplecycles');
    await expect(who).not.toContainText('Example Motorcycle Club');
    const fits = await who.evaluate((td) => {
      const cell = td.getBoundingClientRect();
      const next = td.nextElementSibling?.getBoundingClientRect();
      const inside = [...td.querySelectorAll('div')].every((d) => {
        const r = d.getBoundingClientRect();
        return r.right <= cell.right + 0.5 && d.scrollWidth <= d.clientWidth;
      });
      return { inside, beforeScores: !next || cell.right <= next.left + 0.5 };
    });
    expect(fits.inside, `${sections} sections`).toBe(true);
    expect(fits.beforeScores, `${sections} sections`).toBe(true);
  }
});
