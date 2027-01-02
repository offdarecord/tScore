import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { chooseCardType, chooseColours, launchApp, type Launched } from './app';

// Invented riders only: two Davids and a Daniel, as in the issue's example.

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
const matchList = () => window.getByRole('listbox', { name: 'Matching riders' });

async function accessible(name: string) {
  // Off the nav button just clicked: its hover colour isn't what's being checked.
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

async function eventWithRiders() {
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
    'Number,Given name,Family name,Class\r\n11,David,Example,Trial 3\r\n12,Daniel,Sample,Trial 4\r\n13,David,Instance,Trial 4\r\n',
  );
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 3 riders' }).click();
  await expect(window.getByText('3 riders imported.')).toBeVisible();
}

/** The highlighted rider: the only option marked selected, and the box's active descendant. */
async function expectHighlight(box: Locator, name: RegExp | null) {
  const selected = matchList().locator('[role="option"][aria-selected="true"]');
  if (name === null) {
    await expect(selected).toHaveCount(0);
    await expect(box).not.toHaveAttribute('aria-activedescendant');
    return;
  }
  await expect(selected).toHaveCount(1);
  await expect(selected).toHaveAccessibleName(name);
  const id = await selected.getAttribute('id');
  await expect(box).toHaveAttribute('aria-activedescendant', id ?? '');
}

interface Screen {
  readonly name: string;
  readonly box: Locator;
  /** Where the screen goes once a rider is picked. */
  readonly afterPick: () => Promise<void>;
}

/** The same keyboard steps on every screen with a rider match list. */
async function keyboardSteps({ name, box, afterPick }: Screen) {
  const list = matchList();
  await expect(box).toHaveRole('combobox');
  await expect(box).toHaveAttribute('aria-expanded', 'false');

  // Typing lists the matches, with nothing highlighted.
  await box.fill('da');
  await expect(list.getByRole('option')).toHaveCount(3);
  await expect(box).toHaveAttribute('aria-expanded', 'true');
  await expect(box).toHaveAttribute('aria-controls', (await list.getAttribute('id')) ?? '');
  await expectHighlight(box, null);

  // Down and Up move the highlight, wrapping at both ends; Home and End jump.
  await box.press('ArrowDown');
  await expectHighlight(box, /11\s*David Example/);
  await box.press('ArrowDown');
  await expectHighlight(box, /12\s*Daniel Sample/);
  await box.press('ArrowDown');
  await box.press('ArrowDown');
  await expectHighlight(box, /11\s*David Example/);
  await box.press('ArrowUp');
  await expectHighlight(box, /13\s*David Instance/);
  await box.press('Home');
  await expectHighlight(box, /11\s*David Example/);
  await box.press('End');
  await expectHighlight(box, /13\s*David Instance/);
  await expect(box).toBeFocused();
  await accessible(`${name}, a rider highlighted`);

  // Typing more resets the highlight, and still narrows the list.
  await box.press('v');
  await expect(box).toHaveValue('dav');
  await expect(list.getByRole('option')).toHaveCount(2);
  await expectHighlight(box, null);

  // Down twice and Enter picks the second match.
  await box.fill('da');
  await box.press('ArrowDown');
  await box.press('ArrowDown');
  await box.press('Enter');
  await expect(box).toHaveValue('12 Daniel Sample');
  await expect(list).toHaveCount(0);
  await afterPick();

  // With nothing highlighted, Enter takes an exact number, or the only match.
  await box.fill('');
  await box.fill('13');
  await box.press('Enter');
  await expect(box).toHaveValue('13 David Instance');
  await box.fill('');
  await box.fill('exam');
  await box.press('Enter');
  await expect(box).toHaveValue('11 David Example');

  // Hovering moves the highlight; a click picks.
  await box.fill('');
  await box.fill('da');
  await list.getByRole('option', { name: /13\s*David Instance/ }).hover();
  await expectHighlight(box, /13\s*David Instance/);
  await box.press('ArrowUp');
  await expectHighlight(box, /12\s*Daniel Sample/);
  await list.getByRole('option', { name: /11\s*David Example/ }).click();
  await expect(box).toHaveValue('11 David Example');

  // Esc closes the list first, leaving the text.
  await box.fill('');
  await box.fill('da');
  await box.press('ArrowDown');
  await box.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(box).toHaveAttribute('aria-expanded', 'false');
  await expect(box).toHaveValue('da');
}

test('a rider is picked from the match list by keyboard, the same on Manual entry and the Scan desk', async () => {
  await eventWithRiders();

  await test.step('Manual entry', async () => {
    await nav().getByRole('button', { name: 'Manual entry' }).click();
    await expect(window.getByRole('heading', { name: 'Manual entry', level: 2 })).toBeVisible();
    const box = window.getByLabel('Rider: number or name');
    await keyboardSteps({
      name: 'Manual entry',
      box,
      afterPick: () => expect(window.getByLabel('Scores, section 1 onwards')).toBeFocused(),
    });
    // With the list closed, a second Esc clears the form, as before.
    await box.press('Escape');
    await expect(box).toHaveValue('');
  });

  await test.step('Scan desk', async () => {
    await nav().getByRole('button', { name: 'Scan desk' }).click();
    await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();
    const box = window.getByLabel('Rider for a card with no label: number or name');
    await keyboardSteps({
      name: 'Scan desk',
      box,
      // Out of the box, so Enter, L and the lap's number work on the card at once.
      afterPick: () => expect(box).not.toBeFocused(),
    });
  });
});

test('the highlighted rider is clear in dark mode', async () => {
  await chooseColours(window, 'Dark');
  await expect(window.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await eventWithRiders();
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const box = window.getByLabel('Rider: number or name');
  await box.fill('da');
  await box.press('ArrowDown');
  await expectHighlight(box, /11\s*David Example/);
  await accessible('Manual entry, dark, a rider highlighted');
});
