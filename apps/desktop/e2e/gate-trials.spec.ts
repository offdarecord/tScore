import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, openMoreSettings, type Launched } from './app';

// Gate trials (ADR 0018, #475): each section scores the sum of the gates punched, 0 to 11, and
// the highest total wins. Invented riders only. Practice cards stand in for the camera.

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

/** A new gate trial (the usual classes) with riders 7 and 8 in Trial 3. */
async function gateEvent() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Gate Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await openMoreSettings(window);
  await window
    .getByLabel('Type of trial')
    .selectOption({ label: 'Gate trial: highest total wins' });
  await expect(
    window.getByText(/Each section scores the sum of the gates cleared \(0 to 11\)/),
  ).toBeVisible();
  // Folded away again, the line still says it's a gate trial.
  await window.getByRole('button', { name: 'Hide more settings' }).click();
  await expect(window.getByText(/^Gate trial · Numbers from 1 · /)).toBeVisible();
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class\r\n7,Avery,Stone,Trial 3\r\n8,Sam,Specimen,Trial 3\r\n',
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

test('a gate card reads each section as the sum of its gates and always waits for a person; a blank row may be scored 0 (#475)', async () => {
  await gateEvent();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  const read = window.getByRole('region', { name: 'Card read' });
  const lastCard = window.getByRole('log', { name: 'Last card' });

  // Automatic saving on: a gate card still waits for Enter.
  await window.getByRole('switch', { name: 'Save clear cards automatically' }).click();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await expect(read.getByRole('button', { name: 'Save this reading' })).toBeVisible({
    timeout: 10_000,
  });
  await expect(window.getByTestId('auto-save-countdown')).toHaveCount(0);
  // Rows with several gates punched: 1+2+3+5 is 11, 1+3 is 4.
  await expect(read.getByTitle('1 + 2 + 3 + 5')).toHaveCount(2);
  await expect(read.getByTitle('1 + 3')).toHaveCount(2);
  await accessible('Scan desk, a gate card');
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 1/);
  await expect(lastCard).toContainText(' 11 ');
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 5_000,
  });

  // Two rows with nothing punched: 0 is offered, never 5, and only when the desk chooses.
  await window.getByRole('button', { name: 'Practice card with empty rows' }).click();
  await expect(window.getByRole('status').first()).toContainText(
    'Sections 6 and 7 have no punch: missed? Press 0 to score them 0',
    { timeout: 10_000 },
  );
  await expect(
    read.getByRole('button', { name: /^Score sections 6 and 7 as missed: 0/ }),
  ).toBeVisible();
  await window.keyboard.press('5');
  await expect(lastCard).toContainText(/Lap 1/);
  await window.keyboard.press('0');
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 2/);
  await expect(lastCard).toContainText('S6, S7 missed (0)');
});

test('a gate card is typed with a . put in between sections, and results split ties by most 11s (#475)', async () => {
  await gateEvent();
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  await expect(window.getByText(/After a 1, type 0 or 1 for 10 or 11/)).toBeVisible();

  await rider.fill('8');
  await rider.press('Enter');
  await expect(scores).toBeFocused();
  // 6, 0, then 1 1 for 11: tScore puts in each `.`.
  await scores.pressSequentially('6011');
  await expect(scores).toHaveValue('6.0.11.');
  // A 1 waits for the next key; `.` keeps it as 1. A `.` straight after one tScore added adds nothing.
  await scores.pressSequentially('1..3');
  await expect(scores).toHaveValue('6.0.11.1.3.');
  // Typed 1 then 2 is two sections: no section can go past 11. Anything else is shown as wrong.
  await scores.fill('');
  await scores.pressSequentially('12a');
  await expect(scores).toHaveValue('1.2.a');
  await expect(
    window.getByText("a isn't a score (section 3). Use a number from 0 to 11."),
  ).toBeVisible();
  await scores.fill('');
  await scores.pressSequentially('60111.310987');
  await expect(scores).toHaveValue('6.0.11.1.3.10.9.8.7.');
  await scores.pressSequentially('5');
  await expect(scores).toHaveValue('6.0.11.1.3.10.9.8.7.5');
  await expect(window.getByTestId('card-preview')).toContainText('Lap total60');
  await accessible('Manual entry, a gate card');
  await scores.press('Enter');
  await expect(window.getByText('✓ Saved rider 8 lap 1: total 60. Next card.')).toBeVisible();

  // Rider 7: the same total, with fewer 11s, so 8 is ahead on count-back.
  await expect(rider).toHaveValue('');
  await rider.fill('7');
  await rider.press('Enter');
  await expect(scores).toBeFocused();
  await scores.fill('9.9.9.9.9.9.6.0.0.0');
  await scores.press('Enter');
  await expect(window.getByText('✓ Saved rider 7 lap 1: total 60. Next card.')).toBeVisible();

  await nav().getByRole('button', { name: 'Results' }).click();
  const table = window.getByRole('table', { name: /Trial 3/ });
  await expect(table.getByRole('columnheader', { name: '11s', exact: true })).toBeVisible();
  await expect(table.getByRole('columnheader', { name: '0s', exact: true })).toHaveCount(0);
  await expect(table.getByRole('row').nth(1)).toContainText('8');
  await expect(
    window.getByText(/Highest total wins\. Ties are split by most 11s, then most 10s/),
  ).toBeVisible();
  await accessible('Results, a gate trial');
});

test('a penalty takes points off in a gate trial, so it shows as −5 (#475)', async () => {
  await gateEvent();
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  await rider.fill('8');
  await rider.press('Enter');
  await expect(scores).toBeFocused();
  await scores.fill('6.6.6.6.6.6.6.6.6.6');
  await scores.press('Enter');
  await expect(window.getByText('✓ Saved rider 8 lap 1: total 60. Next card.')).toBeVisible();

  await expect(rider).toHaveValue('');
  await rider.fill('8');
  await rider.press('Enter');
  await window.getByRole('button', { name: 'Add penalty…' }).click();
  const form = window.getByRole('region', { name: 'Add penalty' });
  await form.getByLabel('Points').fill('5');
  await form.getByLabel('Reason').selectOption('course_cutting');
  await form.getByRole('button', { name: 'Save penalty' }).click();
  const list = window.getByRole('region', { name: 'Penalties for this rider' });
  await expect(list).toContainText('−5 · Course cutting');
  await expect(list).toContainText("Taken off the rider's total on the results");

  await nav().getByRole('button', { name: 'Results' }).click();
  const row = window
    .getByRole('table', { name: /Trial 3/ })
    .getByRole('row')
    .nth(1);
  await expect(row).toContainText('-5');
  await expect(row).toContainText('55');
});
