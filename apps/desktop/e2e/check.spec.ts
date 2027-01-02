import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { syntheticLitMat, type RgbaImage } from '@tscore/vision';
import { chooseCardType, launchApp, type Launched } from './app';

// Invented riders only.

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

async function pick(path: string) {
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, path);
}

async function newEvent() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
}

const item = (title: string) =>
  window
    .getByRole('region', { name: 'Checks' })
    .getByRole('listitem')
    .filter({ has: window.getByText(new RegExp(`^${title} \\(`)) });

test('the pre-event check finds what to fix, and points to where', async () => {
  await newEvent();
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  const checks = window.getByRole('region', { name: 'Checks' });
  await expect(checks.getByRole('status')).toHaveText('1 thing to fix before the first card.');
  await expect(item('Event setup')).toContainText('(OK)');
  await expect(item('Riders')).toContainText('No riders yet.');
  await expect(item('Clock')).toContainText("Today isn't one of the event's dates (2027-02-06)");
  await expect(item('Backups')).toContainText('Backups are kept on this laptop only.');

  // Fix the riders.
  await item('Riders').getByRole('button', { name: 'Go to Riders' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n1,Avery,Stone,Trial 3,,\r\n',
  );
  await pick(csv);
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();
  await expect(window.getByText('1 rider imported.')).toBeVisible();

  // Fix the backups: a second copy.
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await expect(item('Riders')).toContainText('1 rider in 1 class.');
  await expect(item('Card labels')).toContainText('None printed yet (4 labels)');
  await item('Backups').getByRole('button', { name: 'Set up a second copy' }).click();
  await pick(mkdtempSync(join(tmpdir(), 'tscore-usb-')));
  await window
    .getByRole('region', { name: 'Copies of this event' })
    .getByRole('button', { name: 'Add USB or drive…' })
    .click();
  await expect(window.getByText('USB stick or drive set, and a backup made there.')).toBeVisible();

  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await expect(item('Backups')).toContainText('Every backup is also copied to');
  await expect(item('Backups')).toContainText('(OK)');
  await expect(window.getByRole('region', { name: 'Checks' }).getByRole('status')).toHaveText(
    'Ready, with 2 things to look at.',
  );
});

test('the pre-event check meets WCAG 2.2 AA (automated check)', async () => {
  await newEvent();
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await expect(window.getByRole('region', { name: 'Checks' })).toBeVisible();
  await window.mouse.move(700, 20);
  await window.setViewportSize({ width: 1024, height: 700 });
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);
});

/**
 * A pretend document camera looking down at the mat: the dark mat covers the view up to `matTo`
 * (a share of its width), and a light table shows beyond it.
 */
async function fakeCamera(matTo: number) {
  await window.evaluate((start) => {
    let to = start;
    (globalThis as { matTo?: (share: number) => void }).matTo = (share) => {
      to = share;
    };
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    const paint = () => {
      if (!ctx) return;
      ctx.fillStyle = '#c8b89c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(0, 0, canvas.width * to, canvas.height);
    };
    paint();
    // A canvas stream only sends a frame when it changes: keep painting.
    setInterval(paint, 100);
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
  }, matTo);
}

test('the camera and mat step looks at the empty mat, and says where it falls short', async () => {
  await newEvent();
  await fakeCamera(0.85);
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  const step = window.getByRole('region', { name: 'Camera and mat' });
  await step.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  const look = step.getByRole('button', { name: 'Look at the empty mat' });
  await expect(look).toBeEnabled({ timeout: 10_000 });
  // The first frames can be blank: give the stream a moment.
  await window.waitForTimeout(500);
  await look.click();
  await expect(step.getByRole('alert')).toHaveText(
    "Part of the camera's view isn't on the black mat (on the right). Use a larger mat, or move the camera lower.",
  );
  await window.mouse.move(700, 20);
  await window.waitForTimeout(300);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);

  // A larger mat: it fills the view.
  await window.evaluate(() => (globalThis as { matTo?: (share: number) => void }).matTo?.(1));
  await window.waitForTimeout(500);
  await look.click();
  await expect(step.getByRole('alert')).toHaveCount(0);
  await expect(step.getByRole('status')).toHaveText("The black mat fills the camera's view.");
});

