import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { PSEUDO, PSEUDO_LONG } from '../src/shared/i18n';
import { launchApp, type Launched } from './app';
import { escape, FitReport, LAPTOP, NARROW, TOUR, wording } from './fit';

// Every screen's wording fits in a long language (#310), at a maximised 1366 × 768 laptop and
// the narrowest window tScore allows: nothing cut off, no button, tab or badge label wrapping
// onto two lines, no table heading too wide for its column, and no sideways scroll.
//
//   en-XA  English accented and about 35% longer
//   en-XL  the same, with every short message one long unbreakable word, as German compounds are
//   de     German, the longest shipped language, then French and Spanish
//
// A failure names the language, screen, window size, problem, the text and its message key.
// Text that may wrap on purpose (a description inside a large button) is marked data-may-wrap.
// Invented riders only.

test.describe.configure({ timeout: 240_000 });

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

/** A pretend camera for Camera setup, whose steps show only with one; put away afterwards. */
async function cameraSetup(window: Page, on: boolean) {
  await window.evaluate((pretend) => {
    const media = navigator.mediaDevices;
    if (!pretend) {
      // The page's own, from its prototype, show through again.
      Reflect.deleteProperty(media, 'enumerateDevices');
      Reflect.deleteProperty(media, 'getUserMedia');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 960;
    const paint = () => canvas.getContext('2d')?.fillRect(0, 0, canvas.width, canvas.height);
    paint();
    setInterval(paint, 200);
    const camera = { kind: 'videoinput', deviceId: 'example', groupId: '', label: 'Example' };
    media.enumerateDevices = () => Promise.resolve([camera as MediaDeviceInfo]);
    media.getUserMedia = () => Promise.resolve(canvas.captureStream(5));
  }, on);
}

for (const lang of [PSEUDO, PSEUDO_LONG, 'de', 'fr', 'es']) {
  test(`${lang}: every screen fits a laptop and the narrowest window`, async () => {
    run = await launchApp(undefined, {
      TSCORE_TEST_LOCALE: lang,
      TSCORE_TEST_WELCOME: 'scan',
    });
    const { window } = run;
    const w = (key: string, values?: Record<string, string | number>) => wording(lang, key, values);
    const report = new FitReport(lang, window);
    const button = (key: string, values?: Record<string, string | number>) =>
      window.getByRole('button', { name: w(key, values), exact: true });

    await expect(button('home.newEvent')).toBeVisible();
    // Hyphenation follows the page's language.
    await expect(window.locator('html')).toHaveAttribute('lang', lang);
    await report.check('Home');

    await button('app.about').click();
    await expect(window.getByRole('dialog')).toBeVisible();
    await report.check('About');
    await window.keyboard.press('Escape');
    // It fades out: wait, so the next box isn't looked for while both are there.
    await expect(window.getByRole('dialog')).toBeHidden();

    await button('app.display').click();
    await expect(window.getByRole('dialog')).toBeVisible();
    await report.check('Display');
    await window.keyboard.press('Escape');
    await expect(window.getByRole('dialog')).toBeHidden();

    await cameraSetup(window, true);
    await button('home.cameraSetup').click();
    await window.getByLabel(w('scan.camera'), { exact: true }).selectOption('example');
    await expect(button('cameraSetup.mat.check')).toBeEnabled({ timeout: 10_000 });
    await report.check('Camera setup (empty mat)');
    await button('common.nextStep').click();
    await expect(window.getByText(w('cameraSetup.card.intro'))).toBeVisible();
    await report.check('Camera setup (blank card)');
    await window.locator('[data-back-button]').click();
    await cameraSetup(window, false);

    await button('home.cardTypes').click();
    await report.check('Card types');
    await button('cardTypes.photo').click();
    await report.check('Card from a photo (none yet)');
    await button('photo.draw').click();
    await expect(button('photo.tryMarked')).toBeVisible();
    await report.check('Card from a photo (circles)');
    await button('photo.tryMarked').click();
    await expect(button('teach.drawMarked')).toBeVisible();
    await report.check('Try it on marked cards (none yet)');
    for (let n = 1; n <= 3; n += 1) {
      if (n > 1) await button('teach.addCardOf', { n, min: 3 }).click();
      await button('teach.drawMarked').click();
      await expect(window.getByRole('img', { name: w('teach.readAlt', { n }) })).toBeVisible();
    }
    await report.check('Try it on marked cards (answers)');
    await window.locator('[data-back-button]').click();
    await window.locator('[data-back-button]').click();
    await window.locator('[data-back-button]').click();

    await button('home.newEvent').click();
    await report.check('New event, no classes yet');
    // A club with two card types, and a box for a third.
    await window.getByLabel(w('setup.club'), { exact: true }).fill('TMTC');
    await button('setup.addCardType').click();
    await report.check('New event (three card types)');
    // The practice cards further on are VIC 16 cards.
    await window.getByLabel(w('setup.club'), { exact: true }).fill('TCV');
    await button('setup.addUsual').click();
    await window.getByLabel(w('setup.name')).fill('Example Club Trial');
    await window.getByLabel(new RegExp(`^${escape(w('setup.date'))}`)).fill('2027-02-06');
    await window.getByLabel(new RegExp(`^${escape(w('setup.lap1'))}`)).fill('00:00');
    await report.check('New event');
    // The dozen more colours for a class, then mixing one.
    await window
      .getByRole('combobox', { name: w('setup.lineFor', { label: 'Trial 1' }), exact: true })
      .click();
    await window.getByRole('option', { name: w('setup.moreColours') }).click();
    await report.check('New event (more colours)');
    await button('setup.mixColour').click();
    await report.check('New event (mix a colour)');
    await window
      .getByRole('dialog')
      .getByRole('button', { name: w('setup.cancel') })
      .click();
    await button('setup.moreChangeLabel').click();
    await report.check('New event (more settings)');
    await button('setup.create').click();
    await expect(window.getByRole('heading', { name: w('setup.title') })).toBeVisible();
    await report.check('Event setup');

    const nav = window.getByRole('navigation', { name: w('nav.label') });
    const go = (key: string, values?: Record<string, string | number>) =>
      nav.getByRole('button', { name: new RegExp(`^${escape(w(key, values))}`) }).click();

    await go('nav.riders');
    // Exact: in French "Pilotes" is part of other headings too ("Numéros des pilotes").
    await expect(
      window.getByRole('heading', { name: w('riders.title'), exact: true }),
    ).toBeVisible();
    await report.check('Riders (none yet)');
    const csv = join(run.userData, 'riders.csv');
    writeFileSync(
      csv,
      'Number,Given name,Family name,Class,Club,Competition status\r\n' +
        '1,Avery,Example,Trial 3,Example Motorcycle Club,\r\n' +
        '2,Blake,Sample,Trial 3,Example Motorcycle Club,\r\n' +
        '3,Casey,Model,Unknown,Example Motorcycle Club,NC\r\n',
    );
    await run.app.evaluate(({ dialog }, p) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [p] })) as typeof dialog.showOpenDialog;
    }, csv);
    await button('riders.import').click();
    await expect(window.getByRole('heading', { name: w('import.title') })).toBeVisible();
    // And at the tour's window size, where the summary sits beside the classes, not under them.
    await report.check('Import review', window, [LAPTOP, TOUR, NARROW]);
    await window.getByLabel(w('import.mergeFor', { raw: 'Unknown' })).selectOption('Trial 3');
    await button('import.importN_other', { count: 3 }).click();
    // Exact: in French "Pilotes" is part of other headings too ("Numéros des pilotes").
    await expect(
      window.getByRole('heading', { name: w('riders.title'), exact: true }),
    ).toBeVisible();
    await report.check('Riders');
    await button('riders.late').click();
    await expect(window.getByRole('dialog')).toBeVisible();
    await report.check('Late entry');
    await window.keyboard.press('Escape');

    await go('nav.labels');
    await expect(window.getByRole('heading', { name: w('labels.title') }).first()).toBeVisible();
    await report.check('Card labels');
    await run.app.evaluate(
      ({ dialog }, p) => {
        dialog.showSaveDialog = (() =>
          Promise.resolve({ canceled: false, filePath: p })) as typeof dialog.showSaveDialog;
      },
      join(run.userData, 'labels.docx'),
    );
    await button('labels.saveWord').click();
    await expect(window.getByRole('dialog', { name: w('labels.remind.title') })).toBeVisible();
    await report.check('Card labels (before you print)');
    await window.keyboard.press('Escape');
    await expect(window.getByRole('dialog')).toBeHidden();

    await go('nav.check');
    await expect(window.getByRole('heading', { name: w('check.title') }).first()).toBeVisible();
    await report.check('Pre-event check');

    await go('nav.manual');
    const rider = window.getByLabel(new RegExp(`^${escape(w('manual.rider'))}`));
    await rider.fill('1');
    await rider.press('Enter');
    const scores = window.getByLabel(new RegExp(`^${escape(w('manual.scores'))}`));
    await scores.fill('0102530010');
    await report.check('Manual entry (a card typed)');
    await scores.press('Enter');
    await rider.fill('2');
    await rider.press('Enter');
    await button('manual.addPenalty').click();
    await report.check('Manual entry (penalty)');
    await window.keyboard.press('Escape');

    await go('nav.scan');
    await expect(window.getByRole('dialog', { name: w('scan.remind.title') })).toBeVisible();
    await report.check('Scan desk (before you scan)');
    await window.keyboard.press('Escape');
    await expect(window.getByRole('dialog')).toBeHidden();
    await button('scan.practiceUnclear').click();
    // Its name ends with its key.
    const send = window.getByRole('button', {
      name: new RegExp(`^${escape(w('scan.sendToReview'))}`),
    });
    await expect(send).toBeVisible({ timeout: 15_000 });
    await report.check('Scan desk (a card to check)');
    await window.keyboard.press('Enter');
    await go('nav.reviewWaiting', { count: 1 });
    // Its name ends with its key.
    const saveScores = window.getByRole('button', {
      name: new RegExp(`^${escape(w('review.save'))}`),
    });
    await expect(saveScores).toBeVisible();
    await report.check('Review queue');
    await window.keyboard.press('1');
    await window.keyboard.press('Enter');
    await button('review.showReviewed').click();
    await report.check('Review queue (cards already reviewed)');
    await button('review.goThrough').click();
    await expect(window.getByText(w('review.scoresSaved'))).toBeVisible();
    await report.check('Review queue (a card looked over again)');

    await go('nav.progress');
    await expect(window.getByRole('heading', { name: w('course.progress') })).toBeVisible();
    await report.check('Progress');
    await go('nav.course');
    await expect(window.getByRole('heading', { name: w('course.stillOnCourse') })).toBeVisible();
    await report.check('Still on course');

    await go('nav.results');
    await expect(window.getByRole('heading', { name: w('results.title') }).first()).toBeVisible();
    await report.check('Results');
    await window.getByRole('button', { name: w('results.sheetFor', { number: 1 }) }).click();
    const sheets = window.getByRole('dialog', { name: w('sheets.title') });
    await expect(sheets.getByRole('status').first()).toBeVisible();
    await report.check('Rider score sheet');
    await window.keyboard.press('Escape');
    await expect(sheets).toBeHidden();
    await window
      .getByRole('button', { name: new RegExp(`^${escapeRe(w('saveResults.button'))}`) })
      .click();
    const save = window.getByRole('dialog', { name: w('saveResults.title') });
    await save.getByRole('button', { name: w('saveResults.choose') }).click();
    await expect(save.getByRole('checkbox').first()).toBeVisible();
    await report.check('Save results');
    await window.keyboard.press('Escape');
    await expect(save).toBeHidden();
    await bigScreen(window, report, w);

    await window.keyboard.press('F1');
    await expect(window.locator('.help-page')).toBeVisible();
    await report.check('Help');
    await window.keyboard.press('Escape');
    await window.keyboard.press('Escape');

    await nav.getByRole('button', { name: w('common.allEvents') }).click();
    await button('home.series').click();
    await expect(window.getByRole('heading', { name: w('series.title') })).toBeVisible();
    await report.check('Series');
    await button('common.allEvents').click();
    await button('home.manage').click();
    await expect(window.getByRole('heading', { name: w('manage.title') })).toBeVisible();
    await report.check('Manage events');

    expect(report.lines, report.lines.join('\n')).toEqual([]);
  });
}

