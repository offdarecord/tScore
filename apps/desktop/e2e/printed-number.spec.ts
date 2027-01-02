import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, confirmReading, launchApp, type Launched } from './app';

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
async function deskWithTwoRiders(second = 62) {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n' +
      '26,Avery,Stone,Trial 3,,\r\n' +
      `${second},Blake,Rivers,Trial 3,,\r\n`,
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

/**
 * Choose the lap with its number key, unless the label's printed lap read (it depends on how
 * this computer draws Arial).
 */
async function chooseLap(lap: string) {
  const radio = window
    .getByRole('radiogroup', { name: 'Lap L' })
    .getByRole('radio', { name: lap, exact: true });
  await expect(radio).toBeAttached();
  if (!(await radio.isChecked())) await window.keyboard.press(lap);
  await expect(radio).toBeChecked();
}

test('a label with only its printed number suggests the rider, and nothing is saved until Enter', async () => {
  await deskWithTwoRiders();
  await window.getByRole('button', { name: 'Practice card with only a printed number' }).click();

  // The rider is suggested from the printed number, and the reading waits.
  const status = window.getByRole('status').first();
  await expect(status).toContainText('Is this card 26 · Avery Stone', { timeout: 10_000 });
  await chooseLap('1');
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
  // Read again for that rider, whose lap isn't known until it's chosen.
  await expect(window.getByRole('region', { name: 'Card read' })).toContainText(other.name, {
    timeout: 10_000,
  });
  await expect(window.getByRole('button', { name: 'Save this reading' })).toBeDisabled();
  await chooseLap('1');
  await confirmReading(window);
  await expect(lastCard).toContainText(new RegExp(`Last card saved: ${other.n} · `), {
    timeout: 10_000,
  });
  await expect(window.getByText(/printed number 2 \(100%, 1 changed\)/)).toBeVisible();
});

test('a QR code that reads while the desk is asking takes over from the printed number', async () => {
  await deskWithTwoRiders();
  const status = window.getByRole('status').first();
  await window.getByRole('button', { name: 'Practice card with only a printed number' }).click();
  await expect(status).toContainText('Is this card 26 · Avery Stone', { timeout: 10_000 });
  // The same card, its QR code now clear: no question left, only the reading to confirm.
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await expect(status).not.toContainText('Is this card', { timeout: 10_000 });
  await expect(window.getByRole('radiogroup', { name: 'Lap L' })).toHaveCount(0);
  await expect(window.getByText(/Last card saved/)).toHaveCount(0);
  await confirmReading(window);
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText(
    /Last card saved: 26 · .+ · Lap 1/,
  );
  await expect(window.getByText(/QR code 1 \(100%\)/)).toBeVisible();
  // The log says it took more than one look (#595).
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'))
    .toMatch(/card scanned \{[^}]*labelTries\W+([2-9]|\d\d)/);
});

test('the lap of a card whose QR code did not read can be changed, and a lap already in is shown as saved (#408)', async () => {
  await deskWithTwoRiders();
  const status = window.getByRole('status').first();
  const lastCard = window.getByRole('log', { name: 'Last card' });
  const practice = window.getByRole('button', { name: 'Practice card with only a printed number' });
  await practice.click();
  await expect(status).toContainText('Is this card 26 · Avery Stone', { timeout: 10_000 });
  await chooseLap('1');
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 26 · .+ · Lap 1/);
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(status).toHaveText('Place the next card on the mat.', { timeout: 5_000 });

  // Rider 26's next card: lap 2, from its label or chosen.
  await practice.click();
  await expect(status).toContainText('Is this card 26 · Avery Stone', { timeout: 10_000 });
  await chooseLap('2');
  const reading = window.getByRole('region', { name: 'Card read' });
  const lap = window.getByRole('radiogroup', { name: 'Lap L' });
  await expect(lap.getByRole('radio', { name: '2' })).toBeChecked();

  // L steps the lap; round past the last lap back to lap 1, which is already in.
  await window.keyboard.press('l');
  await expect(reading).toContainText('lap 3');
  await window.keyboard.press('l');
  await window.keyboard.press('l');
  await expect(
    window.getByRole('region', { name: 'Already saved: rider 26, lap 1' }),
  ).toBeVisible();
  // Enter never saves over it; choosing lap 2 again does.
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 26 · .+ · Lap 1/);
  await lap.getByText('2', { exact: true }).click();
  await expect(status).toContainText('Is this card 26 · Avery Stone, lap 2?');
  await window.getByRole('button', { name: 'Save this reading' }).click();
  await expect(lastCard).toContainText(/Last card saved: 26 · .+ · Lap 2/);
});

test('a card with no label asks for the rider, then the lap, and never saves a lap nobody chose', async () => {
  // Riders 2 and 26: "2" may be the start of 26, so it isn't taken for rider 2.
  await deskWithTwoRiders(2);
  const status = window.getByRole('status').first();
  const lastCard = window.getByRole('log', { name: 'Last card' });
  const practice = window.getByRole('button', { name: 'Practice card with no label' });
  const read = window.getByRole('region', { name: 'Card read' });
  const whose = window.getByRole('region', { name: 'Whose card is this?' });
  const find = window.getByLabel('Rider for a card with no label: number or name');
  const save = window.getByRole('button', { name: 'Save this reading' });
  const lap = window.getByRole('radiogroup', { name: 'Lap L' });

  // The scores show, and the cursor is already in the rider box.
  await practice.click();
  await expect(whose).toBeVisible({ timeout: 10_000 });
  await expect(status).toContainText("Can't read the label");
  await expect(window.getByTestId('whose-card-scores')).toHaveText(/^[0-5]( [0-5])+$/);
  await expect(find).toBeFocused();
  await expect(find).toBeInViewport({ ratio: 1 });
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await window.screenshot({ path: test.info().outputPath('whose-card.png') });

  await window.keyboard.type('2');
  await window.waitForTimeout(1_500);
  await expect(read).toHaveCount(0);
  await window.keyboard.type('6');
  await expect(read).toContainText('Avery Stone · lap ?', { timeout: 10_000 });

  // No lap is chosen: Enter, R and the button save nothing. The cursor has left the rider box.
  await expect(find).not.toBeFocused();
  await expect(status).toContainText('Which lap is this card?');
  await expect(lap.getByRole('radio', { checked: true })).toHaveCount(0);
  await expect(save).toBeDisabled();
  await window.screenshot({ path: test.info().outputPath('which-lap.png') });
  await window.keyboard.press('Enter');
  await window.keyboard.press('Enter');
  await window.keyboard.press('r');
  await expect(window.getByText(/Last card saved/)).toHaveCount(0);

  // The lap's number chooses it, then Enter saves it.
  await window.keyboard.press('2');
  await expect(read).toContainText('lap 2');
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 26 · .+ · Lap 2/);
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(status).toHaveText('Place the next card on the mat.', { timeout: 5_000 });

  // L works straight after the number, with no Enter: the next lap due is 1.
  await practice.click();
  await expect(find).toBeFocused({ timeout: 10_000 });
  await window.keyboard.type('26');
  await expect(read).toContainText('Avery Stone · lap ?', { timeout: 10_000 });
  await window.keyboard.press('l');
  await expect(read).toContainText('lap 1');
  await expect(find).toHaveValue('26');

  // Lifted off without saving: the next card isn't given this one's rider.
  await window.getByRole('button', { name: 'Read again' }).click();
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(find).toHaveValue('', { timeout: 5_000 });
});
