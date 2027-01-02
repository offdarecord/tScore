import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, settled, type Launched } from './app';

// The camera brightness reminder, the first time the Scan desk opens each time tScore starts.
// Other tests never see it: it shows only with TSCORE_TEST_WELCOME.

const WELCOME = { TSCORE_TEST_WELCOME: '1' };

let run: Launched;
let window: Page;

test.afterEach(async () => {
  await run?.app.close();
});

const reminder = () =>
  window.getByRole('dialog', {
    name: 'Before you scan: shade the mat, then turn brightness down',
  });
const go = (page: string) =>
  window.getByRole('navigation', { name: 'Event' }).getByRole('button', { name: page }).click();
const desk = () => window.getByRole('heading', { name: 'Scan desk', level: 2 });

test('the scan desk reminds once each start; Esc closes it and the desk carries on', async () => {
  run = await launchApp(undefined, WELCOME);
  ({ window } = run);
  await window.getByRole('dialog', { name: 'Welcome to tScore' }).waitFor();
  await window.keyboard.press('Escape');
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel(/^Event name/).fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(reminder()).toBeHidden();

  await go('Scan desk');
  await expect(reminder()).toBeVisible();
  await expect(reminder()).toContainText('Press the small sun on top of the camera.');
  await expect(window.getByRole('button', { name: /Start scanning/ })).toBeFocused();
  await settled(window);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await window.keyboard.press('Escape');
  await expect(reminder()).toBeHidden();
  await expect(desk()).toBeVisible();

  // Not again until tScore is next opened.
  await go('Manual entry');
  await expect(desk()).toBeHidden();
  await go('Scan desk');
  await expect(desk()).toBeVisible();
  await window.getByRole('button', { name: 'Practice card', exact: true }).waitFor();
  await expect(reminder()).toBeHidden();

  // Opened again: shown again, and Start scanning closes it too.
  await run.app.close();
  run = await launchApp(run, WELCOME);
  ({ window } = run);
  await window
    .getByRole('button', { name: /Example Club Trial/ })
    .first()
    .click();
  await go('Scan desk');
  await expect(reminder()).toBeVisible();
  await window.getByRole('button', { name: /Start scanning/ }).click();
  await expect(reminder()).toBeHidden();
});
