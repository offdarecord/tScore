import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

// Invented riders only. DNF and DNS riders stand out wherever riders are listed (#162). The
// styling is checked by its data attribute, never by a colour value.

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
/** A day as YYYY-MM-DD, in the laptop's time zone: today, or `offset` days from it. */
const today = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

async function accessible(name: string) {
  await window.mouse.move(700, 20);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${name}: ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);
}

/** A one-day event today, or (`twoDays`) a two-day event whose second day is today. */
async function eventWithRiders(twoDays = false) {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  if (twoDays) {
    await window.getByLabel('Days').selectOption('2');
    await window.getByLabel('Day 1 date').fill(today(-1));
    await window.getByLabel('Day 2 date').fill(today());
    for (const day of [1, 2]) {
      await window.getByLabel(`Day ${day}: lap 1 starts`).fill('00:00');
      await window.getByLabel(`Laps for Trial 3 on day ${day}`).fill('2');
    }
  } else {
    await window.getByLabel(/^Date\b/).fill(today());
    await window.getByLabel('Lap 1 starts').fill('00:00');
    await window.getByLabel('Laps for Trial 3').fill('2');
  }
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    [
      'Number,Given name,Family name,Class,Club,Competition status',
      '1,Avery,Stone,Trial 3,,',
      '2,Blake,River,Trial 3,,',
      '3,Casey,Hill,Trial 3,,NC',
    ].join('\r\n'),
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 3 riders' }).click();
  await expect(window.getByText('3 riders imported.')).toBeVisible();
}

async function setStatus(number: number, status: string) {
  await window.getByRole('button', { name: `Change rider ${number}` }).click();
  const dialog = window.getByRole('dialog');
  await dialog.getByLabel('Riding status').selectOption(status);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
}

const row = (number: number) =>
  window
    .getByRole('region', { name: 'Rider list' })
    .getByRole('row', { name: new RegExp(`^${number} `) });

test('DNF and DNS riders stand out on Riders, Progress and Still on course', async () => {
  await eventWithRiders();
  await expect(row(1)).not.toHaveAttribute('data-rider-status');
  await expect(window.getByText(/did not start, .* did not finish/)).toHaveCount(0);

  // Marked at once, each with its own look and the status words still there.
  await setStatus(2, 'Did not finish');
  await expect(row(2)).toHaveAttribute('data-rider-status', 'dnf');
  await expect(row(2).locator('[data-status-badge="dnf"]')).toHaveText('Did not finish');
  await setStatus(3, 'Did not start');
  await expect(row(3)).toHaveAttribute('data-rider-status', 'dns');
  await expect(row(3).locator('[data-status-badge="dns"]')).toHaveText('Did not start');
  await expect(row(1)).not.toHaveAttribute('data-rider-status');
  await expect(window.getByText('1 did not start, 1 did not finish.')).toBeVisible();
  await accessible('Riders (Light)');

  // The same look on Progress and Still on course.
  await nav().getByRole('button', { name: 'Progress' }).click();
  await expect(window.getByRole('heading', { name: 'Progress', level: 2 })).toBeVisible();
  const laps = window.getByRole('region', { name: 'Laps by rider' });
  await expect(laps.getByRole('row', { name: /^2 / })).toHaveAttribute('data-rider-status', 'dnf');
  await expect(laps.getByRole('row', { name: /^3 / })).toHaveAttribute('data-rider-status', 'dns');
  await expect(laps.getByRole('row', { name: /^1 / })).not.toHaveAttribute('data-rider-status');
  await accessible('Progress (Light)');

  await nav().getByRole('button', { name: 'Still on course' }).click();
  const board = window.getByRole('list', { name: "Every rider's state" });
  await expect(board.getByRole('img', { name: 'Rider 2: did not finish' })).toHaveAttribute(
    'data-rider-status',
    'dnf',
  );
  await expect(board.getByRole('img', { name: 'Rider 3: did not start' })).toHaveAttribute(
    'data-rider-status',
    'dns',
  );
  await accessible('Still on course (Light)');

  // Dark mode: every screen still meets AA with the tints and badges.
  await window
    .getByRole('radiogroup', { name: 'Colour scheme' })
    .getByText('Dark', { exact: true })
    .click();
  await accessible('Still on course (Dark)');
  await nav().getByRole('button', { name: 'Progress' }).click();
  await expect(window.getByRole('heading', { name: 'Progress', level: 2 })).toBeVisible();
  await accessible('Progress (Dark)');
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await expect(row(2)).toHaveAttribute('data-rider-status', 'dnf');
  await accessible('Riders (Dark)');

  // Back to riding: the row is ordinary again at once.
  await setStatus(2, 'Riding');
  await expect(row(2)).not.toHaveAttribute('data-rider-status');
  await expect(row(2).locator('[data-status-badge]')).toHaveCount(0);
  await expect(window.getByText('1 did not start, 0 did not finish.')).toBeVisible();
});

