import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { practiceCard, type RgbaImage } from '@tscore/vision';
import { launchApp, type Launched } from './app';

// Teach a card from photo files (#155), with no camera at all: the blank card and three marked
// cards opened as PNG files. The photos are cards tScore draws; no real cards or names.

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

/** A drawn card as PNG bytes, as a phone or scanner would save it. */
async function png(frame: RgbaImage): Promise<Buffer> {
  const b64 = await window.evaluate(
    ({ width, height, data }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const bytes = Uint8ClampedArray.from(atob(data), (c) => c.charCodeAt(0));
      canvas.getContext('2d')?.putImageData(new ImageData(bytes, width, height), 0, 0);
      return canvas.toDataURL('image/png').split(',')[1] ?? '';
    },
    { width: frame.width, height: frame.height, data: Buffer.from(frame.data).toString('base64') },
  );
  return Buffer.from(b64, 'base64');
}

/** Choose Use a photo… and open the file given. */
async function usePhoto(name: string, frame: RgbaImage) {
  const bytes = await png(frame);
  const chooser = window.waitForEvent('filechooser');
  await window.getByRole('button', { name: 'Use a photo…' }).click();
  await (await chooser).setFiles({ name, mimeType: 'image/png', buffer: bytes });
}

const status = () => window.getByRole('status').filter({ hasText: /./ }).first();
const next = () => window.getByRole('button', { name: 'Next', exact: true });

test('a card type is taught entirely from photo files, with no camera', async () => {
  // No camera connected.
  await window.evaluate(() => {
    navigator.mediaDevices.enumerateDevices = () => Promise.resolve([]);
  });
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Teach a card…' }).click();
  await expect(window.getByRole('heading', { name: 'Step 1 of 9: Blank card' })).toBeVisible();
  await expect(window.getByLabel('Camera', { exact: true })).toHaveValue('');
  await accessible('Blank card, with Use a photo');

  // 1. The blank card from a photo, straightened by its four corners as a camera picture is.
  const blank = practiceCard(0);
  await usePhoto('blank-card.png', blank.frame);
  await expect(status()).toHaveText("Mark the card's top-left corner (1 of 4).");
  const picture = window.getByRole('application', { name: 'Card picture: mark its corners' });
  const box = await picture.locator('svg').boundingBox();
  if (!box) throw new Error('no picture');
  const { width, height } = blank.frame;
  const scale = Math.min(box.width / width, box.height / height);
  const c = blank.corners;
  for (const p of [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft]) {
    await window.mouse.click(
      box.x + (box.width - width * scale) / 2 + p.x * scale,
      box.y + (box.height - height * scale) / 2 + p.y * scale,
    );
  }
  await expect(status()).toHaveText("The blank card's corners are marked.");
  await next().click();

  // 2–6. Describe it, as for a camera picture.
  await window.getByLabel('Card type name').fill('Example photo card');
  await window.getByLabel('Width (mm)').fill('43');
  await window.getByLabel('Height (mm)').fill('173');
  await window.getByLabel('Section rows').fill('16');
  await next().click();
  await expect(window.getByRole('radio', { name: 'By its black section column' })).toBeChecked();
  await next().click();
  await expect(window.getByRole('heading', { name: 'Step 4 of 9: Columns' })).toBeVisible();
  await next().click();
  await next().click();
  await next().click();
  await expect(window.getByRole('heading', { name: 'Step 7 of 9: Marked cards' })).toBeVisible();

  // 7. Three marked cards from photos.
  for (let n = 1; n <= 3; n++) {
    if (n > 1) await window.getByRole('button', { name: `Add card ${n} of at least 3` }).click();
    await usePhoto(`marked-${n}.png`, practiceCard(n).frame);
    await expect(status()).toHaveText(`Card ${n} read. Check each row against the card.`);
  }
  await next().click();
  await expect(window.getByText(/^48 of 48 rows on 3 cards read right/)).toBeVisible();
  await next().click();

  // 9. Saved, recording that it was taught from photos.
  await window.getByRole('button', { name: 'Save card type' }).click();
  await expect(status().or(window.getByRole('alert')).first()).toHaveText(
    'Saved Example photo card. tScore suggests each reading and a person confirms every card.',
    { timeout: 15_000 },
  );
  const kept = JSON.parse(
    readFileSync(join(run.userData, 'card-profiles', 'example-photo-card.json'), 'utf8'),
  ) as { trust: string; thresholds: { tuned_from: { source: string; pictures?: string } } };
  expect(kept.trust).toBe('assisted');
  expect(kept.thresholds.tuned_from).toMatchObject({ source: 'real', pictures: 'photo' });

  // Card types says so.
  await window.getByRole('button', { name: 'Back to card types' }).click();
  const row = window.getByRole('row', { name: /Example photo card/ });
  await expect(row).toContainText('Taught from photos: check it with your camera');
  await expect(row).toContainText('You confirm every card');
  await accessible('Card types, taught from photos');
});

test('a file that isn’t a picture is refused with a plain message', async () => {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Teach a card…' }).click();
  const chooser = window.waitForEvent('filechooser');
  await window.getByRole('button', { name: 'Use a photo…' }).click();
  await (
    await chooser
  ).setFiles({ name: 'notes.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') });
  await expect(status()).toHaveText(
    "tScore couldn't open that photo. Choose a JPEG or PNG picture of the card.",
  );
});
