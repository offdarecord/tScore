import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, confirmReading, launchApp, type Launched } from './app';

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

test('the Review queue’s Undo takes back a save, a missed score and a discard', async () => {
  await eventWithRider();
  const status = window.getByRole('status').first();
  const reviewLink = () => nav().getByRole('button', { name: /^Review queue/ });

  // Lap 1 (an unclear row) and lap 2 (empty rows) sent to the Review queue.
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(status).toContainText('Needs a look', { timeout: 10_000 });
  await window.keyboard.press('Enter');
  await liftOff();
  await window.getByRole('button', { name: 'Practice card with empty rows' }).click();
  await expect(status).toContainText('Sections 6 and 7 have no punch', { timeout: 10_000 });
  await window.keyboard.press('Enter');
  await expect(reviewLink()).toHaveAccessibleName('Review queue, 2 waiting');

  await reviewLink().click();
  const lap1 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 1/ });
  const lap2 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 2/ });
  const undo = window.getByRole('button', { name: /^Undo: / });
  await expect(undo).toHaveCount(0);

  // Lap 1 saved, lap 2 scored as missed: Undo offers the newest.
  await lap1.getByText('1', { exact: true }).last().click();
  await lap1.getByRole('button', { name: 'Save scores' }).click();
  await expect(window.getByText('Saved rider 7 lap 1.')).toBeVisible();
  await expect(undo).toHaveText(/^Undo: rider 7, lap 1 saved \d\d:\d\d/);
  await lap2.getByRole('button', { name: 'Score sections 6 and 7 as missed: 5' }).click();
  await expect(undo).toHaveText(/^Undo: rider 7, lap 2 missed sections scored 5/);
  await expect(window.getByText('Nothing to review.')).toBeVisible();
  await expect(reviewLink()).toHaveAccessibleName('Review queue');
  await accessible('Review queue with Undo');

  // Ctrl+Z: lap 2 is back, to decide again; Undo now offers lap 1.
  await window.keyboard.press('Control+z');
  await expect(window.getByText('Rider 7 lap 2 is back in the queue: choose again.')).toBeVisible();
  await expect(lap2).toContainText('Section 6: No hole found');
  await expect(undo).toHaveText(/^Undo: rider 7, lap 1 saved/);
  await expect(reviewLink()).toHaveAccessibleName('Review queue, 1 waiting');

  // The button: lap 1 is back too, and nothing is left to undo.
  await undo.click();
  await expect(lap1).toBeVisible();
  await expect(reviewLink()).toHaveAccessibleName('Review queue, 2 waiting');
  await expect(undo).toHaveCount(0);
  await window.keyboard.press('Control+z');
  await expect(window.getByRole('alert')).toHaveCount(0);

  // A discard comes back as it was, photo and all.
  await lap1.getByRole('button', { name: 'Discard and re-scan' }).click();
  await window
    .getByRole('dialog', { name: "Discard rider 7's card?" })
    .getByRole('button', { name: 'Discard it' })
    .click();
  await expect(lap1).toHaveCount(0);
  await expect(undo).toHaveText(/^Undo: rider 7, lap 1 discarded/);
  await undo.click();
  await expect(lap1.getByRole('img', { name: "Photo of rider 7's card" })).toBeVisible();
  await expect(reviewLink()).toHaveAccessibleName('Review queue, 2 waiting');
  await expect(undo).toHaveCount(0);
});

