import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { CardProfile } from '@tscore/core';
import {
  blankReferenceFromStraight,
  PUNCH_CELL_MM,
  findColumnOnBlank,
  gridFromColumn,
  practiceCard,
  proposeThresholds,
  readerProfile,
  readTeachCard,
  startingColumns,
  straightenCard,
  taughtProfile,
  type GreyImage,
  type TaughtCard,
  type TeachLayout,
} from '@tscore/vision';
import { strToU8, zipSync } from 'fflate';
import type { TscoreApi } from '../src/shared/ipc';
import { launchApp, type Launched } from './app';

// A card type taught on cards tScore draws, used at an event (#150). Invented riders only.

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
const status = () => window.getByRole('status').first();

async function accessible(when: string) {
  await window.mouse.move(700, 20);
  // Let transitions finish, so colours are measured as shown.
  await window.waitForTimeout(300);
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
    when,
  ).toEqual([]);
}

const CARD = { width_mm: 43, height_mm: 145 };

/**
 * The regional card taught as if it were a club's own, as the card setup screen does it: a
 * drawn blank card straightened from its corners, its black column found, three drawn marked
 * cards read against it, and the thresholds tScore proposes from them.
 */
function teachOnDrawnCards() {
  const blank = practiceCard(0);
  const straight = straightenCard(blank.frame, blank.corners, CARD);
  const pose = findColumnOnBlank(blank.frame, 16);
  const grid = pose && gridFromColumn(pose, blank.corners, CARD);
  if (!straight || !grid) throw new Error("The drawn blank card couldn't be taught.");
  const layout: TeachLayout = {
    id: 'example-club-card',
    name: 'Example club card',
    card: CARD,
    rows: 16,
    locator: 'black-column',
    grid,
    columns: startingColumns(grid),
    cell_mm: PUNCH_CELL_MM,
    correction_rules: 'inverse-all-but-one',
  };
  const tuned = {
    source: 'synthetic' as const,
    cards: 3,
    rows: 48,
    rows_read: 1,
    wrong_auto_accepts: 0,
  };
  const first = taughtProfile(layout, { mark: 0.55, confidence_gap: 0.2, tuned_from: tuned });
  const reference = blankReferenceFromStraight(straight, first);
  const cards: TaughtCard[] = [1, 2, 3].map((n) => {
    const marked = practiceCard(n);
    const r = readTeachCard(marked.frame, first, reference);
    if (!r.ok) throw new Error(`Drawn card ${n} couldn't be read: ${r.reason}`);
    return { darkness: r.card.rows.map((row) => row.darkness), answers: marked.answers };
  });
  const proposed = proposeThresholds(cards, readerProfile(first));
  const profile = taughtProfile(layout, {
    mark: proposed.mark,
    confidence_gap: proposed.confidence_gap,
    tuned_from: { ...tuned, rows_read: proposed.check.right / proposed.check.rows },
  });
  return { profile, straight };
}

/** Keep the taught card type on this laptop, by the path the wizard saves it by. */
async function keepTaughtCard(page: Page, change: (p: CardProfile) => CardProfile = (p) => p) {
  const { profile: taught, straight } = teachOnDrawnCards();
  const profile = change(taught);
  const blank = { width: straight.width, height: straight.height, data: [...straight.data] };
  const r = await page.evaluate(
    async ({ profile, blank }) => {
      const canvas = document.createElement('canvas');
      canvas.width = blank.width;
      canvas.height = blank.height;
      const rgba = new Uint8ClampedArray(blank.width * blank.height * 4);
      blank.data.forEach((g, i) => {
        rgba.set([g, g, g, 255], i * 4);
      });
      canvas.getContext('2d')?.putImageData(new ImageData(rgba, blank.width, blank.height), 0, 0);
      const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
      if (!png) throw new Error('no picture');
      const api = (globalThis as unknown as { tscore: TscoreApi }).tscore;
      return api.saveTaughtCard(profile, new Uint8Array(await png.arrayBuffer()));
    },
    { profile, blank: blank as Omit<GreyImage, 'data'> & { data: number[] } },
  );
  expect(r.ok).toBe(true);
}

async function importRiders() {
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n7,Avery,Stone,Trial 3,,\r\n',
  );
  await pick(csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();
  await expect(window.getByText('1 rider imported.')).toBeVisible();
}

async function pick(file: string) {
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, file);
}

