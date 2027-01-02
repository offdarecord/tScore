import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { syntheticCard, type RgbaImage } from '@tscore/vision';
import { chooseCardType, launchApp, type Launched } from './app';

// A card not on the black mat (#205), at card setup and at the scan desk. Drawn cards only.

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

/** A drawn card lying on `background` (red, green, blue), in a 960 × 720 frame. */
function cardOn(background: readonly [number, number, number], punched: boolean): RgbaImage {
  return syntheticCard({
    punches: punched ? [[0], [1], [2], [3], [5]] : [],
    width: 960,
    height: 720,
    columnWidth: 34,
    angle: 2,
    background: () => background,
  });
}

/** A pretend camera, showing the frame given. */
async function fakeCamera(frame: RgbaImage) {
  await window.evaluate(
    ({ width, height, data }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      const bytes = Uint8ClampedArray.from(atob(data), (c) => c.charCodeAt(0));
      const paint = () => ctx?.putImageData(new ImageData(bytes, width, height), 0, 0);
      paint();
      // A canvas stream only sends a frame when it changes: keep painting.
      setInterval(paint, 200);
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
    {
      width: frame.width,
      height: frame.height,
      data: Buffer.from(frame.data).toString('base64'),
    },
  );
}

test('card setup refuses a blank card photographed on a light table', async () => {
  await fakeCamera(cardOn([212, 206, 196], false));
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  const take = window.getByRole('button', { name: 'Take a picture of the blank card' });
  await expect(take).toBeEnabled({ timeout: 10_000 });
  await window.waitForTimeout(500);
  await take.click();
  const alert = window.getByRole('alert').filter({ hasText: 'Put the card on the black mat.' });
  await expect(alert).toContainText('take the picture again', { timeout: 15_000 });
  // Nothing was found to confirm.
  await expect(window.getByRole('button', { name: 'Yes, save it' })).toHaveCount(0);
  await accessible('One photo: not on the black mat');
});

test('the scan desk says to put the card on the black mat', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await fakeCamera(cardOn([185, 40, 45], true));
  await window
    .getByRole('navigation', { name: 'Event' })
    .getByRole('button', { name: 'Scan desk' })
    .click();
  await window.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  await expect(
    window.getByRole('alert').filter({ hasText: 'Put the card on the black mat.' }),
  ).toBeVisible({ timeout: 15_000 });
  await accessible('Scan desk: not on the black mat');
});
