import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

// Saving at the scan desk (#314): a person confirms every card unless automatic saving is
// switched on, and then a clear card counts down before it saves itself. Invented riders only.
// Practice cards stand in for the camera.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

const nav = () => window.getByRole('navigation', { name: 'Event' });
const lastCard = () => window.getByRole('log', { name: 'Last card' });
const autoSave = () => window.getByRole('switch', { name: 'Save clear cards automatically' });
const delay = () => window.getByLabel('After a delay of (seconds)');
const countdown = () => window.getByTestId('auto-save-countdown');
const practice = () => window.getByRole('button', { name: 'Practice card', exact: true });
const lift = () => window.getByRole('button', { name: 'Lift the card off' });

async function accessible(name: string) {
  await window.mouse.move(700, 20);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${name}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

/** A new event (with `tas` ticked: TAS 15 sections only) and rider 7, at the Scan desk. */
async function deskWithOneRider(tas = false) {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('6');
  if (tas) {
    const types = window.getByRole('group', { name: /Card types/ });
    await types.getByRole('checkbox', { name: /^TAS 15 sections/ }).check();
    await types.getByRole('checkbox', { name: /^VIC 16 sections/ }).uncheck();
  }
  await window.getByRole('button', { name: 'Create event' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n7,Avery,Stone,Trial 3,,\r\n',
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();
  await expect(window.getByText('1 rider imported.')).toBeVisible();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
}

/** Lift the practice card off, and wait for the desk to be ready for the next. */
async function liftOff() {
  await lift().click();
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 5_000,
  });
}

test('a new event confirms every card; switched on, a clear card counts down and saves itself, and Esc, Enter or lifting the card end it (#314)', async () => {
  await deskWithOneRider();

  // Off for a new event: a clear card waits for a person, however long.
  await expect(autoSave()).not.toBeChecked();
  await expect(delay()).toBeDisabled();
  await practice().click();
  await expect(window.getByRole('button', { name: 'Save this reading (Enter)' })).toBeVisible({
    timeout: 10_000,
  });
  await window.waitForTimeout(4000);
  await expect(lastCard()).toHaveCount(0);
  await window.keyboard.press('Enter');
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 1/);
  await liftOff();

  // On, after 3 seconds: counts down, then saves by itself.
  await autoSave().click({ force: true });
  await expect(autoSave()).toBeChecked();
  await expect(delay()).toHaveValue('3');
  await practice().click();
  await expect(countdown()).toContainText(/Saving in [123]… \(Enter to save now, Esc to stop\)/, {
    timeout: 10_000,
  });
  await expect(countdown().getByRole('progressbar')).toBeVisible();
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 2/, { timeout: 10_000 });
  await liftOff();

  // Esc stops it: the card waits for a person, as with automatic saving off.
  await practice().click();
  await expect(countdown()).toBeVisible({ timeout: 10_000 });
  await accessible('Scan desk: a clear card counting down');
  await window.keyboard.press('Escape');
  await expect(countdown()).toHaveCount(0);
  await expect(window.getByRole('button', { name: 'Save this reading (Enter)' })).toBeVisible();
  await window.waitForTimeout(4000);
  await expect(lastCard()).toContainText(/Lap 2/);
  await window.keyboard.press('Enter');
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 3/);
  await liftOff();

  // Enter saves it straight away.
  await practice().click();
  await expect(countdown()).toBeVisible({ timeout: 10_000 });
  await window.keyboard.press('Enter');
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 4/, { timeout: 2_000 });
  await liftOff();

  // Lifting the card off stops it: nothing saved.
  await practice().click();
  await expect(countdown()).toBeVisible({ timeout: 10_000 });
  await lift().click();
  await expect(countdown()).toHaveCount(0);
  await window.waitForTimeout(4000);
  await expect(lastCard()).toContainText(/Lap 4/);

  // Kept with the event, and each change logged.
  await delay().fill('5');
  await delay().blur();
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(autoSave()).toBeChecked();
  await expect(delay()).toHaveValue('5');
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/scan: automatic saving on, 3 s[\s\S]*scan: automatic saving on, 5 s/);
  await accessible('Scan desk: automatic saving on');
});

test('TAS 15, tested on 123 real cards, can save by itself (#338)', async () => {
  await deskWithOneRider(true);
  await expect(autoSave()).toBeEnabled();
  await expect(autoSave()).not.toBeChecked();
  await expect(window.getByText(/^Not available for TAS 15 sections/)).toHaveCount(0);
  await autoSave().click({ force: true });
  await expect(autoSave()).toBeChecked();
  await expect(delay()).toBeEnabled();
  await accessible('Scan desk: automatic saving for TAS 15');
});
