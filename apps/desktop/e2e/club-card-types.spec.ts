import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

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

const card = (name: string) => window.getByRole('checkbox', { name, exact: true });
const VIC = 'VIC 16 sections';
const TAS = 'TAS 15 sections';
const TAS_SMALL = 'TAS small 15 sections';

test("a new event ticks its club's card types, and remembers the desk's change", async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await expect(card(VIC)).toBeChecked();
  await expect(card(TAS)).not.toBeChecked();

  await window.getByLabel('Club', { exact: true }).fill('TMTC');
  await expect(window.getByText(/^Ticked for TMTC\./)).toBeVisible();
  await expect(card(TAS)).toBeChecked();
  await expect(card(TAS_SMALL)).toBeChecked();
  await expect(card(VIC)).not.toBeChecked();
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  // A club tScore doesn't know starts as any event does.
  await window.getByLabel('Club', { exact: true }).fill('Example MCC');
  await expect(card(VIC)).toBeChecked();
  await expect(card(TAS)).not.toBeChecked();

  // Once the desk ticks for itself, the club no longer changes it.
  await window.getByLabel('Club', { exact: true }).fill('TMTC');
  await expect(card(TAS_SMALL)).toBeChecked();
  await card(TAS_SMALL).uncheck();
  await window.getByLabel('Club', { exact: true }).fill('Tasmania Trials Club');
  await expect(card(TAS)).toBeChecked();
  await expect(card(TAS_SMALL)).not.toBeChecked();

  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-14');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  // The club's next event on this laptop starts with that choice.
  await window.getByRole('button', { name: 'All events' }).click();
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByLabel('Club', { exact: true }).fill('Tasmania Trials Club');
  await expect(window.getByText(/^Ticked as last time for Tasmania Trials Club\./)).toBeVisible();
  await expect(card(TAS)).toBeChecked();
  await expect(card(TAS_SMALL)).not.toBeChecked();
  await expect(card(VIC)).not.toBeChecked();
});
