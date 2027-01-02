import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import de from '../src/locales/de.json';
import en from '../src/locales/en.json';
import { pseudo } from '../src/shared/i18n';
import { chooseCardType, chooseLanguage, launchApp, openMoreSettings, type Launched } from './app';
import { saveResultsTo } from './save-results';

// The screens' language is chosen under Display in the top bar and kept on this laptop; published output
// follows the event's results language (#310). The laptop here "speaks" the en-XA
// pseudo-language, so English on screen means the choice took effect. Invented riders only.

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

const XA = { TSCORE_TEST_LOCALE: 'en-XA' };
const EN_WORDS = { display: en.app.display, label: en.language.label };
const XA_WORDS = { display: pseudo(EN_WORDS.display), label: pseudo(EN_WORDS.label) };

test('the Language choice changes the screens at once and is kept after a restart', async () => {
  run = await launchApp(undefined, XA);
  let { window } = run;
  await window.getByRole('button', { name: XA_WORDS.display }).click();
  await expect(window.getByRole('combobox', { name: XA_WORDS.label })).toHaveValue('match');
  await window.keyboard.press('Escape');
  await expect(window.getByRole('button', { name: pseudo(en.home.newEvent) })).toBeVisible();

  // Something half-typed stays: nothing reloads.
  await window.getByRole('button', { name: pseudo(en.home.newEvent) }).click();
  await window.getByLabel(pseudo(en.setup.name)).fill('Example Club Trial');
  await chooseLanguage(window, XA_WORDS, 'en');
  await expect(window.getByRole('textbox', { name: en.setup.name })).toHaveValue(
    'Example Club Trial',
  );
  await expect(window.locator('html')).toHaveAttribute('lang', 'en-AU');

  await run.app.close();
  run = await launchApp(run, XA);
  ({ window } = run);
  await window.getByRole('button', { name: EN_WORDS.display }).click();
  await expect(window.getByRole('combobox', { name: EN_WORDS.label })).toHaveValue('en');
  await window.keyboard.press('Escape');
  await expect(window.getByRole('button', { name: en.home.newEvent })).toBeVisible();

  // Back to the laptop's language.
  await chooseLanguage(window, EN_WORDS, 'match');
  await expect(window.getByRole('button', { name: pseudo(en.home.newEvent) })).toBeVisible();
});

