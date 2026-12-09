import {
  labelTemplate,
  planLabels,
  textWidth,
  textWidthMm,
  type CardLabel,
  type EntryInput,
  type EventSetup,
} from '@tscore/core';
import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import { coreTranslator, LANGUAGES, resourcesFor } from './i18n';

// Printed card labels fit in every shipped language (#310): the lap marker beside the rider's
// number, and the class with its NA or NC mark, at the sizes the label prints them. A label is
// 38.1 × 21.2 mm (Avery L7651), so a longer word for "lap" can push the marker off the label.
// Invented riders only.

/** The rider number's size on a label, from labels/plan.ts. */
const NUMBER_PT = 17;
/** The smallest the lap marker may shrink to and still be read from arm's length. */
const SMALLEST_LAP_PT = 6;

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

const setup = (days: number): EventSetup => ({
  schema: 'tscore.event_setup/1',
  event: { name: 'Example Club Trial', code: 'DEMO1' },
  days: Array.from({ length: days }, (_, i) => ({ day: i + 1 })),
  classes: [
    {
      name: 'Juniors',
      days: Object.fromEntries(
        Array.from({ length: days }, (_, i) => [String(i + 1), { sections: 10, laps: 9 }]),
      ),
    },
  ],
});

const rider = (number: number, status: EntryInput['competitionStatus']): EntryInput => ({
  number,
  riders: [{ givenName: 'Avery', familyName: 'Example' }],
  competitionStatus: status,
  status: 'riding',
  classes: ['Juniors'],
});

/** A label's lap marker fits beside its number, and its class line isn't cut short. */
function fits(lang: string, days: number, number: number): string[] {
  const template = labelTemplate('L7651');
  const width = textWidth(template, true);
  const plan = planLabels(
    setup(days),
    [rider(number, 'no_award'), rider(number - 1, 'non_competitive')],
    template,
    { t: coreT(lang), qr: true },
  );
  const problems: string[] = [];
  for (const label of plan.slots.filter((s): s is CardLabel => s !== null)) {
    const room = width - textWidthMm(`${label.number}  `, NUMBER_PT, true);
    const lap = label.lapText;
    if (lap.pt < SMALLEST_LAP_PT || textWidthMm(lap.text, lap.pt, true) > room)
      problems.push(`"${lap.text}" doesn't fit beside ${label.number}`);
    if (!/^Juniors( · \S+)?$/.test(label.classText.text))
      problems.push(`class line cut short: "${label.classText.text}"`);
  }
  return [...new Set(problems)];
}

// Each case a label must fit in English (a one-day event with three-figure numbers, or a
// multi-day one with two-figure numbers), every language must fit too.
const CASES = [
  [1, 999],
  [3, 99],
] as const;

describe.each(Object.keys(LANGUAGES))('card labels in %s', (lang) => {
  it.each(CASES)('fit with %i day(s) and rider %i, lap 9', (days, number) => {
    expect(fits('en', days, number)).toEqual([]);
    expect(fits(lang, days, number)).toEqual([]);
  });
});
