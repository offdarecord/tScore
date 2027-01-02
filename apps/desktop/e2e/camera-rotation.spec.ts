import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { qrMatrix, qrPayload } from '@tscore/core';
import { syntheticCard, type RgbaImage } from '@tscore/vision';
import { chooseCardType, confirmReading, launchApp, type Launched } from './app';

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
  await confirmReading(window);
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

/**
 * A pretend camera like the one in #273: it says its largest frame is 3840 × 3120, and asked
 * for that it stays open but sends 2 × 2 frames. Sizes up to `worksUpTo` wide send a picture (none
 * when 0); asked for no size, it sends 640 × 480 when it works at all.
 */
async function stuckCamera(worksUpTo: number) {
  await window.evaluate((upTo) => {
    const picture = (width: number, height: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      let shade = 0;
      // A canvas stream only sends a frame when it changes: keep painting.
      setInterval(() => {
        shade = (shade + 1) % 2;
        if (!ctx) return;
        ctx.fillStyle = shade ? '#202020' : '#222222';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }, 100);
      return { canvas, stream: canvas.captureStream(10) };
    };
    const camera = {
      kind: 'videoinput',
      deviceId: 'example-camera',
      groupId: 'example',
      label: 'Example document camera',
      toJSON: () => ({}),
    } as MediaDeviceInfo;
    navigator.mediaDevices.enumerateDevices = () => Promise.resolve([camera]);
    navigator.mediaDevices.getUserMedia = (asked) => {
      const video = (asked as MediaStreamConstraints | undefined)?.video as
        { width?: { ideal?: number }; height?: { ideal?: number } } | undefined;
      const width = video?.width?.ideal;
      const height = video?.height?.ideal ?? 0;
      if (!width) {
        // Opened with no size: tell tScore the largest frame, which then gives no picture.
        const p = upTo ? picture(640, 480) : picture(2, 2);
        const track = p.stream.getVideoTracks()[0];
        if (track) {
          track.getCapabilities = () =>
            ({ width: { max: 3840 }, height: { max: 3120 } }) as MediaTrackCapabilities;
          track.applyConstraints = (c) => {
            const w = (c?.width as { ideal?: number } | undefined)?.ideal ?? 0;
            const h = (c?.height as { ideal?: number } | undefined)?.ideal ?? 0;
            p.canvas.width = w > upTo ? 2 : w;
            p.canvas.height = w > upTo ? 2 : h;
            return Promise.resolve();
          };
        }
        return Promise.resolve(p.stream);
      }
      return Promise.resolve(width <= upTo ? picture(width, height).stream : picture(2, 2).stream);
    };
  }, worksUpTo);
}

async function newEvent() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(nav()).toBeVisible();
}

/**
 * A pretend camera like the KB-700 in #298: its whole frame is 1600 × 1300, but while another
 * app holds it, it sends a widescreen 1280 × 720 picture whatever is asked. `release()` in the
 * page lets it go, so the next opening sends the whole frame; `__opens` counts the openings.
 */
async function heldCamera() {
  await window.evaluate(() => {
    const g = globalThis as unknown as { __opens: number; release: () => void };
    let held = true;
    g.__opens = 0;
    g.release = () => {
      held = false;
    };
    const camera = {
      kind: 'videoinput',
      deviceId: 'example-camera',
      groupId: 'example',
      label: 'Example document camera',
      toJSON: () => ({}),
    } as MediaDeviceInfo;
    navigator.mediaDevices.enumerateDevices = () => Promise.resolve([camera]);
    navigator.mediaDevices.getUserMedia = () => {
      g.__opens++;
      const canvas = document.createElement('canvas');
      canvas.width = held ? 1280 : 1600;
      canvas.height = held ? 720 : 1300;
      const ctx = canvas.getContext('2d');
      let shade = 0;
      setInterval(() => {
        shade = (shade + 1) % 2;
        if (!ctx) return;
        ctx.fillStyle = shade ? '#202020' : '#222222';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }, 100);
      const stream = canvas.captureStream(10);
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.getCapabilities = () =>
          ({ width: { max: 1600 }, height: { max: 1300 } }) as MediaTrackCapabilities;
        track.applyConstraints = () => Promise.resolve();
      }
      return Promise.resolve(stream);
    };
  });
}

test('a camera sending another shape is asked again, then explained with Try again, not blamed on rotation (#298)', async () => {
  await newEvent();
  await heldCamera();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  const alert = window.getByRole('alert').filter({ hasText: 'widescreen' });
  await expect(alert).toContainText(
    'The camera is sending a widescreen picture (1280 × 720), so the ends of the card may be cut off. Close other apps using the camera',
    { timeout: 15_000 },
  );
  await expect(window.getByText(/rotating this camera/)).toHaveCount(0);
  // Asked once more by itself before saying so.
  expect(await window.evaluate(() => (globalThis as unknown as { __opens: number }).__opens)).toBe(
    2,
  );
  await accessible('Scan desk: camera sending another shape');
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/camera started.*1280x720.*1600x1300.*wrongShape.*retried\W+true/s);

  // The other app closed: Try again gets the whole frame.
  await window.evaluate(() => (globalThis as unknown as { release: () => void }).release());
  await alert.getByRole('button', { name: 'Try again' }).click();
  await expect(window.getByTestId('camera-delivered')).toHaveText('1600 × 1300', {
    timeout: 15_000,
  });
  await expect(alert).toHaveCount(0);
});

test('a camera with no picture at its largest size steps down to one that gives a picture (#273)', async () => {
  await newEvent();
  await stuckCamera(2592);
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  await expect(window.getByTestId('camera-delivered')).toHaveText('2592 × 1944', {
    timeout: 15_000,
  });
  // A 2 × 2 frame on the way isn't taken for Windows turning the camera.
  await expect(window.getByText(/Windows is rotating this camera/)).toHaveCount(0);
  await expect(window.getByText(/isn't sending a picture/)).toHaveCount(0);
  await accessible('Scan desk: camera stepped down');
  // The log says which size failed and which was kept.
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/camera started.*2592x1944.*3840x3120/s);
});

test('a camera that sends no picture at any size says so, with no rotation warning (#273)', async () => {
  await newEvent();
  await stuckCamera(0);
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  const step = window.getByRole('region', { name: 'Camera and mat' });
  await step.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  await expect(step.getByRole('alert')).toHaveText(
    "This camera opened but isn't sending a picture. Close other apps using it, or try another USB port.",
    { timeout: 20_000 },
  );
  await expect(step.getByTestId('camera-delivered')).toHaveText('2 × 2');
  await expect(window.getByText(/Windows is rotating this camera/)).toHaveCount(0);
  await expect(step.getByRole('button', { name: 'Look at the empty mat' })).toBeDisabled();
  await accessible('Pre-event check: camera with no picture');
});
