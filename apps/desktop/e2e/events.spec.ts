import { existsSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, openMoreSettings, type Launched } from './app';

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

/** Fill in the new-event form's required fields. */
async function fillNewEvent(page: Page, name = 'Example Club Trial', date = '2027-02-06') {
  await page.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(page);
  await page.getByRole('button', { name: 'Add the usual classes' }).click();
  await expect(page.getByRole('heading', { name: 'New event', level: 1 })).toBeVisible();
  await page.getByLabel('Event name').fill(name);
  await page.getByLabel(/^Date\b/).fill(date);
}

const eventFile = (code: string, date = '2027-02-06') =>
  join(run.eventsDir, `${date} ${code}`, 'event.sqlite');

test('a new event is set up, saved in its own folder, and opened', async () => {
  await fillNewEvent(window);
  // The code is suggested from the name.
  await expect(window.getByLabel('Event code')).toHaveValue('ECT');
  await window.getByRole('button', { name: 'Create event' }).click();

  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  const nav = window.getByRole('navigation', { name: 'Event' });
  await expect(nav.getByText('Example Club Trial')).toBeVisible();
  await expect(nav.getByText('ECT · Sat 6 Feb 2027')).toBeVisible();
  await expect(window).toHaveTitle('Example Club Trial – tScore');
  expect(existsSync(eventFile('ECT'))).toBe(true);
});

test('says what to fix, in plain words, and saves nothing until it is fixed', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel(/^Date\b/).fill('');
  await window.getByLabel('Sections per lap for Trial 1').fill('17');
  // Card limits show as soon as they're typed.
  await expect(window.getByText('the regional card has only 16 rows')).toBeVisible();

  await window.getByRole('button', { name: 'Create event' }).click();
  const summary = window.getByRole('alert').filter({ hasText: 'Fix these before saving' });
  await expect(summary).toContainText('Give the event a name.');
  await expect(summary).toContainText('The event code needs 2 to 16 capital letters');
  await expect(summary).toContainText('Choose the date.');
  await expect(summary).toContainText('Trial 1 has 17 sections');
  expect(existsSync(run.eventsDir)).toBe(false);

  await window.getByLabel('Event name').fill('Winter Round 2');
  await window.getByLabel(/^Date\b/).fill('2027-06-13');
  await window.getByLabel('Sections per lap for Trial 1').fill('12');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  expect(existsSync(eventFile('WR2', '2027-06-13'))).toBe(true);
});

test('changes to the setup are kept, and the event is in the recent list after a restart', async () => {
  await fillNewEvent(window);
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  const save = window.getByRole('button', { name: 'Save changes' });
  await expect(save).toBeDisabled();
  await window.getByLabel('Laps for Juniors').fill('3');
  await window.getByLabel('Club', { exact: true }).fill('Example Motorcycle Club');
  await window.getByRole('button', { name: 'Add class' }).click();
  await window.getByLabel('Name of class 13').fill('Club Championship');
  await save.click();
  await expect(window.getByRole('status')).toHaveText('Saved');

  await run.app.close();
  run = await launchApp(run);
  ({ window } = run);

  await expect(window.getByRole('heading', { name: 'Recent events' })).toBeVisible();
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  await expect(window.getByLabel('Laps for Juniors')).toHaveValue('3');
  await expect(window.getByLabel('Club', { exact: true })).toHaveValue('Example Motorcycle Club');
  await expect(window.getByLabel('Name of Club Championship')).toBeVisible();
});

test('a two-day event asks for each day, with the second day following the first', async () => {
  await fillNewEvent(window, 'State Championship');
  await window.getByLabel('Days').selectOption('2');
  await expect(window.getByLabel('Day 2 date')).toHaveValue('2027-02-07');
  await window.getByLabel('Laps for Juniors on day 2').fill('2');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(window.getByLabel('Laps for Juniors on day 2')).toHaveValue('2');
  await expect(window.getByLabel('Laps for Juniors on day 1')).toHaveValue('4');
});