test('cards already reviewed can be looked over again, and a score changed (#634)', async () => {
  await eventWithRider();
  const status = window.getByRole('status').first();
  // Laps 1 and 3 have an unclear row; lap 2 has two empty ones.
  for (const card of ['with an unclear row', 'with empty rows', 'with an unclear row']) {
    await window.getByRole('button', { name: `Practice card ${card}` }).click();
    await expect(status).toContainText(/Needs a look|no punch/, { timeout: 10_000 });
    await window.keyboard.press('Enter');
    await expect(window.getByRole('log', { name: 'Last card' })).toContainText(/sent to review/);
    await liftOff();
  }
  await nav()
    .getByRole('button', { name: /^Review queue/ })
    .click();
  const lap = (n: number) =>
    window.getByRole('region', { name: new RegExp(`^Rider 7 .*day 1 lap ${n}$`) });
  const reviewed = window.getByRole('region', { name: 'Already reviewed' });
  await expect(lap(1)).toBeVisible();
  await expect(reviewed).toHaveCount(0);

  // One settled: it's under the cards still waiting, folded away.
  await expect(lap(1).getByText('Press the number, or click it.')).toBeVisible();
  await window.keyboard.press('1');
  await window.keyboard.press('Enter');
  await expect(reviewed).toContainText('Already reviewed: 1 card');
  await expect(reviewed.getByRole('table')).toHaveCount(0);
  await lap(2).getByRole('button', { name: 'Score sections 6 and 7 as missed: 5' }).click();
  await expect(lap(2)).toHaveCount(0);
  await lap(3).getByRole('button', { name: '0', exact: true }).click();
  await lap(3).getByRole('button', { name: 'Save scores' }).click();
  await expect(window.getByText('Nothing to review.')).toBeVisible();

  // Unfolded: each card, what was in doubt and its score.
  await reviewed.getByRole('button', { name: 'Show' }).click();
  await expect(reviewed).toContainText('Already reviewed: 3 cards');
  await expect(reviewed.getByRole('row')).toHaveCount(4);
  await expect(reviewed.getByRole('row').first()).toContainText(
    /lap 1.*Section 3: More than one hole.*Scored 1.*\d\d:\d\d/,
  );
  await expect(reviewed.getByRole('row').nth(1)).toContainText(
    /Section 6: No hole found.*Scored 5/,
  );
  await accessible('Cards already reviewed');
  await window.screenshot({ path: test.info().outputPath('reviewed-list.png') });

  // Look at lap 1 again, and change its score with the keys. On a small window, as on a small
  // laptop, what to press is still in view once the photo has loaded.
  await window.setViewportSize({ width: 1024, height: 690 });
  await reviewed.getByRole('button', { name: /^Look again: .*lap 1$/ }).click();
  await expect(reviewed).toContainText('Already reviewed: card 1 of 3');
  await expect(lap(1)).toContainText(/Section 3: More than one hole\. Scored 1 at \d\d:\d\d\./);
  await expect(lap(1).getByRole('img', { name: 'Close-up of section 3' })).toBeVisible();
  await expect(lap(1).getByRole('button', { name: '1', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(lap(1).getByRole('button', { name: /^Keep 1/ })).toBeInViewport();
  await accessible('A reviewed card looked over again');
  await window.screenshot({ path: test.info().outputPath('reviewed-card.png') });
  await window.keyboard.press('2');
  await expect(lap(1).getByRole('button', { name: /^Change to 2/ })).toBeVisible();
  await window.keyboard.press('Enter');
  await expect(status).toHaveText('Changed rider 7 lap 1.');
  await expect(reviewed.getByRole('row').first()).toContainText('Scored 2');

  // Undo puts the first score back.
  await expect(window.getByRole('button', { name: /^Undo: rider 7, lap 1 changed/ })).toBeVisible();
  await window.keyboard.press('Control+z');
  await expect(status).toHaveText('Rider 7 lap 1 has its earlier score back.');
  await expect(reviewed.getByRole('row').first()).toContainText('Scored 1');

  // From Results, once every card is in: open on the list, then go through them all.
  await nav().getByRole('button', { name: 'Results' }).click();
  const final = window.getByRole('region', { name: 'Mark results final' });
  await expect(final).toContainText('3 cards went through the Review queue.');
  await accessible('Results with reviewed cards');
  await window.screenshot({ path: test.info().outputPath('reviewed-results.png') });
  await final.getByRole('button', { name: 'Look over them' }).click();
  await reviewed.getByRole('button', { name: 'Go through them all' }).click();
  await expect(lap(1).getByRole('button', { name: /^Keep 1, next card/ })).toBeVisible();
  await window.keyboard.press('Enter');
  // Two sections: change the second one only.
  await expect(reviewed).toContainText('card 2 of 3');
  // Wait for its photo, as the desk would. A button that's still moving is scrolled to by
  // Playwright, which can leave the close-up out of view, where a key only brings it back.
  await expect(lap(2).getByRole('img', { name: 'Close-up of section 6' })).toBeInViewport();
  await lap(2).getByRole('button', { name: 'Section 7: 5' }).click();
  await window.keyboard.press('3');
  await lap(2)
    .getByRole('button', { name: /^Save changes, next card/ })
    .click();
  await expect(reviewed).toContainText('card 3 of 3');
  await window.keyboard.press('Enter');
  await expect(status).toHaveText("That's all 3 cards looked over.");
  await expect(reviewed.getByRole('row').nth(1)).toContainText('Scored 5');
  await expect(reviewed.getByRole('row').nth(2)).toContainText('Scored 3');

  // Esc goes back to the list with nothing changed.
  await reviewed.getByRole('button', { name: /^Look again: .*lap 3$/ }).click();
  await window.keyboard.press('5');
  await window.keyboard.press('Escape');
  await expect(reviewed.getByRole('row').nth(3)).toContainText('Scored 0');
});
