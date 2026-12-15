import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { practiceCard } from '@tscore/vision';
import { launchApp, type Launched } from './app';
import { choosePhoto } from './photo-files';

// Trying a new card type on marked cards (#107, #445), an extra after setting it up from one photo:
// the cards tScore draws, or photo files with no camera at all (#155). Invented cards only.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  window = run.window;
});

test.afterEach(async () => {
  await run.app.close();
});

async function accessible(when: string) {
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

const status = () => window.getByRole('status').filter({ hasText: /./ }).first();
const next = () => window.getByRole('button', { name: 'Next step', exact: true });
const chip = (n: number) => window.getByRole('button', { name: new RegExp(`^Card ${n},`) });

/** Set the drawn blank card up from one photo, up to its circles. */
async function setUp(blank: () => Promise<void>) {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  await blank();
  await expect(
    window.getByRole('heading', { name: /^16 sections .* Is this right\?$/ }),
  ).toBeVisible({ timeout: 15_000 });
  await window.getByLabel('Card type name').fill('Example club card');
}

const drawn = () => window.getByRole('button', { name: 'Practise with a drawn card' }).click();

async function tryIt() {
  await window.getByRole('button', { name: 'Try it on marked cards…' }).click();
  await expect(
    window.getByRole('heading', { name: 'Try it on marked cards', level: 2 }),
  ).toBeVisible();
}

/** Add marked card `n`: the first opens by itself, the rest from the Add card button. */
async function addCard(
  n: number,
  take = () => window.getByRole('button', { name: 'Add a drawn marked card' }).click(),
) {
  if (n > 1) {
    const label = n <= 3 ? `Add card ${n} of at least 3` : `Add card ${n} (up to 10)`;
    await window.getByRole('button', { name: label }).click();
  }
  await take();
  await expect(status()).toHaveText(`Card ${n} read. Check each row against the card.`);
}

test('a new card type is tried on marked cards, and saved with settings fitted to them', async () => {
  await setUp(drawn);
  await tryIt();
  await expect(next()).toBeDisabled();
  for (let n = 1; n <= 3; n++) {
    await addCard(n);
    if (n < 3) await expect(next()).toBeDisabled();
  }
  await expect(window.getByLabel('Card 3, section 16 really holds')).toHaveValue('none');
  await expect(chip(3)).toHaveAccessibleName('Card 3, every row answered');
  await expect(chip(3)).toContainText('✓');
  // The card is shown straightened, as it was read, beside its answers.
  await expect(
    window.getByRole('img', {
      name: 'Card 3 straightened, with the grid and a ring on each mark tScore read',
    }),
  ).toBeVisible();
  await chip(1).click();
  const first = window.getByLabel('Card 1, section 1 really holds');
  const read = await first.inputValue();
  expect(read).toMatch(/^[01235]$/);
  await accessible('Marked cards');
  await next().click();

  await expect(window.getByRole('heading', { name: 'How it reads your cards' })).toBeVisible();
  await expect(
    window.getByText('48 of 48 rows on 3 cards read right, 0 left to a person, 0 read wrong.'),
  ).toBeVisible();
  await expect(window.getByText("The circles probably aren't on the card's scores")).toBeHidden();
  await accessible('How it reads');

  // A row the club says holds something else isn't read right, and is shown for checking.
  const previous = window.getByRole('button', { name: 'Previous step', exact: true });
  await previous.click();
  await chip(1).click();
  await first.selectOption(read === '5' ? '0' : '5');
  await next().click();
  await expect(window.getByText(/^47 of 48 rows on 3 cards read right/)).toBeVisible();
  await expect(window.getByRole('row', { name: /^1 / }).first()).toContainText(/Wrong|To a person/);
  await previous.click();
  await first.selectOption(read);
  await next().click();
  await expect(window.getByText(/^48 of 48 rows/)).toBeVisible();

  await window.getByRole('button', { name: 'Use these settings' }).click();
  await expect(status()).toContainText(
    '48 of 48 rows read right. Save the card type to keep them.',
  );
  await window.getByRole('button', { name: 'Save card type' }).click();
  await expect(status().or(window.getByRole('alert')).first()).toHaveText(
    "Saved Example club card. It's ready to use at the scan desk.",
    { timeout: 15_000 },
  );
  const dir = join(run.userData, 'card-profiles');
  const kept = JSON.parse(readFileSync(join(dir, 'example-club-card.json'), 'utf8')) as {
    trust: string;
    locator: string;
    rows: number;
    grid: { on_card?: unknown };
    thresholds: { tuned_from: { source: string; cards: number; rows: number } };
    blank_image?: string;
  };
  expect(kept.trust).toBe('assisted');
  expect(kept.locator).toBe('black-column');
  expect(kept.rows).toBe(16);
  expect(kept.grid.on_card).toBeDefined();
  expect(kept.thresholds.tuned_from).toMatchObject({ source: 'synthetic', cards: 3, rows: 48 });
  expect(kept.blank_image).toBe('example-club-card.blank.png');
  expect(existsSync(join(dir, 'example-club-card.blank.png'))).toBe(true);

  // Share it with the maintainers, by the same path as any card type.
  await window.getByRole('button', { name: 'Share with the maintainers…' }).click();
  const share = window.getByRole('dialog', { name: 'Share Example club card' });
  await expect(share).toBeVisible();
  await expect(share.getByText('blank.png', { exact: true })).toBeVisible();
  await expect(share.getByLabel('The card type, exactly as it goes in the file')).toContainText(
    '"trust": "assisted"',
  );
  await share.getByRole('button', { name: 'Close' }).first().click();
  await expect(share).toBeHidden();
  await window.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(window.getByRole('row', { name: /Example club card/ })).toBeVisible();
});

test('taking a marked card out stays on the step, and Undo puts it back', async () => {
  await setUp(drawn);
  await tryIt();
  for (let n = 1; n <= 3; n++) await addCard(n);
  await expect(next()).toBeEnabled();
  // With enough cards, the next one is still offered, up to ten.
  await expect(window.getByRole('button', { name: 'Add card 4 (up to 10)' })).toBeVisible();

  await chip(2).click();
  await window.getByRole('button', { name: 'Take this card out' }).click();
  await expect(status()).toHaveText('Card 2 taken out.');
  await expect(chip(3)).toHaveCount(0);
  await expect(next()).toBeDisabled();
  await accessible('Card taken out');
  await window.getByRole('button', { name: 'Undo' }).click();
  await expect(status()).toHaveText('Card 2 put back.');
  await expect(chip(3)).toBeVisible();
  await expect(next()).toBeEnabled();

  // Taken out again, the next card to add is card 3 of at least 3.
  await window.getByRole('button', { name: 'Take this card out' }).click();
  await addCard(3);
  await expect(next()).toBeEnabled();
});

test('circles half a cell off are caught, and put right with the cards and answers kept', async () => {
  await setUp(drawn);
  await tryIt();
  // Three cards read with the circles on the scores: what tScore fills in is what they hold.
  for (let n = 1; n <= 3; n++) await addCard(n);
  const back = window.getByRole('button', { name: 'Card type setup', exact: true });
  await back.click();

  /** Every column across by this many millimetres. */
  const shift = async (key: string, presses: number) => {
    for (const slider of await window.getByRole('slider', { name: /^Column \d/ }).all()) {
      await slider.focus();
      for (let i = 0; i < presses; i++) await window.keyboard.press(`Shift+${key}`);
    }
  };
  await shift('ArrowRight', 3);
  await tryIt();
  await expect(chip(3)).toHaveAccessibleName('Card 3, every row answered');
  await next().click();
  const warning = window
    .getByRole('alert')
    .filter({ hasText: "The circles probably aren't on the card's scores" });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText(/Only \d+ of 48 rows read right/);
  await accessible('Circles off, How it reads');
  await warning.getByRole('button', { name: 'Back to the circles' }).click();

  // Put right, the same cards read right and the warning goes.
  await shift('ArrowLeft', 3);
  await tryIt();
  await next().click();
  await expect(window.getByText(/^48 of 48 rows/)).toBeVisible();
  await expect(warning).toBeHidden();
});

test('a card type is set up and tried entirely from photo files, with no camera', async () => {
  await window.evaluate(() => {
    navigator.mediaDevices.enumerateDevices = () => Promise.resolve([]);
  });
  await setUp(() => choosePhoto(window, 'blank-card.png', practiceCard(0).frame));
  await expect(window.getByLabel('Camera', { exact: true })).toHaveValue('');
  await tryIt();
  for (let n = 1; n <= 3; n++) {
    await addCard(n, () => choosePhoto(window, `marked-${n}.png`, practiceCard(n).frame));
  }
  await next().click();
  await expect(window.getByText(/^48 of 48 rows on 3 cards read right/)).toBeVisible();
  await window.getByRole('button', { name: 'Use these settings' }).click();
  await window.getByRole('button', { name: 'Save card type' }).click();
  await expect(status()).toContainText('Saved Example club card.', { timeout: 15_000 });
  const kept = JSON.parse(
    readFileSync(join(run.userData, 'card-profiles', 'example-club-card.json'), 'utf8'),
  ) as { trust: string; thresholds: { tuned_from: { source: string; pictures?: string } } };
  expect(kept.trust).toBe('assisted');
  expect(kept.thresholds.tuned_from).toMatchObject({ source: 'real', pictures: 'photo' });

  // Card types says so.
  await window.getByRole('button', { name: 'Done', exact: true }).click();
  const row = window.getByRole('row', { name: /Example club card/ });
  await expect(row).toContainText('Taught from photos: check it with your camera');
  await accessible('Card types, set up from photos');
});

test('a file that isn’t a picture is refused with a plain message', async () => {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  const chooser = window.waitForEvent('filechooser');
  await window.getByRole('button', { name: 'Use a photo…' }).click();
  await (
    await chooser
  ).setFiles({ name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await expect(status()).toHaveText(
    "tScore couldn't open that photo. Choose a JPEG or PNG picture of the card.",
  );
});
