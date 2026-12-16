import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

// An invented club card taught by its corners, as a card taught before #194 was saved (#204).

let run: Launched;
let window: Page;

test.afterEach(async () => {
  await run?.app.close();
});

const NAME = 'Example corners card, 15 sections';
const WARNING =
  "The camera can't find this card type by itself, so its cards are typed in on Manual entry.";

const PROFILE = {
  schema: 'tscore.card_profile/1',
  id: 'example-corners-15',
  name: NAME,
  card: { width_mm: 55, height_mm: 150 },
  rows: 15,
  grid: { unit: 'column-width', row_pitch: 0.7, cell_radius: 0.15 },
  columns: [
    { score: 0, across: -1.5 },
    { score: 1, across: -1 },
    { score: 2, across: 1 },
    { score: 3, across: 1.5 },
    { score: 5, across: 2 },
  ],
  locator: 'manual-corners',
  marking_style: 'punch',
  correction_rules: 'inverse-all-but-one',
  thresholds: {
    mark: 0.5,
    confidence_gap: 0.2,
    colour_channel: 'luma',
    tuned_from: { source: 'synthetic', cards: 10, rows: 150, rows_read: 1, wrong_auto_accepts: 0 },
  },
  trust: 'assisted',
};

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

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
  const dir = join(run.userData, 'card-profiles');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${PROFILE.id}.json`), JSON.stringify(PROFILE));
});

test('Card types marks a card type the camera cannot find by itself', async () => {
  await window.getByRole('button', { name: 'Card types' }).click();
  const row = window.getByRole('row', { name: new RegExp(NAME) });
  await expect(row).toContainText(WARNING);
  // The built-in card is found by its black column: no warning.
  await expect(window.getByText(WARNING)).toHaveCount(1);
  await accessible('Card types');
  await row.getByRole('button', { name: `Set it up again: ${NAME}` }).click();
  await expect(
    window.getByRole('heading', { name: 'Add a card type from one photo', level: 2 }),
  ).toBeVisible();
});

test('Event setup warns beside an accepted card type the camera cannot find by itself', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  // A new event accepts every card type on this laptop: the warning shows already.
  await expect(window.getByText(WARNING)).toBeVisible();
  await window.getByRole('button', { name: 'Create event' }).click();

  await expect(window.getByRole('heading', { name: 'Event setup', exact: true })).toBeVisible();
  await expect(window.getByText(WARNING)).toBeVisible();
  await accessible('Event setup');

  // Not accepted: no warning.
  await window.getByRole('checkbox', { name: NAME }).uncheck();
  await expect(window.getByText(WARNING)).toHaveCount(0);
  await window.getByRole('checkbox', { name: NAME }).check();

  await window.getByRole('button', { name: `Set it up again: ${NAME}` }).click();
  await expect(
    window.getByRole('heading', { name: 'Add a card type from one photo', level: 2 }),
  ).toBeVisible();
  await window.getByRole('button', { name: /Event setup/ }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', exact: true })).toBeVisible();
});
