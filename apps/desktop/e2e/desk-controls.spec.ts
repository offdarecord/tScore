import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { confirmReading, launchApp, type Launched } from './app';

// The scan desk's own controls (#230, #231, #232): Sound, Show stats, and no practice cards in a
// normal build. Invented riders only. Practice cards stand in for the camera where needed.

let run: Launched;
let window: Page;

test.afterEach(async () => {
  await run?.app.close();
});

const nav = () => window.getByRole('navigation', { name: 'Event' });
const sound = () => window.getByRole('switch', { name: 'Sound' });
const showStats = () => window.getByRole('switch', { name: 'Show stats' });
const stats = () => window.getByRole('region', { name: 'Scan desk stats for this event' });

async function accessible(name: string) {
  await window.mouse.move(700, 20);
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

/** A new event with rider 7, at the Scan desk. */
async function deskWithOneRider() {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('2');
  await window.getByRole('button', { name: 'Create event' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n7,Avery,Stone,Trial 3,,\r\n',
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();
  await expect(window.getByText('1 rider imported.')).toBeVisible();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
}

/** Count the tones the desk plays, in place of the sound device. */
async function countTones() {
  await window.evaluate(() => {
    const w = window as unknown as { __tones: number; AudioContext: typeof AudioContext };
    w.__tones = 0;
    const Real = w.AudioContext;
    w.AudioContext = class extends Real {
      constructor() {
        super();
        w.__tones++;
      }
    };
  });
}
const tones = () => window.evaluate(() => (window as unknown as { __tones: number }).__tones);

test('a normal build has no practice cards; Sound and Show stats are remembered', async () => {
  // Not under test: the practice cards aren't there.
  run = await launchApp(undefined, { TSCORE_TEST_PRACTICE_CARDS: '' });
  ({ window } = run);
  await deskWithOneRider();
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();
  await expect(window.getByRole('button', { name: /Practice card/ })).toHaveCount(0);

  // Sound on and stats off to begin with.
  await expect(sound()).toBeChecked();
  await expect(showStats()).not.toBeChecked();
  await expect(stats()).toHaveCount(0);
  await sound().click({ force: true });
  await showStats().click({ force: true });
  await expect(sound()).not.toBeChecked();
  await expect(stats()).toContainText('Cards scanned0');
  await accessible('Scan desk with stats');

  // Both survive a restart.
  await run.app.close();
  run = await launchApp(run, { TSCORE_TEST_PRACTICE_CARDS: '' });
  ({ window } = run);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(sound()).not.toBeChecked();
  await expect(showStats()).toBeChecked();
  await expect(stats()).toBeVisible();
});

test('with the sound off a card is saved and said without a beep; the stats count it', async () => {
  run = await launchApp();
  ({ window } = run);
  await deskWithOneRider();
  await countTones();
  await sound().click({ force: true });
  await showStats().click({ force: true });
  await expect(stats()).toContainText('Cards scanned0');

  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  const lastCard = window.getByRole('log', { name: 'Last card' });
  await confirmReading(window);
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 10_000 });
  await expect(window.getByRole('status').first()).toHaveText('Lift the card off.');
  expect(await tones()).toBe(0);
  await expect(stats()).toContainText('Cards scanned1');
  await expect(stats()).toContainText('Read without help1 (100%)');
  await expect(stats()).toContainText('Scan desk / Manual entry100% / 0% of all cards');
  // Its rider came from the label's QR code (#313): counted, and logged with the card.
  await expect(stats()).toContainText('Rider found byQR code 1 (100%)');
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/card scanned \{[^}]*rider\W+qr/);
  // …with how often its label was looked for, and how light its paper was (#595).
  const log = readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8');
  expect(log).toMatch(/card scanned \{[^}]*labelTries\W+1\D[^}]*paper\W+level\W+\d+\W+flat\W+[01]/);

  // Sound on again: the next card beeps. Clicked where it is, not where the pointer lands: saving
  // scrolled the desk, so the switch is under the app's header.
  await sound().dispatchEvent('click');
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 5_000,
  });
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await confirmReading(window);
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 2/, { timeout: 10_000 });
  expect(await tones()).toBe(1);
});
