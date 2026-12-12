import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { confirmReading, launchApp, type Launched } from './app';

// Invented riders only. A practice card stands in for the camera: its label's QR code doesn't
// read, and its number is printed in this computer's Arial (#299).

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

/** A new event with two riders, open on the Scan desk with stats shown. */
async function deskWithTwoRiders() {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n' +
      '26,Avery,Stone,Trial 3,,\r\n' +
      '62,Blake,Rivers,Trial 3,,\r\n',
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 2 riders' }).click();
  await expect(window.getByText('2 riders imported.')).toBeVisible();

  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('switch', { name: 'Show stats' }).check();
}

test('a label with only its printed number suggests the rider, and nothing is saved until Enter', async () => {
  await deskWithTwoRiders();
  await window.getByRole('button', { name: 'Practice card with only a printed number' }).click();

  // The rider is suggested from the printed number, and the reading waits.
  const status = window.getByRole('status').first();
  await expect(status).toContainText('Is this card 26 · Avery Stone, lap 1?', { timeout: 10_000 });
  await expect(window.getByRole('region', { name: 'Card read' })).toContainText('26');
  const lastCard = window.getByRole('log', { name: 'Last card' });
  await window.waitForTimeout(1_500);
  await expect(window.getByText(/Last card saved/)).toHaveCount(0);

  // Enter takes it, recorded as found from the printed number.
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 26 · .+ · Lap 1/);
  await expect(window.getByText(/printed number 1 \(100%\)/)).toBeVisible();

  // The next card: the desk picks another rider instead, and the card is kept as changed.
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(status).toHaveText('Place the next card on the mat.', { timeout: 5_000 });
  await window.getByRole('button', { name: 'Practice card with only a printed number' }).click();
  await expect(status).toContainText(/Is this card (26|62) · /, { timeout: 10_000 });
  const suggested = /Is this card (\d+)/.exec((await status.textContent()) ?? '')?.[1];
  const other =
    suggested === '26' ? { n: '62', name: 'Blake Rivers' } : { n: '26', name: 'Avery Stone' };
  const find = window.getByLabel('Rider for a card with no label: number or name');
  await find.fill(other.name.split(' ')[1] ?? '');
  await window.getByRole('option', { name: new RegExp(`${other.n}\\s*${other.name}`) }).click();
  // Read again for that rider; every card is confirmed (#314).
  await confirmReading(window);
  await expect(lastCard).toContainText(new RegExp(`Last card saved: ${other.n} · `), {
    timeout: 10_000,
  });
  await expect(window.getByText(/printed number 2 \(100%, 1 changed\)/)).toBeVisible();
});

test('the lap of a card whose QR code did not read can be changed, and a lap already in is shown as saved (#406)', async () => {
  await deskWithTwoRiders();
  const status = window.getByRole('status').first();
  const lastCard = window.getByRole('log', { name: 'Last card' });
  const practice = window.getByRole('button', { name: 'Practice card with only a printed number' });
  await practice.click();
  await expect(status).toContainText('Is this card 26 · Avery Stone, lap 1?', { timeout: 10_000 });
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 26 · .+ · Lap 1/);
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(status).toHaveText('Place the next card on the mat.', { timeout: 5_000 });

  // Rider 26's next card: lap 2, from its label or as the next lap not in yet.
  await practice.click();
  await expect(status).toContainText('Is this card 26 · Avery Stone, lap 2?', { timeout: 10_000 });
  const reading = window.getByRole('region', { name: 'Card read' });
  const lap = window.getByRole('radiogroup', { name: 'Lap (L)' });
  await expect(lap.getByRole('radio', { name: '2' })).toBeChecked();

  // L steps the lap; round past the last lap back to lap 1, which is already in.
  await window.keyboard.press('l');
  await expect(reading).toContainText('lap 3');
  await window.keyboard.press('l');
  await window.keyboard.press('l');
  await expect(
    window.getByRole('region', { name: 'Rider 26 lap 1 is already saved.' }),
  ).toBeVisible();
  // Enter never saves over it; choosing lap 2 again does.
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 26 · .+ · Lap 1/);
  await window.getByRole('radio', { name: '2' }).check({ force: true });
  await expect(status).toContainText('Is this card 26 · Avery Stone, lap 2?');
  await window.getByRole('button', { name: 'Save this reading (Enter)' }).click();
  await expect(lastCard).toContainText(/Last card saved: 26 · .+ · Lap 2/);
});
