import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// Keeping live events out of synced folders (#168). A pretend laptop in a temporary folder:
// OneDrive at <root>/OneDrive, Documents inside it, and a home folder beside it. The real
// Documents, OneDrive and registry are never looked at.

interface Laptop {
  readonly root: string;
  readonly oneDrive: string;
  readonly documents: string;
  readonly home: string;
  readonly userData: string;
}

function laptop(): Laptop {
  const root = mkdtempSync(join(tmpdir(), 'tscore-e2e-synced-'));
  const oneDrive = join(root, 'OneDrive');
  return {
    root,
    oneDrive,
    documents: join(oneDrive, 'Documents'),
    home: join(root, 'home'),
    userData: mkdtempSync(join(tmpdir(), 'tscore-e2e-')),
  };
}

/** OneDrive's own variables, pointing at the pretend OneDrive (and nothing else). */
const oneDriveEnv = (l: Laptop) => ({
  OneDrive: l.oneDrive,
  OneDriveConsumer: l.oneDrive,
  OneDriveCommercial: '',
});

/** tScore as it was before #168: events made in Documents\tScore, inside OneDrive. */
const before = (l: Laptop) =>
  launchApp({ eventsDir: join(l.documents, 'tScore'), userData: l.userData }, oneDriveEnv(l));

/** tScore now, on a laptop whose Documents is in OneDrive. */
const after = (l: Laptop) =>
  launchApp(
    { eventsDir: join(l.documents, 'tScore'), userData: l.userData },
    { ...oneDriveEnv(l), TSCORE_TEST_DOCUMENTS: l.documents, TSCORE_TEST_HOME: l.home },
  );

let run: Launched | undefined;
test.afterEach(async () => {
  await run?.app.close();
  run = undefined;
});

async function newEvent(window: Page) {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
}

const checkItem = (window: Page, title: string) =>
  window
    .getByRole('region', { name: 'Checks' })
    .getByRole('listitem')
    .filter({ has: window.getByText(new RegExp(`^${title} \\(`)) });

/** Make an event in OneDrive the way tScore used to, then close. */
async function eventInOneDrive(l: Laptop) {
  run = await before(l);
  await newEvent(run.window);
  await run.app.close();
  run = undefined;
}

test('an event in a synced folder still opens, with a warning and a Pre-event check flag', async () => {
  const l = laptop();
  run = await before(l);
  const { window } = run;
  await newEvent(window);

  const warning = window.getByRole('alert').filter({ hasText: 'This event is saved in OneDrive' });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText('Scoring still works.');

  await window
    .getByRole('navigation', { name: 'Event' })
    .getByRole('button', { name: 'Pre-event check' })
    .click();
  await expect(checkItem(window, 'Not in a synced folder')).toContainText(
    "Saved in OneDrive, which can damage an event file while you're scoring.",
  );

  await warning.getByRole('button', { name: 'Dismiss' }).click();
  await expect(warning).toBeHidden();
});

