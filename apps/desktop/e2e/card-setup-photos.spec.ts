import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { chooseCardType, launchApp, type Launched } from './app';

// The photos read when setting up a card type from one photo are kept (#193), and can go in a
// problem report. Every picture here is drawn by the test or by tScore: no real cards.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

const setupDir = () => join(run.userData, 'card-setup');
const kept = () => (existsSync(setupDir()) ? readdirSync(setupDir()).sort() : []);
const pngs = () => kept().filter((f) => f.endsWith('.png'));
const record = (png: string) =>
  JSON.parse(readFileSync(join(setupDir(), png.replace(/\.png$/, '.json')), 'utf8')) as Record<
    string,
    unknown
  >;

async function accessible(when: string) {
  await window.mouse.move(700, 20);
  // Let a box finish fading in: half-faded text fails the contrast check.
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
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

async function stubSave(path: string) {
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: picked })) as typeof dialog.showSaveDialog;
  }, path);
}

/**
 * A pretend camera, showing what the test draws: `card` draws a plain white card (no black
 * column) on the dark mat; otherwise the mat alone.
 */
async function fakeCamera(card: boolean) {
  await window.evaluate((withCard) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    const paint = () => {
      if (!ctx) return;
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (withCard) {
        ctx.fillStyle = '#f4f4f0';
        ctx.fillRect(520, 110, 180, 500);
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
  }, card);
}

async function openOnePhoto() {
  await window.getByRole('button', { name: 'Card types' }).click();
  await window.getByRole('button', { name: 'Add a card type from one photo…' }).click();
  await expect(
    window.getByRole('heading', { name: 'Add a card type from one photo', level: 2 }),
  ).toBeVisible();
}

/** Take a picture with the pretend camera. */
async function takeWithCamera() {
  await window.getByLabel('Camera', { exact: true }).selectOption({
    label: 'Example document camera',
  });
  const take = window.getByRole('button', { name: 'Take a picture of the blank card' });
  await expect(take).toBeEnabled({ timeout: 10_000 });
  // The first frames can be blank: give the stream a moment.
  await window.waitForTimeout(500);
  await take.click();
}

async function practise() {
  await window.getByRole('button', { name: 'Practise with a drawn card' }).click();
  await expect(
    window.getByRole('heading', { name: /16 sections · scores 0 1 \| 2 3 5/ }),
  ).toBeVisible({ timeout: 15_000 });
}

test('a setup that works keeps its photo, with what was found, and logs it', async () => {
  await openOnePhoto();
  await practise();
  await expect.poll(pngs).toHaveLength(1);
  const [png = ''] = pngs();
  expect(png).toMatch(/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}_\d{3}\.png$/);
  expect(kept()).toEqual([png.replace('.png', '.json'), png]);
  const json = record(png);
  expect(json).toMatchObject({
    result: 'ok',
    drawn: true,
    camera: null,
    found: { rows: 16, columns: 5, pattern: true },
  });
  expect(json['version']).toMatch(/^\d+\.\d+\.\d+/);
  expect((json['found'] as { corners: unknown[] }).corners).toHaveLength(4);
  expect(readFileSync(join(setupDir(), png)).subarray(1, 4).toString()).toBe('PNG');

  const log = readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8');
  expect(log).toContain('card setup reading');
  expect(log).toContain(png);
});

test('a photo with no card is kept, and Save this photo… writes it where chosen', async () => {
  await fakeCamera(false);
  await openOnePhoto();
  await takeWithCamera();
  const alert = window.getByRole('alert').filter({ hasText: "tScore can't see a card" });
  await expect(alert).toBeVisible({ timeout: 15_000 });
  const save = alert.getByRole('button', { name: 'Save this photo…' });
  await expect(save).toBeVisible();
  await accessible('One photo: no card, with Save this photo…');

  // The photo is kept in the background, so it can land just after the screen shows.
  await expect.poll(() => kept().length).toBe(2);
  expect(pngs()).toHaveLength(1);
  const [png = ''] = pngs();
  expect(record(png)).toMatchObject({
    result: 'NO_CARD',
    drawn: false,
    camera: 'Example document camera',
    resolution: { width: 1280, height: 720 },
  });
  expect(readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8')).toMatch(
    new RegExp(`card setup reading.*NO_CARD.*${png.replace('.', '\\.')}`),
  );

  const to = join(run.userData, 'saved-photo.png');
  await stubSave(to);
  await save.click();
  await expect(alert.getByText(`Saved the photo: ${to}`)).toBeVisible();
  expect(readFileSync(to)).toEqual(readFileSync(join(setupDir(), png)));
});

test('a card whose scores cannot be found is kept, and can be saved beside the circles to drag', async () => {
  await fakeCamera(true);
  await openOnePhoto();
  await takeWithCamera();
  await expect(
    window.getByRole('heading', { name: 'Drag the circles onto the scores' }),
  ).toBeVisible({ timeout: 15_000 });
  // The photo is kept in the background, so it can land just after the screen shows.
  await expect.poll(() => kept().length).toBe(2);
  expect(pngs()).toHaveLength(1);
  const [png = ''] = pngs();
  const json = record(png);
  expect(json['result']).not.toBe('ok');
  expect(json['camera']).toBe('Example document camera');

  const save = window.getByRole('button', { name: 'Save this photo…' });
  await expect(save).toBeVisible();
  await accessible('One photo: circles to drag, with Save this photo…');
  const to = join(run.userData, 'setup-photo.png');
  await stubSave(to);
  await save.click();
  await expect(window.getByText(`Saved the photo: ${to}`)).toBeVisible();
  expect(readFileSync(to)).toEqual(readFileSync(join(setupDir(), png)));
});

