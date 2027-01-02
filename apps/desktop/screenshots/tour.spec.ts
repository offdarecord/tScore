/// <reference lib="dom" />
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import en from '../src/locales/en.json';
import { chooseCardType, confirmReading, launchApp, type Launched } from '../e2e/app';
import { saveResultsTo } from '../e2e/save-results';

// The invented demo event only: made-up riders, clubs and scores (fixtures/demo/).

// `npm run screenshots -- --lang de` (#310): the app is driven in English, and each screen is
// switched to the language just for its picture, saved in docs/media/de/.
const LANG = process.env['TSCORE_SHOTS_LANG'] ?? 'en';
const MEDIA = join(__dirname, '../../../docs/media', LANG === 'en' ? '' : LANG);
const LABELS = [en.language.label];
const DISPLAYS = [en.app.display];
if (LANG !== 'en') {
  const theirs = JSON.parse(
    readFileSync(join(__dirname, `../src/locales/${LANG}.json`), 'utf8'),
  ) as Partial<typeof en>;
  LABELS.push(theirs.language?.label ?? en.language.label);
  DISPLAYS.push(theirs.app?.display ?? en.app.display);
}
const RIDERS = join(__dirname, '../../../fixtures/demo/riders.csv');
const SIZE = { width: 1280, height: 800 };

let run: Launched;
let window: Page;

test.afterEach(async () => {
  await run?.app.close();
});

const nav = () => window.getByRole('navigation', { name: 'Event' });
const today = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/**
 * Save the window, mouse out of the way. The throwaway folders' paths include this computer's
 * user name, so they're shown as a volunteer's Documents folder instead: the pictures are public.
 */
async function shot(name: string, page: Page = window, crop?: { width: number; height: number }) {
  if (LANG !== 'en' && page === window) await showIn(LANG);
  await page.evaluate(
    ([from, to]) => {
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (n.textContent?.includes(from)) n.textContent = n.textContent.split(from).join(to);
      }
    },
    [run.eventsDir, String.raw`C:\Users\Volunteer\Documents\tScore`] as const,
  );
  // The big screen shows a hint whenever the mouse moves over it: leave its mouse alone.
  if (page === window) await window.mouse.move(SIZE.width - 5, 5);
  await page.waitForTimeout(300);
  await page.screenshot({
    path: join(MEDIA, `${name}.png`),
    ...(crop && { clip: { x: 0, y: 0, ...crop } }),
  });
  // Nothing from this computer may show: fail rather than publish it.
  const text = await page.evaluate(() => document.body.innerText);
  expect(text).not.toContain(tmpdir());
  expect(text).not.toContain(userInfo().username);
  if (LANG !== 'en' && page === window) await showIn('en');
}

/** A4 at 96 px to the inch, as a PDF viewer shows a page at 100 %. */
const A4 = { width: 794, height: 1123 };
/** The width of the PDF viewer's scrollbars, shown when a PDF has more than one page. */
const SCROLLBAR = 15;

/**
 * Save a PDF the app just saved, as it prints: the file itself, shown by Chromium's own PDF
 * viewer (toolbar hidden) in a window opened just for the picture. Not the screen it came from,
 * so the picture is exactly what a club prints or posts, page margins and all. A longer PDF shows
 * its first page: the window is bigger by the viewer's scrollbars, and they're cropped off.
 */
async function pdfShot(name: string, pdf: string) {
  const pages = readFileSync(pdf, 'latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  expect(pages).toBeGreaterThan(0);
  const extra = pages > 1 ? SCROLLBAR : 0;
  const size = { width: A4.width + extra, height: A4.height + extra };
  const opened = run.app.waitForEvent('window');
  await run.app.evaluate(
    ({ BrowserWindow }, [url, width, height]) => {
      const win = new BrowserWindow({
        width,
        height,
        useContentSize: true,
        webPreferences: { plugins: true, sandbox: true, contextIsolation: true },
      });
      void win.loadURL(url);
    },
    [`${pathToFileURL(pdf).href}#toolbar=0&navpanes=0&view=FitH`, size.width, size.height] as const,
  );
  const page = await opened;
  await page.setViewportSize(size);
  // The viewer draws the page a moment after the file loads.
  await page.waitForTimeout(3_000);
  await shot(name, page, A4);
  await page.close();
}

/** Stand in for the Save dialog: the desk picks this path. */
async function saveAs(path: string) {
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: picked })) as typeof dialog.showSaveDialog;
  }, path);
}

