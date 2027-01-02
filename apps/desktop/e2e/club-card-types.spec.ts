import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { cardTypeBox, launchApp, type Launched } from './app';

// A new event starts with the card types its club's observers use (#347).

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});
test.afterEach(async () => {
  await run?.app.close();
});

const VIC = 'VIC 16 sections';
const TAS = 'TAS 15 sections';
const TAS_SMALL = 'TAS small 15 sections';
const club = (name: string) => window.getByLabel('Club', { exact: true }).fill(name);

test("a new event starts with its club's card types, and remembers the desk's change", async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await expect(cardTypeBox(window)).toHaveValue('');

  await club('TCV');
  await expect(window.getByText(/^Filled in for TCV\./)).toBeVisible();
  await expect(cardTypeBox(window)).toHaveValue(VIC);
  await expect(cardTypeBox(window, 2)).toHaveCount(0);

  await club('TMTC');
  await expect(window.getByText(/^Filled in for TMTC\./)).toBeVisible();
  await expect(cardTypeBox(window)).toHaveValue(TAS);
  await expect(cardTypeBox(window, 2)).toHaveValue(TAS_SMALL);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  // The club's own are listed first. The one in the other box isn't offered twice.
  await cardTypeBox(window).click();
  const list = window.getByRole('listbox', { name: /^Card type 1/ });
  await expect(list.getByRole('group').first()).toContainText('Used by TMTC');
  await expect(list.getByRole('option').first()).toContainText(TAS);
  await expect(list.getByRole('option').filter({ hasText: TAS_SMALL })).toHaveCount(0);
  await window.keyboard.press('Escape');

  // Once the desk chooses for itself, the club no longer changes it.
  await window.getByRole('button', { name: 'Remove Card type 2' }).click();
  await expect(window.getByRole('button', { name: 'Add another card type' })).toBeFocused();
  await club('Tasmania Trials Club');
  await expect(cardTypeBox(window)).toHaveValue(TAS);
  await expect(cardTypeBox(window, 2)).toHaveCount(0);

  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-14');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  // The club's next event on this laptop starts with that choice.
  await window.getByRole('button', { name: 'All events' }).click();
  await window.getByRole('button', { name: 'New event' }).click();
  await club('Tasmania Trials Club');
  await expect(
    window.getByText(/^Filled in as last time for Tasmania Trials Club\./),
  ).toBeVisible();
  await expect(cardTypeBox(window)).toHaveValue(TAS);
  await expect(cardTypeBox(window, 2)).toHaveCount(0);
});

test("the desk chooses the card of a club tScore doesn't know, once (#347)", async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await club('Example MCC');
  await expect(window.getByText(/^tScore doesn't know this club's card yet\./)).toBeVisible();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-14');

  // Nothing is saved until a card is chosen.
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('alert')).toContainText('Choose the card type your observers use.');

  // By keyboard: type part of its name, then Enter.
  await cardTypeBox(window).focus();
  await window.keyboard.type('small');
  await expect(window.getByRole('listbox').getByRole('option')).toHaveCount(1);
  await window.keyboard.press('ArrowDown');
  await window.keyboard.press('Enter');
  await expect(cardTypeBox(window)).toHaveValue(TAS_SMALL);

  // Another card type: the cursor goes to its box, and it can be taken away again.
  await window.getByRole('button', { name: 'Add another card type' }).click();
  await expect(cardTypeBox(window, 2)).toBeFocused();
  await window.keyboard.press('Escape');
  await window.getByRole('button', { name: 'Remove Card type 2' }).click();
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(cardTypeBox(window)).toHaveValue(TAS_SMALL);

  await window.getByRole('button', { name: 'All events' }).click();
  await window.getByRole('button', { name: 'New event' }).click();
  await club('Example MCC');
  await expect(cardTypeBox(window)).toHaveValue(TAS_SMALL);
});
