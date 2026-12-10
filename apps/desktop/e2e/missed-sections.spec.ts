import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

// Invented riders only. Practice cards stand in for the camera.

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
  expect(
    results.violations.map(
      (v) => `${name}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

async function eventWithRider() {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('3');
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
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();
}

async function liftOff() {
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 5_000,
  });
}

test('the desk can score sections with no punch as missed (#291), never by itself', async () => {
  await eventWithRider();
  const status = window.getByRole('status').first();
  const read = window.getByRole('region', { name: 'Card read' });
  const lastCard = window.getByRole('log', { name: 'Last card' });
  const missed = read.getByRole('button', { name: /^Score sections 6 and 7 as missed: 5/ });

  // Lap 1: sections 6 and 7 have no punch. Nothing is saved until the desk chooses.
  await window.getByRole('button', { name: 'Practice card with empty rows' }).click();
  await expect(status).toContainText('Sections 6 and 7 have no punch: missed?', {
    timeout: 10_000,
  });
  await expect(read.getByRole('button', { name: 'Send to Review queue (Enter)' })).toBeVisible();
  await expect(missed).toBeVisible();
  await expect(read.getByRole('button', { name: 'Read again (Esc)' })).toBeVisible();
  await expect(read.getByTitle('No punch: missed?')).toHaveCount(2);
  await expect(lastCard).toHaveCount(0);
  await accessible('Reading box, empty rows');
  await read.screenshot({ path: test.info().outputPath('missed-light.png') });
  const scheme = window.getByRole('radiogroup', { name: 'Colour scheme' });
  await scheme.getByText('Dark', { exact: true }).click();
  await accessible('Reading box, empty rows, in Dark');
  await read.screenshot({ path: test.info().outputPath('missed-dark.png') });
  await scheme.getByText('Light', { exact: true }).click();

  // "5" chooses it: saved, with the 5s, and the last card says so.
  await window.keyboard.press('5');
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 1/);
  await expect(lastCard).toContainText('S6, S7 missed (5)');
  await expect(lastCard).toContainText(' 5 5 ');
  await accessible('Last card, missed sections');
  await lastCard.screenshot({ path: test.info().outputPath('missed-last-card.png') });
  await liftOff();

  // Lap 2: an unclear row as well as clear ones: only the two usual choices.
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(status).toContainText('Needs a look', { timeout: 10_000 });
  await expect(read.getByRole('button', { name: /as missed/ })).toHaveCount(0);
  // "5" does nothing here.
  await window.keyboard.press('5');
  await expect(lastCard).not.toContainText('Lap 2');
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card sent to review: 7 · .+ · Lap 2/);
  await expect(lastCard).not.toContainText('missed');
  await liftOff();

  // Lap 3: empty rows again, but sent to the Review queue with Enter, and scored as missed there.
  await window.getByRole('button', { name: 'Practice card with empty rows' }).click();
  await expect(missed).toBeVisible({ timeout: 10_000 });
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card sent to review: 7 · .+ · Lap 3/);
  await expect(lastCard).toContainText('2 sections to check.');

  await nav()
    .getByRole('button', { name: /Review queue/ })
    .click();
  const lap2 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 2/ });
  const lap3 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 3/ });
  await expect(lap3).toContainText('Section 6: No hole found');
  // The unclear card has no such choice.
  await expect(lap2.getByRole('button', { name: /as missed/ })).toHaveCount(0);
  await accessible('Review queue with empty rows');
  await lap3.screenshot({ path: test.info().outputPath('missed-review.png') });
  await lap3.getByRole('button', { name: 'Score sections 6 and 7 as missed: 5' }).click();
  await expect(window.getByText('Saved rider 7 lap 3.')).toBeVisible();
  await expect(lap3).toHaveCount(0);
  await expect(lap2).toBeVisible();
});
