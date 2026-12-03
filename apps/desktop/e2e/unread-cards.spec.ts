import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

// A card the scan desk can't read (#203). Invented riders only; every picture is drawn by the
// test: no real cards.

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
const DATE = '2027-02-06';
const eventFolder = () => join(run.eventsDir, `${DATE} ECT`);
const unreadDir = () => join(eventFolder(), 'cards', 'unread');
const unread = () => (existsSync(unreadDir()) ? readdirSync(unreadDir()).sort() : []);

/** A new event with one rider, at the Scan desk. */
async function deskWithOneRider() {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByLabel(/^Event name/).fill('Example Club Trial');
  await window.getByLabel(/^Event code/).fill('ECT');
  await window.getByLabel(/^Date\b/).fill(DATE);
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
}

/**
 * A pretend camera showing the dark mat, with a plain white card on it (no black column, so the
 * reader can't place it) while `window.__card` is true.
 */
async function fakeCamera() {
  await window.evaluate(() => {
    const w = window as unknown as { __card: boolean };
    w.__card = true;
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    const paint = () => {
      if (!ctx) return;
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (w.__card) {
        ctx.fillStyle = '#f4f4f0';
        ctx.fillRect(560, 110, 180, 500);
      }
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
}

test('the frame of a card the desk can’t read is kept in the event folder, with a JSON', async () => {
  await deskWithOneRider();
  await fakeCamera();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera').selectOption('example-camera');

  // After a couple of seconds of a card lying there unread, its frame is kept: once.
  await expect.poll(unread, { timeout: 10_000 }).toHaveLength(2);
  const [jpg, json] = unread();
  expect(jpg).toMatch(/\.jpg$/);
  const record = JSON.parse(readFileSync(join(unreadDir(), json ?? ''), 'utf8')) as Record<
    string,
    unknown
  >;
  expect(record).toMatchObject({
    schema: 'tscore.unread_card/1',
    reason: 'NO_CARD',
    tried: [{ cardType: 'regional-16', result: 'NO_CARD' }],
    label: null,
    camera: 'Example document camera',
    resolution: { width: 1280, height: 720 },
    file: jpg,
  });
  await window.waitForTimeout(1500);
  expect(unread()).toHaveLength(2);
});
