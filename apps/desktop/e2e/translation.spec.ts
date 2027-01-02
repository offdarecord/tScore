import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CLASS_CATALOGUE } from '@tscore/core';
import en from '../src/locales/en.json';
import { pseudo } from '../src/shared/i18n';
import { chooseCardType, launchApp, type Launched } from './app';

// The screens' wording comes from the message file (#64): in the en-XA pseudo-language every
// converted message shows accented and lengthened, so English left in a screen stands out.

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

/** Plain English words visible on the page (three or more unaccented letters), less `allowed`. */
async function plainWords(window: Page, allowed: Iterable<string>): Promise<string[]> {
  const words = await window.evaluate(() => {
    const out: string[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (!el || !el.checkVisibility()) continue;
      // Not part of an accented word, and not inside the help panel's guide (not translated).
      if (el.closest('.help-page')) continue;
      const plain = /(?<!\p{L})[A-Za-z]{3,}(?!\p{L})/gu;
      for (const w of n.textContent?.match(plain) ?? []) out.push(w);
    }
    return out;
  });
  const ok = new Set(allowed);
  return [...new Set(words.filter((w) => !ok.has(w)))];
}

const words = (...texts: string[]) => texts.flatMap((t) => t.match(/[A-Za-z]{3,}/g) ?? []);
/** The class catalogue's names (#380): data, offered on Event setup, never translated. */
const CLASS_NAMES = CLASS_CATALOGUE.classes.map((c) => c.name).join(' ');

test('the home screen and the top bar show no English in the pseudo-language', async () => {
  run = await launchApp(undefined, { TSCORE_TEST_LOCALE: 'en-XA' });
  const { window } = run;
  await expect(window.getByRole('button', { name: pseudo(en.home.newEvent) })).toBeVisible();
  for (const english of [
    en.home.newEvent,
    en.home.openFile,
    en.home.restore,
    en.home.series,
    en.home.manage,
    en.app.about,
    en.scheme.light,
    en.scheme.dark,
  ]) {
    await expect(window.getByText(english, { exact: true })).toHaveCount(0);
  }
  // Everything is accented, except parts of the events folder's path (data, not wording).
  expect(await plainWords(window, words(run.eventsDir))).toEqual([]);
});

test('Event setup and Riders show no English in the pseudo-language', async () => {
  run = await launchApp(undefined, { TSCORE_TEST_LOCALE: 'en-XA' });
  const { window } = run;
  // Data, not wording: the default class names, the event's typed details, the file and riders.
  const data = words(
    run.eventsDir,
    run.userData,
    CLASS_NAMES,
    'Ñöñé riders csv',
    'tScore rider list',
    'Évént Çlüb',
    // Built-in card type names are names, like a club's own card type (#241, #153).
    'VIC TAS ACT South Island small sections',
    // The folded settings say the results language in its own language, and the region's name.
    'English Australia',
    // Dates keep their fixed Australian form until they follow the region setting (#65).
    'Mon Tue Wed Thu Fri Sat Sun Jan Feb Mar Apr May Jun Jul Aug Sep Sept Oct Nov Dec',
  );

  await window.getByRole('button', { name: pseudo(en.home.newEvent) }).click();
  await window.getByRole('button', { name: pseudo(en.setup.addUsual) }).click();
  await window.getByLabel(pseudo(en.setup.name)).fill('Évént Ñö');
  await window.getByLabel(pseudo(en.setup.date)).fill('2027-02-06');
  await chooseCardType(window);
  expect(await plainWords(window, data)).toEqual([]);
  await window.getByRole('button', { name: pseudo(en.setup.create) }).click();
  await expect(window.getByRole('heading', { name: pseudo(en.setup.title) })).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);

  const nav = window.getByRole('navigation', { name: pseudo(en.nav.label) });
  await nav.getByRole('button', { name: new RegExp(escape(pseudo(en.nav.riders))) }).click();
  await expect(window.getByRole('heading', { name: pseudo(en.riders.title) })).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n' +
      '1,Ává,Ñöñé,Trial 3,Évént Çlüb,\r\n2,Íris,Ñöñé,Ñöñé,Évént Çlüb,NC\r\n',
  );
  await run.app.evaluate(({ dialog }, p) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog;
  }, csv);
  await window.getByRole('button', { name: pseudo(en.riders.import) }).click();
  await expect(window.getByRole('heading', { name: pseudo(en.import.title) })).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);
  await window
    .getByLabel(pseudo(en.import.mergeFor).replace('{{raw}}', 'Ñöñé'))
    .selectOption('Trial 3');
  await window
    .getByRole('button', { name: pseudo(en.import.importN_other).replace('{{count}}', '2') })
    .click();
  await expect(window.getByRole('heading', { name: pseudo(en.riders.title) })).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);

  await window.getByRole('button', { name: pseudo(en.riders.late) }).click();
  await expect(window.getByRole('dialog')).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);
  await window.keyboard.press('Escape');
  await window
    .getByRole('button', { name: pseudo(en.riders.changeRider).replace('{{number}}', '1') })
    .click();
  await expect(window.getByRole('dialog')).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);
});

