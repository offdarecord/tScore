import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

// Teach a card (#107), practised on cards tScore draws: the regional card, taught as if it were a
// club's own. Invented cards only; the run on real cards is #131.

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

/**
 * Where the drawn blank card's corners are in its picture (640 × 900, column 34 px wide, turned
 * 3°), from the regional card: 43 × 145 mm, grid origin 19.54, 12.29 mm, 9.307 mm a unit.
 */
function blankCorners() {
  const px = 34 / 9.307;
  const a = (3 * Math.PI) / 180;
  const up = { x: Math.sin(a), y: -Math.cos(a) };
  const right = { x: -up.y, y: up.x };
  const mid = { x: 0.5 * 640, y: 0.55 * 900 };
  const half = (17 * 0.675 * 9.307) / 2;
  const at = (x: number, y: number) => {
    const dx = (x - 19.54) * px;
    const dy = (y - 12.29 - half) * px;
    return { x: mid.x + right.x * dx + up.x * dy, y: mid.y + right.y * dx + up.y * dy };
  };
  return [at(0, 145), at(43, 145), at(43, 0), at(0, 0)];
}

const status = () => window.getByRole('status').filter({ hasText: /./ }).first();
const next = () => window.getByRole('button', { name: 'Next step', exact: true });

/** Steps 1 to 3: open the wizard, mark the drawn blank card, and describe it. */
async function toColumns(check = false) {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Teach a card…' }).click();
  await expect(window.getByRole('heading', { name: 'Teach a card', level: 2 })).toBeVisible();
  await expect(window.getByRole('heading', { name: 'Step 1 of 9: Blank card' })).toBeVisible();
  await expect(next()).toBeDisabled();
  if (check) await accessible('Blank card');

  // 1. The blank card, and its corners: three by mouse, the last by keyboard.
  await window.getByRole('button', { name: 'Practise with a drawn card' }).click();
  await expect(status()).toHaveText("Mark the card's top-left corner (1 of 4).");
  const picture = window.getByRole('application', { name: 'Card picture: mark its corners' });
  await expect(picture).toBeFocused();
  const box = await picture.locator('svg').boundingBox();
  if (!box) throw new Error('no picture');
  const scale = Math.min(box.width / 640, box.height / 900);
  const corners = blankCorners();
  for (const p of corners.slice(0, 3)) {
    await window.mouse.click(
      box.x + (box.width - 640 * scale) / 2 + p.x * scale,
      box.y + (box.height - 900 * scale) / 2 + p.y * scale,
    );
  }
  await expect(status()).toHaveText("Mark the card's bottom-left corner (4 of 4).");
  const [, , bottomRight, bottomLeft] = corners as [unknown, unknown, Pt, Pt];
  await moveCross(bottomLeft.x - bottomRight.x, 'ArrowLeft', 'ArrowRight');
  await moveCross(bottomLeft.y - bottomRight.y, 'ArrowUp', 'ArrowDown');
  await window.keyboard.press('Enter');
  await expect(status()).toHaveText("The blank card's corners are marked.");
  await expect(window.getByRole('img', { name: 'The blank card' })).toBeVisible();
  await next().click();

  // 2. Size and rows.
  await expect(window.getByRole('heading', { name: 'Step 2 of 9: Size and rows' })).toBeVisible();
  await expect(window.getByText('The drawn card is 43 mm wide')).toBeVisible();
  await window.getByLabel('Card type name').fill('Example club card');
  await window.getByLabel('Width (mm)').fill('43');
  await window.getByLabel('Height (mm)').fill('145');
  await window.getByLabel('Section rows').fill('16');
  if (check) await accessible('Size and rows');
  await next().click();

  // 3. The black column is found, so cards are found by themselves.
  await expect(window.getByText(/found a black section column/)).toBeVisible();
  await expect(window.getByRole('radio', { name: 'By its black section column' })).toBeChecked();
  if (check) await accessible('Finding the card');
  await next().click();
}

/** Steps 5 and 6: punched holes, corrected by marking all but one. */
async function toMarkedCards(check = false) {
  await expect(window.getByRole('radio', { name: 'Punched hole' })).toBeChecked();
  if (check) await accessible('Marking');
  await next().click();
  await expect(
    window.getByRole('radio', { name: 'Mark every score but the right one' }),
  ).toBeChecked();
  await next().click();
  await expect(window.getByRole('heading', { name: 'Step 7 of 9: Marked cards' })).toBeVisible();
}

/** Add drawn marked card `n`: the first opens by itself, the rest from the Add card button. */
async function addCard(n: number) {
  if (n > 1) {
    const label = n <= 3 ? `Add card ${n} of at least 3` : `Add card ${n} (up to 10)`;
    await window.getByRole('button', { name: label }).click();
  }
  await window.getByRole('button', { name: 'Add a drawn marked card' }).click();
  await expect(status()).toHaveText(`Card ${n} read. Check each row against the card.`);
}