/**
 * A pretend document camera showing drawn pictures of the empty mat (#271): `mats` by name, the
 * first to begin with; `showMat(name)` in the page swaps them.
 */
async function fakeMatCamera(mats: Record<string, RgbaImage>) {
  const encoded = Object.fromEntries(
    Object.entries(mats).map(([name, m]) => [
      name,
      { width: m.width, height: m.height, b64: Buffer.from(m.data).toString('base64') },
    ]),
  );
  await window.evaluate((all) => {
    const frames = Object.fromEntries(
      Object.entries(all).map(([name, f]) => [
        name,
        new ImageData(
          Uint8ClampedArray.from(atob(f.b64), (c) => c.charCodeAt(0)),
          f.width,
          f.height,
        ),
      ]),
    );
    let frame = Object.values(frames)[0];
    (globalThis as { showMat?: (name: string) => void }).showMat = (name) => {
      frame = frames[name];
    };
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const paint = () => {
      if (!ctx || !frame) return;
      canvas.width = frame.width;
      canvas.height = frame.height;
      ctx.putImageData(frame, 0, 0);
    };
    paint();
    // A canvas stream only sends a frame when it changes: keep painting.
    setInterval(paint, 100);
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
  }, encoded);
}

test('the camera and mat step warns of a shadow on the mat, and shows where', async () => {
  await newEvent();
  const mesh = { depth: 14, pitch: 9 } as const;
  await fakeMatCamera({
    // The camera head's round shadow over the middle, under one light overhead.
    round: syntheticLitMat({
      mat: 40,
      mesh,
      shadow: { x: 0.5, y: 0.45, radius: 0.18, depth: 0.55 },
    }),
    // Brighter on one side than the other.
    gradient: syntheticLitMat({ mat: 45, shade: 0.8 }),
    // A mesh mat close up, evenly lit.
    even: syntheticLitMat({ mat: 40, mesh, noise: 6 }),
  });
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  const step = window.getByRole('region', { name: 'Camera and mat' });
  await step.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  const look = step.getByRole('button', { name: 'Look at the empty mat' });
  await expect(look).toBeEnabled({ timeout: 10_000 });
  // The first frames can be blank: give the stream a moment.
  await window.waitForTimeout(500);
  const showMat = async (name: string) => {
    await window.evaluate(
      (n) => (globalThis as { showMat?: (n: string) => void }).showMat?.(n),
      name,
    );
    await window.waitForTimeout(500);
    await look.click();
  };

  await look.click();
  const shadow =
    "There's a shadow on the mat. Light it evenly: the camera's own lamp, or a lamp low to one side, not one light straight overhead.";
  await expect(step.getByRole('alert')).toHaveText(
    `${shadow}It's darkest in the middle of the picture.`,
  );
  await expect(
    step.getByRole('img', {
      name: 'The empty mat as the camera sees it, with the darkest part outlined',
    }),
  ).toBeVisible();
  await window.mouse.move(700, 20);
  await window.waitForTimeout(300);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);

  // The camera's picture can lag the frame shown when the laptop is busy: look again until the
  // new mat is the one measured.
  await showMat('gradient');
  await expect(async () => {
    await look.click();
    await expect(step.getByRole('alert')).toHaveText(
      `${shadow}It's darkest at the bottom right of the picture.`,
      { timeout: 1_000 },
    );
  }).toPass({ timeout: 10_000 });

  // Evenly lit, mesh and all: nothing to say.
  await showMat('even');
  await expect(async () => {
    await look.click();
    await expect(step.getByRole('alert')).toHaveCount(0, { timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
  await expect(step.getByRole('img', { name: /darkest part outlined/ })).toHaveCount(0);
  await expect(step.getByRole('status')).toHaveText("The black mat fills the camera's view.");
});