test('the event-day screens show no English in the pseudo-language', async () => {
  run = await launchApp(undefined, { TSCORE_TEST_LOCALE: 'en-XA' });
  const { window } = run;
  const data = words(
    run.eventsDir,
    run.userData,
    CLASS_NAMES,
    'Ñöñé',
    'Mon Tue Wed Thu Fri Sat Sun Jan Feb Mar Apr May Jun Jul Aug Sep Sept Oct Nov Dec',
    // The card drawing's own markings and the scan desk's code names for problems.
    'SECTN TOTAL',
    // Key names on the keyboard-shortcut labels.
    'Enter Esc',
  );
  await window.getByRole('button', { name: pseudo(en.home.newEvent) }).click();
  await window.getByRole('button', { name: pseudo(en.setup.addUsual) }).click();
  await window.getByLabel(pseudo(en.setup.name)).fill('Évént Ñö');
  await window.getByLabel(pseudo(en.setup.date)).fill('2027-02-06');
  await window.getByLabel(pseudo(en.setup.lap1)).fill('00:00');
  await chooseCardType(window);
  await window.getByRole('button', { name: pseudo(en.setup.create) }).click();
  await expect(window.getByRole('heading', { name: pseudo(en.setup.title) })).toBeVisible();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n' +
      '1,Ává,Ñöñé,Trial 3,Çlüb,\r\n2,Íris,Ñöñé,Trial 3,Çlüb,\r\n',
  );
  await run.app.evaluate(({ dialog }, p) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog;
  }, csv);
  const nav = window.getByRole('navigation', { name: pseudo(en.nav.label) });
  const go = (label: string) =>
    nav.getByRole('button', { name: new RegExp(`^${escape(pseudo(label))}`) }).click();
  await go(en.nav.riders);
  await window.getByRole('button', { name: pseudo(en.riders.import) }).click();
  await window
    .getByRole('button', { name: pseudo(en.import.importN_other).replace('{{count}}', '2') })
    .click();

  // Manual entry: a card typed, and the penalty form open.
  await go(en.nav.manual);
  const riderBox = window.getByLabel(new RegExp(`^${escape(pseudo(en.manual.rider))}`));
  await riderBox.fill('1');
  await riderBox.press('Enter');
  const scores = window.getByLabel(new RegExp(`^${escape(pseudo(en.manual.scores))}`));
  await scores.fill('0102530010');
  await scores.press('Enter');
  await riderBox.fill('2');
  await riderBox.press('Enter');
  await window.getByRole('button', { name: pseudo(en.manual.addPenalty) }).click();
  expect(await plainWords(window, data)).toEqual([]);

  // Scan desk: a practice card with an unclear row, then the Review queue.
  await go(en.nav.scan);
  await window.getByRole('button', { name: pseudo(en.scan.practiceUnclear) }).click();
  await expect(window.getByRole('button', { name: pseudo(en.scan.sendToReview) })).toBeVisible({
    timeout: 15_000,
  });
  expect(await plainWords(window, data)).toEqual([]);
  await window.keyboard.press('Enter');
  // The link now shows how many cards wait (#201).
  await nav
    .getByRole('button', { name: pseudo(en.nav.reviewWaiting).replace('{{count}}', '1') })
    .click();
  await expect(window.getByRole('button', { name: pseudo(en.review.save) })).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);

  await go(en.nav.progress);
  await expect(window.getByRole('heading', { name: pseudo(en.course.progress) })).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);
  await go(en.nav.course);
  await expect(
    window.getByRole('heading', { name: pseudo(en.course.stillOnCourse) }),
  ).toBeVisible();
  expect(await plainWords(window, data)).toEqual([]);
});

