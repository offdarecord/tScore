import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// Class line colours (0.9.8): the usual line comes from the class catalogue, the desk can change
// it per class or pick any other colour, and one switch turns class colours off.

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

async function accessible(part: string) {
  const axe = await new AxeBuilder({ page: window })
    .include(part)
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test('each class shows its usual line colour, the desk can change it, and turn colours off', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel(/^Event name/).fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');

  const classes = window.getByRole('region', { name: 'Classes' });
  const line = (cls: string) => classes.getByRole('combobox', { name: `Colour for ${cls}` });
  await expect(line('Trial 1')).toHaveValue('Green');
  await expect(line('Trial 2')).toHaveValue('Red');
  await expect(line('Trial 5')).toHaveValue('White');
  await expect(line('Trial 4 Plus')).toHaveValue('Blue +');

  // This event runs Trial 4 Plus on the plain blue line.
  await line('Trial 4 Plus').click();
  await window.getByRole('option', { name: 'Blue', exact: true }).click();
  await expect(line('Trial 4 Plus')).toHaveValue('Blue');

  // The longest name shows whole in the closed box.
  await line('Trial 5').click();
  await window.getByRole('option', { name: 'Red and white' }).click();
  await expect(line('Trial 5')).toHaveValue('Red and white');
  expect(await line('Trial 5').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);

  // An extra colour: one click, and it's then in the list for other classes.
  const panel = (cls: string) => window.getByRole('dialog', { name: `Colour for ${cls}` });
  await line('Masters').click();
  await window.getByRole('option', { name: 'More colours…' }).click();
  await accessible('[role="dialog"]');
  await panel('Masters').getByRole('button', { name: 'Purple' }).click();
  await expect(panel('Masters')).toHaveCount(0);
  await expect(line('Masters')).toHaveValue('Purple');
  await line('Trial 3').click();
  await window.getByRole('option', { name: 'Purple' }).click();
  await expect(line('Trial 3')).toHaveValue('Purple');

  // Any colour at all, from its code. It needs a real code and a name; Enter uses it.
  await line('Classic').click();
  await window.getByRole('option', { name: 'More colours…' }).click();
  await panel('Classic').getByRole('button', { name: 'Mix your own colour…' }).click();
  await accessible('[role="dialog"]');
  // Cancelled and opened again, it starts at the dozen colours.
  await panel('Classic').getByRole('button', { name: 'Cancel' }).click();
  await line('Classic').click();
  await window.getByRole('option', { name: 'More colours…' }).click();
  await panel('Classic').getByRole('button', { name: 'Mix your own colour…' }).click();
  const code = panel('Classic').getByLabel('Colour code');
  await code.fill('#00aaf');
  await panel('Classic').getByRole('button', { name: 'Use this colour' }).click();
  await expect(panel('Classic').getByText(/^Type 6 letters or numbers/)).toBeVisible();
  await code.fill('#ff0000');
  await expect(panel('Classic').getByLabel('Name')).toHaveValue('Red');
  await code.fill('#00aaff');
  await panel('Classic').getByLabel('Name').fill('Sky');
  await panel('Classic').getByLabel('Name').press('Enter');
  await expect(line('Classic')).toHaveValue('Sky');

  const colours = classes.getByRole('switch', { name: 'Use class colours' });
  await expect(colours).toBeChecked();
  await accessible('[aria-label="Classes"]');

  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(line('Trial 4 Plus')).toHaveValue('Blue');
  await expect(line('Classic')).toHaveValue('Sky');

  // Clubs whose classes don't ride coloured lines turn them off: the Colour column goes.
  await colours.click({ force: true });
  await expect(line('Trial 1')).toHaveCount(0);
  await window.getByRole('button', { name: 'Save changes' }).click();
  await expect(window.getByRole('button', { name: 'Save changes' })).toBeDisabled();

  // Away and back: still off, and the desk's choice is kept for when it's turned on again.
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await nav().getByRole('button', { name: 'Event setup' }).click();
  await expect(colours).not.toBeChecked();
  await colours.click({ force: true });
  await expect(line('Masters')).toHaveValue('Purple');
  await expect(line('Trial 4 Plus')).toHaveValue('Blue');
});
