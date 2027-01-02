import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// Invented riders only. The event starts on the hour at least two hours ago (yesterday, just
// after midnight), and cards are handed in within 25 minutes of the start. So riders are
// always overdue by the time the test looks, at any time of day, and no card crosses midnight.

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
const p = (n: number) => String(n).padStart(2, '0');
/** The event's start: on the hour, at least two hours ago. */
const start = (() => {
  const d = new Date(Date.now() - 2 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return d;
})();
const eventDate = `${start.getFullYear()}-${p(start.getMonth() + 1)}-${p(start.getDate())}`;
/** A time `minutes` after the start, as typed into the app. */
const at = (minutes: number) => `${p(start.getHours())}:${p(minutes)}`;

async function eventEarlier() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill(eventDate);
  await window.getByLabel('Lap 1 starts').fill(at(0));
  await window.getByLabel('Laps for Trial 3').fill('2');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    [
      'Number,Given name,Family name,Class,Club,Competition status',
      '1,Avery,Stone,Trial 3,,',
      '2,Blake,River,Trial 3,,',
      '3,Casey,Hill,Trial 3,,',
      '4,Drew,Field,Minder,,',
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
  await window.getByRole('button', { name: 'Import 4 riders' }).click();
  await expect(window.getByText('4 riders imported.')).toBeVisible();
}

/** Type cards on Manual entry: rider, lap, the time it was handed in. */
async function typeCards(cards: readonly [number, number, string][]) {
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  for (const [number, lap, time] of cards) {
    await rider.fill(String(number));
    await rider.press('Enter');
    await window.getByLabel('Lap L').selectOption(String(lap));
    await window.getByLabel('Card in at').fill(time);
    const scores = window.getByLabel('Scores, section 1 onwards');
    await scores.fill('0000000000');
    await scores.press('Enter');
    await expect(window.getByText(new RegExp(`Saved rider ${number} lap ${lap}`))).toBeVisible();
  }
}

test('who is overdue and still on course follows the cards in, with Mark DNF and Undo', async () => {
  await eventEarlier();
  // Trial 3 laps take 10 minutes (rider 1), so riders 2 and 3 are long overdue.
  await typeCards([
    [1, 1, at(10)],
    [1, 2, at(20)],
    [2, 1, at(10)],
  ]);

  await nav().getByRole('button', { name: 'Progress' }).click();
  await expect(window.getByRole('heading', { name: 'Progress', level: 2 })).toBeVisible();
  const overdue = window.getByRole('region', { name: 'Overdue riders' });
  await expect(overdue).toContainText('Rider 2');
  await expect(overdue).toContainText('no lap 2 card');
  await expect(overdue).toContainText('Rider 3');
  await expect(overdue).toContainText('Trial 3 laps average 10 min');
  await expect(window.getByText('3 of 6')).toBeVisible();
  await expect(window.getByText('3 to go')).toBeVisible();

  // Mark rider 3 DNF, undo it, then mark again.
  const row3 = overdue
    .locator('div')
    .filter({ hasText: /^Rider 3/ })
    .first();
  await row3.getByRole('button', { name: 'Mark DNF…' }).click();
  await row3.getByRole('button', { name: /^Mark DNF( Enter)?$/ }).click();
  await expect(
    window.getByRole('status').filter({ hasText: 'Rider 3 (Casey Hill) marked DNF' }),
  ).toBeVisible();
  await window.getByRole('button', { name: 'Undo' }).click();
  await expect(overdue).toContainText('Rider 3');
  await row3.getByRole('button', { name: 'Mark DNF…' }).click();
  await row3.getByRole('button', { name: /^Mark DNF( Enter)?$/ }).click();
  await expect(overdue).not.toContainText('Rider 3');

  // Still on course: only rider 2 is out.
  await nav().getByRole('button', { name: 'Still on course' }).click();
  const onCourse = window.getByRole('region', { name: 'Riders on course', exact: true });
  await expect(onCourse).toContainText('Blake River');
  await expect(onCourse).toContainText('Lap 1 at');
  await expect(onCourse).toContainText('overdue');
  await expect(onCourse).not.toContainText('Avery Stone');
  const board = window.getByRole('list', { name: "Every rider's state" });
  await expect(board.getByRole('img', { name: 'Rider 1: final card in' })).toBeVisible();
  await expect(board.getByRole('img', { name: 'Rider 2: on course, overdue' })).toBeVisible();
  await expect(board.getByRole('img', { name: 'Rider 3: did not finish' })).toBeVisible();
  await expect(board.getByRole('img', { name: /Rider 4/ })).toHaveCount(0); // minder

  // Rider 2's last card comes in: everyone is accounted for.
  await typeCards([[2, 2, at(25)]]);
  await nav().getByRole('button', { name: 'Still on course' }).click();
  await expect(window.getByText('Everyone is accounted for.', { exact: false })).toBeVisible();
  await window
    .getByRole('button', { name: 'Close the event: check and mark results final' })
    .click();
  await expect(window.getByRole('heading', { name: 'Results', level: 2 })).toBeVisible();
});

test('a rider with no card in can be marked DNS as well as DNF, with Undo', async () => {
  await eventEarlier();
  await typeCards([
    [1, 1, at(10)],
    [1, 2, at(20)],
    [2, 1, at(10)],
  ]);

  await nav().getByRole('button', { name: 'Progress' }).click();
  const overdue = window.getByRole('region', { name: 'Overdue riders' });
  const row = (n: number) =>
    overdue
      .locator('div')
      .filter({ hasText: new RegExp(`^Rider ${n}`) })
      .last();
  // Rider 2 has a card in, so only DNF; rider 3 has none, so DNS too.
  await expect(row(2).getByRole('button', { name: 'Mark DNF…' })).toBeVisible();
  await expect(row(2).getByRole('button', { name: 'Mark DNS…' })).toHaveCount(0);
  await expect(row(3).getByRole('button', { name: 'Mark DNF…' })).toBeVisible();

  await row(3).getByRole('button', { name: 'Mark DNS…' }).click();
  await expect(row(3)).toContainText('Mark rider 3 DNS?');
  // Esc goes back a step; then Enter marks them, with the key shown on the button.
  await window.keyboard.press('Escape');
  await expect(row(3)).not.toContainText('Mark rider 3 DNS?');
  await row(3).getByRole('button', { name: 'Mark DNS…' }).click();
  const confirm = row(3).getByRole('button', { name: /^Mark DNS( Enter)?$/ });
  await expect(confirm).toBeFocused();
  await expect(confirm.getByText('Enter', { exact: true })).toBeVisible();
  // With another rider at the same step, only the one Enter would mark shows the key.
  await row(2).getByRole('button', { name: 'Mark DNF…' }).click();
  await expect(confirm.getByText('Enter', { exact: true })).toBeHidden();
  await window.keyboard.press('Escape');
  await expect(row(2)).not.toContainText('Mark rider 2 DNF?');
  await confirm.focus();
  await window.keyboard.press('Enter');
  await expect(
    window.getByRole('status').filter({ hasText: 'Rider 3 (Casey Hill) marked DNS' }),
  ).toBeVisible();
  await expect(overdue).not.toContainText('Rider 3');
  await expect(window.getByText('0 / 1', { exact: true })).toBeVisible();
  await window.getByRole('button', { name: 'Undo' }).click();
  await expect(overdue).toContainText('Rider 3');

  // Still on course offers it too.
  await nav().getByRole('button', { name: 'Still on course' }).click();
  const onCourse = window.getByRole('region', { name: 'Riders on course', exact: true });
  const casey = onCourse.getByRole('row').filter({ hasText: 'Casey Hill' });
  await casey.getByRole('button', { name: 'Mark DNS…' }).click();
  await casey.getByRole('button', { name: /^Mark DNS( Enter)?$/ }).click();
  const board = window.getByRole('list', { name: "Every rider's state" });
  await expect(board.getByRole('img', { name: 'Rider 3: did not start' })).toBeVisible();
  await expect(
    onCourse
      .getByRole('row')
      .filter({ hasText: 'Blake River' })
      .getByRole('button', { name: 'Mark DNS…' }),
  ).toHaveCount(0);
});

test('Progress marks a rider with only some cards in DNF, from their row, with Enter', async () => {
  await eventEarlier();
  await typeCards([
    [1, 1, at(10)],
    [1, 2, at(20)],
    [2, 1, at(10)],
  ]);
  await nav().getByRole('button', { name: 'Progress' }).click();
  const laps = window.getByRole('region', { name: 'Laps by rider' });
  const row = (n: number) => laps.getByRole('row', { name: new RegExp(`^${n} `) });
  // Every card in: nothing to mark. Some in: DNF only. None in: DNS as well.
  await expect(row(1).getByRole('button')).toHaveCount(0);
  await expect(row(2).getByRole('button')).toHaveText(['Mark DNF…']);
  await expect(row(3).getByRole('button')).toHaveText(['Mark DNS…', 'Mark DNF…']);

  await row(2).getByRole('button', { name: 'Mark DNF…' }).click();
  await expect(row(2)).toContainText('Mark rider 2 DNF?');
  await window.keyboard.press('Enter');
  await expect(row(2)).toHaveAttribute('data-rider-status', 'dnf');
  await expect(row(2).getByRole('button')).toHaveCount(0);
  await window.getByRole('button', { name: 'Undo' }).click();
  await expect(row(2)).not.toHaveAttribute('data-rider-status');
});

test('the Progress and Still on course screens meet WCAG 2.2 AA (automated check)', async () => {
  await eventEarlier();
  await typeCards([[1, 1, at(10)]]);
  for (const page of ['Progress', 'Still on course']) {
    await nav().getByRole('button', { name: page }).click();
    await expect(window.getByRole('heading', { name: page, level: 2 })).toBeVisible();
    await window.mouse.move(700, 20);
    await window.setViewportSize({ width: 1024, height: 700 });
    const results = await new AxeBuilder({ page: window })
      .setLegacyMode(true)
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      results.violations.map(
        (v) => `${page}: ${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
      ),
    ).toEqual([]);
  }
});
