import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// Screenshot comparisons of key screens (#340, ADR 0009): a change that moves, restyles or
// rewords a screen shows up as a picture diff, not just in review. Windows only: fonts render
// differently on a Mac, and the scorers' laptops run Windows.
//
// A deliberate change to a screen: update its picture with
//   npx playwright test e2e/visual.spec.ts --update-snapshots
// (on Windows), look at the new picture, and commit it with the change.

const SIZE = { width: 1280, height: 800 };

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  test.skip(process.platform !== 'win32', 'screen pictures are compared on Windows only');
  run = await launchApp();
  ({ window } = run);
  await window.setViewportSize(SIZE);
});

test.afterEach(async () => {
  await run?.app.close();
});

/** Compare the window, mouse out of the way, with this run's own folders and the version masked. */
async function looksLike(name: string) {
  await window.mouse.move(SIZE.width - 5, SIZE.height - 5);
  // Every scrolling area at its top: a screen opens there, whatever had focus last.
  await window.evaluate(() => {
    for (const el of document.querySelectorAll('*')) if (el.scrollTop) el.scrollTop = 0;
    document.scrollingElement?.scrollTo(0, 0);
  });
  // Soft: one run then shows every picture that changed, not only a test's first. It still fails.
  await expect.soft(window).toHaveScreenshot(`${name}.png`, {
    mask: [
      window.getByText(run.eventsDir, { exact: false }),
      window.getByText(/\b\d+\.\d+\.\d+\b/),
      // Date and time boxes are drawn in Windows' own regional format.
      window.locator('input[type="date"], input[type="time"]'),
    ],
    maxDiffPixelRatio: 0.01,
  });
}

async function newEvent() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
}

const nav = () => window.getByRole('navigation', { name: 'Event' });

test('home', async () => {
  await expect(window.getByRole('heading', { name: 'No event open' })).toBeVisible();
  await looksLike('home');
});

test('card types and adding one from a photo', async () => {
  await window.getByRole('button', { name: 'Card types', exact: true }).click();
  await expect(window.getByRole('heading', { name: 'Card types', level: 2 })).toBeVisible();
  await looksLike('card-types');
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  await window.getByRole('button', { name: 'Practise with a drawn card' }).click();
  await expect(window.getByRole('heading', { name: /Is this right\?$/ })).toBeVisible({
    timeout: 15_000,
  });
  await looksLike('card-from-photo');
});

test('event setup, riders and results of a new event', async () => {
  await newEvent();
  await looksLike('event-setup');
  await nav().getByRole('button', { name: 'Riders' }).click();
  await expect(window.getByRole('heading', { name: 'Riders', level: 2 })).toBeVisible();
  await looksLike('riders');
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByRole('heading', { name: 'Results', level: 2 })).toBeVisible();
  await looksLike('results');
});