test('on a two-day event, a rider who didn’t finish day 1 rides day 2 and is unplaced overall (#416)', async () => {
  await eventWithRiders(true);

  // DNF is for a day: today (day 2) is ticked to start with; this rider retired yesterday.
  await window.getByRole('button', { name: 'Change rider 2' }).click();
  const dialog = window.getByRole('dialog');
  await dialog.getByLabel('Riding status').selectOption('Did not finish');
  const days = dialog.getByRole('group', { name: "Days they didn't finish" });
  await expect(days.getByRole('checkbox', { name: /^Day 2/ })).toBeChecked();
  await expect(days.getByRole('checkbox', { name: /^Day 1/ })).not.toBeChecked();
  await days.getByRole('checkbox', { name: /^Day 2/ }).uncheck();
  await expect(dialog.getByText('Tick at least one day.')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
  await days.getByRole('checkbox', { name: /^Day 1/ }).check();
  await accessible('Rider dialog, days not finished');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(row(2).locator('[data-status-badge="dnf"]')).toHaveText('Did not finish day 1');

  // Day 2 (today): they're back on course, so the desk can mark another rider DNF for today.
  await nav().getByRole('button', { name: 'Still on course' }).click();
  const board = window.getByRole('list', { name: "Every rider's state" });
  await expect(board.getByRole('img', { name: /^Rider 2: / })).not.toHaveAttribute(
    'data-rider-status',
  );
  const out = window.getByRole('row', { name: /Avery Stone/ });
  await out.getByRole('button', { name: 'Mark DNF…' }).click();
  await out.getByRole('button', { name: 'Mark DNF', exact: true }).click();
  await expect(window.getByText(/Rider 1 .* marked DNF/)).toBeVisible();
  await expect(board.getByRole('img', { name: 'Rider 1: did not finish' })).toHaveAttribute(
    'data-rider-status',
    'dnf',
  );

  // Day 1 on Progress: rider 2 is DNF that day, rider 1 isn't.
  await nav().getByRole('button', { name: 'Progress' }).click();
  await window.getByLabel('Day', { exact: true }).selectOption('Day 1');
  const laps = window.getByRole('region', { name: 'Laps by rider' });
  await expect(laps.getByRole('row', { name: /^2 / })).toHaveAttribute('data-rider-status', 'dnf');
  await expect(laps.getByRole('row', { name: /^1 / })).not.toHaveAttribute('data-rider-status');

  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await expect(row(1).locator('[data-status-badge="dnf"]')).toHaveText('Did not finish day 2');

  // Results: both unplaced, each saying which day.
  await nav().getByRole('button', { name: 'Results' }).click();
  const table = window.getByRole('table', { name: /Trial 3/ });
  // Each still owes the other day's cards, so the note also says which laps are awaited.
  await expect(table.getByRole('row', { name: /Blake River/ })).toContainText('DNF day 1');
  await expect(table.getByRole('row', { name: /Avery Stone/ })).toContainText('DNF day 2');
  await accessible('Results with DNF days');
});
