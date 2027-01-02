import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { chooseCardType, chooseColours, launchApp, type Launched } from './app';

// A 1 × 1 pixel PNG: enough to stand in for a club's logo.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

async function pick(path: string) {
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, path);
}

/** Drag a picture from the files onto a tile (#308), as Explorer or Finder would. */
async function dropPicture(tile: Locator, bytes: Buffer, padding = 0) {
  const dataTransfer = await window.evaluateHandle(
    ({ data, padding }) => {
      const dt = new DataTransfer();
      const file = [new Uint8Array(data), new Uint8Array(padding)];
      dt.items.add(new File(file, 'logo.png', { type: 'image/png' }));
      return dt;
    },
    { data: [...bytes], padding },
  );
  await tile.dispatchEvent('dragover', { dataTransfer });
  await tile.dispatchEvent('drop', { dataTransfer });
}

async function checkAxe() {
  await window.mouse.move(700, 20);
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    axe.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);
}

test('the event and sponsor logos are chosen on Event setup and shown on the big screen', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const card = window.getByRole('region', { name: 'Logos' });
  await expect(card).toBeVisible();

  // Nothing set: one row of tiles (club, event, add sponsor), each a button that says what it does.
  const clubTile = card.getByRole('button', { name: 'Club logo: none, choose a file' });
  const eventTile = card.getByRole('button', { name: 'Event logo: none, choose a file' });
  const addTile = card.getByRole('button', { name: 'Add sponsor: choose a file' });
  // Measured together, in one frame: measured one by one, each could see the page at a
  // different scroll position while it settles.
  const tiles = await Promise.all([clubTile, eventTile, addTile].map((b) => b.elementHandle()));
  const tops = await window.evaluate(
    (els) => els.map((e) => (e ? Math.round(e.getBoundingClientRect().top) : null)),
    tiles,
  );
  expect(tops).not.toContain(null);
  expect(new Set(tops).size).toBe(1);
  await checkAxe();

  const logo = join(run.userData, 'club.png');
  writeFileSync(logo, PNG);
  await pick(logo);
  await eventTile.click();
  await expect(card.getByRole('img', { name: 'Event logo' })).toBeVisible();
  const eventOptions = card.getByRole('button', { name: 'Event logo, options' });
  await expect(eventOptions).toBeVisible();

  // Sponsors: chosen, dragged in, reordered with the keyboard menu and by dragging. Bytes after
  // the end of a PNG are ignored, so these are three different files of the same picture.
  await addTile.click();
  await dropPicture(addTile, Buffer.concat([PNG, Buffer.from([2])]));
  await dropPicture(addTile, Buffer.concat([PNG, Buffer.from([3])]));
  const sponsors = card.getByRole('img', { name: /^Sponsor \d$/ });
  await expect(sponsors).toHaveCount(3);
  const ids = () => sponsors.evaluateAll((imgs) => imgs.map((i) => (i as HTMLImageElement).src));
  const first = await ids();
  expect(new Set(first).size).toBe(3);

  await card.getByRole('button', { name: 'Sponsor 1, options' }).focus();
  await window.keyboard.press('Enter');
  await expect(window.getByRole('menuitem', { name: 'Move left' })).toHaveCount(0);
  await window.getByRole('menuitem', { name: 'Move right' }).click();
  await expect.poll(ids).toEqual([first[1], first[0], first[2]]);

  await card
    .getByRole('button', { name: 'Sponsor 3, options' })
    .dragTo(card.getByRole('button', { name: 'Sponsor 1, options' }));
  await expect.poll(ids).toEqual([first[2], first[1], first[0]]);

  await card.getByRole('button', { name: 'Sponsor 2, options' }).click();
  await window.getByRole('menuitem', { name: 'Remove' }).click();
  await expect(sponsors).toHaveCount(2);
  expect(await ids()).toEqual([first[2], first[0]]);

  // Replace on hover keeps the sponsor's place.
  await card.getByRole('img', { name: 'Sponsor 1' }).hover();
  await card.getByRole('button', { name: 'Replace Sponsor 1' }).click();
  // The plain picture (chosen in the dialog) goes in the first place; the second stays.
  await expect.poll(ids).toEqual([first[0], first[0]]);
  await card.getByRole('img', { name: 'Sponsor 2' }).hover();
  await card.getByRole('button', { name: 'Remove Sponsor 2' }).click();
  await expect(card.getByRole('img', { name: /^Sponsor \d$/ })).toHaveCount(1);

  // Not a picture, whatever the file is called: said on the tile it was meant for.
  const fake = join(run.userData, 'fake.png');
  writeFileSync(fake, 'not a picture');
  await pick(fake);
  await addTile.click();
  await expect(addTile.getByRole('alert')).toHaveText('Not a PNG or JPEG (TS-SET-005)');
  // Too big, dragged in: said on that tile without sending it.
  await dropPicture(eventOptions, PNG, 1_000_001);
  await expect(card.getByRole('alert')).toHaveText('Over 1 MB (TS-SET-006)');
  await expect(card.getByRole('img', { name: 'Event logo' })).toBeVisible();

  await checkAxe();
  // Dark mode: the logos still sit on white, as they print.
  await chooseColours(window, 'Dark');
  await expect(card.locator('.tscore-logo-paper').first()).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await checkAxe();
  await chooseColours(window, 'Light');

  await window
    .getByRole('navigation', { name: 'Event' })
    .getByRole('button', { name: 'Results' })
    .click();
  const opened = run.app.waitForEvent('window');
  await window.getByRole('button', { name: 'Show live scores' }).click();
  const screen = await opened;
  await expect(screen.locator('img.live-logo')).toHaveCount(1);
  await expect(screen.locator('img.live-sponsor')).toHaveCount(1);
  // The tScore credit (#110): always there, with a QR code to the project.
  const credit = screen.locator('.live-credit');
  await expect(credit).toContainText('Results brought to you by');
  await expect(credit.getByRole('img', { name: 'tScore', exact: true })).toBeVisible();
  await expect(
    credit.getByRole('img', { name: 'https://github.com/offdarecord/tScore' }),
  ).toBeVisible();
  if (process.env.TSCORE_SHOT) await screen.screenshot({ path: process.env.TSCORE_SHOT });
});

