import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { qrMatrix, qrPayload } from '@tscore/core';
import { syntheticCard, syntheticLitMat, type RgbaImage, type SyntheticCard } from '@tscore/vision';
import type { TscoreApi } from '../src/shared/ipc';
import { chooseCardType, confirmReading, launchApp, type Launched } from './app';

// Shadows and the mat at the scan desk (#271): a shadow on a card read is said with the reading and
// counted, and a picture that shows the table below the mat says which side. Invented riders
// only; every picture is drawn by the test: no real cards.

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
const lastCard = () => window.getByRole('log', { name: 'Last card' });
const stats = () => window.getByRole('region', { name: 'Scan desk stats for this event' });
const SHADOW = "There's a shadow on the card. Light the mat evenly.";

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

/** A new event (code ECT) with rider 7 riding two laps, at the Scan desk with stats shown. */
async function deskWithOneRider() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel(/^Event name/).fill('Example Club Trial');
  await window.getByLabel(/^Event code/).fill('ECT');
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
  await countSections();
}

/** How many sections rider 7 rides on day 1. */
let sections = 0;
async function countSections() {
  sections = await window.evaluate(async () => {
    const r = await (window as unknown as { tscore: TscoreApi }).tscore.cardDesk();
    if (!r.ok) throw new Error(r.error.message);
    return r.value.riders.find((x) => x.number === 7)?.rides[1]?.sections ?? 0;
  });
}

/** Rider 7's card for a lap, every section clear, with its label: drawn as `extra` says. */
function card(lap: number, extra: Partial<SyntheticCard>): RgbaImage {
  return syntheticCard({
    punches: Array.from({ length: sections }, (_, i) => [[0, 1, 2, 3, 5][i % 5] ?? 0]),
    label: qrMatrix(qrPayload('ECT', 7, 1, lap)),
    angle: 3,
    ...extra,
  });
}

/** Show a frame on the pretend camera, until the next. */
async function show(frame: RgbaImage) {
  await window.evaluate(
    ({ width, height, b64 }) => {
      const bytes = Uint8ClampedArray.from(atob(b64), (c) => c.charCodeAt(0));
      (window as unknown as { __frame: ImageData }).__frame = new ImageData(bytes, width, height);
    },
    { width: frame.width, height: frame.height, b64: Buffer.from(frame.data).toString('base64') },
  );
}

/** A pretend camera, showing the frames the test draws (see `show`), at the Scan desk. */
async function scanDesk(first: RgbaImage) {
  await show(first);
  await window.evaluate(() => {
    const w = window as unknown as { __frame: ImageData };
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const paint = () => {
      if (!ctx) return;
      canvas.width = w.__frame.width;
      canvas.height = w.__frame.height;
      ctx.putImageData(w.__frame, 0, 0);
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
  });
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption('example-camera');
  await window.getByRole('switch', { name: 'Show stats' }).click();
}

test('a card read with a shadow on it says so, and the stats count it', async () => {
  await deskWithOneRider();
  // An evenly lit card first: saved, and nothing said about the light.
  await scanDesk(card(1, { width: 640, height: 900, columnWidth: 36 }));
  await confirmReading(window);
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 15_000 });
  await expect(lastCard()).not.toContainText(SHADOW);
  await expect(stats()).toContainText('Cards with a shadow on them0');

  // Lifted off, then a card with the camera head's round shadow over it.
  await show(syntheticLitMat({ width: 640, height: 900 }));
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 10_000,
  });
  await show(
    card(2, {
      width: 640,
      height: 900,
      columnWidth: 36,
      shadow: { x: 0.5, y: 0.45, radius: 0.3, depth: 0.45 },
    }),
  );
  await confirmReading(window);
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 2/, { timeout: 15_000 });
  await expect(lastCard()).toContainText(SHADOW);
  await expect(stats()).toContainText('Cards with a shadow on them1');
  await accessible('Scan desk: a shadow on the card');
});

test('a picture that shows the table below the mat says which side, but not while a card is read', async () => {
  await deskWithOneRider();
  // The table shows below the mat, as in a 4:3 picture of a small mat.
  const table = (_x: number, y: number) =>
    y > 850 ? ([200, 190, 175] as const) : ([22, 22, 22] as const);
  await scanDesk(
    syntheticLitMat({ width: 640, height: 900, mat: 22, onMat: (x, y) => table(x, y)[0] === 22 }),
  );
  const side = window
    .getByRole('alert')
    .filter({ hasText: "The bottom of the picture isn't on the mat." });
  await expect(side).toBeVisible({ timeout: 15_000 });
  // Not the general message.
  await expect(
    window.getByRole('alert').filter({ hasText: 'Put the card on the black mat.' }),
  ).toHaveCount(0);
  await accessible('Scan desk: the bottom of the picture off the mat');

  // A card on the mat: read and saved, with no mat warning while it's read.
  await show(card(1, { width: 640, height: 900, columnWidth: 36, background: table }));
  await expect(window.locator('[data-phase="steadying"], [data-phase="read"]')).toHaveCount(1, {
    timeout: 15_000,
  });
  await expect(side).toHaveCount(0);
  await confirmReading(window);
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 15_000 });
  await expect(side).toHaveCount(0);
});
