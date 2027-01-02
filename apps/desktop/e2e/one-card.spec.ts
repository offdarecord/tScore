import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { qrMatrix, qrPayload } from '@tscore/core';
import { syntheticCard, type RgbaImage } from '@tscore/vision';
import { chooseCardType, confirmReading, launchApp, type Launched } from './app';

// One card at a time at the scan desk (#202): a second card in view is refused, and nothing is
// saved. Drawn cards and invented riders only.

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

const SIZE = { width: 960, height: 720, columnWidth: 34 } as const;
const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3];

/** Rider 7's card for a lap, drawn with its label for the event "ECT", at `x` across the frame. */
function lapCard(lap: number, x: number): RgbaImage {
  return syntheticCard({
    punches: scores.map((s) => [s]),
    label: qrMatrix(qrPayload('ECT', 7, 1, lap)),
    ...SIZE,
    at: { x, y: 0.55 },
    angle: 3,
  });
}

/** Cards drawn on the dark mat, in one frame: the lighter pixel is a card's. */
function together(...frames: RgbaImage[]): RgbaImage {
  const [first] = frames;
  if (!first) throw new Error('no frame');
  const data = new Uint8ClampedArray(first.data.length);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.max(...frames.map((f) => f.data[i] ?? 0));
  }
  return { width: first.width, height: first.height, data };
}

const pixels = (f: RgbaImage) => Buffer.from(f.data).toString('base64');

/** A pretend camera, showing the frame given (and any shown later by `show`). */
async function fakeCamera(frame: RgbaImage) {
  await window.evaluate(
    ({ width, height, data }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      let current = data;
      const paint = () => {
        const bytes = Uint8ClampedArray.from(atob(current), (c) => c.charCodeAt(0));
        ctx?.putImageData(new ImageData(bytes, width, height), 0, 0);
      };
      (globalThis as { showFrame?: (d: string) => void }).showFrame = (d) => {
        current = d;
        paint();
      };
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
    { width: frame.width, height: frame.height, data: pixels(frame) },
  );
}

async function show(frame: RgbaImage) {
  await window.evaluate((d) => {
    (globalThis as { showFrame?: (d: string) => void }).showFrame?.(d);
  }, pixels(frame));
}

test('a second card in view is refused, and the card is saved once it is taken away', async () => {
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

  // Lap 1's card, with lap 2's card beside it on the mat.
  await fakeCamera(together(lapCard(1, 0.3), lapCard(2, 0.72)));
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  const status = window.getByRole('status').first();
  await expect(status).toHaveText('One card at a time: take the other cards out of view.', {
    timeout: 15_000,
  });
  await expect(window.getByRole('region', { name: 'Card read' })).toHaveCount(0);
  await expect(window.getByRole('log', { name: 'Last card' })).toHaveCount(0);
  await accessible('Scan desk: one card at a time');

  // Lap 2's card taken away: lap 1's is read, and saved as lap 1.
  await show(lapCard(1, 0.3));
  await confirmReading(window);
  await expect(window.getByRole('log', { name: 'Last card' })).toContainText(
    /Last card saved: 7 · .+ · Lap 1/,
    { timeout: 15_000 },
  );
});