test('sections and laps are set for every class at once, then changed for one', async () => {
  await fillNewEvent(window);
  await window.getByLabel('Add a class from the list').selectOption('Minder');
  const classes = window.getByRole('region', { name: 'Classes' });
  const all = classes.getByRole('row', { name: /^All classes/ });
  await expect(all).toContainText('Type a number here to change every class.');

  const lapsBox = () => window.getByLabel('Laps for Trial 1').boundingBox();
  const wasAt = (await lapsBox())?.x;

  // From the keyboard: a number, Tab, a number.
  await window.getByLabel('Sections per lap for All classes').focus();
  await window.keyboard.type('8');
  await window.keyboard.press('Tab');
  await window.keyboard.type('5');
  await window.keyboard.press('Tab');
  await expect(window.getByLabel('Sections per lap for Trial 1')).toHaveValue('8');
  await expect(window.getByLabel('Laps for Sub Junior')).toHaveValue('5');
  await expect(window.getByLabel('Laps for Minder')).toHaveValue('0');
  await expect(all).toContainText('12 classes set to 5 laps. Classes with 0 laps are left alone.');

  // What it says never moves the boxes sideways.
  expect((await lapsBox())?.x).toBeCloseTo(wasAt ?? 0, 0);

  // Then the exceptions, named in the top row.
  await window.getByLabel('Laps for Trial 1').fill('4');
  await window.getByLabel('Laps for Juniors').fill('4');
  await expect(all).toContainText('Trial 1 and Juniors: 4 laps');
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  // Setting them all again says which exceptions went, and Undo brings those back.
  await window.getByLabel('Laps for All classes').fill('3');
  await expect(all).toContainText('12 classes set to 3 laps, including Trial 1 and Juniors.');
  await all.getByRole('button', { name: 'Undo' }).click();
  await expect(window.getByLabel('Laps for Trial 1')).toHaveValue('4');
  await expect(window.getByLabel('Laps for Trial 2')).toHaveValue('5');
  await expect(all).toContainText('Trial 1 and Juniors: 4 laps');

  // 0 laps would score nobody: nothing changes.
  await window.getByLabel('Laps for All classes').fill('0');
  await expect(all).toContainText('Type a whole number, 1 or more.');
  await expect(window.getByLabel('Laps for Trial 2')).toHaveValue('5');

  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(window.getByLabel('Laps for All classes')).toHaveValue('5');
  await expect(window.getByLabel('Laps for Juniors')).toHaveValue('4');
});

test('"All events" closes the event and goes back to the start screen', async () => {
  await fillNewEvent(window);
  await window.getByRole('button', { name: 'Create event' }).click();
  await window.getByRole('button', { name: 'All events' }).click();
  await expect(window.getByRole('heading', { name: 'Recent events' })).toBeVisible();
  await expect(window).toHaveTitle('tScore');
});

test('"Open event file…" opens an event chosen in the file dialog', async () => {
  await fillNewEvent(window);
  await window.getByRole('button', { name: 'Create event' }).click();
  await window.getByRole('button', { name: 'All events' }).click();

  // Stand in for the Windows file dialog: the desk picks the event's file.
  const file = eventFile('ECT');
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, file);
  await window.getByRole('button', { name: 'Open event file…' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
});

test('a file that is not an event is refused with a plain message', async () => {
  await run.app.evaluate(
    ({ dialog }, picked) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
    },
    join(run.userData, 'not-an-event', 'event.sqlite'),
  );
  await window.getByRole('button', { name: 'Open event file…' }).click();
  const alert = window.getByRole('alert').filter({ hasText: "The event didn't open" });
  await expect(alert).toContainText('No tScore event in this folder');
  await expect(alert).toContainText('TS-DB-001');
});