test('with Documents in OneDrive, tScore offers to move events once, and remembers "Not now"', async () => {
  const l = laptop();
  await eventInOneDrive(l);

  run = await after(l);
  let window = run.window;
  const dialog = window.getByRole('dialog', { name: 'Move your events out of OneDrive?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(`Move them to ${join(l.home, 'tScore')}?`);
  await expect(dialog).toContainText('Backups will still go to OneDrive.');
  await expect(dialog).toContainText('1 event to move.');

  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} element(s))`),
  ).toEqual([]);

  await dialog.getByRole('button', { name: 'Not now' }).click();
  await expect(dialog).toBeHidden();
  // New events now go in the home folder.
  await expect(
    window.getByText(`New events are saved in ${join(l.home, 'tScore')}.`),
  ).toBeVisible();
  await run.app.close();

  // Next start: not asked again, the event still opens where it is, and Manage events still
  // offers the move.
  run = await after(l);
  window = run.window;
  await expect(window.getByRole('heading', { name: 'Events', level: 2 })).toBeVisible();
  await expect(window.getByRole('dialog')).toHaveCount(0);
  await window.getByRole('button', { name: 'Manage events' }).click();
  await expect(window.getByText('1 event still in OneDrive')).toBeVisible();
  await expect(window.getByRole('button', { name: 'Move events' })).toBeVisible();
  expect(readdirSync(join(l.documents, 'tScore'))).toHaveLength(1);
});

test('moving events copies them out of OneDrive, and they open from the new place', async () => {
  const l = laptop();
  await eventInOneDrive(l);
  const folder = readdirSync(join(l.documents, 'tScore'))[0] ?? '';
  expect(folder).not.toBe('');

  run = await after(l);
  const { window } = run;
  const dialog = window.getByRole('dialog', { name: 'Move your events out of OneDrive?' });
  await dialog.getByRole('button', { name: 'Move events' }).click();
  await expect(dialog.getByRole('status')).toContainText(
    `Moved 1 event to ${join(l.home, 'tScore')}.`,
  );
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();

  expect(existsSync(join(l.home, 'tScore', folder, 'event.sqlite'))).toBe(true);
  expect(existsSync(join(l.documents, 'tScore', folder))).toBe(false);

  // The recent list found it in its new place.
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(window.getByText('This event is saved in OneDrive')).toHaveCount(0);
  const card = window.getByRole('region', { name: 'Copies of this event' });
  await card.getByText('On this laptop', { exact: true }).hover();
  await expect(window.getByRole('tooltip')).toHaveText(join(l.home, 'tScore', folder));
  // Backups are copied to Documents, which OneDrive keeps: off this laptop, named (#307).
  await expect(card).toContainText('OneDrive · gets every backup');
  await expect(card.getByTestId('backup-verdict')).toContainText('Copied off this laptop');
  await expect(card.getByRole('button', { name: 'Add USB or drive…' })).toBeVisible();
  await card.getByRole('button', { name: 'Back up now' }).click();
  await expect(window.getByText('Backup made.')).toBeVisible();
  await expect(card).toContainText(/OneDrive · last \d\d:\d\d/);
  await card.getByText('Off this laptop', { exact: true }).hover();
  await expect(window.getByRole('tooltip')).toHaveText(join(l.documents, 'tScore backups'));
  expect(readdirSync(join(l.documents, 'tScore backups', folder))).toHaveLength(1);

  await window
    .getByRole('navigation', { name: 'Event' })
    .getByRole('button', { name: 'Pre-event check' })
    .click();
  await expect(checkItem(window, 'Not in a synced folder')).toContainText(
    'Saved on this laptop, in a folder nothing syncs to the cloud.',
  );
});

test('About lists the events folder in the home folder, and the cloud-backups folder (#388)', async () => {
  const l = laptop();
  run = await after(l);
  const { window } = run;
  await window.getByRole('button', { name: 'About' }).click();
  const places = window
    .getByRole('dialog', { name: 'About tScore' })
    .getByRole('region', { name: 'Where tScore keeps things' });
  await expect(places.getByTestId(/^about-place-/)).toHaveCount(4);
  await expect(places.getByTestId('about-events-path')).toHaveText(join(l.home, 'tScore'));
  await expect(places.getByTestId('about-backups-path')).toHaveText(
    join(l.documents, 'tScore backups'),
  );
  await expect(places.getByRole('button', { name: 'Open folder: Cloud backups' })).toBeVisible();
});

test('if a move fails, nothing is moved and the desk is told plainly', async () => {
  const l = laptop();
  await eventInOneDrive(l);
  const good = readdirSync(join(l.documents, 'tScore'))[0] ?? '';
  // A second event folder whose file is damaged: the good one copies, then this one fails.
  const bad = join(l.documents, 'tScore', '2027-03-06 BAD');
  mkdirSync(bad);
  writeFileSync(join(bad, 'event.sqlite'), 'not an event file '.repeat(100));

  run = await after(l);
  const { window } = run;
  const dialog = window.getByRole('dialog', { name: 'Move your events out of OneDrive?' });
  await expect(dialog).toContainText('2 events to move.');
  await dialog.getByRole('button', { name: 'Move events' }).click();
  const error = dialog.getByRole('alert');
  await expect(error).toContainText("Your events weren't moved");
  await expect(error).toContainText('2027-03-06 BAD');
  await expect(error).toContainText(
    `Nothing was changed: they're all still in ${join(l.documents, 'tScore')}.`,
  );
  await dialog.getByRole('button', { name: 'Done' }).click();

  // Both are still where they were, and no copies were left in the home folder.
  expect(existsSync(join(l.documents, 'tScore', good, 'event.sqlite'))).toBe(true);
  expect(existsSync(join(bad, 'event.sqlite'))).toBe(true);
  expect(existsSync(join(l.home, 'tScore')) ? readdirSync(join(l.home, 'tScore')) : []).toEqual([]);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
});
