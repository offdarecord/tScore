import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { cardProfile } from '@tscore/core';
import { chooseCardType, chooseColours, confirmReading, launchApp, type Launched } from './app';

// Invented riders only. Practice cards stand in for the camera.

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

test('a clear card is saved by itself; an unclear one goes to review and is decided there', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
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
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();
  await accessible('Scan desk');

  // A card with no label: find the rider by part of their name, as on the Riders screen.
  const find = window.getByLabel('Rider for a card with no label: number or name');
  await find.fill('ston');
  await window.getByRole('option', { name: /7\s*Avery Stone/ }).click();
  await expect(find).toHaveValue('7 Avery Stone');
  await expect(window.getByRole('listbox', { name: 'Matching riders' })).toHaveCount(0);
  await find.fill('');

  // A clear card, with its label: confirmed with Save this reading (#314).
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  const lastCard = window.getByRole('log', { name: 'Last card' });
  await confirmReading(window);
  // Read off the screen's thread, by a reader that started and kept answering.
  expect(window.workers()).toHaveLength(1);
  expect(readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8')).not.toMatch(
    /background card reader|readWorker/,
  );
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 10_000 });
  await expect(window.getByRole('status').first()).toHaveText('Lift the card off.');
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 5_000,
  });

  // Lap 2, with two holes in section 3: needs a look.
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  const read = window.getByRole('region', { name: 'Card read' });
  await expect(read).toContainText('lap 2', { timeout: 10_000 });
  await expect(window.getByRole('status').first()).toContainText('Needs a look');
  await window.keyboard.press('Enter');
  await expect(lastCard).toContainText(/Last card sent to review: 7 · .+ · Lap 2/);
  await expect(lastCard).toContainText('1 section to check.');

  // The Review queue link shows a red count at once, and the desk says the same (#201).
  const reviewLink = nav().getByRole('button', { name: 'Review queue, 1 waiting' });
  await expect(reviewLink).toBeVisible();
  await expect(lastCard).toContainText('1waiting in the Review queue');
  await accessible('Scan desk with a card waiting');
  await window.screenshot({ path: test.info().outputPath('review-badge-light.png') });
  await chooseColours(window, 'Dark');
  await accessible('Scan desk with a card waiting, in Dark');
  await window.screenshot({ path: test.info().outputPath('review-badge-dark.png') });
  await chooseColours(window, 'Light');
  await reviewLink.click();
  const item = window.getByRole('region', {
    name: /Rider 7 \(Avery Stone\), Trial 3, day 1 lap 2/,
  });
  await expect(item).toContainText('Section 3: More than one hole');
  await expect(item.getByRole('img', { name: "Photo of rider 7's card" })).toBeVisible();
  await accessible('Review queue');
  // The card itself, straightened, with the row in question ringed (#227).
  await expect(item.locator('.tscore-ring')).toHaveCount(1);
  await expect(item.locator('.tscore-ring')).toHaveAttribute('data-section', '3');
  await expect(item).toContainText('The sections to decide are ringed.');
  await window.screenshot({ path: test.info().outputPath('review-photo-light.png') });
  // Click it to see it large; the whole photo is a switch away.
  await item.getByRole('button', { name: "Open the photo of rider 7's card large" }).click();
  const large = window.getByRole('dialog', { name: "Rider 7's card, day 1 lap 2" });
  await expect(large.getByRole('img', { name: "Photo of rider 7's card" })).toBeVisible();
  await expect(large.locator('.tscore-ring')).toHaveCount(1);
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
  await accessible('Review queue photo, large');
  await window.screenshot({ path: test.info().outputPath('review-photo-large.png') });
  await large.getByRole('switch', { name: 'Show the whole photo' }).click();
  await expect(large.locator('.tscore-ring')).toHaveCount(0);
  await large.getByRole('button', { name: 'Close the photo' }).click();
  await expect(large).toHaveCount(0);
  await chooseColours(window, 'Dark');
  await accessible('Review queue, in Dark');
  await window.screenshot({ path: test.info().outputPath('review-photo-dark.png') });
  await chooseColours(window, 'Light');
  // The row in doubt is shown large, and scored with its key; Enter saves.
  await expect(item.getByRole('img', { name: /^Close-up of section \d+$/ })).toBeVisible();
  // On a small window the hint below the buttons is cut off: the key still scores.
  await window.setViewportSize({ width: 1024, height: 690 });
  await window.keyboard.press('1');
  await expect(item.getByRole('button', { name: '1', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await item.getByRole('button', { name: 'Save scores' }).click();
  await expect(window.getByText('Nothing to review.')).toBeVisible();
  // Nothing waiting: no badge, not even a 0.
  await expect(nav().getByRole('button', { name: 'Review queue', exact: true })).toBeVisible();
  await expect(nav().getByText('0', { exact: true })).toHaveCount(0);

  // The link at the bottom goes to Manual entry.
  await window.getByRole('button', { name: 'Go to Manual entry' }).click();
  await expect(window.getByRole('heading', { name: 'Manual entry', level: 2 })).toBeVisible();

  // Both laps count in the results now.
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByText('PROVISIONAL')).toHaveCount(0);
});