/** Switch the screens' language under Display in the top bar. */
async function showIn(lang: string) {
  const display = window.getByRole('button', { name: new RegExp(`^(${DISPLAYS.join('|')})$`) });
  await display.click();
  const picker = window.getByRole('combobox', { name: new RegExp(`^(${LABELS.join('|')})$`) });
  await picker.selectOption(lang);
  await expect(window.locator('html')).toHaveAttribute('lang', lang === 'en' ? 'en-AU' : lang);
  await display.click();
  await expect(picker).toBeHidden();
}

/** Rider, lap, ten section scores, time handed in: a believable spread. */
const CARDS: [number, number, string, string][] = [
  [1, 1, '0010000100', '09:05'],
  [2, 1, '0110201000', '09:12'],
  [3, 1, '1013000210', '09:20'],
  [11, 1, '1102310011', '09:18'],
  [12, 1, '0100200100', '09:24'],
  [13, 1, '2113021010', '09:31'],
  [14, 1, '3125031100', '09:40'],
  [21, 1, '0000100000', '09:10'],
  [22, 1, '1000020010', '09:15'],
  [23, 1, '0101000100', '09:22'],
  [24, 1, '2015300120', '09:35'],
  [31, 1, '0001000000', '09:08'],
  [32, 1, '1100010000', '09:14'],
  [1, 2, '0000000100', '10:10'],
  [2, 2, '0100100000', '10:15'],
  [21, 2, '0010000000', '10:05'],
  [22, 2, '0000010000', '10:20'],
  [31, 2, '0000100000', '10:02'],
];

/**
 * The demo cards are handed in up to 10:20 today, and the app won't take a card handed in later
 * than now. The app is told it's 10:45, whatever the hour, so the pictures are the same every
 * time: late enough for every card, and early enough that only a few riders are overdue (#451).
 * Both the main process and the window get the same moved clock; today's date doesn't change.
 */
async function setClockTo1045() {
  const at = new Date();
  at.setHours(10, 45, 0, 0);
  const ahead = at.getTime() - Date.now();
  const shift = (by: number) => {
    const Real = Date;
    class Moved extends Real {
      constructor(...args: unknown[]) {
        if (args.length) super(...(args as [number]));
        else super(Real.now() + by);
      }
      static override now() {
        return Real.now() + by;
      }
    }
    globalThis.Date = Moved as DateConstructor;
  };
  await run.app.evaluate((_electron, [fn, by]) => new Function(`return ${fn}`)()(by), [
    shift.toString(),
    ahead,
  ] as const);
  await window.evaluate(([fn, by]) => new Function(`return ${fn}`)()(by), [
    shift.toString(),
    ahead,
  ] as const);
}

