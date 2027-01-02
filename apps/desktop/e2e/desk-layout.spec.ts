import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { chooseCardType, confirmReading, launchApp, type Launched } from './app';

// The scan desk's layout on a laptop screen (#305): what the desk watches all day at the top,
// the camera's settings below. Invented riders only. Practice cards stand in for the camera.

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
const attention = () => window.getByTestId('camera-attention');

/** A maximised window on a 1366 × 768 screen at 100%, under the taskbar and title bar. */
const LAPTOP = { width: 1366, height: 689 };

async function accessible(name: string) {
  await window.mouse.move(700, 20);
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

/** A new event with rider 7, at the Scan desk. */
async function deskWithOneRider() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByLabel('Laps for Trial 3').fill('3');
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
 * Cameras the test plugs in and out: `plug(true)` adds the example camera, `plug(false)` takes
 * it away, each telling the page as Windows would. It sends a plain grey picture.
 */
async function cameras(plugged: boolean, label = 'Example document camera') {
  await window.evaluate(
    ({ on, label }) => {
      const g = globalThis as unknown as { __plugged: boolean; __id: string };
      g.__plugged = on;
      g.__id = 'example-camera';
      // Its deviceId as listed now: `renumber` changes it, as a camera back from USB may (#324).
      const camera = () =>
        ({
          kind: 'videoinput',
          deviceId: g.__id,
          groupId: 'example',
          label,
          toJSON: () => ({}),
        }) as MediaDeviceInfo;
      navigator.mediaDevices.enumerateDevices = () =>
        Promise.resolve(g.__plugged ? [camera()] : []);
      navigator.mediaDevices.getUserMedia = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext('2d');
        let shade = 0;
        setInterval(() => {
          shade = (shade + 1) % 2;
          if (!ctx) return;
          ctx.fillStyle = shade ? '#808080' : '#828282';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }, 100);
        return Promise.resolve(canvas.captureStream(10));
      };
    },
    { on: plugged, label },
  );
}

/** The camera comes back from a moment off USB with a new deviceId (#324). */
async function renumber(id: string) {
  await window.evaluate((value) => {
    (globalThis as unknown as { __id: string }).__id = value;
    navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
  }, id);
}

async function plug(on: boolean) {
  await window.evaluate((value) => {
    (globalThis as unknown as { __plugged: boolean }).__plugged = value;
    navigator.mediaDevices.dispatchEvent(new Event('devicechange'));
  }, on);
}

/** The element's box, which must be inside the window as it is, without scrolling. */
async function inView(what: Locator, name: string) {
  const box = await what.boundingBox();
  expect(box, name).not.toBeNull();
  if (!box) return;
  expect(box.y, `${name}: top`).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height, `${name}: bottom`).toBeLessThanOrEqual(LAPTOP.height);
  expect(box.x + box.width, `${name}: right`).toBeLessThanOrEqual(LAPTOP.width);
}

