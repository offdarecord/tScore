import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';
import { saveResultsTo } from './save-results';

// Calling an event early (#164) and class notes on the results (#165). Invented riders only.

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

async function stubDialog(which: 'showOpenDialog' | 'showSaveDialog', path: string) {
  await run.app.evaluate(
    ({ dialog }, [kind, picked]) => {
      if (kind === 'showOpenDialog') {
        dialog.showOpenDialog = (() =>
          Promise.resolve({
            canceled: false,
            filePaths: [picked],
          })) as typeof dialog.showOpenDialog;
      } else {
        dialog.showSaveDialog = (() =>
          Promise.resolve({ canceled: false, filePath: picked })) as typeof dialog.showSaveDialog;
      }
    },
    [which, path] as const,
  );
}

/** Two Trial 3 riders at 10 sections × 4 laps: rider 1 has all 4 laps in, rider 2 laps 1–3. */
async function eventWithCards() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    [
      'Number,Given name,Family name,Class,Club,Competition status',
      '1,Avery,Stone,Trial 3,Example MCC,',
      '2,Blake,River,Trial 3,Example MCC,',
    ].join('\r\n'),
  );
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await stubDialog('showOpenDialog', csv);
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 2 riders' }).click();
  await expect(window.getByText('2 riders imported.')).toBeVisible();

  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  const cards: [number, string][] = [
    [1, '0000000001'],
    [1, '0000000001'],
    [1, '0000000001'],
    [1, '5555555555'],
    [2, '0000000002'],
    [2, '0000000002'],
    [2, '0000000002'],
  ];
  for (const [number, typed] of cards) {
    await rider.fill(String(number));
    await rider.press('Enter');
    await scores.fill(typed);
    await scores.press('Enter');
    await expect(window.getByText(new RegExp(`Saved rider ${number} lap`))).toBeVisible();
  }
}

const waitForModal = () =>
  window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );

