import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// Two laps on one card (#513, ADR 0020): lap 2 is punched on the card's rows after lap 1's, and
// one scan saves both laps. Trial 1 rides 3 laps and everyone else 4, so Trial 1's second card
// holds lap 3 alone. Invented riders only. Practice cards stand in for the camera.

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

async function liftOff() {
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 5_000,
  });
}

/**
 * A new event, two laps on one card, every class riding 8-section laps on the 16-row regional
 * card: rider 7 in Trial 2 (4 laps) and rider 8 in Trial 1 (3 laps).
 */
async function twoLapEvent() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  const sections = window.getByLabel(/^Sections per lap for /);
  for (let i = 0; i < (await sections.count()); i++) await sections.nth(i).fill('8');
  await window.getByLabel('Laps for Trial 1', { exact: true }).fill('3');
  await window.getByLabel('Laps for Trial 2', { exact: true }).fill('4');

  // Off by default: a card per lap, as always.
  const twoLaps = window.getByRole('checkbox', { name: 'Two laps on one card' });
  await expect(twoLaps).not.toBeChecked();
  await twoLaps.check();
  // 8 sections fill half the card: lap 2 can only start on row 9, so nothing is asked.
  const where = window.getByRole('radiogroup', { name: /Where is lap 2's section 1 punched/ });
  await expect(where).toHaveCount(0);
  // A shorter lap: where lap 2 starts is asked, never assumed.
  await window.getByLabel('Sections per lap for Trial 2', { exact: true }).fill('6');
  await expect(where).toBeVisible();
  await expect(where.getByRole('radio', { name: 'Row 7, straight after lap 1' })).toBeVisible();
  await expect(
    where.getByRole('radio', { name: "Row 9, the first row of the card's second half" }),
  ).toBeVisible();
  await accessible('Event setup, where lap 2 starts');
  await where.screenshot({ path: test.info().outputPath('two-laps-setup.png') });
  await window.getByLabel('Sections per lap for Trial 2', { exact: true }).fill('8');
  await expect(where).toHaveCount(0);
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(window.getByRole('checkbox', { name: 'Two laps on one card' })).toBeChecked();

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class\r\n7,Avery,Stone,Trial 2\r\n8,Sam,Specimen,Trial 1\r\n',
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
}

test('one scan saves both laps on a card; a lap 2 punch on lap 1’s row and an empty lap 2 wait for a person (#513)', async () => {
  await twoLapEvent();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  const read = window.getByRole('region', { name: 'Card read' });
  const lastCard = window.getByRole('log', { name: 'Last card' });
  const status = window.getByRole('status').first();

  // Rider 7's first card: laps 1 and 2, both read, shown lap by lap, saved together.
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await expect(read.getByRole('button', { name: 'Save this reading' })).toBeVisible({
    timeout: 10_000,
  });
  await expect(read).toContainText(/lap 1–2/);
  await expect(read.getByText('Lap 1', { exact: true })).toBeVisible();
  await expect(read.getByText('Lap 2', { exact: true })).toBeVisible();
  await accessible('Scan desk, a card holding two laps');
  await read.screenshot({ path: test.info().outputPath('two-laps-read.png') });
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 1–2/);
  await expect(lastCard).toContainText(' | ');
  await liftOff();

  // Rider 7's second card (laps 3 and 4): lap 4's section 3 punched on lap 3's row.
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(status).toContainText("Section 3: lap 4's punch looks like it's on lap 3's row.", {
    timeout: 10_000,
  });
  await expect(read).toContainText(
    "Section 3 has two punches on lap 3's row and none on lap 4's. Lap 4 starts on row 9.",
  );
  await expect(read.getByRole('button', { name: /as missed/ })).toHaveCount(0);
  await accessible('Scan desk, a lap 2 punch on lap 1’s row');
  await window.screenshot({ path: test.info().outputPath('two-laps-wrong-row.png') });
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card sent to review: 7 · .+ · Lap 3–4/);
  await liftOff();

  // Rider 8's first card came in with lap 2 not punched: lap 1 is saved alone, lap 2 stays due.
  await window.getByRole('button', { name: 'Practice card with empty rows' }).click();
  await expect(status).toContainText('Lap 2 has no punches.', { timeout: 10_000 });
  await expect(read).toContainText(
    'Lap 2 has no punches: only lap 1 is saved, and lap 2 stays due.',
  );
  await expect(read.getByRole('button', { name: /as missed/ })).toHaveCount(0);
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 8 · .+ · Lap 1/);
  await expect(lastCard).not.toContainText('Lap 1–2');
  await liftOff();

  // The Review queue: lap 3 and lap 4 each, with why.
  await nav()
    .getByRole('button', { name: /Review queue/ })
    .click();
  const lap3 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 3/ });
  const lap4 = window.getByRole('region', { name: /Rider 7 .*day 1 lap 4/ });
  await expect(lap3).toContainText(
    "Section 3: Two laps on one card: the second lap's punch may be on the first lap's row",
  );
  await expect(lap4).toContainText(
    "Section 3: Two laps on one card: the second lap's punch may be on the first lap's row",
  );
  await accessible('Review queue, two laps on one card');

  // Card labels: one per card, and the screen says so.
  await nav().getByRole('button', { name: 'Card labels' }).click();
  await expect(
    window.getByText('One sticky label per card: each card holds two laps'),
  ).toBeVisible();
});
