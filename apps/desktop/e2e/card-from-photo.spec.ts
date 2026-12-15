import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { REGIONAL_16, syntheticCard } from '@tscore/vision';
import { launchApp, type Launched } from './app';
import { choosePhoto } from './photo-files';

// A card type from one photo of a blank card (#186), on the card tScore draws, read at the scan
// desk like any card type. Invented riders only.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

async function accessible(when: string) {
  await window.mouse.move(700, 20);
  // Let transitions finish, so colours are measured as shown.
  await window.waitForTimeout(300);
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    when,
  ).toEqual([]);
}

const status = () => window.getByRole('status').filter({ hasText: /./ }).first();
const nav = () => window.getByRole('navigation', { name: 'Event' });

/** Open the one-photo route and show it the drawn blank card. */
async function photographDrawnBlank(check = false) {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  await expect(
    window.getByRole('heading', { name: 'Add a card type from one photo', level: 2 }),
  ).toBeVisible();
  if (check) await accessible('One photo: take the picture');
  await window.getByRole('button', { name: 'Practise with a drawn card' }).click();
  await expect(
    window.getByRole('heading', {
      name: '16 sections · scores 0 1 | 2 3 5 · punched. Is this right?',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    window.getByRole('img', {
      name: 'The blank card with the rows and score boxes tScore found drawn on it',
    }),
  ).toBeVisible();
}

/** Save the drawn card as a card type named `name`, by Yes. */
async function saveFromPhoto(name: string) {
  await photographDrawnBlank();
  await window.getByLabel('Card type name').fill(name);
  await window.getByRole('button', { name: 'Yes, save it' }).click();
  await expect(status()).toContainText(`Saved ${name}.`);
}

test('a card type from one photo: found, checked on one screen, saved assisted', async () => {
  await photographDrawnBlank(true);
  await expect(
    window.getByText(/^The card is about 3\.4 times as tall as it is wide\./),
  ).toBeVisible();
  for (const [n, score] of [
    [1, '0'],
    [2, '1'],
    [3, '2'],
    [4, '3'],
    [5, '5'],
  ] as const) {
    await expect(window.getByLabel(`Score for box ${n}`)).toHaveValue(score);
  }
  await accessible('One photo: is this right?');

  // Marking style and correction rule: one click each, and the question follows.
  await window.getByText('Hole made with a pen', { exact: true }).click();
  await expect(
    window.getByRole('heading', { name: /scores 0 1 \| 2 3 5 · pen holes\. Is this right\?/ }),
  ).toBeVisible();
  await window.getByText('Punched hole', { exact: true }).click();
  await window.getByRole('radio', { name: 'No corrections' }).check();
  await expect(window.getByRole('radio', { name: 'No corrections' })).toBeChecked();

  // A score corrected: two boxes the same can't be saved.
  await window.getByLabel('Score for box 5').fill('3');
  await expect(window.getByText(/Two boxes have the same score/)).toBeVisible();
  await window.getByLabel('Score for box 5').fill('5');
  await expect(window.getByText(/Two boxes have the same score/)).toHaveCount(0);

  await window.getByLabel('Card type name').fill('Example photo card');
  await window.getByRole('button', { name: 'Yes, save it' }).click();
  await expect(status()).toContainText('Saved Example photo card.');
  await expect(window.getByRole('button', { name: 'Share with the maintainers…' })).toBeVisible();
  await accessible('One photo: saved');

  await window.getByRole('button', { name: 'Done' }).click();
  const imported = window.getByRole('region', { name: 'Imported on this laptop' });
  const row = imported.getByRole('row').filter({ hasText: 'Example photo card' });
  await expect(row).toContainText('16');
  // No saving line under a card type any more (#314): saving is set at the scan desk.
  await expect(row).not.toContainText('You confirm every card');
});

test('Not quite opens Teach a card with what was found, and nothing is saved', async () => {
  await photographDrawnBlank();
  await window.getByLabel('Card type name').fill('Example club card');
  await window.getByRole('button', { name: 'Not quite' }).click();
  await expect(window.getByRole('heading', { name: 'Teach a card', level: 2 })).toBeVisible();
  await expect(window.getByText('From the photo of the blank card')).toBeVisible();
  await expect(window.getByRole('heading', { name: 'Step 4 of 9: Columns' })).toBeVisible();
  await expect(window.getByLabel('Score for column 1')).toHaveValue('0');
  await expect(window.getByLabel('Score for column 5')).toHaveValue('5');
  await accessible('Teach a card, from the photo');

  // Back over the earlier steps: what was found is filled in.
  await window.getByRole('button', { name: 'Previous step', exact: true }).click();
  await window.getByRole('button', { name: 'Previous step', exact: true }).click();
  await expect(window.getByLabel('Card type name')).toHaveValue('Example club card');
  await expect(window.getByLabel('Section rows')).toHaveValue('16');
  await expect(window.getByLabel('Height (mm)')).toHaveValue('147');

  // Nothing was saved.
  await window
    .getByRole('button', { name: /Card types/ })
    .first()
    .click();
  const imported = window.getByRole('region', { name: 'Imported on this laptop' });
  await expect(imported.getByText('No card types imported on this laptop yet.')).toBeVisible();
});

/** A new event that accepts only the card type from the photo, with eleven riders. */
async function eventWithPhotoCard() {
  await window.getByRole('button', { name: 'Card types', exact: true }).click();
  await window.getByRole('button', { name: 'All events', exact: true }).click();
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('2');
  const types = window.getByRole('group', { name: /Card types/ });
  await types.getByRole('checkbox', { name: /^VIC 16 sections/ }).uncheck();
  await expect(types.getByRole('checkbox', { name: 'Example photo card' })).toBeChecked();
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  const csv = join(run.userData, 'riders.csv');
  const riders = Array.from({ length: 11 }, (_, i) => `${i + 1},Avery,Stone${i + 1},Trial 3,,`);
  writeFileSync(
    csv,
    ['Number,Given name,Family name,Class,Club,Competition status', ...riders].join('\r\n') +
      '\r\n',
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 11 riders' }).click();
  await expect(window.getByText('11 riders imported.')).toBeVisible();
}

test('a card type from a photo is confirmed with Enter, and saves by itself once the desk turns automatic saving on', async () => {
  test.setTimeout(120_000);
  await saveFromPhoto('Example photo card');
  await eventWithPhotoCard();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();

  // Off by default: a person confirms the card with Enter.
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await expect(status()).toHaveText(
    'Check the reading against the card. Press Enter to save it, or Esc to read it again.',
    { timeout: 10_000 },
  );
  await window.keyboard.press('Enter');
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText('Last card saved:');
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(status()).toHaveText('Place the next card on the mat.', { timeout: 5_000 });

  // The desk decides, not the card type: a card type added on this laptop saves by itself too.
  const autoSave = window.getByRole('switch', { name: 'Save clear cards automatically' });
  await expect(autoSave).toBeEnabled();
  await autoSave.click({ force: true });
  await expect(autoSave).toBeChecked();
  await accessible('Automatic saving on for a card type added on this laptop');
  const delay = window.getByLabel('After a delay of (seconds)');
  await delay.fill('0');
  await delay.blur();
  await expect(delay).toHaveValue('0');
  const lastCard = window.getByRole('log', { name: 'Last card' });
  const before = await lastCard.innerText();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  // Saved with no Enter: the last card changes to the new one.
  await expect(lastCard).not.toHaveText(before, { timeout: 10_000 });
  await expect(lastCard).toContainText(/Last card saved: \d+ · .+ · Lap \d+/);
});

/** Open the one-photo route, ready for a photo file. */
async function openOnePhoto() {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
}

test('a card with its section column at the left is set up from one photo (#445)', async () => {
  await openOnePhoto();
  const side = { ...REGIONAL_16, rows: 10, cellOffsets: [1.2, 1.9, 2.6, 3.3, 4] };
  await choosePhoto(
    window,
    'side.png',
    syntheticCard(
      {
        punches: [],
        edges: { left: 0.65, right: 4.6, below: 1, above: 3 },
        header: 0,
        columnWidth: 60,
        width: 1000,
        height: 1300,
      },
      side,
    ),
  );
  await expect(
    window.getByRole('heading', {
      name: '10 sections · scores 0 1 2 3 5 · punched. Is this right?',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await accessible('One photo: a column at the left');
});

test('a column partly hidden by glare asks for another photo, not a wrong count (#445)', async () => {
  await openOnePhoto();
  const p = REGIONAL_16.pitch;
  await choosePhoto(
    window,
    'glare.png',
    syntheticCard({
      punches: [],
      columnGlare: { from: 9 * p, to: 17 * p, share: 0.8, fade: 0.5 },
    }),
  );
  await expect(window.getByText(/^Glare hides part of the section column/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(window.getByRole('heading', { name: /Is this right/ })).toHaveCount(0);
  await accessible('One photo: glare hides part of the column');
});
