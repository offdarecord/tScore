import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, openMoreSettings, type Launched } from './app';

// Changing a rider's class or the event's setup once cards are in (#501 to #504). Invented
// riders only.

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

async function accessible(name: string) {
  await window.mouse.move(700, 20);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${name}: ${v.id}: ${v.help}`)).toEqual([]);
}

/** Rider 1 in Trial 3 (10 sections, 3 laps) with every lap in; Trial 4 rides 8 sections, 2 laps. */
async function eventWithCards() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3', { exact: true }).fill('3');
  await window.getByLabel('Sections per lap for Trial 4', { exact: true }).fill('8');
  await window.getByLabel('Laps for Trial 4', { exact: true }).fill('2');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await openMoreSettings(window);
  await expect(window.getByLabel('Type of trial')).toBeEnabled();

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(csv, 'Number,Given name,Family name,Class\r\n1,Avery,Stone,Trial 3\r\n');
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

  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  for (const lap of [1, 2, 3]) {
    await rider.fill('1');
    await rider.press('Enter');
    await scores.fill('0000000012');
    await scores.press('Enter');
    await expect(window.getByText(`Saved rider 1 lap ${lap}`)).toBeVisible();
  }
}

test('a change of class says which laps and scores stop counting, and moves a penalty (#501)', async () => {
  await eventWithCards();
  await window.getByLabel('Rider: number or name').fill('1');
  await window.getByLabel('Rider: number or name').press('Enter');
  await window.getByRole('button', { name: 'Add penalty…' }).click();
  const form = window.getByRole('region', { name: 'Add penalty' });
  await form.getByLabel('Points').fill('10');
  await form.getByRole('button', { name: 'Save penalty' }).click();
  const penalties = window.getByRole('region', { name: 'Penalties for this rider' });
  await expect(penalties).toContainText('+10 · Time · lap 3');

  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Change rider 1' }).click();
  const dialog = window.getByRole('dialog');
  await dialog.getByLabel('Class', { exact: true }).selectOption('Trial 4');
  await expect(dialog).toContainText('Day 1, lap 3: not ridden in Trial 4.');
  await expect(dialog).toContainText(
    'Day 1, laps 1 and 2: scores after section 8, the last one in Trial 4.',
  );
  await expect(dialog).toContainText('Day 1: to lap 2, the last lap left.');
  await accessible('change class');
  // Back to their own class: nothing to warn about.
  await dialog.getByLabel('Class', { exact: true }).selectOption('Trial 3');
  await expect(dialog).not.toContainText('stop counting');
  await dialog.getByLabel('Class', { exact: true }).selectOption('Trial 4');
  await expect(dialog).toContainText('stop counting');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();

  await nav().getByRole('button', { name: 'Manual entry' }).click();
  await window.getByLabel('Rider: number or name').fill('1');
  await window.getByLabel('Rider: number or name').press('Enter');
  await expect(penalties).toContainText('+10 · Time · lap 2');
});

test('once a card is in the type of trial is locked, and an added section shows … on Progress (#502, #504)', async () => {
  await eventWithCards();
  await nav().getByRole('button', { name: 'Progress' }).click();
  const row = window.getByRole('row').filter({ hasText: 'Avery Stone' });
  await expect(row).not.toContainText('…');

  await nav().getByRole('button', { name: 'Event setup' }).click();
  await openMoreSettings(window);
  await expect(window.getByLabel('Type of trial')).toBeDisabled();
  await expect(
    window.getByText("Cards are in, so the type of trial can't be changed."),
  ).toBeVisible();
  await accessible('setup with cards in');
  await window.getByLabel('Sections per lap for Trial 3', { exact: true }).fill('12');
  await window.getByRole('button', { name: 'Save changes' }).click();
  await expect(window.getByRole('status')).toHaveText('Saved');

  await nav().getByRole('button', { name: 'Progress' }).click();
  await expect(row).toContainText('…');
});
