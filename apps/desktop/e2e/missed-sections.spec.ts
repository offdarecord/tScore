import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, chooseColours, launchApp, type Launched } from './app';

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
  await chooseCardType(window);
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
  await expect(read.getByRole('button', { name: 'Send to Review queue' })).toBeVisible();
  await expect(missed).toBeVisible();
  await expect(read.getByRole('button', { name: 'Read again' })).toBeVisible();
  await expect(read.getByTitle('No punch: missed?')).toHaveCount(2);
  await expect(lastCard).toHaveCount(0);
  await accessible('Reading box, empty rows');
  await read.screenshot({ path: test.info().outputPath('missed-light.png') });
  await chooseColours(window, 'Dark');
  await accessible('Reading box, empty rows, in Dark');
  await read.screenshot({ path: test.info().outputPath('missed-dark.png') });
  await chooseColours(window, 'Light');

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

test('several rows in doubt come up one at a time, scored with the keys', async () => {
  await eventWithRider();
  const review = () => nav().getByRole('button', { name: /^Review queue/ });
  // Lap 1 has two rows in doubt (6 and 7), lap 2 one.
  await window.getByRole('button', { name: 'Practice card with empty rows' }).click();
  await expect(window.getByRole('status').first()).toContainText('have no punch', {
    timeout: 10_000,
  });
  await window.keyboard.press('Enter');
  await liftOff();
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(window.getByRole('status').first()).toContainText('Needs a look', {
    timeout: 10_000,
  });
  await window.keyboard.press('Enter');
  await expect(review()).toHaveAccessibleName('Review queue, 2 waiting');
  await review().click();

  const lap1 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 1/ });
  const lap2 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 2/ });
  const save = lap1.getByRole('button', { name: /^Save scores/ });
  await expect(lap1.getByText('1 of 2. Section 6: No hole found')).toBeVisible();
  await expect(lap1.getByRole('img', { name: 'Close-up of section 6' })).toBeVisible();
  // The row and its score buttons are in view without scrolling, on the smallest window too.
  await window.setViewportSize({ width: 1024, height: 690 });
  await expect(lap1.locator('.tscore-close-up-ring')).toBeInViewport({ ratio: 1 });
  await expect(lap1.getByRole('button', { name: '5', exact: true })).toBeInViewport({ ratio: 1 });
  await window.screenshot({ path: test.info().outputPath('review-small-window.png') });

  // A score the card can't hold does nothing. 5 scores section 6 and shows section 7.
  await window.keyboard.press('4');
  await expect(lap1.getByText('1 of 2.')).toBeVisible();
  await window.keyboard.press('5');
  await expect(lap1.getByText('2 of 2. Section 7: No hole found')).toBeVisible();
  await expect(lap1.getByRole('button', { name: 'Section 6: 5' })).toBeVisible();
  await expect(save).toBeDisabled();

  // Enter does nothing until every row has a score, even just after a click on a number.
  await window.keyboard.press('Enter');
  await expect(lap1.getByRole('button', { name: 'Section 7: ?' })).toBeVisible();
  await window.keyboard.press('Backspace');
  await expect(lap1.getByText('1 of 2.')).toBeVisible();
  await lap1.getByRole('button', { name: '3', exact: true }).click();
  await expect(lap1.getByText('2 of 2.')).toBeVisible();
  await window.keyboard.press('Enter');
  await expect(lap1.getByRole('button', { name: 'Section 7: ?' })).toBeVisible();

  // The other card takes the keys once it's clicked, not before.
  await expect(lap2.getByRole('button', { pressed: true })).toHaveCount(0);
  await lap2.getByRole('button', { name: '2', exact: true }).click();
  await window.keyboard.press('1');
  await expect(lap2.getByRole('button', { name: '1', exact: true, pressed: true })).toBeVisible();
  await expect(lap1.getByRole('button', { name: 'Section 7: ?' })).toBeVisible();

  // Back on lap 1: the last row scored, it waits, and Enter saves it.
  await lap1.getByRole('button', { name: 'Section 7: ?' }).click();
  await window.keyboard.press('0');
  await expect(
    lap1.getByText('Press Enter to save, or choose a section above to change it.'),
  ).toBeVisible();
  await expect(save).toBeEnabled();
  await accessible('Review queue, every row scored');
  await window.screenshot({ path: test.info().outputPath('review-all-scored.png') });
  await window.keyboard.press('Enter');
  await expect(window.getByText('Saved rider 7 lap 1.')).toBeVisible();
  await expect(lap1).toHaveCount(0);
  await expect(lap2).toBeVisible();
});