const chip = (n: number) => window.getByRole('button', { name: new RegExp(`^Card ${n},`) });

test('a club teaches tScore its card on drawn cards, saves it and shares it', async () => {
  await toColumns(true);

  // 4. The columns, drawn over the straightened blank card.
  await expect(
    window.getByRole('group', { name: 'The blank card with the rows and columns drawn on it' }),
  ).toBeVisible();
  await expect(window.getByLabel('Score for column 5')).toHaveValue('5');
  // Beside it, what good looks like (#187): circles on the score numbers, not in the gaps.
  const example = window.getByRole('figure', { name: /^What good looks like/ });
  await expect(example).toContainText('Not like this');
  await expect(example).toContainText('Each red circle sits on a score number');
  // Each guide is a slider too: the arrow keys move it, and the numbers follow.
  const across1 = window.getByLabel('Column 1 from the left (mm)');
  const at1 = Number(await across1.inputValue());
  const guide1 = window.getByRole('slider', { name: 'Column 1 guide, score 0' });
  await guide1.focus();
  await window.keyboard.press('Shift+ArrowRight');
  await expect(across1).toHaveValue(String(at1 + 1));
  await window.keyboard.press('ArrowLeft');
  await expect(across1).toHaveValue(String(Math.round((at1 + 0.9) * 10) / 10));
  // And it drags: back to about where it was.
  await dragGuide(guide1, -0.9);
  await expect
    .poll(async () => Math.abs(Number(await across1.inputValue()) - at1))
    .toBeLessThan(0.35);
  await across1.fill(String(at1));
  const bottom = window.getByLabel('Bottom of the last row (mm)');
  const bottomAt = await bottom.inputValue();
  await window.getByRole('slider', { name: 'Bottom row guide' }).focus();
  await window.keyboard.press('ArrowUp');
  await window.keyboard.press('ArrowDown');
  await expect(bottom).toHaveValue(bottomAt);
  // Two columns for the same score are refused until put right.
  await window.getByLabel('Score for column 5').fill('3');
  await expect(window.getByText('Each column needs its own score')).toBeVisible();
  await expect(next()).toBeDisabled();
  await window.getByLabel('Score for column 5').fill('5');
  await accessible('Columns');
  await next().click();

  // 5, 6. Punched holes, corrected by marking all but one.
  await toMarkedCards(true);

  // 7. Three marked cards; tScore fills in what it read, the club checks it.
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

  // 8. Thresholds proposed from the cards, and how they read them.
  await expect(window.getByRole('heading', { name: 'Step 8 of 9: How it reads' })).toBeVisible();
  await expect(window.getByText(/^tScore proposes a mark threshold of 0\.\d\d/)).toBeVisible();
  await expect(
    window.getByText('48 of 48 rows on 3 cards read right, 0 left to a person, 0 read wrong.'),
  ).toBeVisible();
  // Each row sets its own threshold from its cells (#285), near the mark: a mark set high still
  // reads these clear cards. The proposal puts the mark back.
  await window.getByLabel('Mark threshold').fill('0.95');
  await expect(window.getByText(/^48 of 48 rows/)).toBeVisible();
  await window.getByRole('button', { name: "Use tScore's proposal" }).click();
  await expect(window.getByText(/^48 of 48 rows/)).toBeVisible();
  // The guides line up, so there's no warning.
  await expect(window.getByText("The guides probably don't line up")).toBeHidden();
  await accessible('How it reads');

  // A row the club says holds something else isn't read right, and is shown for checking.
  await window.getByRole('button', { name: 'Previous step', exact: true }).click();
  await chip(1).click();
  await first.selectOption(read === '5' ? '0' : '5');
  await next().click();
  await expect(window.getByText(/^47 of 48 rows on 3 cards read right/)).toBeVisible();
  await expect(window.getByRole('row', { name: /^1 / }).first()).toContainText(/Wrong|To a person/);
  await window.getByRole('button', { name: 'Previous step', exact: true }).click();
  await first.selectOption(read);
  await next().click();
  await expect(window.getByText(/^48 of 48 rows/)).toBeVisible();
  await next().click();

  // 9. Save: always confirmed by a person, kept with its blank card.
  await expect(window.getByRole('heading', { name: 'Step 9 of 9: Save' })).toBeVisible();
  await expect(window.getByText('example-club-card', { exact: true })).toBeVisible();
  await expect(window.getByText("The guides probably don't line up")).toBeHidden();
  await accessible('Save');
  await window.getByRole('button', { name: 'Save card type' }).click();
  // Saving draws the blank card's picture and writes it to disk: wait for its outcome, saved or
  // refused, so a refusal fails here with its own words.
  await expect(status().or(window.getByRole('alert')).first()).toHaveText(
    'Saved Example club card. tScore suggests each reading and a person confirms every card.',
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

  await window.getByRole('button', { name: 'Back to card types' }).click();
  await expect(window.getByRole('row', { name: /Example club card/ })).toBeVisible();
});

test('adding three marked cards is a straight path, and taking one out stays on the step', async () => {
  await toColumns();
  await next().click();
  await toMarkedCards();
  const step7 = window.getByRole('heading', { name: 'Step 7 of 9: Marked cards' });

  for (let n = 1; n <= 3; n++) await addCard(n);
  await expect(next()).toBeEnabled();
  // With enough cards, the next one is still offered, up to ten.
  await expect(window.getByRole('button', { name: 'Add card 4 (up to 10)' })).toBeVisible();

  // Take card 2 out: the wizard stays on step 7, with two cards.
  await chip(2).click();
  await window.getByRole('button', { name: 'Take this card out' }).click();
  await expect(status()).toHaveText('Card 2 taken out.');
  await expect(step7).toBeVisible();
  await expect(chip(3)).toHaveCount(0);
  await expect(next()).toBeDisabled();
  await accessible('Card taken out');

  // Undo puts it back where it was.
  await window.getByRole('button', { name: 'Undo' }).click();
  await expect(status()).toHaveText('Card 2 put back.');
  await expect(chip(3)).toBeVisible();
  await expect(next()).toBeEnabled();

  // Taken out again, the next card to add is card 3 of at least 3.
  await window.getByRole('button', { name: 'Take this card out' }).click();
  await expect(step7).toBeVisible();
  await addCard(3);
  await expect(step7).toBeVisible();
  await expect(next()).toBeEnabled();
});

test('columns half a cell off are caught before saving, and Back to Columns puts them right', async () => {
  await toColumns();
  const across = (n: number) => window.getByLabel(`Column ${n} from the left (mm)`);
  const placed: number[] = [];
  for (let n = 1; n <= 5; n++) placed.push(Number(await across(n).inputValue()));
  await next().click();
  await toMarkedCards();
  // Three cards read with the guides on the card: what tScore fills in is what they hold.
  for (let n = 1; n <= 3; n++) await addCard(n);

  // Now the columns go half a cell (2.5 mm) to the right, as on the card in #180.
  for (let i = 0; i < 3; i++)
    await window.getByRole('button', { name: 'Previous step', exact: true }).click();
  await expect(window.getByRole('heading', { name: 'Step 4 of 9: Columns' })).toBeVisible();
  for (let n = 1; n <= 5; n++) await across(n).fill(String((placed[n - 1] ?? 0) + 2.5));
  for (let i = 0; i < 3; i++) await next().click();

  // Step 7 shows the card as read: tScore reads it (mostly as no mark), the answers stay.
  await expect(window.getByRole('heading', { name: 'Step 7 of 9: Marked cards' })).toBeVisible();
  await expect(
    window.getByRole('img', { name: /^Card 3 straightened, with the grid/ }),
  ).toBeVisible();
  await next().click();

  // How it reads, and Save, both warn; Back to Columns goes straight there.
  const warning = window
    .getByRole('alert')
    .filter({ hasText: "The guides probably don't line up" });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText(/Only \d+ of 48 rows read right/);
  await accessible('Guides off, How it reads');
  await next().click();
  await expect(window.getByRole('heading', { name: 'Step 9 of 9: Save' })).toBeVisible();
  await expect(warning).toBeVisible();
  await warning.getByRole('button', { name: 'Back to Columns' }).click();
  await expect(window.getByRole('heading', { name: 'Step 4 of 9: Columns' })).toBeVisible();

  // Put right, the cards read right again and the warning goes.
  for (let n = 1; n <= 5; n++) await across(n).fill(String(placed[n - 1]));
  for (let i = 0; i < 4; i++) await next().click();
  await expect(window.getByRole('heading', { name: 'Step 8 of 9: How it reads' })).toBeVisible();
  await expect(window.getByText(/^48 of 48 rows/)).toBeVisible();
  await expect(warning).toBeHidden();
});

/** Drag a column guide across by `mm` millimetres of the card, with the mouse. */
async function dragGuide(guide: ReturnType<Page['getByRole']>, mm: number) {
  const card = await window
    .getByRole('group', { name: 'The blank card with the rows and columns drawn on it' })
    .boundingBox();
  // Grab the guide by its round handle, brought into view: on a short window the card's top
  // (and so the top of the guide's line) is scrolled out of sight.
  const handle = guide.locator('circle');
  await handle.scrollIntoViewIfNeeded();
  const box = await handle.boundingBox();
  if (!box || !card) throw new Error('no guide');
  const pxPerMm = card.width / 43;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await window.mouse.move(x, y);
  await window.mouse.down();
  await window.mouse.move(x + (mm * pxPerMm) / 2, y, { steps: 3 });
  await window.mouse.move(x + mm * pxPerMm, y, { steps: 3 });
  await window.mouse.up();
}

interface Pt {
  x: number;
  y: number;
}

/** Move the corner cross by keyboard: big steps, then small ones with Shift. */
async function moveCross(d: number, less: string, more: string) {
  const step = 0.02 * 900;
  const fine = 0.0025 * 900;
  const key = d < 0 ? less : more;
  const coarse = Math.trunc(Math.abs(d) / step);
  for (let i = 0; i < coarse; i++) await window.keyboard.press(key);
  const small = Math.round((Math.abs(d) - coarse * step) / fine);
  for (let i = 0; i < small; i++) await window.keyboard.press(`Shift+${key}`);
}

test('a loupe magnifies the picture while marking corners, and Ctrl+arrows nudge the last corner', async () => {
  // In Dark, so the loupe is checked on both themes (the test above runs in Light).
  await window
    .getByRole('radiogroup', { name: 'Colour scheme' })
    .getByText('Dark', { exact: true })
    .click();
  await expect(window.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Teach a card…' }).click();
  await window.getByRole('button', { name: 'Practise with a drawn card' }).click();
  const picture = window.getByRole('application', { name: 'Card picture: mark its corners' });
  await expect(picture).toBeFocused();
  const loupe = picture.getByTestId('corner-loupe');
  await expect(loupe).toHaveCount(0);

  const box = await picture.locator('svg').boundingBox();
  if (!box) throw new Error('no picture');
  const scale = Math.min(box.width / 640, box.height / 900);
  const screen = (p: Pt) => ({
    x: box.x + (box.width - 640 * scale) / 2 + p.x * scale,
    y: box.y + (box.height - 900 * scale) / 2 + p.y * scale,
  });
  const [topLeft] = blankCorners() as [Pt];

  // Hovering shows the loupe beside the pointer, never over it, and it doesn't take the click.
  const at = screen(topLeft);
  await window.mouse.move(at.x, at.y);
  await expect(loupe).toBeVisible();
  await expect(loupe).toHaveAttribute('aria-hidden', 'true');
  const lens = await loupe.boundingBox();
  if (!lens) throw new Error('no loupe');
  const covers =
    at.x >= lens.x && at.x <= lens.x + lens.width && at.y >= lens.y && at.y <= lens.y + lens.height;
  expect(covers).toBe(false);
  await accessible('Loupe shown');

  // Near the right edge it flips to the pointer's left.
  const right = screen({ x: 630, y: 450 });
  await window.mouse.move(right.x, right.y);
  const flipped = await loupe.boundingBox();
  if (!flipped) throw new Error('no loupe');
  expect(flipped.x + flipped.width).toBeLessThan(right.x);

  // The click goes through the loupe to the picture.
  await window.mouse.click(at.x, at.y);
  await expect(status()).toHaveText("Mark the card's top-right corner (2 of 4).");
  const corner = picture.locator('[data-corner="1"]');
  const cx = Number(await corner.getAttribute('cx'));
  const cy = Number(await corner.getAttribute('cy'));
  expect(Math.abs(cx - topLeft.x)).toBeLessThan(2); // a screen pixel is ~1.4 picture pixels

  // Ctrl+arrows move the corner just placed by one pixel of the picture.
  await window.keyboard.press('Control+ArrowRight');
  await window.keyboard.press('Control+ArrowRight');
  await window.keyboard.press('Control+ArrowUp');
  const at1 = (n: number, axis: 'cx' | 'cy') => async () =>
    Number(await picture.locator(`[data-corner="${n}"]`).getAttribute(axis));
  await expect.poll(at1(1, 'cx')).toBeCloseTo(cx + 2, 6);
  await expect.poll(at1(1, 'cy')).toBeCloseTo(cy - 1, 6);
  await expect(status()).toHaveText("Mark the card's top-right corner (2 of 4).");

  // Plain arrows still move the cross from there, and Enter still marks the next corner.
  await window.keyboard.press('ArrowRight');
  await window.keyboard.press('Enter');
  await expect(status()).toHaveText("Mark the card's bottom-right corner (3 of 4).");
  await expect.poll(at1(1, 'cx')).toBeCloseTo(cx + 2, 6);
  await expect.poll(at1(2, 'cx')).toBeCloseTo(cx + 2 + 0.02 * 900, 6);
  await expect.poll(at1(2, 'cy')).toBeCloseTo(cy - 1, 6);
});