test('on a laptop screen the camera view, the reading and the card drawn beside the picture fit without scrolling; the last card is below (#305, #316)', async () => {
  await window.setViewportSize(LAPTOP);
  await deskWithOneRider();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  const lastCard = window.getByRole('log', { name: 'Last card' });

  // One card saved, then one that needs a look: the reading, its choices and the last card.
  await window.getByRole('button', { name: 'Practice card', exact: true }).click();
  await confirmReading(window);
  await expect(lastCard).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 10_000 });
  await window.getByRole('button', { name: 'Lift the card off' }).click();
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(window.getByRole('status').first()).toContainText('Needs a look', {
    timeout: 10_000,
  });
  await window.evaluate(() => globalThis.scrollTo(0, 0));
  await window.locator('main').evaluate((m) => m.scrollTo(0, 0));

  await inView(window.locator('[data-phase]'), 'camera view');
  const read = window.getByRole('region', { name: 'Card read' });
  await inView(read.getByText('Avery Stone · lap 2'), 'the reading: whose card');
  await inView(read.getByRole('button').last(), "the reading's last choice");
  await inView(read.locator('span[title]').last(), 'the last score read');
  // The card drawn beside the picture, every section and its total in view.
  await inView(window.getByTestId('card-preview'), 'the card drawn');
  await inView(window.getByTestId('card-preview-scores'), "the card's Score column");
  await inView(
    window.getByLabel('Rider for a card with no label: number or name'),
    'the rider box',
  );
  await inView(window.getByRole('switch', { name: 'Sound' }), 'Sound');
  await inView(window.getByRole('switch', { name: 'Show stats' }), 'Show stats');

  // The card drawn is between the camera view and the reading, the last card under all three
  // (#316), the rider box under the reading, and the camera's settings below the last card.
  const view = await window.locator('[data-phase]').boundingBox();
  const reading = await read.boundingBox();
  const rider = await window
    .getByLabel('Rider for a card with no label: number or name')
    .boundingBox();
  const lastBox = await lastCard.boundingBox();
  expect(view && lastBox && lastBox.y >= view.y + view.height).toBe(true);
  expect(reading && lastBox && lastBox.y >= reading.y + reading.height).toBe(true);
  expect(rider && reading && rider.y > reading.y).toBe(true);
  const drawn = await window.getByTestId('card-beside').boundingBox();
  expect(view && drawn && reading && drawn.x >= view.x + view.width).toBe(true);
  expect(drawn && reading && reading.x >= drawn.x + drawn.width).toBe(true);
  expect(drawn && lastBox && lastBox.y >= drawn.y + drawn.height).toBe(true);
  const section = window.getByRole('heading', { name: 'Camera', level: 3 });
  const below = await section.boundingBox();
  const last = await lastCard.boundingBox();
  expect(below && last && below.y > last.y + last.height).toBe(true);
  await window.screenshot({ path: test.info().outputPath('desk-laptop.png') });
  await accessible('Scan desk on a laptop screen');
});

/** The narrowest window tScore allows (1024 × 700), under its title bar. */
const NARROW = { width: 1024, height: 660 };

test('in the narrowest window a card to check fits across, its drawing included (#310)', async () => {
  await window.setViewportSize(NARROW);
  await deskWithOneRider();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByRole('button', { name: 'Practice card with an unclear row' }).click();
  await expect(window.getByRole('status').first()).toContainText('Needs a look', {
    timeout: 10_000,
  });

  // With the drawing shown, alone or beside the row: nothing scrolls sideways, and the drawing and
  // its Score column are inside the window.
  const read = window.getByRole('region', { name: 'Card read' });
  for (const shown of ['Both', 'Card']) {
    await read.getByText(shown, { exact: true }).click();
    await expect(window.getByTestId('card-preview')).toBeVisible();
    const sideways = await window.evaluate(() => {
      const root = document.scrollingElement ?? document.documentElement;
      const main = document.querySelector('main');
      return {
        root: root.scrollWidth - root.clientWidth,
        main: main ? main.scrollWidth - main.clientWidth : 0,
      };
    });
    expect(sideways.root, `${shown}: the window scrolls sideways`).toBeLessThanOrEqual(1);
    expect(sideways.main, `${shown}: the page scrolls sideways`).toBeLessThanOrEqual(1);
    for (const [id, name] of [
      ['card-preview', 'the card drawing'],
      ['card-preview-scores', 'the Score column'],
    ] as const) {
      const box = await window.getByTestId(id).boundingBox();
      expect(box, `${shown}: ${name}`).not.toBeNull();
      if (box) {
        expect(box.x + box.width, `${shown}: ${name}: right`).toBeLessThanOrEqual(NARROW.width);
      }
    }
    await window.getByTestId('card-preview').scrollIntoViewIfNeeded();
    await window.screenshot({ path: test.info().outputPath(`desk-narrow-${shown}.png`) });
  }
});