test("the big screen is in the event's results language, not the screens'", async () => {
  test.skip(new Date().getHours() < 1, 'needs the local time to be after 01:00');
  run = await launchApp(undefined, XA);
  const { window } = run;
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  await window.getByRole('button', { name: pseudo(en.home.newEvent) }).click();
  await window.getByRole('button', { name: pseudo(en.setup.addUsual) }).click();
  await window.getByLabel(pseudo(en.setup.name)).fill('Example Club Trial');
  await window
    .getByLabel(pseudo(en.setup.date))
    .fill(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`);
  await window.getByRole('button', { name: pseudo(en.setup.moreChangeLabel) }).click();
  const resultsLanguage = window.getByLabel(pseudo(en.setup.resultsLanguage));
  await expect(resultsLanguage).toHaveValue('');
  await resultsLanguage.selectOption('en');
  await chooseCardType(window);
  await window.getByRole('button', { name: pseudo(en.setup.create) }).click();
  await expect(window.getByRole('heading', { name: pseudo(en.setup.title) })).toBeVisible();
  await window.getByRole('button', { name: pseudo(en.setup.moreChangeLabel) }).click();
  await expect(window.getByLabel(pseudo(en.setup.resultsLanguage))).toHaveValue('en');

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n1,Avery,Stone,Trial 3,,\r\n',
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  const nav = window.getByRole('navigation', { name: pseudo(en.nav.label) });
  const go = (label: string) =>
    nav.getByRole('button', { name: new RegExp(`^${escape(pseudo(label))}`) }).click();
  await go(en.nav.riders);
  await window.getByRole('button', { name: pseudo(en.riders.import) }).click();
  await window
    .getByRole('button', { name: pseudo(en.import.importN_one).replace('{{count}}', '1') })
    .click();

  await go(en.nav.results);
  const opened = run.app.waitForEvent('window');
  await window.getByRole('button', { name: pseudo(en.live.show) }).click();
  const screen = await opened;
  await expect(screen.getByRole('columnheader', { name: en.live.pos })).toBeVisible();
  await expect(screen.locator('html')).toHaveAttribute('lang', 'en-AU');
  // The desk stays in its own language.
  await expect(window.getByRole('heading', { name: pseudo(en.results.title) })).toBeVisible();
});

test("the results CSV is in the event's results language (#310)", async () => {
  run = await launchApp();
  const { window } = run;
  await window.getByRole('button', { name: en.home.newEvent }).click();
  await window.getByRole('button', { name: en.setup.addUsual }).click();
  await window.getByRole('textbox', { name: en.setup.name }).fill('Example Club Trial');
  await window.getByLabel(en.setup.date).fill('2027-02-06');
  await openMoreSettings(window);
  await window.getByLabel(en.setup.resultsLanguage).selectOption('de');
  await chooseCardType(window);
  await window.getByRole('button', { name: en.setup.create }).click();
  await expect(window.getByRole('heading', { name: en.setup.title })).toBeVisible();

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n1,Avery,Stone,Trial 3,,\r\n',
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  const nav = window.getByRole('navigation', { name: en.nav.label });
  const go = (label: string) =>
    nav.getByRole('button', { name: new RegExp(`^${escape(label)}`) }).click();
  await go(en.nav.riders);
  await window.getByRole('button', { name: en.riders.import }).click();
  await window
    .getByRole('button', { name: en.import.importN_one.replace('{{count}}', '1') })
    .click();
  await go(en.nav.results);
  const folder = join(run.userData, 'results');
  const files = await saveResultsTo(run, folder, [/^CSV folder: 2/]);
  const out = join(folder, files.find((f) => /\d\.csv$/.test(f)) ?? '');
  // The folder and file names are in the event's language too.
  expect(files.every((f) => f.startsWith(`${de.saveResults.folderCsv}/`))).toBe(true);
  const heading = readFileSync(out, 'utf8').split(/\r?\n/)[0];
  expect(heading).toContain(de.core.csvClass);
  expect(heading).toContain(de.core.csvPlace);
  expect(heading).not.toContain(en.core.csvClass);
  // The desk stays in English.
  await expect(
    window.getByRole('button', { name: new RegExp(`^${escape(en.saveResults.button)}`) }),
  ).toBeVisible();
});

/** A string as a literal in a regular expression. */
function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('the scan desk’s message changes language at once, with a card waiting', async () => {
  run = await launchApp(undefined, XA);
  const { window } = run;
  await chooseLanguage(window, XA_WORDS, 'en');
  const nav = window.getByRole('navigation', { name: en.nav.label });

  await window.getByRole('button', { name: en.home.newEvent }).click();

  await window.getByRole('button', { name: en.setup.addUsual }).click();
  await window.getByLabel(en.setup.name).fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('2');
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Create event' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(csv, 'Number,Given name,Family name,Class\r\n7,Avery,Stone,Trial 3\r\n');
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav.getByRole('button', { name: /Riders/ }).click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();
  await nav.getByRole('button', { name: en.nav.scan }).click();

  // A card waiting to be checked: the desk asks for a look.
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  const status = window.getByRole('status').first();
  await expect(status).toHaveText(en.scan.confirm, { timeout: 15_000 });

  // Back to the laptop's language with the card still waiting: the message follows straight
  // away, not at the desk's next message (#310).
  await chooseLanguage(window, EN_WORDS, 'match');
  await expect(status).toHaveText(pseudo(en.scan.confirm));

  // Key names on buttons are the language's own too: Eingabe on a German keyboard (#605).
  await chooseLanguage(window, XA_WORDS, 'de');
  await window
    .getByRole('navigation', { name: de.nav.label })
    .getByRole('button', { name: de.nav.manual })
    .click();
  const save = window.getByRole('button', { name: new RegExp(`^${escape(de.manual.saveCard)}`) });
  await expect(save.getByText(de.keys.enter, { exact: true })).toBeVisible();
});

test('what a screen already says changes language with it: riders imported, the check, series', async () => {
  run = await launchApp(undefined, XA);
  const { window } = run;
  const go = async (words: (en: string) => string, label: string) =>
    window
      .getByRole('navigation', { name: words(en.nav.label) })
      .getByRole('button', { name: new RegExp(`^${escape(words(label))}`) })
      .click();
  const inEnglish = (m: string) => m;
  await chooseLanguage(window, XA_WORDS, 'en');
  await window.getByRole('button', { name: en.home.newEvent }).click();
  await window.getByRole('button', { name: en.setup.addUsual }).click();
  await window.getByLabel(en.setup.name).fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await chooseCardType(window);
  await window.getByRole('button', { name: en.setup.create }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(csv, 'Number,Given name,Family name,Class\r\n7,Avery,Stone,Trial 3\r\n');
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await go(inEnglish, en.nav.riders);
  await window.getByRole('button', { name: en.riders.import }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();

  // The line after an import.
  await expect(window.getByText(en.riders.imported_one)).toBeVisible();
  await chooseLanguage(window, EN_WORDS, 'match');
  await expect(window.getByText(pseudo(en.riders.imported_one))).toBeVisible();
  await expect(window.getByText(en.riders.imported_one)).toHaveCount(0);

  // The pre-event check's items and its summary, which the main process words.
  await go(pseudo, en.nav.check);
  const checks = window.getByRole('region', { name: pseudo(en.check.checks) });
  await expect(checks.getByText(pseudo(en.checkItem.backups))).toBeVisible();
  await chooseLanguage(window, XA_WORDS, 'en');
  const english = window.getByRole('region', { name: en.check.checks });
  await expect(english.getByText(en.checkItem.backupLocal)).toBeVisible();
  await expect(english.getByRole('status')).toHaveText(/^(Ready|[0-9]+ thing)/);
  // Nothing in it is left in the first language.
  await expect(english).not.toContainText('·');

  // A series' round, named by the main process too.
  await window.getByRole('button', { name: en.common.allEvents }).click();
  await window.getByRole('button', { name: en.home.series }).click();
  await window.getByLabel(en.series.name).fill('Example Series');
  await window.getByRole('button', { name: en.series.make }).click();
  await window.getByRole('combobox', { name: en.series.addFromEvents }).selectOption({ index: 1 });
  await window.getByRole('button', { name: en.series.addRound }).click();
  await expect(window.getByText(new RegExp(en.series.stateProvisional)).first()).toBeVisible();
  await chooseLanguage(window, EN_WORDS, 'match');
  await expect(
    window.getByText(pseudo(en.series.stateProvisional), { exact: false }).first(),
  ).toBeVisible();
});
