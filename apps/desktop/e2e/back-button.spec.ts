import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, chooseColours, launchApp, type Launched } from './app';

// Issue #157: one "← All events" button, the same on every screen, and Alt+← does the same.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

const home = () => window.getByRole('heading', { name: 'No event open' });
const allEvents = () => window.getByRole('button', { name: 'All events', exact: true });

async function accessible(name: string, moveAway = true) {
  if (moveAway) await window.mouse.move(700, 20);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) =>
        `${name}: ${v.id}: ${v.help} (${v.nodes.map((n) => `${n.target.join(' ')}: ${n.failureSummary ?? ''}`).join(', ')})`,
    ),
  ).toEqual([]);
}

/** Half-faded colours fail contrast: wait for the tooltip's fade and the hover colour to finish. */
async function settled() {
  await window.waitForFunction(
    () =>
      document.getAnimations().every((a) => a.playState !== 'running') &&
      [...document.querySelectorAll('[role="tooltip"]')].every(
        (el) => getComputedStyle(el).opacity === '1',
      ),
  );
}

/** The button sits above the page's title, and looks like a button (a tinted background). */
async function aboveTitle(title: string) {
  const button = await allEvents().boundingBox();
  const heading = await window.getByRole('heading', { name: title, level: 2 }).boundingBox();
  expect(button && heading && button.y + button.height <= heading.y).toBe(true);
  expect(button && heading && Math.abs(button.x - heading.x) < 2).toBe(true);
  expect(button?.height).toBeGreaterThanOrEqual(36);
  const background = await allEvents().evaluate((b) => getComputedStyle(b).backgroundColor);
  expect(background).not.toBe('rgba(0, 0, 0, 0)');
}

test('each screen has the same All events button, top left above the title', async () => {
  for (const [opener, title] of [
    ['Series points', 'Series points'],
    ['Card types', 'Card types'],
    ['Manage events', 'Manage events'],
  ] as const) {
    await window.getByRole('button', { name: opener, exact: true }).click();
    await expect(window.getByRole('heading', { name: title, level: 2 })).toBeVisible();
    await aboveTitle(title);
    await allEvents().click();
    await expect(home()).toBeVisible();

    // The keyboard way back.
    await window.getByRole('button', { name: opener, exact: true }).click();
    await expect(window.getByRole('heading', { name: title, level: 2 })).toBeVisible();
    await window.keyboard.press('Alt+ArrowLeft');
    await expect(home()).toBeVisible();
  }
});

test('Add a card type from one photo goes back to Card types, by button or Alt+←', async () => {
  await window.getByRole('button', { name: 'Card types', exact: true }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  const setup = window.getByRole('heading', { name: 'Add a card type from one photo', level: 2 });
  await expect(setup).toBeVisible();
  const back = window.getByRole('button', { name: 'Card types', exact: true });
  await expect(back).toHaveAttribute('aria-keyshortcuts', 'Alt+ArrowLeft');
  await back.click();
  await expect(window.getByRole('heading', { name: 'Card types', level: 2 })).toBeVisible();

  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  await expect(setup).toBeVisible();
  await window.keyboard.press('Alt+ArrowLeft');
  await expect(window.getByRole('heading', { name: 'Card types', level: 2 })).toBeVisible();
});

test('the event sidebar has the same button, and Alt+← closes the event', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  const nav = window.getByRole('navigation', { name: 'Event' });
  await expect(nav.getByRole('button', { name: 'All events', exact: true })).toBeVisible();
  await window.getByRole('heading', { name: 'Event setup', level: 1 }).click();
  await window.keyboard.press('Alt+ArrowLeft');
  await expect(window.getByRole('heading', { name: 'Recent events' })).toBeVisible();
});

test('on a short screen the sidebar scrolls, so Results is still in reach', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  // A small laptop screen: the sidebar is taller than the window.
  await run.app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]?.setContentSize(1024, 480);
  });
  const nav = window.getByRole('navigation', { name: 'Event' });
  await nav.getByRole('button', { name: 'Results' }).click();
  await expect(window.getByRole('heading', { name: 'Results', level: 2 })).toBeVisible();
});

test('the button meets WCAG 2.2 AA in Light and Dark (automated check)', async () => {
  await window.getByRole('button', { name: 'Card types', exact: true }).click();
  await expect(allEvents()).toBeVisible();
  await accessible('Card types, Light');
  await allEvents().hover();
  await expect(window.getByRole('tooltip')).toBeVisible();
  await settled();
  await accessible('Card types, Light, tooltip', false);
  await chooseColours(window, 'Dark');
  await accessible('Card types, Dark');
  await allEvents().hover();
  await expect(window.getByRole('tooltip')).toBeVisible();
  await settled();
  await accessible('Card types, Dark, tooltip', false);
});