/** A new event that accepts only the taught card type. */
async function eventWithTaughtCard() {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('2');
  const types = window.getByRole('group', { name: /Card types/ });
  const taught = types.getByRole('checkbox', { name: 'Example club card' });
  const regional = types.getByRole('checkbox', { name: /^VIC 16 sections/ });
  // VIC 16 sections and every card type added on this laptop to start with; the other built-in
  // one is offered but not ticked (#241). No saving line under them any more (#314).
  await expect(taught).toBeChecked();
  await expect(regional).toBeChecked();
  await expect(types.getByRole('checkbox', { name: /^TAS 15 sections/ })).not.toBeChecked();
  await expect(
    types.getByRole('checkbox', { name: /^NZ South Island 15 sections/ }),
  ).not.toBeChecked();
  await expect(types.getByRole('checkbox', { name: /^TAS small 15 sections/ })).not.toBeChecked();
  await expect(types.getByText('You confirm every card')).toHaveCount(0);
  await expect(window.getByLabel('Default card type')).toBeVisible();
  await accessible('Card types in Event setup');
  await regional.uncheck();
  await expect(window.getByLabel('Default card type')).toHaveCount(0);
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(window.getByRole('checkbox', { name: 'Example club card' })).toBeChecked();
}

/** Read a practice card at the scan desk: never saved by itself, confirmed by a person. */
async function confirmPracticeCard(lap: number, how: 'button' | 'Enter') {
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await expect(status()).toHaveText(
    'Check the reading against the card. Press Enter to save it, or Esc to read it again.',
    { timeout: 10_000 },
  );
  const read = window.getByRole('region', { name: 'Card read' });
  await expect(read).toContainText('7');
  // Not saved by itself, though every row reads clearly.
  await expect(
    window
      .getByRole('log', { name: 'Last card' })
      .filter({ hasText: new RegExp(`Last card saved: 7 · .+ · Lap ${lap}`) }),
  ).toHaveCount(0);
  if (how === 'button') {
    await accessible('A taught card read at the scan desk');
    await read.getByRole('button', { name: 'Save this reading' }).click();
  } else {
    await window.keyboard.press('Enter');
  }
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText(
    new RegExp(`Last card saved: 7 · .+ · Lap ${lap}`),
  );
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(status()).toHaveText('Place the next card on the mat.', { timeout: 5_000 });
}

test('a card taught on drawn cards is chosen for an event and read at the scan desk, every card confirmed', async () => {
  await keepTaughtCard(window);
  await eventWithTaughtCard();
  await importRiders();

  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();
  await accessible('Scan desk');
  await confirmPracticeCard(1, 'button');
  await confirmPracticeCard(2, 'Enter');

  // Both laps are in, as read from the taught card.
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const earlier = window.getByRole('region', { name: 'Earlier cards' });
  await expect(earlier.getByRole('row').filter({ hasText: 'Scanned' })).toHaveCount(2);
});

test("an event whose card type isn't on this laptop says so, and Manual entry still works", async () => {
  await keepTaughtCard(window);
  await eventWithTaughtCard();
  await importRiders();

  // The same event on a laptop that hasn't got the card type: the kept files are taken away.
  const dir = join(run.userData, 'card-profiles');
  const profile = JSON.parse(readFileSync(join(dir, 'example-club-card.json'), 'utf8')) as Record<
    string,
    unknown
  >;
  const png = readFileSync(join(dir, 'example-club-card.blank.png'));
  await run.app.close();
  rmSync(dir, { recursive: true, force: true });
  run = await launchApp(run);
  ({ window } = run);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();

  const notice = window.getByRole('alert', {
    name: "This event's card type isn't on this laptop",
  });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('example-club-card');
  await expect(notice.getByRole('button', { name: 'Import card type…' })).toBeVisible();
  await accessible('Card type not on this laptop');

  // Manual entry still works.
  await notice.getByRole('button', { name: 'Go to Manual entry' }).click();
  await expect(window.getByRole('heading', { name: 'Manual entry', level: 2 })).toBeVisible();
  await expect(notice).toBeVisible();
  await window.getByLabel('Rider: number or name').fill('7');
  await window.getByLabel('Rider: number or name').press('Enter');
  const scores = window.getByLabel('Scores, section 1 onwards');
  await expect(scores).toBeFocused();
  await scores.fill('0123501235');
  await scores.press('Enter');
  await expect(window.getByRole('status').filter({ hasText: 'Saved rider 7' })).toBeVisible();
  await accessible('Manual entry with the card type missing');

  // Importing the card type puts it right.
  const file = join(run.userData, 'example-club-card.tscore-card');
  writeFileSync(
    file,
    zipSync({
      'profile.json': strToU8(JSON.stringify({ ...profile, blank_image: 'blank.png' })),
      'blank.png': new Uint8Array(png),
    }),
  );
  await pick(file);
  await notice.getByRole('button', { name: 'Import card type…' }).click();
  const imported = window.getByRole('status').filter({ hasText: 'Imported Example club card' });
  await expect(imported).toBeVisible();
  await expect(notice).toHaveCount(0);
  await accessible('Card type imported from the notice');

  // The note stays on the page it was made on (#229): gone on another card page.
  const nav = window.getByRole('navigation', { name: 'Event' });
  await nav.getByRole('button', { name: 'Scan desk' }).click();
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();
  await expect(imported).toHaveCount(0);
  await nav.getByRole('button', { name: /^Review queue/ }).click();
  await expect(window.getByRole('heading', { name: 'Review queue', level: 2 })).toBeVisible();
  await expect(imported).toHaveCount(0);
});