test('a review-queue card can be discarded and scanned again (#228)', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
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

  // Lap 1 needs a look: sent to the Review queue.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(window.getByRole('status').first()).toContainText('Needs a look', {
    timeout: 10_000,
  });
  await window.keyboard.press('Enter');
  const lastCard = window.getByRole('log', { name: 'Last card' });
  await expect(lastCard).toContainText(/Last card sent to review: 7 · .+ · Lap 1/);

  // Discard it, after a confirmation.
  await nav().getByRole('button', { name: 'Review queue, 1 waiting' }).click();
  const item = window.getByRole('region', {
    name: /Rider 7 \(Avery Stone\), Trial 3, day 1 lap 1/,
  });
  await item.getByRole('button', { name: 'Discard and re-scan' }).click();
  const ask = window.getByRole('dialog', { name: "Discard rider 7's card?" });
  await expect(ask).toContainText("This removes what was read from rider 7's day 1 lap 1 card");
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
  await accessible('Discard and re-scan');
  // Keeping it changes nothing.
  await ask.getByRole('button', { name: 'Keep the card' }).click();
  await expect(item).toBeVisible();
  await item.getByRole('button', { name: 'Discard and re-scan' }).click();
  await ask.getByRole('button', { name: 'Discard it' }).click();
  await expect(window.getByRole('status')).toHaveText(
    "Card removed. Scan rider 7's day 1 lap 1 card again on the Scan desk.",
  );
  await expect(window.getByText('Nothing to review.')).toBeVisible();

  // The desk takes lap 1 again as a new card.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await confirmReading(window);
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 10_000 });
  await nav().getByRole('button', { name: 'Review queue' }).click();
  await expect(window.getByText('Nothing to review.')).toBeVisible();
});

test('a card is saved once, even while the save is slow', async () => {
  // The card still on the mat must not be read and saved again while its save is going (it
  // would say "already in").
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    [
      'Number,Given name,Family name,Class,Club,Competition status',
      ...Array.from({ length: 12 }, (_, i) => `${i + 1},Rider,Number${i + 1},Trial 2,Example MCC,`),
    ].join('\r\n'),
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 12 riders' }).click();

  // Make every scan save take a second, longer than the quarter second between reads.
  await run.app.evaluate(({ ipcMain }) => {
    const handlers = (
      ipcMain as unknown as { _invokeHandlers: Map<string, (...a: unknown[]) => unknown> }
    )._invokeHandlers;
    const real = handlers.get('scan:save');
    if (!real) throw new Error('no scan:save handler');
    handlers.set('scan:save', async (...a: unknown[]) => {
      await new Promise((r) => setTimeout(r, 1_000));
      return real(...a);
    });
  });

  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  const lastCard = window.getByRole('log', { name: 'Last card' });
  await confirmReading(window);
  await expect(lastCard).toContainText(/Last card saved: 1 · .+ · Lap 1/, { timeout: 10_000 });
  await window.waitForTimeout(1_500);
  await expect(window.getByText(/already saved/i)).toHaveCount(0);
});

test('a card already saved shows amber, says whether it matches, and can be replaced (#235)', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('1');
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

  // Lap 1 typed in first, all clean.
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  await rider.fill('7');
  await rider.press('Enter');
  const typed = window.getByLabel('Scores, section 1 onwards');
  await typed.fill('0000000000');
  await typed.press('Enter');
  await expect(window.getByText(/Saved rider 7 lap 1/)).toBeVisible();

  // The practice card for lap 1 reads other scores: amber box, both rows, nothing saved.
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  const box = window.getByRole('region', { name: 'Already saved: rider 7, lap 1' });
  await expect(box).toBeVisible({ timeout: 10_000 });
  await expect(box.getByRole('group', { name: 'Saved' })).toBeVisible();
  await expect(box.getByRole('group', { name: 'This reading' })).toBeVisible();
  await expect(box).toContainText(/Sections .+ differ\./);
  await expect(window.getByRole('log', { name: 'Last card' })).toHaveCount(0);
  await accessible('A card already saved');
  await window.screenshot({ path: test.info().outputPath('already-saved-light.png') });
  await chooseColours(window, 'Dark');
  await accessible('A card already saved, in Dark');
  await window.screenshot({ path: test.info().outputPath('already-saved-dark.png') });
  await chooseColours(window, 'Light');

  // Enter never replaces it.
  await window.keyboard.press('Enter');
  await expect(box).toBeVisible();
  await expect(window.getByRole('log', { name: 'Last card' })).toHaveCount(0);

  // Replace, after a confirmation naming the rider, lap and sections.
  await box.getByRole('button', { name: 'Replace the saved scores with this reading…' }).click();
  const ask = window.getByRole('dialog', { name: 'Replace the saved scores?' });
  await expect(ask).toContainText(/Rider 7 lap 1: sections .+ change to this reading/);
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
  await accessible('Replace the saved scores?');
  await ask.getByRole('button', { name: 'Replace', exact: true }).click();
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText(
    /Last card replaced: 7 · Avery Stone · Lap 1/,
  );
  await expect(box).toHaveCount(0);

  // Scanned again: it matches now.
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await expect(box).toContainText("Matches what's saved. Nothing to do", { timeout: 10_000 });
  await expect(
    box.getByRole('button', { name: 'Replace the saved scores with this reading…' }),
  ).toHaveCount(0);

  // Manual entry shows the change, and opens the card from the box.
  await box.getByRole('button', { name: 'Open in Manual entry' }).click();
  await expect(
    window.getByText('Editing an earlier card: rider 7, lap 1.', { exact: false }),
  ).toBeVisible();
});