/** Any of these English messages (no placeholders) showing on the page. */
async function englishShown(window: Page, sections: (keyof typeof en)[]): Promise<string[]> {
  const flat = (o: unknown): string[] =>
    typeof o === 'string' ? [o] : Object.values(o as object).flatMap(flat);
  const english = new Set(
    sections
      .flatMap((s) => flat(en[s]))
      .filter((m) => !m.includes('{{') && !m.includes('<') && /[a-z]{3}/.test(m)),
  );
  const shown = await window.evaluate(() => {
    const out: string[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement;
      if (el?.checkVisibility() && !el.closest('.help-page')) out.push(n.textContent?.trim() ?? '');
    }
    return out;
  });
  return shown.filter((t) => english.has(t));
}

test('results, labels, series, manage events and the rest show their messages translated', async () => {
  run = await launchApp(undefined, { TSCORE_TEST_LOCALE: 'en-XA' });
  const { window } = run;
  const sections: (keyof typeof en)[] = [
    'results',
    'live',
    'testTrial',
    'series',
    'labels',
    'manage',
    'check',
    'suggest',
    'common',
  ];
  await window.getByRole('button', { name: pseudo(en.home.newEvent) }).click();
  await window.getByRole('button', { name: pseudo(en.setup.addUsual) }).click();
  await window.getByLabel(pseudo(en.setup.name)).fill('Évént Ñö');
  await window.getByLabel(pseudo(en.setup.date)).fill('2027-02-06');
  await chooseCardType(window);
  await window.getByRole('button', { name: pseudo(en.setup.create) }).click();
  await expect(window.getByRole('heading', { name: pseudo(en.setup.title) })).toBeVisible();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n1,Ává,Ñöñé,Trial 3,Çlüb,\r\n',
  );
  await run.app.evaluate(({ dialog }, p) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog;
  }, csv);
  const nav = window.getByRole('navigation', { name: pseudo(en.nav.label) });
  const go = (label: string) =>
    nav.getByRole('button', { name: new RegExp(`^${escape(pseudo(label))}`) }).click();
  await go(en.nav.riders);
  await window.getByRole('button', { name: pseudo(en.riders.import) }).click();
  await window
    .getByRole('button', { name: pseudo(en.import.importN_one).replace('{{count}}', '1') })
    .click();

  for (const [page, heading] of [
    [en.nav.results, en.results.title],
    [en.nav.labels, en.labels.title],
    [en.nav.check, en.check.title],
  ] as const) {
    await go(page);
    await expect(window.getByRole('heading', { name: pseudo(heading) })).toBeVisible();
    expect(await englishShown(window, [...sections, 'checkItem', 'core'])).toEqual([]);
  }

  await nav.getByRole('button', { name: pseudo(en.common.allEvents) }).click();
  await window.getByRole('button', { name: pseudo(en.home.series) }).click();
  await expect(window.getByRole('heading', { name: pseudo(en.series.title) })).toBeVisible();
  expect(await englishShown(window, sections)).toEqual([]);
  await window.getByRole('button', { name: pseudo(en.common.allEvents) }).click();
  await window.getByRole('button', { name: pseudo(en.home.manage) }).click();
  await expect(window.getByRole('heading', { name: pseudo(en.manage.title) })).toBeVisible();
  expect(await englishShown(window, sections)).toEqual([]);

  await window.getByRole('button', { name: pseudo(en.app.about) }).click();
  await window.getByRole('button', { name: pseudo(en.app.suggest) }).click();
  await expect(window.getByRole('dialog', { name: pseudo(en.suggest.title) })).toBeVisible();
  expect(await englishShown(window, sections)).toEqual([]);
});

/** A string as a literal in a regular expression. */
function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
