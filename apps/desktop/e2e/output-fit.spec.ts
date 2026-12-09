import { computeResults, resultsHtml, type EventInput } from '@tscore/core';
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
