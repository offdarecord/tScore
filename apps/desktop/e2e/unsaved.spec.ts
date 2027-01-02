import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

// Leaving Event setup with unsaved changes asks first (#152). Invented event only.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close().catch(() => {});
});

const nav = () => window.getByRole('navigation', { name: 'Event' });
const question = () => window.getByRole('dialog', { name: 'Save your changes to Event setup?' });
const setupHeading = () => window.getByRole('heading', { name: 'Event setup', exact: true });
const ridersHeading = () => window.getByRole('heading', { name: 'Riders', level: 2 });
const club = () => window.getByLabel('Club', { exact: true });

async function fadedIn() {
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
}

async function accessible(name: string) {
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

async function newEvent() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(setupHeading()).toBeVisible();
}

test('leaving Event setup by the sidebar asks first, and each answer does what it says', async () => {
  await newEvent();
  await expect(window.getByText('Unsaved changes')).toHaveCount(0);

  // Nothing changed: no question.
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await expect(ridersHeading()).toBeVisible();
  await nav().getByRole('button', { name: 'Event setup' }).click();

  await club().fill('Example MCC');
  await expect(window.getByText('Unsaved changes')).toBeVisible();

  // Keep editing, by the button and by Esc: still here, with everything as typed.
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await expect(question()).toBeVisible();
  await fadedIn();
  await accessible('Unsaved changes question');
  await question().getByRole('button', { name: 'Keep editing' }).click();
  await expect(question()).toHaveCount(0);
  await expect(club()).toHaveValue('Example MCC');
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await expect(question()).toBeVisible();
  await window.keyboard.press('Escape');
  await expect(question()).toHaveCount(0);
  await expect(setupHeading()).toBeVisible();
  await expect(club()).toHaveValue('Example MCC');

  // Don't save: the change is thrown away.
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await question().getByRole('button', { name: "Don't save" }).click();
  await expect(ridersHeading()).toBeVisible();
  await nav().getByRole('button', { name: 'Event setup' }).click();
  await expect(club()).toHaveValue('');

  // Save: saved, then on to where we clicked.
  await club().fill('Example MCC');
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await question().getByRole('button', { name: 'Save', exact: true }).click();
  await expect(ridersHeading()).toBeVisible();
  await nav().getByRole('button', { name: 'Event setup' }).click();
  await expect(club()).toHaveValue('Example MCC');
  await expect(window.getByText('Unsaved changes')).toHaveCount(0);

  // Saved with the Save button: no question.
  await club().fill('Example Motorcycle Club');
  await window.getByRole('button', { name: 'Save changes' }).click();
  await expect(window.getByText('Unsaved changes')).toHaveCount(0);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await expect(ridersHeading()).toBeVisible();
});

test('All events asks too; Save with a problem stays and shows it', async () => {
  await newEvent();
  await window.getByLabel('Event name').fill('');
  await window.getByRole('button', { name: 'All events' }).click();
  await question().getByRole('button', { name: 'Save', exact: true }).click();
  await expect(question()).toHaveCount(0);
  await expect(setupHeading()).toBeVisible();
  await expect(window.getByText('Fix these before saving')).toBeVisible();

  await window.getByRole('button', { name: 'All events' }).click();
  await question().getByRole('button', { name: "Don't save" }).click();
  await expect(window.getByRole('button', { name: 'Open Example Club Trial' })).toBeVisible();
});

test('a new event asks before it is left unsaved', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  // Nothing typed yet: no question.
  await window.getByRole('button', { name: 'Cancel' }).click();
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();

  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await expect(window.getByText('Unsaved changes')).toBeVisible();
  await window.getByRole('button', { name: 'Cancel' }).click();
  const ask = window.getByRole('dialog', { name: 'Save your changes to New event?' });
  await ask.getByRole('button', { name: 'Keep editing' }).click();
  await expect(window.getByLabel('Event name')).toHaveValue('Example Club Trial');

  // Save creates the event, then goes back to the list as asked.
  await window.getByRole('button', { name: 'Cancel' }).click();
  await ask.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(window.getByRole('button', { name: 'Open Example Club Trial' })).toBeVisible();
});

test('closing the window with unsaved changes asks the same question', async () => {
  await newEvent();
  await club().fill('Example MCC');
  const close = () =>
    run.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close());

  await close();
  await expect(question()).toBeVisible();
  await question().getByRole('button', { name: 'Keep editing' }).click();
  await expect(club()).toHaveValue('Example MCC');

  // Save, then the window closes; the change is there next time.
  const closed = run.app.waitForEvent('close');
  await close();
  // The window goes as the click lands.
  await question()
    .getByRole('button', { name: 'Save', exact: true })
    .click()
    .catch(() => {});
  await closed;
  run = await launchApp(run);
  ({ window } = run);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  await expect(club()).toHaveValue('Example MCC');

  // Don't save: it closes, and the change is gone.
  await club().fill('Another club');
  const closedAgain = run.app.waitForEvent('close');
  await close();
  await question()
    .getByRole('button', { name: "Don't save" })
    .click()
    .catch(() => {});
  await closedAgain;
  run = await launchApp(run);
  ({ window } = run);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  await expect(club()).toHaveValue('Example MCC');
});