test('the top of the desk says when the camera needs something, and the settings are below (#305)', async () => {
  await deskWithOneRider();
  await cameras(false);
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  const select = window.getByLabel('Camera', { exact: true });

  // No camera at all.
  await expect(attention()).toHaveText(/No camera found\. Plug in the document camera\./);
  await expect(attention()).toHaveAttribute('role', 'note');
  await attention().getByRole('button', { name: 'Camera settings' }).click();
  await expect(select).toBeFocused();

  // Plugged in, not chosen yet.
  await plug(true);
  await expect(attention()).toHaveText(/Choose the document camera to start scanning\./);
  await select.selectOption({ label: 'Example document camera' });
  await expect(attention()).toHaveCount(0);
  // Never checked: the offer is at the top, above the camera view.
  const offer = window.getByTestId('camera-setup-status');
  await expect(offer).toContainText(
    "This camera hasn't had its Camera setup check on this laptop. It takes a few minutes.",
  );
  const offerBox = await offer.boundingBox();
  const viewBox = await window.locator('[data-phase]').boundingBox();
  expect(offerBox && viewBox && offerBox.y < viewBox.y).toBe(true);
  // Its picture's size, and Rotate, are in the Camera section.
  await expect(window.getByTestId('camera-delivered')).toHaveText('640 × 480', {
    timeout: 10_000,
  });
  await window.getByLabel('Rotate', { exact: true }).selectOption('90');
  await expect(window.getByTestId('camera-delivered')).toHaveText('640 × 480 · turned 90°');
  await accessible('Scan desk: camera chosen, not checked');

  // Unplugged: said at once, as an alert.
  await plug(false);
  await expect(attention()).toHaveText(
    /The desk's camera \(Example document camera\) isn't plugged in\. Plug it back in, or choose another camera\./,
  );
  await expect(attention()).toHaveAttribute('role', 'alert');
  await accessible('Scan desk: camera unplugged');

  // Plugged back in: picked up again, turned as before.
  await plug(true);
  await expect(attention()).toHaveCount(0);
  await expect(select).toHaveValue('example-camera');
  await expect(window.getByLabel('Rotate', { exact: true })).toHaveValue('90');
});

const USB_CAMERA = 'Example document camera (1234:abcd)';

test('a camera back with a new deviceId is found by its USB id and name, without asking (#324)', async () => {
  await deskWithOneRider();
  await cameras(true, USB_CAMERA);
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  const select = window.getByLabel('Camera', { exact: true });
  await select.selectOption({ label: USB_CAMERA });
  await expect(attention()).toHaveCount(0);

  // Off USB for a moment: named in the message.
  await plug(false);
  await expect(attention()).toHaveText(
    /The desk's camera \(Example document camera, 1234:abcd\) isn't plugged in\./,
  );
  // Back, with another deviceId: picked up, nothing asked, and logged.
  await renumber('example-camera-2');
  await plug(true);
  await expect(attention()).toHaveCount(0);
  await expect(select).toHaveValue('example-camera-2');
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), { timeout: 10_000 })
    .toMatch(/camera: matched by USB id/);
  expect(readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8')).toMatch(
    /camera: the desk's camera isn't listed/,
  );

  // The desk opened again: the camera found by its new id at once.
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await expect(select).toHaveValue('example-camera-2');
  await expect(attention()).toHaveCount(0);
});

test('Camera settings draws the eye to the Camera section, and focuses the Camera list (#324)', async () => {
  await deskWithOneRider();
  await cameras(true, USB_CAMERA);
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  const select = window.getByLabel('Camera', { exact: true });
  await select.selectOption({ label: USB_CAMERA });
  await plug(false);
  await attention().getByRole('button', { name: 'Camera settings' }).click();
  await expect(select).toBeFocused();
  await expect(window.locator('#scan-camera')).toHaveClass(/camera-flash/);
  // And it fades: gone again after about two seconds.
  await expect(window.locator('#scan-camera')).not.toHaveClass(/camera-flash/, {
    timeout: 5_000,
  });
  await accessible('Scan desk: Camera settings pressed');
});

test('Camera setup picks up the desk’s camera when it’s plugged in while open (#324)', async () => {
  await cameras(false, USB_CAMERA);
  // The desk's camera, remembered from before.
  await window.evaluate((label) => {
    localStorage.setItem('tscore.scan.camera', 'example-camera');
    localStorage.setItem(
      'tscore.scan.cameraInfo',
      JSON.stringify({ deviceId: 'example-camera', label, usb: '1234:abcd' }),
    );
  }, USB_CAMERA);
  await window.getByRole('button', { name: 'Camera setup' }).click();
  await expect(window.getByRole('heading', { name: 'Camera setup', level: 2 })).toBeVisible();
  const select = window.getByLabel('Camera', { exact: true });
  await expect(select).toHaveValue('');
  await plug(true);
  await expect(select).toHaveValue('example-camera');
});