test('screens for the README and the feature tour', async () => {
  run = await launchApp();
  ({ window } = run);
  await setClockTo1045();
  await window.setViewportSize(SIZE);

  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  // A hand-entered event starts with no classes (#380): add the usual ones, as a club would.
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Hilltop Club Trial');
  await window.getByLabel(/^Date\b/).fill(today());
  await window.getByLabel('Lap 1 starts').fill('08:30');
  for (const cls of ['Trial 1', 'Trial 2', 'Trial 3', 'Juniors']) {
    await window.getByLabel(`Laps for ${cls}`, { exact: true }).fill('2');
  }
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  // Creating the event leaves the page scrolled where its button was: show the classes table.
  await window.getByRole('heading', { name: 'Classes', exact: true }).evaluate((h) => {
    h.style.scrollMarginTop = '96px'; // below the app's top bar
    h.scrollIntoView({ block: 'start' });
  });
  await shot('event-setup');

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(csv, readFileSync(RIDERS));
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  const importButton = window.getByRole('button', { name: /Import 13 riders/ });
  await expect(importButton).toBeVisible();
  await shot('import-review');
  await importButton.click();
  await expect(window.getByText('13 riders imported.')).toBeVisible();
  await shot('riders');

  await nav().getByRole('button', { name: 'Card labels' }).click();
  await expect(window.getByRole('heading', { name: 'Card labels' }).first()).toBeVisible();
  await shot('card-labels');

  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  const box = window.getByLabel('Scores, section 1 onwards');
  for (const [number, lap, scores, time] of CARDS) {
    await rider.fill(String(number));
    await rider.press('Enter');
    await window.getByLabel('Lap L').selectOption(String(lap));
    await window.getByLabel('Card in at').fill(time);
    await box.fill(scores);
    await box.press('Enter');
    await expect(window.getByText(new RegExp(`Saved rider ${number} lap ${lap}`))).toBeVisible();
  }
  // A card part-typed, so the card preview shows.
  await rider.fill('3');
  await rider.press('Enter');
  await box.fill('01003');
  await shot('manual-entry');
  await box.focus();
  await window.keyboard.press('Escape');

  for (const [page, file] of [
    ['Progress', 'progress'],
    ['Still on course', 'still-on-course'],
    ['Results', 'results'],
  ] as const) {
    await nav().getByRole('button', { name: page }).click();
    await expect(window.getByRole('heading', { name: page, level: 2 })).toBeVisible();
    await shot(file);
  }

  // The results PDF (#465), saved from Results as a club would. It's printed in the event's
  // Results language, not the top bar's Language, so it's English only, like live scores.
  if (LANG === 'en') {
    // Save results… (#551) with only the full results PDF ticked.
    const folder = join(run.userData, 'results');
    const [pdf] = await saveResultsTo(run, folder, ['Full results PDF']);
    await pdfShot('results-pdf', join(folder, pdf ?? ''));
  }

  // Live scores on a TV (#450), opened from Results as a club would, the same size as the other
  // pictures so they line up on the website. Trial 3 shows the most: two riders with lap 2 in and
  // two still out. The big screen follows the event's Results language, not the top bar's
  // Language, so it's English only: the German run skips it rather than change the event's
  // language.
  if (LANG === 'en') {
    const opened = run.app.waitForEvent('window');
    await window.getByRole('button', { name: 'Show live scores' }).click();
    const live = await opened;
    await live.setViewportSize(SIZE);
    // A click, not the mouse: moving the mouse over the big screen shows its full-screen hint.
    await live.getByRole('group', { name: 'Classes' }).getByText('Trial 3').dispatchEvent('click');
    await expect(live.getByRole('heading', { name: 'Trial 3', level: 2 })).toBeVisible();
    await expect(live.getByRole('note')).toHaveClass(/live-hint-hidden/, { timeout: 10_000 });
    // The class changes as the fade starts: wait for the fade to finish too.
    await expect(live.getByRole('note')).toHaveCSS('opacity', '0');
    await shot('live-scores', live);
    await window.getByRole('button', { name: 'Close live scores' }).click();
    await expect(window.getByRole('button', { name: 'Show live scores' })).toBeVisible();
  }

  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await expect(window.getByRole('heading', { name: 'Pre-event check' }).first()).toBeVisible();
  await shot('pre-event-check');

  // The scan desk, after the other event screens so their pictures show the typed cards only.
  // A drawn practice card stands in for the camera (as in e2e/scan.spec.ts), never a photo of a
  // real card.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  const read = window.getByRole('region', { name: 'Card read' });
  await expect(read).toContainText('lap 2', { timeout: 10_000 });
  // Reading the card scrolls to it: show the whole desk from the top.
  await window.evaluate(() => document.scrollingElement?.scrollTo(0, 0));
  await shot('scan-desk');
  await confirmReading(window);
  const lastCard = window.getByRole('log', { name: 'Last card' });
  await expect(lastCard).toContainText(/Last card saved: 3 · .+ · Lap 2/, { timeout: 10_000 });
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 5_000,
  });
  // The next card has two holes in section 3: it goes to the Review queue.
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(window.getByRole('status').first()).toContainText('Needs a look', {
    timeout: 10_000,
  });
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card sent to review/);
  await nav()
    .getByRole('button', { name: /^Review queue, 1 waiting/ })
    .click();
  await expect(window.getByText('The sections to decide are ringed.')).toBeVisible();
  await shot('review-queue');

  // A rider's score sheet (#465): rider 3, whose lap 1 was typed in and lap 2 read from the drawn
  // practice card above, so the sheet shows a card photo and a card entered by hand. A drawn card,
  // never a photo of a real one. English only, like the results PDF.
  if (LANG === 'en') {
    await nav().getByRole('button', { name: 'Results' }).click();
    await window.getByRole('button', { name: 'Sheet for rider 3' }).click();
    const sheets = window.getByRole('dialog');
    await expect(sheets.getByLabel('Rider number')).toHaveValue('3');
    const saved = join(run.userData, 'rider 3.pdf');
    await saveAs(saved);
    await sheets.getByLabel('Rider number').press('Enter');
    await expect(sheets).toBeHidden();
    await expect(window.getByRole('status').filter({ hasText: 'Saved:' })).toBeVisible();
    await pdfShot('rider-sheet', saved);
  }

  await nav().getByRole('button', { name: 'All events', exact: true }).click();
  await expect(window.getByRole('heading', { name: 'Recent events' })).toBeVisible();
  await shot('home');
});