test('the event setup screen meets WCAG 2.2 AA (automated accessibility check)', async () => {
  await fillNewEvent(window);
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} element(s))`),
  ).toEqual([]);
});

test('a new event starts with no classes; the usual ones and single ones are added (#380)', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  const classes = window.getByRole('region', { name: 'Classes' });
  await expect(classes.getByText('No classes yet.', { exact: false })).toBeVisible();
  await expect(classes.getByRole('table')).toBeHidden();
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  // No classes: nothing is saved, and the desk is told why.
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('alert')).toContainText('Add at least one class.');

  // One at a time from the list, in results order.
  const pick = window.getByLabel('Add a class from the list');
  await pick.selectOption('Minder');
  await pick.selectOption('Trial 3');
  const names = classes.getByRole('textbox', { name: /^Name of (?!section)/ });
  await expect(names).toHaveCount(2);
  expect(await names.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).toEqual([
    'Trial 3',
    'Minder',
  ]);
  await expect(pick.locator('option', { hasText: 'Trial 3' })).toHaveCount(0);

  // Then the usual ones, around what's there.
  await classes.getByRole('button', { name: 'Add the usual classes' }).click();
  expect(await names.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value))).toEqual([
    'Trial 1',
    'Trial 2',
    'Trial 3',
    'Trial 4 Plus',
    'Trial 4',
    'Trial 5',
    'Masters',
    'Veterans',
    'Twinshock',
    'Classic',
    'Juniors',
    'Sub Junior',
    'Minder',
  ]);
  await expect(classes.getByRole('button', { name: 'Add the usual classes' })).toBeHidden();
  await expect(window.getByLabel('Laps for Minder')).toHaveValue('0');
  await expect(window.getByLabel('Sub Junior is a junior class')).toBeChecked();

  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(window.getByLabel('Name of Minder')).toBeVisible();
});

test('settings a club rarely changes are folded into a line, which opens when one is wrong', async () => {
  await fillNewEvent(window);
  const line = window.getByText(
    'Normal trial · Numbers from 1 · Overdue after 30 min · Printed in English · Australia (Sat 6 Feb 2027)',
  );
  await expect(line).toBeVisible();
  await expect(window.getByLabel('Overdue after (minutes)')).toHaveCount(0);

  await openMoreSettings(window);
  await expect(line).toHaveCount(0);
  await window.getByLabel('Overdue after (minutes)').fill('45');
  await window.getByLabel('First rider number').fill('');
  await window.getByRole('button', { name: 'Hide more settings' }).click();

  // Leaving the box marked it wrong, so it stays open to be fixed.
  const first = window.getByLabel('First rider number');
  await expect(first).toBeVisible();
  await expect(window.getByRole('button', { name: 'Hide more settings' })).toBeDisabled();
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  await first.fill('100');
  await window.getByRole('button', { name: 'Hide more settings' }).click();
  await expect(window.getByText(/Numbers from 100 · Overdue after 45 min/)).toBeVisible();
});

test("printed dates follow the event's region; screens follow the laptop's (#65)", async () => {
  // Made on an Australian laptop, so it prints Australian dates.
  await fillNewEvent(window);
  await openMoreSettings(window);
  await expect(window.getByLabel('Printing region')).toHaveValue('AU');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  // On an American laptop: the screens show American dates, the event still prints Australian.
  await run.app.close();
  run = await launchApp(run, { TSCORE_TEST_REGION: 'US' });
  ({ window } = run);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  const nav = window.getByRole('navigation', { name: 'Event' });
  await expect(nav.getByText('ECT · Sat Feb 6 2027')).toBeVisible();
  await openMoreSettings(window);
  const region = window.getByLabel('Printing region');
  await expect(region).toHaveValue('AU');
  await expect(region.locator('option:checked')).toHaveText('Australia (Sat 6 Feb 2027)');
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  // A new event on this laptop starts with its region.
  await window.getByRole('button', { name: 'All events' }).click();
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await openMoreSettings(window);
  await expect(window.getByLabel('Printing region')).toHaveValue('US');
});
