import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { qrMatrix, qrPayload } from '@tscore/core';
import { syntheticCard, syntheticLitMat, type RgbaImage } from '@tscore/vision';
import type { TscoreApi } from '../src/shared/ipc';
import { chooseCardType, confirmReading, launchApp, type Launched } from './app';

// The scan desk keeping the camera right for the light (#326): cards coming out too bright step
// the camera's brightness down between cards, the desk says so, and switching it off puts
// the camera back. A camera at the end of its range asks for its own button. Invented riders
// only; every picture is drawn by the test.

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
const SWITCH = 'Adjust the camera for the light';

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

/** A new event (code ECT) with rider 7 riding three laps, at the Scan desk. */
let sections = 0;
async function deskWithOneRider() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel(/^Event name/).fill('Example Club Trial');
  await window.getByLabel(/^Event code/).fill('ECT');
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
  sections = await window.evaluate(async () => {
    const r = await (window as unknown as { tscore: TscoreApi }).tscore.cardDesk();
    if (!r.ok) throw new Error(r.error.message);
    return r.value.riders.find((x) => x.number === 7)?.rides[1]?.sections ?? 0;
  });
}

/** Rider 7's card for a lap, every section clear, its paper this bright. */
function card(lap: number, paper: number, angle = 3): RgbaImage {
  return syntheticCard({
    punches: Array.from({ length: sections }, (_, i) => [[0, 1, 2, 3, 5][i % 5] ?? 0]),
    label: qrMatrix(qrPayload('ECT', 7, 1, lap)),
    angle,
    width: 640,
    height: 900,
    columnWidth: 36,
    paper,
  });
}

/** A card so bright that nothing on it shows: white, on this mat. */
function burntOut(mat: RgbaImage): RgbaImage {
  const data = Uint8ClampedArray.from(mat.data);
  for (let y = 150; y < 750; y++) {
    data.fill(255, (y * mat.width + 200) * 4, (y * mat.width + 440) * 4);
  }
  return { width: mat.width, height: mat.height, data };
}

async function show(frame: RgbaImage) {
  await window.evaluate(
    ({ width, height, b64 }) => {
      const bytes = Uint8ClampedArray.from(atob(b64), (c) => c.charCodeAt(0));
      (window as unknown as { __frame: ImageData }).__frame = new ImageData(bytes, width, height);
    },
    { width: frame.width, height: frame.height, b64: Buffer.from(frame.data).toString('base64') },
  );
}

/**
 * A pretend camera showing the frames the test draws. `control`: the one it reports, where it
 * is and its range, and whether it sets its own exposure. `__applied` lists the constraints.
 */
async function scanDesk(
  first: RgbaImage,
  control: { name: string; value: number; min: number; max: number; step: number; auto: boolean },
) {
  await show(first);
  await window.evaluate((control) => {
    const w = window as unknown as { __frame: ImageData; __applied: unknown[] };
    w.__applied = [];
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
    let value = control.value;
    const open = () => {
      const stream = canvas.captureStream(10);
      const track = stream.getVideoTracks()[0] as MediaStreamTrack;
      const settings = track.getSettings.bind(track);
      track.getCapabilities = () =>
        ({
          [control.name]: { min: control.min, max: control.max, step: control.step },
          exposureMode: ['manual', 'continuous'],
        }) as MediaTrackCapabilities;
      track.getSettings = () => ({
        ...settings(),
        [control.name]: value,
        exposureMode: control.auto ? 'continuous' : 'manual',
      });
      track.applyConstraints = (c?: MediaTrackConstraints) => {
        w.__applied.push(JSON.parse(JSON.stringify(c ?? {})));
        for (const set of c?.advanced ?? []) {
          const v = (set as Record<string, unknown>)[control.name];
          if (typeof v === 'number') value = v;
        }
        return Promise.resolve();
      };
      return stream;
    };
    const camera = {
      kind: 'videoinput',
      deviceId: 'example-camera',
      groupId: 'example',
      label: 'Example document camera',
      toJSON: () => ({}),
    } as MediaDeviceInfo;
    navigator.mediaDevices.enumerateDevices = () => Promise.resolve([camera]);
    navigator.mediaDevices.getUserMedia = () => Promise.resolve(open());
  }, control);
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption('example-camera');
}

/** The values the desk set `name` to, in order. */
const setTo = async (name: string) =>
  (await window.evaluate(() => (window as unknown as { __applied: unknown[] }).__applied)).flatMap(
    (c) =>
      ((c as { advanced?: Record<string, unknown>[] }).advanced ?? []).flatMap((s) =>
        typeof s[name] === 'number' ? [s[name]] : [],
      ),
  );

/** Read and save rider 7's laps on paper this bright, lifting each off; the last lift steps. */
async function readCards(paper: number, laps: readonly number[]) {
  for (const lap of laps) {
    await show(card(lap, paper));
    // Every card is confirmed (#314).
    await confirmReading(window);
    await expect(lastCard()).toContainText(new RegExp(`Last card saved: 7 · .+ · Lap ${lap}`), {
      timeout: 15_000,
    });
    await show(syntheticLitMat({ width: 640, height: 900 }));
    await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
      timeout: 10_000,
    });
  }
}

const mainLog = () => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8');

