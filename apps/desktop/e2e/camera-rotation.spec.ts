import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { qrMatrix, qrPayload } from '@tscore/core';
import { syntheticCard, type RgbaImage } from '@tscore/vision';
import { launchApp, type Launched } from './app';

// Turning the camera's picture in tScore (#237): a card lying sideways under a landscape camera
// is read once the desk turns the picture 90°, and the turn is remembered for that camera.
// Drawn cards and invented riders only.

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
  await window.waitForTimeout(300);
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

/**
 * Rider 7's lap 1 card, lying on its side in a landscape picture: its top points left, so
 * turning the picture 90° right stands it upright.
 */
function sidewaysCard(): RgbaImage {
  return syntheticCard({
    punches: [0, 1, 2, 3, 5, 0, 0, 1, 5, 3].map((s) => [s]),
    label: qrMatrix(qrPayload('ECT', 7, 1, 1)),
    width: 960,
    height: 720,
    columnWidth: 34,
    at: { x: 0.45, y: 0.5 },
    angle: -87,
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
    { width: frame.width, height: frame.height, data: Buffer.from(frame.data).toString('base64') },
  );
}

test('a sideways card is read once the picture is turned, and the turn is remembered', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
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

  await fakeCamera(sidewaysCard());
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  const rotate = window.getByLabel('Rotate', { exact: true });
  await expect(rotate).toHaveValue('0');
  // What the camera delivers is shown beside it.
  await expect(window.getByTestId('camera-delivered')).toHaveText('960 × 720', {
    timeout: 15_000,
  });
  // Lying on its side, the card isn't read: only its label is, so it goes to the Review queue.
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText(
    /Last card sent to review: 7 · .+ · Lap 1Couldn't read the card/,
    { timeout: 15_000 },
  );

  // Turned 90° right, it stands upright and is read, replacing the card not read.
  await rotate.selectOption({ label: '90° right' });
  await expect(window.getByTestId('camera-delivered')).toHaveText('960 × 720 · turned 90°');
  await expect(window.getByLabel('Camera view')).toHaveAttribute('data-rotation', '90');
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText(
    /Last card saved: 7 · .+ · Lap 1/,
    { timeout: 15_000 },
  );
  await accessible('Scan desk: camera turned');

  // After a restart, the camera is turned the same way.
  await run.app.close();
  run = await launchApp(run);
  ({ window } = run);
  await window.getByRole('button', { name: 'Open Example Club Trial' }).click();
  await fakeCamera(sidewaysCard());
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(window.getByLabel('Rotate', { exact: true })).toHaveValue('90', {
    timeout: 15_000,
  });
  await expect(window.getByTestId('camera-delivered')).toHaveText('960 × 720 · turned 90°', {
    timeout: 15_000,
  });
});
