import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { qrMatrix, qrPayload } from '@tscore/core';
import { REGIONAL_16, syntheticCard, type RgbaImage } from '@tscore/vision';
import type { TscoreApi } from '../src/shared/ipc';
import { launchApp, type Launched } from './app';
import { choosePhoto } from './photo-files';

// A card type from one photo of a blank card (#186), on the card tScore draws, read at the scan
// desk like any card type. Invented riders only.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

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

const status = () => window.getByRole('status').filter({ hasText: /./ }).first();
const nav = () => window.getByRole('navigation', { name: 'Event' });

/** Open the one-photo route and show it the drawn blank card. */
async function photographDrawnBlank(check = false) {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  await expect(
    window.getByRole('heading', { name: 'Add a card type from one photo', level: 2 }),
  ).toBeVisible();
  if (check) await accessible('One photo: take the picture');
  await window.getByRole('button', { name: 'Practise with a drawn card' }).click();
  await expect(
    window.getByRole('heading', {
      name: '16 sections · scores 0 1 | 2 3 5 · punched. Is this right?',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(
    window.getByRole('group', { name: 'The blank card with a circle on each score' }),
  ).toBeVisible();
}

/** Save the drawn card as a card type named `name`, by Yes. */
async function saveFromPhoto(name: string) {
  await photographDrawnBlank();
  await window.getByLabel('Card type name').fill(name);
  await window.getByRole('button', { name: 'Save card type' }).click();
  await expect(status()).toContainText(`Saved ${name}.`);
}

test('a card type from one photo: found, checked on one screen, saved assisted', async () => {
  await photographDrawnBlank(true);
  for (const [n, score] of [
    [1, '0'],
    [2, '1'],
    [3, '2'],
    [4, '3'],
    [5, '5'],
  ] as const) {
    await expect(window.getByLabel(`Score for column ${n}`)).toHaveValue(score);
  }
  await accessible('One photo: is this right?');

  // Marking style and correction rule: one click each, and the question follows.
  await window.getByText('Hole made with a pen', { exact: true }).click();
  await expect(
    window.getByRole('heading', { name: /scores 0 1 \| 2 3 5 · pen holes\. Is this right\?/ }),
  ).toBeVisible();
  await window.getByText('Punched hole', { exact: true }).click();
  await window.getByRole('radio', { name: 'No corrections' }).check();
  await expect(window.getByRole('radio', { name: 'No corrections' })).toBeChecked();

  // A score corrected: two columns the same can't be saved.
  await window.getByLabel('Score for column 5').fill('3');
  await expect(
    window.getByText('Each column needs its own score, a whole number from 0 to 99.'),
  ).toBeVisible();
  await window.getByLabel('Score for column 5').fill('5');
  await expect(
    window.getByText('Each column needs its own score, a whole number from 0 to 99.'),
  ).toHaveCount(0);

  await window.getByLabel('Card type name').fill('Example photo card');
  await window.getByRole('button', { name: 'Save card type' }).click();
  await expect(status()).toContainText('Saved Example photo card.');
  await expect(window.getByRole('button', { name: 'Share with the maintainers…' })).toBeVisible();
  await accessible('One photo: saved');

  await window.getByRole('button', { name: 'Done' }).click();
  const imported = window.getByRole('region', { name: 'Imported on this laptop' });
  const row = imported.getByRole('row').filter({ hasText: 'Example photo card' });
  await expect(row).toContainText('16');
  // No saving line under a card type any more (#314): saving is set at the scan desk.
  await expect(row).not.toContainText('You confirm every card');
});

const bubble = (column: number, section: number) =>
  window.locator(`[data-bubble="${column}-${section}"]`);
/** Where a bubble is in its picture, wherever the page has scrolled to. */
const middleOf = async (column: number, section: number) =>
  bubble(column, section).evaluate((el) => {
    const b = el.getBoundingClientRect();
    const picture = el.closest('svg')?.getBoundingClientRect();
    if (!picture) throw new Error('no picture');
    return { x: b.x + b.width / 2 - picture.x, y: b.y + b.height / 2 - picture.y };
  });

/** Drag a bubble by this many pixels of the screen. */
async function drag(column: number, section: number, dx: number, dy: number) {
  await bubble(column, section).scrollIntoViewIfNeeded();
  const b = await bubble(column, section).boundingBox();
  if (!b) throw new Error(`no bubble ${column}-${section}`);
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await window.mouse.move(x, y);
  await window.mouse.down();
  await window.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 });
  await window.mouse.move(x + dx, y + dy, { steps: 3 });
  await window.mouse.up();
}

test('a circle or a column’s number drags its column, and the top and bottom rows line up the rest', async () => {
  // A small window, so the picture has to be scrolled to reach its lower rows.
  await window.setViewportSize({ width: 1024, height: 600 });
  await photographDrawnBlank();
  const before = {
    first: await middleOf(1, 1),
    lower: await middleOf(1, 9),
    other: await middleOf(2, 1),
  };
  // Sideways: the whole column follows, its rows and the other columns stay.
  await drag(1, 5, -12, 1);
  const moved = await middleOf(1, 1);
  expect(Math.abs(moved.x - (before.first.x - 12))).toBeLessThan(4);
  expect(Math.abs(moved.y - before.first.y)).toBeLessThan(1);
  expect(Math.abs((await middleOf(1, 9)).x - moved.x)).toBeLessThan(1);
  expect(Math.abs((await middleOf(2, 1)).x - before.other.x)).toBeLessThan(1);

  // Up with the top row: the bottom row stays, and the middle goes up by about half.
  const still = await middleOf(1, 16);
  await drag(1, 1, 0, -18);
  const top = await middleOf(1, 1);
  expect(top.y).toBeLessThan(moved.y - 12);
  expect(Math.abs((await middleOf(1, 16)).y - still.y)).toBeLessThan(1.5);
  const half = before.lower.y - (await middleOf(1, 9)).y;
  expect(half).toBeGreaterThan(4);
  expect(half).toBeLessThan(moved.y - top.y);
  await expect(bubble(1, 1)).toBeVisible();

  // The orange number above a column drags like its top circle: down moves the top row down,
  // the bottom row staying, and sideways its column. People reach for the numbers first.
  const number = window.getByRole('slider', { name: 'Column 2, score 1' });
  await number.scrollIntoViewIfNeeded();
  const head = await number.boundingBox();
  if (!head) throw new Error('no column number');
  const [hx, hy] = [head.x + head.width / 2, head.y + head.height / 2];
  const second = await middleOf(2, 1);
  await window.mouse.move(hx, hy);
  await window.mouse.down();
  await window.mouse.move(hx + 4, hy + 10, { steps: 3 });
  await window.mouse.move(hx + 8, hy + 20, { steps: 3 });
  await window.mouse.up();
  const lowered = await middleOf(2, 1);
  expect(lowered.y).toBeGreaterThan(second.y + 12);
  expect(lowered.x).toBeGreaterThan(second.x + 4);
  expect(Math.abs((await middleOf(1, 16)).y - still.y)).toBeLessThan(1.5);
});

test('the steps, the handles and How to place the circles show what to drag (#445)', async () => {
  // A laptop where it's never been shown: it opens by itself, once.
  await run.app.close();
  run = await launchApp(undefined, { TSCORE_TEST_WELCOME: '1' });
  ({ window } = run);
  // The first-run welcome comes first.
  await expect(window.getByRole('dialog', { name: 'Welcome to tScore' })).toBeVisible();
  await window.keyboard.press('Escape');
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  await window.getByRole('button', { name: 'Practise with a drawn card' }).click();
  const howTo = window.getByRole('dialog', { name: 'How to place the circles' });
  await expect(howTo).toBeVisible({ timeout: 15_000 });
  await expect(howTo.getByText('Orange numbers:')).toBeVisible();
  await expect(howTo.getByText('drag the top row onto section 1.')).toBeVisible();
  await accessible('How to place the circles');
  // Got it has the focus: Enter closes it, and it doesn't come back by itself.
  await window.keyboard.press('Enter');
  await expect(howTo).toBeHidden();

  // Beside the picture: the three steps, each naming the handle it uses.
  await expect(window.getByText('drag each one sideways onto its printed score.')).toBeVisible();
  await expect(window.getByText('Blue Sect 16 handle:')).toBeVisible();
  // The row handles say which section they move.
  const picture = window.getByRole('group', { name: 'The blank card with a circle on each score' });
  await expect(picture.getByText('Sect 1', { exact: true })).toBeVisible();
  await expect(picture.getByText('Sect 16', { exact: true })).toBeVisible();

  // Show me how plays it again; the animation moves the circles on its own card.
  await window.getByRole('button', { name: 'Show me how' }).click();
  await expect(howTo).toBeVisible();
  await expect(howTo.getByText('Rows on sections 1 to 15')).toBeVisible({ timeout: 15_000 });
  await howTo.getByRole('button', { name: 'Got it (Enter)' }).click();
  await expect(howTo).toBeHidden();

  // Another card type set up on this laptop: not shown by itself again.
  await window.getByRole('button', { name: 'Practise with a drawn card' }).click();
  await expect(picture).toBeVisible({ timeout: 15_000 });
  await window.waitForTimeout(500);
  await expect(howTo).toBeHidden();
});

test('the keyboard moves the circles too, and columns and sections can be changed', async () => {
  await photographDrawnBlank();
  const column = window.getByRole('slider', { name: 'Column 1, score 0' });
  const at = Number(await column.getAttribute('aria-valuenow'));
  await column.focus();
  await window.keyboard.press('Shift+ArrowRight');
  await window.keyboard.press('ArrowLeft');
  await expect
    .poll(async () => Number(await column.getAttribute('aria-valuenow')))
    .toBeCloseTo(at + 0.9, 5);
  const bottom = window.getByRole('slider', { name: 'Bottom row' });
  const low = Number(await bottom.getAttribute('aria-valuenow'));
  await bottom.focus();
  await window.keyboard.press('Shift+ArrowUp');
  await expect
    .poll(async () => Number(await bottom.getAttribute('aria-valuenow')))
    .toBeGreaterThan(low + 0.8);

  // A column taken out and another put in.
  await window.getByRole('button', { name: 'Remove column 5' }).click();
  await expect(window.getByLabel('Score for column 5')).toHaveCount(0);
  await window.getByRole('button', { name: 'Add a column' }).click();
  await expect(window.getByLabel('Score for column 6')).toHaveCount(0);
  await expect(window.getByLabel('Score for column 5')).toBeVisible();

  // Fewer sections: that many rows of circles.
  await window.getByLabel('Sections', { exact: true }).fill('12');
  await expect(bubble(1, 12)).toHaveCount(1);
  await expect(bubble(1, 13)).toHaveCount(0);
  await accessible('One photo: circles moved');

  // Nothing is saved until it's saved.
  await window
    .getByRole('button', { name: /Card types/ })
    .first()
    .click();
  const imported = window.getByRole('region', { name: 'Imported on this laptop' });
  await expect(imported.getByText('No card types imported on this laptop yet.')).toBeVisible();
});

/** A drawn card with no black section column, 12 sections. */
const plainCard = (card: Partial<Parameters<typeof syntheticCard>[0]> = {}) =>
  syntheticCard(
    {
      punches: [],
      columnShare: 1,
      printedRings: false,
      columnWidth: 60,
      width: 1000,
      height: 1400,
      ...card,
    },
    { ...REGIONAL_16, rows: 12 },
  );

/** Choose a pretend camera at the Scan desk, showing one picture. */
async function cameraShows(frame: RgbaImage) {
  await window.evaluate(
    ({ width, height, b64 }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      const bytes = Uint8ClampedArray.from(atob(b64), (c) => c.charCodeAt(0));
      const picture = new ImageData(bytes, width, height);
      // A canvas stream only sends a frame when it changes: keep painting.
      setInterval(() => ctx?.putImageData(picture, 0, 0), 100);
      const stream = canvas.captureStream(10);
      const camera = {
        kind: 'videoinput',
        deviceId: 'example-camera',
        groupId: 'example',
        label: 'Example document camera',
        toJSON: () => ({}),
      } as MediaDeviceInfo;
      navigator.mediaDevices.enumerateDevices = () => Promise.resolve([camera]);
      navigator.mediaDevices.getUserMedia = () => Promise.resolve(stream);
    },
    { width: frame.width, height: frame.height, b64: Buffer.from(frame.data).toString('base64') },
  );
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera').selectOption('example-camera');
}

test('a card with no black column is set up from its print, and read at the scan desk (#130, #445)', async () => {
  test.setTimeout(120_000);
  await openOnePhoto();
  await choosePhoto(window, 'no-strip.png', plainCard());
  await expect(
    window.getByRole('heading', {
      name: '12 sections · scores 0 1 2 3 5 · punched. Is this right?',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(window.getByText(/^This card has no black section column/)).toBeVisible();
  await accessible('One photo: no black column');

  // Upside down and back again: the scores are found each way up.
  const turn = window.getByRole('button', { name: 'Turn the card a quarter' });
  for (let i = 0; i < 4; i++) await turn.click();
  await expect(
    window.getByRole('heading', { name: /^12 sections · scores 0 1 2 3 5/ }),
  ).toBeVisible();

  await window.getByLabel('Card type name').fill('Example plain card');
  await window.getByRole('button', { name: 'Save card type' }).click();
  await expect(status()).toHaveText(
    "Saved Example plain card. It's ready to use at the scan desk.",
  );
  await window.getByRole('button', { name: 'Done' }).click();
  const row = window.getByRole('row').filter({ hasText: 'Example plain card' });
  await expect(row).toBeVisible();
  await expect(row).not.toContainText("The camera can't find this card type by itself");

  // At the scan desk the camera finds a marked one, a little crooked, and a person confirms it.
  await eventWithPhotoCard('Example plain card');
  const scores = [0, 1, 2, 3, 5, 0, 1, 2, 3, 5];
  await cameraShows(
    plainCard({
      punches: [...scores.map((v) => [v]), [], []],
      angle: 4,
      label: qrMatrix(qrPayload('ECT', 7, 1, 1)),
    }),
  );
  await expect(status()).toHaveText(
    'Check the reading against the card. Press Enter to save it, or Esc to read it again.',
    { timeout: 20_000 },
  );
  await accessible('A card with no black column read at the scan desk');
  await window.keyboard.press('Enter');
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText(
    /Last card saved: 7 · .+ · Lap 1/,
  );
  const saved = await window.evaluate(async () => {
    const r = await (window as unknown as { tscore: TscoreApi }).tscore.cardDesk();
    if (!r.ok) throw new Error(r.error.message);
    return r.value.cards.find((c) => c.number === 7);
  });
  expect(JSON.stringify(saved)).toContain(JSON.stringify(scores));
});

/** The digits 0–9 in this computer's Arial, to print a drawn card's scores with. */
async function arialDigits(): Promise<RgbaImage[]> {
  const drawn = await window.evaluate(() =>
    Array.from({ length: 10 }, (_, digit) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 160;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 160, 160);
      ctx.fillStyle = '#000';
      ctx.font = '120px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(digit), 80, 80);
      return Array.from(ctx.getImageData(0, 0, 160, 160).data);
    }),
  );
  return drawn.map((d) => ({ width: 160, height: 160, data: Uint8ClampedArray.from(d) }));
}

test('the scores are read from the print, on a card photographed upside down (#445)', async () => {
  test.setTimeout(120_000);
  await openOnePhoto();
  const card = syntheticCard(
    {
      punches: [],
      scoreDigits: await arialDigits(),
      columnWidth: 60,
      width: 1000,
      height: 1400,
      angle: 180,
      at: { x: 0.5, y: 0.45 },
    },
    { ...REGIONAL_16, rows: 12, values: [5, 3, 2, 1, 0] },
  );
  await choosePhoto(window, 'other-order.png', card);
  await expect(
    window.getByRole('heading', {
      name: '12 sections · scores 5 3 | 2 1 0 · punched. Is this right?',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(status()).toHaveText(
    'The card was upside down, so tScore turned the picture. Check the circles against it.',
  );
  // Every number was read, so none is called a guess.
  await expect(window.getByText(/couldn't read the number/)).toHaveCount(0);
  await accessible('One photo: the scores read from the print');

  await window.getByLabel('Card type name').fill('Example other order');
  await window.getByRole('button', { name: 'Save card type' }).click();
  await expect(status()).toHaveText(
    "Saved Example other order. It's ready to use at the scan desk.",
  );
});

/** A new event that accepts only the card type from the photo, with eleven riders. */
async function eventWithPhotoCard(name = 'Example photo card') {
  await window.getByRole('button', { name: 'All events', exact: true }).click();
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Event code/).fill('ECT');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('2');
  const types = window.getByRole('group', { name: /Card types/ });
  await types.getByRole('checkbox', { name: /^VIC 16 sections/ }).uncheck();
  await expect(types.getByRole('checkbox', { name })).toBeChecked();
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  const csv = join(run.userData, 'riders.csv');
  const riders = Array.from({ length: 11 }, (_, i) => `${i + 1},Avery,Stone${i + 1},Trial 3,,`);
  writeFileSync(
    csv,
    ['Number,Given name,Family name,Class,Club,Competition status', ...riders].join('\r\n') +
      '\r\n',
  );
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 11 riders' }).click();
  await expect(window.getByText('11 riders imported.')).toBeVisible();
}

test('a card type from a photo is confirmed with Enter, and saves by itself once the desk turns automatic saving on', async () => {
  test.setTimeout(120_000);
  await saveFromPhoto('Example photo card');
  await window.getByRole('button', { name: 'Card types', exact: true }).click();
  await eventWithPhotoCard();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(window.getByRole('heading', { name: 'Scan desk', level: 2 })).toBeVisible();

  // Off by default: a person confirms the card with Enter.
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await expect(status()).toHaveText(
    'Check the reading against the card. Press Enter to save it, or Esc to read it again.',
    { timeout: 10_000 },
  );
  await window.keyboard.press('Enter');
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText('Last card saved:');
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await expect(status()).toHaveText('Place the next card on the mat.', { timeout: 5_000 });

  // The desk decides, not the card type: a card type added on this laptop saves by itself too.
  const autoSave = window.getByRole('switch', { name: 'Save clear cards automatically' });
  await expect(autoSave).toBeEnabled();
  await autoSave.click({ force: true });
  await expect(autoSave).toBeChecked();
  await accessible('Automatic saving on for a card type added on this laptop');
  const delay = window.getByLabel('After a delay of (seconds)');
  await delay.fill('0');
  await delay.blur();
  await expect(delay).toHaveValue('0');
  const lastCard = window.getByRole('log', { name: 'Last card' });
  const before = await lastCard.innerText();
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  // Saved with no Enter: the last card changes to the new one.
  await expect(lastCard).not.toHaveText(before, { timeout: 10_000 });
  await expect(lastCard).toContainText(/Last card saved: \d+ · .+ · Lap \d+/);
});

/** Open the one-photo route, ready for a photo file. */
async function openOnePhoto() {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
}

test('a card with its section column at the left is set up from one photo (#445)', async () => {
  await openOnePhoto();
  const side = { ...REGIONAL_16, rows: 10, cellOffsets: [1.2, 1.9, 2.6, 3.3, 4] };
  await choosePhoto(
    window,
    'side.png',
    syntheticCard(
      {
        punches: [],
        edges: { left: 0.65, right: 4.6, below: 1, above: 3 },
        header: 0,
        columnWidth: 60,
        width: 1000,
        height: 1300,
      },
      side,
    ),
  );
  await expect(
    window.getByRole('heading', {
      name: '10 sections · scores 0 1 2 3 5 · punched. Is this right?',
    }),
  ).toBeVisible({ timeout: 15_000 });
  await accessible('One photo: a column at the left');
});

test('a column partly hidden by glare asks for another photo, not a wrong count (#445)', async () => {
  await openOnePhoto();
  const p = REGIONAL_16.pitch;
  await choosePhoto(
    window,
    'glare.png',
    syntheticCard({
      punches: [],
      columnGlare: { from: 9 * p, to: 17 * p, share: 0.8, fade: 0.5 },
    }),
  );
  await expect(window.getByText(/^Glare hides part of the section column/)).toBeVisible({
    timeout: 15_000,
  });
  await expect(window.getByRole('heading', { name: /Is this right/ })).toHaveCount(0);
  await accessible('One photo: glare hides part of the column');
});