test('a reading shows as the row, the card drawn with only the rider’s sections, or both (#234)', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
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
  const sections = await window.evaluate(async () => {
    const r = await (
      window as unknown as {
        tscore: {
          cardDesk(): Promise<
            | {
                ok: true;
                value: {
                  riders: { number: number; rides: Record<number, { sections: number }> }[];
                };
              }
            | { ok: false }
          >;
        };
      }
    ).tscore.cardDesk();
    return r.ok ? (r.value.riders[0]?.rides[1]?.sections ?? 0) : 0;
  });
  expect(sections).toBeGreaterThan(0);

  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  const read = window.getByRole('region', { name: 'Card read' });
  await expect(read).toBeVisible({ timeout: 10_000 });
  const view = read.getByRole('radiogroup', { name: 'Show the reading as' });
  // Drawn beside the camera's picture on a wide enough desk, under the buttons on a narrow one.
  const preview = window.getByTestId('card-preview');
  await expect(view).toBeVisible();

  // The card drawn: header, score heads, one row per section ridden, and the total.
  await view.getByText('Card', { exact: true }).click();
  await expect(preview).toBeVisible();
  await expect(preview.locator(':scope > div')).toHaveCount(sections + 3);
  await accessible('A reading shown as the card');
  await view.getByText('Both', { exact: true }).click();
  await expect(preview).toBeVisible();
  await view.getByText('Row', { exact: true }).click();
  await expect(preview).toHaveCount(0);
  await view.getByText('Card', { exact: true }).click();

  // Remembered on this laptop: still the card after leaving the desk and coming back.
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(read).toBeVisible({ timeout: 10_000 });
  await expect(preview).toBeVisible();
});

/**
 * Where the practice card's corners are in its picture (640 × 900, column 36 px wide, turned
 * 4°), from the regional card's profile: its size, and its grid's origin and unit in mm.
 */
function practiceCorners() {
  const regional = cardProfile('regional-16');
  const g = regional?.grid.on_card;
  if (!regional || !g) throw new Error('The regional card profile is missing.');
  const { width_mm: w, height_mm: h } = regional.card;
  const px = 36 / g.unit_mm;
  const a = (4 * Math.PI) / 180;
  const up = { x: Math.sin(a), y: -Math.cos(a) };
  const right = { x: -up.y, y: up.x };
  const mid = { x: 0.5 * 640, y: 0.55 * 900 };
  const half = ((regional.rows + 1) * regional.grid.row_pitch * g.unit_mm) / 2;
  const at = (x: number, y: number) => {
    const dx = (x - g.origin_x_mm) * px;
    const dy = (y - g.origin_y_mm - half) * px;
    return { x: mid.x + right.x * dx + up.x * dy, y: mid.y + right.y * dx + up.y * dy };
  };
  return {
    topLeft: at(0, h),
    topRight: at(w, h),
    bottomRight: at(w, 0),
    bottomLeft: at(0, 0),
  };
}