/** The big screen (live scores) at the sizes a TV or projector is likely to be. */
async function bigScreen(
  window: Page,
  report: FitReport,
  w: (key: string, values?: Record<string, string | number>) => string,
) {
  const opened = run.app.waitForEvent('window');
  await window.getByRole('button', { name: w('live.show'), exact: true }).click();
  const screen = await opened;
  await screen.waitForLoadState('domcontentloaded');
  await expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
  // A message as long as it can be (#567), on the desk and on the big screen.
  const message =
    'Presentation at 3:30 pm at the club rooms. Thanks to all our observers and volunteers!'.padEnd(
      90,
      '!',
    );
  await window.getByRole('button', { name: w('live.messageButton'), exact: true }).click();
  await window.getByRole('textbox', { name: w('live.message') }).fill(message);
  await window
    .getByRole('button', { name: new RegExp(`^${escapeRe(w('live.showMessage'))}`) })
    .click();
  await expect(screen.getByRole('status')).toHaveText(message, { timeout: 10_000 });
  await report.check('Results (big screen message)');
  await window.keyboard.press('Escape');
  // The big screen speaks the event's results language, which may differ from the screens'.
  const lang =
    (await screen.locator('html').getAttribute('lang'))?.replace(/^en-AU$/, 'en') ?? 'en';
  const live = new FitReport(lang, screen);
  await live.check('Big screen', screen, [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
    { width: 1280, height: 720 },
  ]);
  report.lines.push(...live.lines);
  await window.getByRole('button', { name: w('live.close'), exact: true }).click();
}

/** A string as a literal in a regular expression. */
function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