test('cards coming out too bright step the camera down between cards, and off puts it back', async () => {
  test.setTimeout(120_000);
  await deskWithOneRider();
  await scanDesk(syntheticLitMat({ width: 640, height: 900 }), {
    name: 'brightness',
    value: 0,
    min: -64,
    max: 64,
    step: 1,
    auto: false,
  });
  await expect(window.getByRole('switch', { name: SWITCH })).toBeChecked();
  // Paper burnt out to white: one card is enough.
  await readCards(254, [1]);

  // Stepped down once, between cards, and said.
  await expect.poll(() => setTo('brightness'), { timeout: 10_000 }).toEqual([-8]);
  await expect(window.getByTestId('light-note')).toHaveText(
    'Camera brightness adjusted for the light (−8)',
  );
  await expect
    .poll(mainLog, { timeout: 10_000 })
    .toMatch(/camera: brightness adjusted \{[^}]*why\W+bright/);
  await accessible('Scan desk: the camera adjusted for the light');

  // Off: back where the desk found it, and nothing more said.
  await window.getByRole('switch', { name: SWITCH }).click();
  await expect.poll(() => setTo('brightness')).toEqual([-8, 0]);
  await expect(window.getByTestId('light-note')).toHaveCount(0);
});

test('the next card put straight down on the last is read without lifting it off again', async () => {
  test.setTimeout(120_000);
  await deskWithOneRider();
  await scanDesk(syntheticLitMat({ width: 640, height: 900 }), {
    name: 'brightness',
    value: 0,
    min: -64,
    max: 64,
    step: 1,
    auto: false,
  });
  for (const lap of [1, 2, 3]) {
    // No empty mat between them: the desk never sees the last card go. No two lie quite alike.
    await show(card(lap, 225, [3, -2, 5][lap - 1]));
    await confirmReading(window);
    await expect(lastCard()).toContainText(new RegExp(`Last card saved: 7 · .+ · Lap ${lap}`), {
      timeout: 15_000,
    });
  }
  // The last one is still there: the desk waits for it, and doesn't read it again.
  await window.waitForTimeout(2_000);
  await expect(window.getByRole('status').first()).toHaveText('Lift the card off.');
  await show(syntheticLitMat({ width: 640, height: 900 }));
  await expect(window.getByRole('status').first()).toHaveText('Place the next card on the mat.', {
    timeout: 10_000,
  });
});

test('a card burnt out to white that can’t be read steps the camera down while it lies there', async () => {
  test.setTimeout(120_000);
  await deskWithOneRider();
  const mat = syntheticLitMat({ width: 640, height: 900 });
  await scanDesk(mat, { name: 'brightness', value: 0, min: -64, max: 64, step: 1, auto: false });
  await show(burntOut(mat));
  await expect
    .poll(async () => (await setTo('brightness')).slice(0, 2), { timeout: 20_000 })
    .toEqual([-8, -16]);
  await expect(window.getByTestId('light-note')).toContainText(
    'Camera brightness adjusted for the light',
  );
  // Dimmed enough to read: it reads, with nobody lifting it or pressing anything first.
  await show(card(1, 235));
  await confirmReading(window);
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 15_000 });
});

test('a camera at the end of its range asks for its own brightness button', async () => {
  test.setTimeout(120_000);
  await deskWithOneRider();
  await scanDesk(syntheticLitMat({ width: 640, height: 900 }), {
    name: 'brightness',
    value: 64,
    min: -64,
    max: 64,
    step: 1,
    auto: false,
  });
  await readCards(105, [1, 2, 3]);
  await expect(window.getByTestId('light-advice')).toHaveText(
    "Cards are coming out too dark, and tScore can't turn this camera up further. Press the camera's own brightness + button.",
    { timeout: 10_000 },
  );
  expect(await setTo('brightness')).toEqual([]);
  await expect
    .poll(mainLog, { timeout: 10_000 })
    .toMatch(/camera: brightness at the end of its range, asked for its button/);
  await accessible('Scan desk: the camera asks for its button');
});

test('the desk rests on an empty mat, still reads a card put down, and can be switched off', async () => {
  test.setTimeout(120_000);
  await deskWithOneRider();
  await scanDesk(syntheticLitMat({ width: 640, height: 900 }), {
    name: 'brightness',
    value: 0,
    min: -64,
    max: 64,
    step: 1,
    auto: false,
  });
  // Each picture the desk reads goes to its background reader: counted.
  await window.evaluate(() => {
    const w = window as unknown as { __reads: number };
    w.__reads = 0;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
      if ((args[0] as { kind?: string }).kind === 'frame') w.__reads++;
      return (post as (...a: unknown[]) => void).apply(this, args);
    };
  });
  const readsIn = async (ms: number) => {
    const count = () => window.evaluate(() => (window as unknown as { __reads: number }).__reads);
    const before = await count();
    await window.waitForTimeout(ms);
    return (await count()) - before;
  };
  const rests = window.getByRole('switch', { name: 'Rest when nothing moves' });
  await expect(rests).toBeChecked();
  await expect.poll(() => readsIn(2_500), { timeout: 40_000 }).toBeLessThanOrEqual(2);
  await accessible('Scan desk: resting');

  // Cards put down while it rests are read and saved as ever, and it rests between them.
  await readCards(235, [1]);
  await expect.poll(() => readsIn(2_500), { timeout: 40_000 }).toBeLessThanOrEqual(2);
  await readCards(235, [2]);

  // Off: every picture is read, as before there was a switch; and it's remembered.
  await rests.click();
  await window.waitForTimeout(4_000);
  expect(await readsIn(5_000)).toBeGreaterThan(5);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption('example-camera');
  await expect(rests).not.toBeChecked();
});
