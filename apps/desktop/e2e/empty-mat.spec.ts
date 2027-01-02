import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { EMPTY_MATS, emptyMatFrame, type RgbaImage } from '@tscore/vision';
import { chooseCardType, launchApp, type Launched } from './app';

// An empty light mat at the scan desk (#328): with the camera head's shadow and a dark strip at
// the view's edge, the desk says "Place a card" and nothing on it moves. Drawn mats only.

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
const stats = () => window.getByRole('region', { name: 'Scan desk stats for this event' });

/** A pretend camera that shows these frames in turn, a few times a second. */
async function scanDesk(frames: readonly RgbaImage[]) {
  await window.evaluate(
    (all) => {
      const images = all.map(
        (f) =>
          new ImageData(
            Uint8ClampedArray.from(atob(f.b64), (c) => c.charCodeAt(0)),
            f.width,
            f.height,
          ),
      );
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      let i = 0;
      const paint = () => {
        const f = images[i++ % images.length];
        if (!ctx || !f) return;
        canvas.width = f.width;
        canvas.height = f.height;
        ctx.putImageData(f, 0, 0);
      };
      paint();
      setInterval(paint, 120);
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
    frames.map((f) => ({
      width: f.width,
      height: f.height,
      b64: Buffer.from(f.data).toString('base64'),
    })),
  );
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption('example-camera');
  await window.getByRole('switch', { name: 'Show stats' }).click();
}

test('an empty light mat with a shadow says "Place a card", and the desk stays still (#328)', async () => {
  test.setTimeout(90_000);
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel(/^Event name/).fill('Example Club Trial');
  await window.getByLabel(/^Event code/).fill('ECT');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();

  // A grey-blue mat with the head's shadow and a dark strip at the edge, the shadow drifting.
  const mat = EMPTY_MATS.find((m) => m.name.startsWith('grey-blue mat, a dark strip'));
  if (!mat) throw new Error('no such mat');
  await scanDesk([0, 1, 2, 3].map((i) => emptyMatFrame(mat, i)));
  const status = window.getByRole('status').first();
  await expect(status).toHaveText('Place a card on the mat.', { timeout: 15_000 });
  await expect(stats()).toBeVisible();

  // Over five seconds the stats don't move, the message stays, and the hint stays hidden.
  const top = async () => (await stats().boundingBox())?.y ?? -1;
  const first = await top();
  const tops: number[] = [];
  for (let i = 0; i < 20; i++) {
    tops.push(await top());
    await expect(status).toHaveText('Place a card on the mat.');
    await window.waitForTimeout(250);
  }
  expect(new Set(tops)).toEqual(new Set([first]));
  await expect(window.getByTestId('not-found')).toBeHidden();
  expect(readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8')).not.toMatch(
    /card cut off with nothing on the mat/,
  );

  await window.mouse.move(700, 20);
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
});