test('the note after importing a missing card type can be closed (#229)', async () => {
  await keepTaughtCard(window);
  await eventWithTaughtCard();
  const dir = join(run.userData, 'card-profiles');
  const profile = JSON.parse(readFileSync(join(dir, 'example-club-card.json'), 'utf8')) as Record<
    string,
    unknown
  >;
  const png = readFileSync(join(dir, 'example-club-card.blank.png'));
  await run.app.close();
  rmSync(dir, { recursive: true, force: true });
  run = await launchApp(run);
  ({ window } = run);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  const notice = window.getByRole('alert', {
    name: "This event's card type isn't on this laptop",
  });
  const file = join(run.userData, 'example-club-card.tscore-card');
  writeFileSync(
    file,
    zipSync({
      'profile.json': strToU8(JSON.stringify({ ...profile, blank_image: 'blank.png' })),
      'blank.png': new Uint8Array(png),
    }),
  );
  await pick(file);
  await notice.getByRole('button', { name: 'Import card type…' }).click();
  const imported = window.getByRole('status').filter({ hasText: 'Imported Example club card' });
  await expect(imported).toBeVisible();
  await imported.getByRole('button', { name: 'Close' }).click();
  await expect(imported).toHaveCount(0);
});

test('an event saved as one file brings its card type to the other laptop (#550)', async () => {
  await keepTaughtCard(window);
  await eventWithTaughtCard();
  await importRiders();

  // Save as one file.
  const file = join(run.userData, 'Example.tscore');
  await run.app.evaluate(({ dialog }, saveTo) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: saveTo })) as typeof dialog.showSaveDialog;
  }, file);
  await nav().getByRole('button', { name: 'Event setup' }).click();
  const card = window.getByRole('region', { name: 'Share or move this event' });
  await card.getByRole('button', { name: 'Save as one file…' }).click();
  await window
    .getByRole('dialog', { name: 'Save the event as one file' })
    .getByRole('button', { name: 'Choose where to save…' })
    .click();
  await expect(card.getByRole('status')).toContainText(
    "It includes the event's card type, so the other laptop can read its cards.",
  );

  // "The other laptop": a fresh copy of tScore, without the card type.
  await run.app.close();
  run = await launchApp();
  ({ window } = run);
  await pick(file);
  await window.getByRole('button', { name: 'Open event file…' }).click();
  const note = window
    .getByRole('status')
    .filter({ hasText: 'Card types that came with this event' });
  await expect(note).toContainText('Added to this laptop: “Example club card”.');
  await accessible('Card types brought with the event');

  // The Scan desk has no missing-card-type notice: its cards can be read.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();
  await expect(window.getByRole('alert', { name: /isn't on this laptop/ })).toHaveCount(0);
  await note.getByRole('button', { name: 'Dismiss' }).click();
  await expect(note).toHaveCount(0);
});

test('two card types that look alike: why automatic saving is off, and one press to fix it (#658)', async () => {
  // A club's card like VIC 16 sections, with its 2, 3 and 5 one step further out.
  await keepTaughtCard(window, (p) => ({
    ...p,
    columns: p.columns.map((c) => ({ ...c, across: c.across + (c.score >= 2 ? 0.52 : 0) })),
  }));
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('4');

  // Both are ticked to start with, so Event setup says so, by name.
  const warning = window.getByRole('alert', {
    name: 'Automatic saving is off for VIC 16 sections and Example club card',
  });
  await expect(warning).toBeVisible();
  await accessible('Look-alike card types in Event setup');
  await window.getByRole('button', { name: 'Create event' }).click();
  await importRiders();

  // At the desk, with automatic saving on, the card waits for a person and says why.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('switch', { name: 'Save clear cards automatically' }).click();
  await expect(warning).toBeVisible();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  const read = window.getByRole('region', { name: 'Card read' });
  await expect(read).toContainText(
    'Could also be Example club card. Check every score against the card.',
    { timeout: 10_000 },
  );
  await expect(read.getByRole('button', { name: 'Save this reading' })).toBeVisible();
  await expect(window.getByTestId('auto-save-countdown')).toHaveCount(0);
  await accessible('A card that could be another type');
  await window.keyboard.press('Enter');
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText('Last card saved: 7');

  // The fix: back to Event setup, one press, save.
  await warning.getByRole('button', { name: 'Go to Event setup' }).click();
  await warning.getByRole('button', { name: 'Use only VIC 16 sections' }).click();
  await expect(warning).toHaveCount(0);
  await expect(window.getByRole('checkbox', { name: 'Example club card' })).not.toBeChecked();
  await window.getByRole('button', { name: /^Save/ }).first().click();

  // Clear cards save themselves again.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(warning).toHaveCount(0);
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await expect(window.getByTestId('auto-save-countdown')).toBeVisible({ timeout: 10_000 });
});