test("the club logo is shown beside the event's and filled in for the club's next event", async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel('Club', { exact: true }).fill('Example MCC');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const card = window.getByRole('region', { name: 'Logos' });
  await expect(card).toContainText("Example MCC's next events get it automatically");

  const logo = join(run.userData, 'badge.png');
  writeFileSync(logo, PNG);
  await pick(logo);
  await card.getByRole('button', { name: 'Club logo: none, choose a file' }).click();
  await expect(card.getByRole('img', { name: 'Club logo' })).toBeVisible();
  await expect(card.getByText('↻ for Example MCC')).toBeVisible();
  await card.getByRole('button', { name: 'Event logo: none, choose a file' }).click();

  await window
    .getByRole('navigation', { name: 'Event' })
    .getByRole('button', { name: 'Results' })
    .click();
  const opened = run.app.waitForEvent('window');
  await window.getByRole('button', { name: 'Show live scores' }).click();
  const screen = await opened;
  await expect(screen.locator('img.live-logo')).toHaveCount(2);
  await expect(screen.locator('img.live-club-logo')).toHaveCount(1);

  // The club's next event on this laptop starts with its logo.
  await run.app.close();
  run = await launchApp(run);
  ({ window } = run);
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial 2');
  await window.getByLabel('Club', { exact: true }).fill('example mcc');
  await window.getByLabel(/^Date\b/).fill('2027-03-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const next = window.getByRole('region', { name: 'Logos' });
  await expect(next.getByRole('img', { name: 'Club logo' })).toBeVisible();
  await expect(next.getByRole('img', { name: 'Event logo' })).toHaveCount(0);
});