test('a card is read from the corners the desk marks, by mouse or keyboard', async () => {
  // Hidden on the desk (#158); kept behind its internal flag, which this test turns on.
  await run.app.close();
  run = await launchApp(undefined, { TSCORE_DESK_CORNERS: '1' });
  ({ window } = run);
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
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
  await window.getByRole('button', { name: 'Practice card: mark its corners' }).click();
  const status = window.getByRole('status').first();
  await expect(status).toHaveText("Mark the card's top-left corner (1 of 4).");
  const picture = window.getByRole('application', { name: 'Card picture: mark its corners' });
  await expect(picture).toBeFocused();
  await accessible('Marking corners');

  // Frame pixels to the screen: the picture is fitted into its box, centred.
  const box = await picture.locator('svg').boundingBox();
  if (!box) throw new Error('no picture');
  const scale = Math.min(box.width / 640, box.height / 900);
  const screen = (p: { x: number; y: number }) => ({
    x: box.x + (box.width - 640 * scale) / 2 + p.x * scale,
    y: box.y + (box.height - 900 * scale) / 2 + p.y * scale,
  });
  const click = async (p: { x: number; y: number }) => {
    const s = screen(p);
    await window.mouse.click(s.x, s.y);
  };
  const c = practiceCorners();

  // A loupe magnifies the picture beside the pointer, never over it, and takes no clicks.
  const loupe = picture.getByTestId('corner-loupe');
  await expect(loupe).toHaveCount(0);
  const at = screen(c.topLeft);
  await window.mouse.move(at.x, at.y);
  await expect(loupe).toBeVisible();
  await expect(loupe).toHaveAttribute('aria-hidden', 'true');
  const lens = await loupe.boundingBox();
  if (!lens) throw new Error('no loupe');
  const covers =
    at.x >= lens.x && at.x <= lens.x + lens.width && at.y >= lens.y && at.y <= lens.y + lens.height;
  expect(covers).toBe(false);
  // Checked on both themes.
  for (const theme of ['dark', 'light']) {
    await window.evaluate(
      (to) => document.documentElement.setAttribute('data-mantine-color-scheme', to),
      theme,
    );
    await window.waitForTimeout(300);
    await accessible(`Loupe shown, ${theme}`);
  }
  // Near the right edge it flips to the pointer's left.
  const right = screen({ x: 630, y: 450 });
  await window.mouse.move(right.x, right.y);
  const flipped = await loupe.boundingBox();
  if (!flipped) throw new Error('no loupe');
  expect(flipped.x + flipped.width).toBeLessThan(right.x);

  // The click goes through it to the picture, and Ctrl+arrows move the corner just placed by one
  // pixel of the picture.
  await click(c.topLeft);
  await expect(status).toHaveText("Mark the card's top-right corner (2 of 4).");
  const placedAt = (axis: 'cx' | 'cy') => async () =>
    Number(await picture.locator('[data-corner="1"]').getAttribute(axis));
  const cx = await placedAt('cx')();
  const cy = await placedAt('cy')();
  expect(Math.abs(cx - c.topLeft.x)).toBeLessThan(2); // a screen pixel is ~1.4 picture pixels
  await window.keyboard.press('Control+ArrowRight');
  await window.keyboard.press('Control+ArrowRight');
  await window.keyboard.press('Control+ArrowUp');
  await expect.poll(placedAt('cx')).toBeCloseTo(cx + 2, 6);
  await expect.poll(placedAt('cy')).toBeCloseTo(cy - 1, 6);
  await window.keyboard.press('Backspace');
  await expect(status).toHaveText("Mark the card's top-left corner (1 of 4).");

  // Round the wrong way: refused, and marked again.
  for (const p of [c.topRight, c.topLeft, c.bottomLeft, c.bottomRight]) await click(p);
  await expect(status).toHaveText(
    "Those corners don't fit this card. Mark them again, starting top-left.",
  );

  // Top-left, a wrong click taken back with Backspace, then top-right and bottom-right.
  await click(c.topLeft);
  await expect(status).toHaveText("Mark the card's top-right corner (2 of 4).");
  await click(c.bottomLeft);
  await window.keyboard.press('Backspace');
  await expect(status).toHaveText("Mark the card's top-right corner (2 of 4).");
  await click(c.topRight);
  await click(c.bottomRight);
  await expect(status).toHaveText("Mark the card's bottom-left corner (4 of 4).");

  // The last by keyboard: the cross starts on the last corner; arrows move it, Enter marks.
  const step = 0.02 * 900;
  const fine = 0.0025 * 900;
  const move = async (d: number, less: string, more: string) => {
    const key = d < 0 ? less : more;
    const coarse = Math.trunc(Math.abs(d) / step);
    for (let i = 0; i < coarse; i++) await window.keyboard.press(key);
    const small = Math.round((Math.abs(d) - coarse * step) / fine);
    for (let i = 0; i < small; i++) await window.keyboard.press(`Shift+${key}`);
  };
  await move(c.bottomLeft.x - c.bottomRight.x, 'ArrowLeft', 'ArrowRight');
  await move(c.bottomLeft.y - c.bottomRight.y, 'ArrowUp', 'ArrowDown');
  await window.keyboard.press('Enter');

  // Read as usual, and confirmed (#314): the label says who it is.
  await confirmReading(window);
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText(
    /Last card saved: 7 · .+ · Lap 1/,
    { timeout: 10_000 },
  );
  await expect(picture).toHaveCount(0);
});