test('only the latest 20 setup photos are kept', async () => {
  // 21 older photos already there (stand-ins, not pictures).
  mkdirSync(setupDir(), { recursive: true });
  const old = Array.from(
    { length: 21 },
    (_, i) => `2020-01-01_00-00-${String(i).padStart(2, '0')}_000`,
  );
  for (const name of old) {
    writeFileSync(join(setupDir(), `${name}.png`), 'old');
    writeFileSync(join(setupDir(), `${name}.json`), '{}');
  }
  await openOnePhoto();
  await practise();
  await expect.poll(() => pngs().length).toBe(20);
  expect(kept()).toHaveLength(40);
  const names = pngs().map((f) => f.replace('.png', ''));
  expect(names.slice(0, 19)).toEqual(old.slice(2));
  expect(names[19]?.startsWith('2020')).toBe(false);
});

test('a problem report has the setup photos only when ticked', async () => {
  await openOnePhoto();
  await practise();
  await expect.poll(pngs).toHaveLength(1);
  const [png = ''] = pngs();

  await window.getByRole('button', { name: 'About' }).click();
  await window
    .getByRole('dialog', { name: 'About tScore' })
    .getByRole('button', { name: 'Report a problem…' })
    .click();
  const dialog = window.getByRole('dialog', { name: 'Report a problem' });
  const photos = dialog.getByRole('checkbox', { name: 'Include card photos' });
  await expect(photos).not.toBeChecked();
  // The unread cards are the open event's: with none open, the box says so.
  await expect(dialog.getByRole('note')).toContainText('open their event first');
  await accessible('Report a problem');

  await expect(dialog.getByText(/Dropbox/)).toHaveCount(0);
  const without = join(run.userData, 'report-without.zip');
  await stubSave(without);
  await dialog.getByRole('button', { name: 'Save the report…' }).click();
  await expect(dialog.getByText(`Saved the report: ${without}`)).toBeVisible();
  const plain = Object.keys(unzipSync(readFileSync(without)));
  expect(plain).toContain('about.txt');
  expect(plain).toContain('logs/main.log');
  expect(plain.filter((f) => f.startsWith('card-setup/'))).toEqual([]);

  await photos.check();
  const withPhotos = join(run.userData, 'report-with.zip');
  await stubSave(withPhotos);
  await dialog.getByRole('button', { name: 'Save the report…' }).click();
  await expect(dialog.getByText(`Saved the report: ${withPhotos}`)).toBeVisible();
  // It can be too big to email: how to send it instead.
  await expect(dialog.getByText(/Put it in Dropbox or Google Drive/)).toBeVisible();
  await accessible('Report a problem, saved');
  const files = Object.keys(unzipSync(readFileSync(withPhotos)));
  expect(files.filter((f) => f.startsWith('card-setup/')).sort()).toEqual([
    `card-setup/${png.replace('.png', '.json')}`,
    `card-setup/${png}`,
  ]);
});

test('a problem report names the file-sharing service this computer has', async () => {
  await run.app.close();
  const home = mkdtempSync(join(tmpdir(), 'tscore-e2e-home-'));
  const dropbox =
    process.platform === 'win32'
      ? join(home, 'AppData', 'Local', 'Dropbox')
      : join(home, '.dropbox');
  mkdirSync(dropbox, { recursive: true });
  writeFileSync(join(dropbox, 'info.json'), '{}');
  run = await launchApp(undefined, { TSCORE_TEST_HOME: home });
  ({ window } = run);

  await window.getByRole('button', { name: 'About' }).click();
  await window.getByRole('button', { name: 'Report a problem…' }).click();
  await stubSave(join(run.userData, 'report.zip'));
  await window.getByRole('button', { name: 'Save the report…' }).click();
  await expect(window.getByText(/Put it in Dropbox and email a link/)).toBeVisible();
});

test('a problem report hides the user name, and with an event open has no note about opening one', async () => {
  // An older version's line, before this one hid anything.
  writeFileSync(
    join(run.userData, 'logs', 'main.1.log'),
    "folder: 'C:\\\\Users\\\\sam\\\\tScore'\n",
  );
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByLabel(/^Event name/).fill('Example Trial');
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('navigation', { name: 'Event' })).toBeVisible();

  await window.getByRole('button', { name: 'About' }).click();
  await window
    .getByRole('dialog', { name: 'About tScore' })
    .getByRole('button', { name: 'Report a problem…' })
    .click();
  const dialog = window.getByRole('dialog', { name: 'Report a problem' });
  await expect(dialog.getByRole('checkbox', { name: 'Include card photos' })).toBeVisible();
  await expect(dialog.getByRole('note')).toHaveCount(0);

  const path = join(run.userData, 'report.zip');
  await stubSave(path);
  await dialog.getByRole('button', { name: 'Save the report…' }).click();
  await expect(dialog.getByText(`Saved the report: ${path}`)).toBeVisible();
  const zip = unzipSync(readFileSync(path));
  const old = Buffer.from(zip['logs/main.1.log'] ?? []).toString();
  expect(old).toBe("folder: 'C:\\\\Users\\\\<user>\\\\tScore'\n");
});
