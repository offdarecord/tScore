import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { confirmReading, launchApp, type Launched } from './app';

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

test('Undo takes back the desk’s last card, then the one before (#292)', async () => {
  await eventWithRider();
  const status = window.getByRole('status').first();
  const read = window.getByRole('region', { name: 'Card read' });
  const lastCard = window.getByRole('log', { name: 'Last card' });
  const undo = lastCard.getByRole('button', { name: /^Undo: / });
  const reviewLink = () => nav().getByRole('button', { name: /^Review queue/ });

  // Lap 1 saved; lap 2 sent to review; lap 3 with its empty sections scored 5.
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await confirmReading(window);
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 10_000 });
  await expect(undo).toHaveText(/^Undo: rider 7, lap 1 saved \d\d:\d\d/);
  await liftOff();
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(status).toContainText('Needs a look', { timeout: 10_000 });
  await window.keyboard.press('Enter');
  await expect(undo).toHaveText(/^Undo: rider 7, lap 2 sent to review/);
  await expect(reviewLink()).toHaveAccessibleName('Review queue, 1 waiting');
  await liftOff();
  await window.getByRole('button', { name: 'Practice card with empty rows' }).click();
  await expect(status).toContainText('Sections 6 and 7 have no punch', { timeout: 10_000 });
  await window.keyboard.press('5');
  await expect(lastCard).toContainText('S6, S7 missed (5)');
  await expect(undo).toHaveText(/^Undo: rider 7, lap 3 missed sections scored 5/);
  await accessible('Last card with Undo');
  await lastCard.screenshot({ path: test.info().outputPath('undo-light.png') });

  // Ctrl+Z: lap 3 comes back as the reading, to choose again; Undo now offers lap 2.
  await window.keyboard.press('Control+z');
  await expect(lastCard).toContainText('Card for rider 7, lap 3 undone: choose again.');
  await expect(status).toContainText('Sections 6 and 7 have no punch: missed?');
  await expect(
    read.getByRole('button', { name: /^Score sections 6 and 7 as missed/ }),
  ).toBeVisible();
  await expect(undo).toHaveText(/^Undo: rider 7, lap 2 sent to review/);

  // The button: lap 2 comes out of the Review queue.
  await undo.click();
  await expect(lastCard).toContainText('Card for rider 7, lap 2 undone.');
  await expect(reviewLink()).toHaveAccessibleName('Review queue');
  await expect(undo).toHaveText(/^Undo: rider 7, lap 1 saved/);

  // Choose again for lap 3: sent to review this time, then decided in the Review queue.
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card sent to review: 7 · .+ · Lap 3/);
  await expect(undo).toHaveText(/^Undo: rider 7, lap 3 sent to review/);
  await reviewLink().click();
  const lap3 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 3/ });
  await lap3.getByRole('button', { name: 'Score sections 6 and 7 as missed: 5' }).click();
  await expect(window.getByText('Saved rider 7 lap 3.')).toBeVisible();

  // Back at the desk: lap 3 was changed elsewhere, so Undo isn't offered, nor reaches past it.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(lastCard).toContainText(
    "Can't undo rider 7, lap 3: it was changed on another screen since. Change it on Manual entry.",
  );
  await expect(undo).toHaveCount(0);
  await window.keyboard.press('Control+z');
  await expect(window.getByRole('alert')).toHaveCount(0);

  // Lap 2, undone, scans again as a new card: no "already saved".
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(read).toContainText('lap 2', { timeout: 10_000 });
  await expect(status).toContainText('Needs a look');
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card sent to review: 7 · .+ · Lap 2/);
  await expect(undo).toHaveText(/^Undo: rider 7, lap 2 sent to review/);
});
