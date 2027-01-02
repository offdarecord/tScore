import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// The first-run welcome and the test-trial reminder (#156). Other tests never see them: they
// show only with TSCORE_TEST_WELCOME. Invented riders only.

const WELCOME = { TSCORE_TEST_WELCOME: '1' };

let run: Launched;
let window: Page;

test.afterEach(async () => {
  await run?.app.close();
});

const welcome = () => window.getByRole('dialog', { name: 'Welcome to tScore' });
const reminder = () => window.getByRole('note').filter({ hasText: "haven't run a test trial" });
const nav = () => window.getByRole('navigation', { name: 'Event' });

async function newEvent(name: string) {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel(/^Event name/).fill(name);
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
}

async function restart() {
  await run.app.close();
  run = await launchApp(run, WELCOME);
  ({ window } = run);
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();
}

test('the first start shows the welcome; Start the test trial opens its guide, once only', async () => {
  run = await launchApp(undefined, WELCOME);
  ({ window } = run);
  await expect(welcome()).toBeVisible();
  await expect(welcome()).toContainText('run a practice event at home');
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  // Keyboard first: the main button has focus.
  await expect(welcome().getByRole('button', { name: 'Start the test trial' })).toBeFocused();
  await window.keyboard.press('Enter');
  await expect(welcome()).toHaveCount(0);
  const help = window.getByRole('region', { name: 'Help', exact: true });
  await expect(help.getByRole('heading', { name: 'Try a test trial', level: 1 })).toBeVisible();

  // Not again on this laptop (an update starts tScore the same way).
  await restart();
  await expect(welcome()).toHaveCount(0);
});

test('Skip closes the welcome for good, and About still offers the test trial', async () => {
  run = await launchApp(undefined, WELCOME);
  ({ window } = run);
  await welcome().getByRole('button', { name: "Skip: I've done this" }).click();
  await expect(welcome()).toHaveCount(0);
  await restart();
  await expect(welcome()).toHaveCount(0);

  await window.getByRole('button', { name: 'About' }).click();
  await window.getByRole('button', { name: 'Run a test trial' }).click();
  const help = window.getByRole('region', { name: 'Help', exact: true });
  await expect(help.getByRole('heading', { name: 'Try a test trial', level: 1 })).toBeVisible();
});

test("a real event is reminded of the test trial until Don't remind me", async () => {
  run = await launchApp(undefined, WELCOME);
  ({ window } = run);
  await welcome().getByRole('button', { name: "Skip: I've done this" }).click();

  // Not on a Test trial itself.
  await newEvent('TEST TRIAL Practice Event');
  await expect(reminder()).toHaveCount(0);
  await nav().getByRole('button', { name: 'All events' }).click();

  await newEvent('Example Club Trial');
  await expect(reminder()).toBeVisible();
  await reminder().getByRole('button', { name: 'Open the Test trial' }).click();
  const help = window.getByRole('region', { name: 'Help', exact: true });
  await expect(help.getByRole('heading', { name: 'Try a test trial', level: 1 })).toBeVisible();
  await reminder().getByRole('button', { name: "Don't remind me" }).click();
  await expect(reminder()).toHaveCount(0);

  await restart();
  await newEvent('Example Second Trial');
  await expect(reminder()).toHaveCount(0);
});

test('a test trial that checks out right stops the reminder', async () => {
  run = await launchApp(undefined, WELCOME);
  ({ window } = run);
  await welcome().getByRole('button', { name: "Skip: I've done this" }).click();

  // A one-card Test trial: one rider, one card typed in, and a key that agrees.
  await newEvent('TEST TRIAL Practice Event');
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(csv, 'Number,Given name,Family name,Class\r\n17,Sam,Specimen,Trial 3\r\n');
  const key = join(run.userData, 'answer-key.json');
  writeFileSync(
    key,
    JSON.stringify({
      format: 'tscore.test_trial_key/1',
      event: { name: 'TEST TRIAL Practice Event', code: 'TEST' },
      cards: [
        {
          givenName: 'Sam',
          familyName: 'Specimen',
          day: 1,
          lap: 1,
          scores: [0, 1, 0, 2, 5, 3, 0, 0, 1, 0],
        },
      ],
    }),
  );
  const pick = (path: string) =>
    run.app.evaluate(({ dialog }, picked) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
    }, path);
  await pick(csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();
  await expect(window.getByText('1 rider imported.')).toBeVisible();
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel(/^Rider: number or name/);
  await rider.fill('17');
  await rider.press('Enter');
  const scores = window.getByLabel(/^Scores, section 1 onwards/);
  await scores.fill('0102530010');
  await scores.press('Enter');
  await expect(window.getByText(/Saved rider 17 lap 1/)).toBeVisible();

  await nav().getByRole('button', { name: 'Results' }).click();
  await pick(key);
  await window.getByRole('button', { name: 'Check a test trial…' }).click();
  const check = window.getByRole('dialog', { name: 'Test trial check' });
  await expect(check).toContainText('1 of 1');
  await check.getByRole('button', { name: 'Done' }).click();
  await nav().getByRole('button', { name: 'All events' }).click();

  await newEvent('Example Club Trial');
  await expect(reminder()).toHaveCount(0);
});

test('other automated tests see neither', async () => {
  run = await launchApp();
  ({ window } = run);
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();
  await expect(welcome()).toHaveCount(0);
  await newEvent('Example Club Trial');
  await expect(reminder()).toHaveCount(0);
});