test('shortening after cards are in asks why, keeps the lap 4 card uncounted, and notes it on the results', async () => {
  await eventWithCards();

  await nav().getByRole('button', { name: 'Event setup' }).click();
  await window.getByLabel('Laps for Trial 3').fill('3');
  await window.getByRole('button', { name: 'Save changes' }).click();

  const dialog = window.getByRole('dialog', { name: 'Shorten Trial 3 to 3 laps on day 1?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('1 rider already has a card for lap 4 (rider 1).');
  const confirm = dialog.getByRole('button', { name: 'Shorten to 3 laps' });
  await expect(confirm).toBeDisabled();
  await waitForModal();
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .include('.mantine-Modal-content')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  await dialog.getByLabel('The event was called early').check();
  await dialog.getByLabel('Reason (optional)').fill('weather');
  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(window.getByRole('status')).toHaveText('Saved');

  // The lap 4 card is kept, marked not counted.
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  await expect(window.getByText('Not counted: lap cancelled')).toBeVisible();

  // Results use laps 1–3: rider 1 has 3, rider 2 has 6; no card missing.
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByText('All cards are in')).toBeVisible();
  await expect(window.getByText(/10 sections × 3 laps \(shortened from 4\)/)).toBeVisible();
  const rows = window.getByRole('table', { name: 'Trial 3 results' }).getByRole('row');
  await expect(rows.nth(1)).toContainText('1st1Avery Stone');
  await expect(window.getByText(/^Note: Day 1 shortened from 4 laps to 3\./)).toBeVisible();
  await window.getByRole('button', { name: 'Change the note…' }).click();
  const note = window.getByLabel('Note on the results');
  await expect(note).toHaveValue(
    /^Day 1 shortened from 4 laps to 3\. The event was called at the end of lap 3 \(weather, .+\)\. Results use laps 1–3 for day 1\.\n1 lap 4 card handed in before the call is not counted\.$/,
  );

  // The desk words it their own way; the CSV carries it.
  await note.fill('Called early due to rain.');
  await window.getByRole('button', { name: 'Save note' }).click();
  await expect(note).toBeHidden();
  await expect(window.getByText('Note: Called early due to rain.')).toBeVisible();
  const folder = join(run.userData, 'results');
  const files = await saveResultsTo(run, folder, [/^CSV folder: 2/]);
  const csv = files.find((f) => /\d\.csv$/.test(f)) ?? '';
  expect(readFileSync(join(folder, csv), 'utf8')).toContain(
    'Trial 3,Notes,Called early due to rain.',
  );

  // A setup mistake after all: no marker, no note.
  await window.getByRole('button', { name: 'Change the note…' }).click();
  await expect(window.getByRole('button', { name: 'Use suggested text' })).toBeVisible();
  await window.getByRole('button', { name: 'Not a shortened event (setup mistake)' }).click();
  await expect(window.getByLabel('Note on the results')).toHaveValue('');
  await expect(window.getByText(/shortened from 4/)).toHaveCount(0);
  await expect(window.getByRole('button', { name: 'Mark as called early' })).toBeVisible();
});

test('cancelling the question leaves the laps as they were', async () => {
  await eventWithCards();
  await nav().getByRole('button', { name: 'Event setup' }).click();
  await window.getByLabel('Laps for Trial 3').fill('3');
  await window.getByRole('button', { name: 'Save changes' }).click();
  const dialog = window.getByRole('dialog', { name: 'Shorten Trial 3 to 3 laps on day 1?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  // Not saved: the change is still waiting to be saved.
  await expect(window.getByRole('button', { name: 'Save changes' })).toBeEnabled();
  await expect(window.getByRole('status').filter({ hasText: 'Saved' })).toHaveCount(0);
});

test('a penalty on a lap taken away is moved for the desk, or left for them to move', async () => {
  await eventWithCards();
  // Rider 1 gets 10 points on lap 4.
  const pickRider1 = async () => {
    await nav().getByRole('button', { name: 'Manual entry' }).click();
    await window.getByLabel('Rider: number or name').fill('1');
    await window.getByLabel('Rider: number or name').press('Enter');
  };
  await pickRider1();
  await window.getByRole('button', { name: 'Add penalty…' }).click();
  const form = window.getByRole('region', { name: 'Add penalty' });
  await form.getByLabel('Points').fill('10');
  await form.getByRole('button', { name: 'Save penalty' }).click();
  const penalties = window.getByRole('region', { name: 'Penalties for this rider' });
  await expect(penalties).toContainText('+10 · Time · lap 4');

  const cutTo = async (laps: string) => {
    await nav().getByRole('button', { name: 'Event setup' }).click();
    await window.getByLabel('Laps for Trial 3').fill(laps);
    await window.getByRole('button', { name: 'Save changes' }).click();
    const dialog = window.getByRole('dialog', { name: /Shorten Trial 3/ });
    await expect(dialog).toContainText('Rider 1: 10 points, Time, day 1 lap 4');
    await dialog.getByLabel('The event was called early').check();
    return dialog;
  };

  // They'll do it: the penalty stays on lap 4, and Manual entry says so.
  let dialog = await cutTo('3');
  await expect(dialog.getByLabel('Move for me')).toBeChecked();
  await dialog.getByLabel("I'll do it myself").check();
  await waitForModal();
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .include('.mantine-Modal-content')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  await dialog.getByRole('button', { name: 'Shorten to 3 laps' }).click();
  await expect(dialog).toBeHidden();
  await pickRider1();
  await expect(penalties).toContainText('This lap no longer counts, but the penalty does.');

  // Cut again, and tScore moves it.
  dialog = await cutTo('2');
  await expect(dialog).toContainText('Day 1: to lap 2, the last lap left.');
  await dialog.getByRole('button', { name: 'Shorten to 2 laps' }).click();
  await expect(dialog).toBeHidden();
  await pickRider1();
  await expect(penalties).toContainText('+10 · Time · lap 2');
  await expect(penalties).not.toContainText('no longer counts');
});
