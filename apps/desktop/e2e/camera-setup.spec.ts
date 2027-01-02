import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  CAMERA_ENVELOPE,
  drawTestCard,
  syntheticCard,
  syntheticLitMat,
  syntheticMat,
  type RgbaImage,
} from '@tscore/vision';
import { chooseCardType, launchApp, type Launched } from './app';

// Camera setup (#277): the check that tests and tunes each camera once, with a pretend camera
// whose picture controls (getCapabilities / applyConstraints) are faked. Drawn mats and cards
// only.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
});

test.afterEach(async () => {
  await run?.app.close();
});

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

const SIZE = { width: 720, height: 960 } as const;
/** A blank VIC 16 card, upright on the black mat, as the camera shows it. */
const blank = (extra: Parameters<typeof syntheticCard>[0] extends infer C ? Partial<C> : never) =>
  syntheticCard({
    punches: [],
    ...SIZE,
    columnWidth: 26,
    at: { x: 0.5, y: 0.5 },
    noise: 3,
    ...extra,
  });

/** The scenes the pretend camera can show. */
const SCENES = {
  mat: () => syntheticMat({ ...SIZE, mat: 28, noise: 4 }),
  shadowedMat: () =>
    syntheticLitMat({ ...SIZE, mat: 40, shadow: { x: 0.5, y: 0.45, radius: 0.22, depth: 0.55 } }),
  lightMat: () => syntheticMat({ ...SIZE, mat: 120, noise: 4 }),
  // A black mat as a camera with its white balance at the coolest shows it: navy (#325).
  blueMat: () => {
    const m = syntheticMat({ ...SIZE, mat: 28, noise: 3 });
    for (let i = 0; i < m.data.length; i += 4) {
      const g = m.data[i] ?? 0;
      m.data[i] = g * 0.05;
      m.data[i + 1] = g * 0.1;
      m.data[i + 2] = g * 1.8;
    }
    return m;
  },
  // The column shown grey, too grey to pass, and dark once the contrast is raised.
  greyCard: () => blank({ columnShare: 0.92 }),
  darkCard: () => blank({ columnShare: 0.15 }),
  testCard: () =>
    drawTestCard({ ...SIZE, columnWidth: 26, at: { x: 0.5, y: 0.5 }, angle: 1, ink: 30 }),
} satisfies Record<string, () => RgbaImage>;
type Scene = keyof typeof SCENES;

/**
 * A pretend document camera. `controls`: it reports a contrast control (0–100) and its picture
 * follows it: a blank card's column shows grey below 60 and dark from 60. Without, it has no
 * controls. `focus`: it also reports autofocus and a manual focus distance (#296).
 * `show(scene)` in the page changes what lies under it, and `showing(scene)` says whether the
 * camera's picture on the screen has caught up; `__applied` lists the constraints applied.
 */
async function fakeCamera(controls: boolean, scenes: readonly Scene[], focus = false) {
  const encoded = Object.fromEntries(
    scenes.flatMap((name) => {
      const all = name === 'greyCard' && controls ? (['greyCard', 'darkCard'] as const) : [name];
      return all.map((n) => {
        const f = SCENES[n]();
        return [
          n,
          { width: f.width, height: f.height, b64: Buffer.from(f.data).toString('base64') },
        ];
      });
    }),
  );
  await window.evaluate(
    ({ all, controls, focus }) => {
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
      const g = globalThis as unknown as {
        show: (scene: string) => void;
        showing: (scene: string) => boolean;
        __applied: unknown[];
        __tscoreTuneSettleMs: number;
      };
      let scene = Object.keys(frames)[0] ?? '';
      let contrast = 50;
      g.show = (s) => {
        scene = s;
      };
      g.__applied = [];
      g.__tscoreTuneSettleMs = 400;
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const painted = (s: string) => (s === 'greyCard' && contrast >= 60 ? 'darkCard' : s);
      const paint = () => {
        const frame = frames[painted(scene)];
        if (!ctx || !frame) return;
        canvas.width = frame.width;
        canvas.height = frame.height;
        ctx.putImageData(frame, 0, 0);
      };
      paint();
      // A canvas stream only sends a frame when it changes: keep painting, so a change of
      // scene or contrast shows within a frame or two.
      setInterval(paint, 100);
      // The picture on the screen is compared, small, with every scene: the nearest is the one
      // showing.
      const small = document.createElement('canvas');
      small.width = 90;
      small.height = 120;
      const smallCtx = small.getContext('2d', { willReadFrequently: true });
      const shrink = (image: CanvasImageSource) => {
        smallCtx?.drawImage(image, 0, 0, small.width, small.height);
        return smallCtx?.getImageData(0, 0, small.width, small.height).data ?? [];
      };
      const looks = new Map<string, ArrayLike<number>>();
      for (const [name, frame] of Object.entries(frames)) {
        const whole = document.createElement('canvas');
        whole.width = frame.width;
        whole.height = frame.height;
        whole.getContext('2d')?.putImageData(frame, 0, 0);
        looks.set(name, shrink(whole));
      }
      g.showing = (s) => {
        const video = document.querySelector('video');
        if (!video?.videoWidth) return false;
        const now = shrink(video);
        let nearest = { name: '', apart: Infinity };
        for (const [name, look] of looks) {
          let apart = 0;
          for (let i = 0; i < now.length; i++) apart += Math.abs((now[i] ?? 0) - (look[i] ?? 0));
          if (apart < nearest.apart) nearest = { name, apart };
        }
        return nearest.name === painted(s);
      };
      const open = () => {
        const stream = canvas.captureStream(10);
        const track = stream.getVideoTracks()[0] as MediaStreamTrack;
        const settings = track.getSettings.bind(track);
        track.getCapabilities = () =>
          ({
            ...(controls && { contrast: { min: 0, max: 100, step: 1 } }),
            ...(focus && {
              focusMode: ['manual', 'continuous'],
              focusDistance: { min: 0, max: 1023, step: 1 },
            }),
          }) as MediaTrackCapabilities;
        track.getSettings = () => ({
          ...settings(),
          ...(controls && { contrast }),
          ...(focus && { focusMode: 'continuous' }),
        });
        track.applyConstraints = (c?: MediaTrackConstraints) => {
          g.__applied.push(JSON.parse(JSON.stringify(c ?? {})));
          for (const set of c?.advanced ?? []) {
            const v = (set as Record<string, unknown>)['contrast'];
            if (controls && typeof v === 'number') contrast = v;
          }
          return Promise.resolve();
        };
        return stream;
      };
      const camera = {
        kind: 'videoinput',
        deviceId: 'example-camera',
        groupId: 'example',
        label: 'Example document camera (1234:abcd)',
        toJSON: () => ({}),
      } as MediaDeviceInfo;
      navigator.mediaDevices.enumerateDevices = () => Promise.resolve([camera]);
      navigator.mediaDevices.getUserMedia = () => Promise.resolve(open());
    },
    { all: encoded, controls, focus },
  );
}

/**
 * Put a scene under the camera, and wait until its picture on the screen shows it: on a busy
 * machine the video runs behind, and a check pressed too soon judges the scene before.
 */
async function show(scene: Scene) {
  await window.evaluate(
    (s) => (globalThis as unknown as { show: (s: string) => void }).show(s),
    scene,
  );
  await expect
    .poll(
      () =>
        window.evaluate(
          (s) => (globalThis as unknown as { showing: (s: string) => boolean }).showing(s),
          scene,
        ),
      { timeout: 15_000, message: `the camera's picture shows ${scene}` },
    )
    .toBe(true);
}

const CAMERA = 'Example document camera (1234:abcd)';

/** The constraints applied to the pretend camera so far. */
const applied = () =>
  window.evaluate(() => (globalThis as unknown as { __applied: unknown[] }).__applied);
/** The `advanced` sets among them. */
const advancedSets = async () =>
  ((await applied()) as { advanced?: Record<string, unknown>[] }[]).flatMap(
    (c) => c.advanced ?? [],
  );

async function openCameraSetup() {
  await window.getByRole('button', { name: 'Camera setup' }).click();
  await expect(window.getByRole('heading', { name: 'Camera setup', level: 2 })).toBeVisible();
  await window.getByLabel('Camera', { exact: true }).selectOption({ label: CAMERA });
}

test('Camera setup checks the mat, tunes the camera on a blank card, reads the test card, and keeps the result', async () => {
  test.setTimeout(120_000);
  await fakeCamera(true, ['mat', 'greyCard', 'testCard']);
  await openCameraSetup();
  const step = window.getByRole('region', { name: /^Step \d of 3/ });

  // 1. The empty mat.
  await expect(step).toHaveAccessibleName('Step 1 of 3: Empty mat');
  // The light first: turn the camera's own brightness down, then clear the mat.
  await expect(step.getByRole('listitem')).toHaveText([
    /^Shade the mat/,
    /^Brightness: turn it down.*until the mat looks black/,
    /^Camera light: off/,
  ]);
  const checkMat = step.getByRole('button', { name: 'Check the empty mat' });
  await expect(checkMat).toBeEnabled({ timeout: 10_000 });
  await window.waitForTimeout(500);
  await checkMat.click();
  await expect(step.getByRole('status')).toHaveText('The mat is dark, matte and evenly lit.');
  await accessible('Camera setup: empty mat');

  // 2. A blank card: the camera shows its column grey until tScore raises the contrast.
  await window.getByRole('button', { name: 'Next step' }).click();
  await expect(step).toHaveAccessibleName('Step 2 of 3: Blank card');
  await show('greyCard');
  await step.getByRole('button', { name: 'Check and tune' }).click();
  // A bar in the button's place shows how far tuning has got, and words say what is being tried.
  const bar = step.getByRole('progressbar', { name: 'Checking the card and tuning the camera' });
  await expect(window.getByText('Tuning: trying contrast (1 of 1)…')).toBeVisible({
    timeout: 20_000,
  });
  const got = async () => Number(await bar.getAttribute('aria-valuenow'));
  const early = await got();
  expect(early).toBeGreaterThan(0);
  await expect.poll(got, { timeout: 20_000 }).toBeGreaterThan(early);
  await expect(step.getByTestId('tuned')).toHaveText(
    'tScore tuned the camera (5 settings tried) and kept: contrast 75.',
    { timeout: 60_000 },
  );
  await expect(step.getByRole('status')).toHaveText(
    'The camera shows this card clearly enough to read.',
  );
  const measures = step.getByRole('table', { name: 'What the camera shows' });
  await expect(measures.getByRole('row', { name: /Column ÷ paper/ })).toContainText(
    `${CAMERA_ENVELOPE.columnPaper?.toFixed(2) ?? '?'} or less`,
  );
  await expect(measures.getByRole('row', { name: /Column ÷ paper/ })).toContainText('Good');
  await expect(measures.getByRole('row', { name: /Card length/ })).toContainText(
    '260 pixels or more',
  );
  await accessible('Camera setup: blank card tuned');

  // 3. The test card, read row by row.
  await window.getByRole('button', { name: 'Next step' }).click();
  await expect(step).toHaveAccessibleName('Step 3 of 3: Test card');
  await expect(step.getByTestId('pattern')).toContainText('1: 0 · 2: 1 · 3: 2');
  await show('testCard');
  await step.getByRole('button', { name: 'Read the test card' }).click();
  await expect(step.getByRole('status')).toHaveText('Every row read right.', { timeout: 15_000 });
  const rows = step.getByRole('table', { name: 'Test card' }).getByRole('row');
  await expect(rows).toHaveCount(17);
  await expect(rows.nth(5)).toHaveText('555✓ Right');
  // Its label (#299) is too small to read in this pretend camera's picture: said as advice, and
  // the step still passes on its rows.
  await expect(step.getByTestId('test-label')).toContainText("✗ The label's QR code didn't read.");
  await expect(step.getByTestId('test-label')).toContainText('may need the rider typed in');
  await expect(window.getByTestId('setup-result')).toHaveText(
    'This camera passed. Its settings are saved and applied each time it is chosen on this laptop.',
  );
  const checked = window.getByRole('table', { name: 'Cameras checked on this laptop' });
  await expect(
    checked.getByRole('row', { name: /Example document camera.*1234:abcd.*Passed/ }),
  ).toBeVisible();
  await accessible('Camera setup: passed');

  // After a restart the camera's settings are applied again when it is chosen.
  await run.app.close();
  run = await launchApp(run);
  ({ window } = run);
  await fakeCamera(true, ['mat']);
  await openCameraSetup();
  await expect(
    window
      .getByRole('table', { name: 'Cameras checked on this laptop' })
      .getByRole('row', { name: /Passed/ }),
  ).toBeVisible();
  await expect
    .poll(
      () => window.evaluate(() => (globalThis as unknown as { __applied: unknown[] }).__applied),
      { timeout: 15_000 },
    )
    .toContainEqual({ advanced: [{ contrast: 75 }] });
});

test('a camera that focuses itself keeps autofocus through the check, and Reset puts it back on its own settings', async () => {
  test.setTimeout(120_000);
  await fakeCamera(true, ['greyCard'], true);
  await openCameraSetup();
  const step = window.getByRole('region', { name: /^Step \d of 3/ });
  await window.getByRole('button', { name: 'Next step' }).click();
  const tuneButton = step.getByRole('button', { name: 'Check and tune' });
  await expect(tuneButton).toBeEnabled({ timeout: 10_000 });
  await window.waitForTimeout(500);
  await tuneButton.click();
  await expect(step.getByTestId('tuned')).toContainText(/5 settings tried.*contrast (75|100)/, {
    timeout: 60_000,
  });
  // Never a fixed focus distance (#296), and autofocus asked for.
  const sets = await advancedSets();
  expect(sets.filter((c) => 'focusDistance' in c || c['focusMode'] === 'manual')).toEqual([]);
  expect(sets).toContainEqual({ focusMode: 'continuous' });

  const checked = window.getByRole('region', { name: 'Cameras checked on this laptop' });
  await expect(checked.getByRole('row', { name: /Example document camera/ })).toBeVisible();
  await window.evaluate(() => {
    (globalThis as unknown as { __applied: unknown[] }).__applied.length = 0;
  });
  await window.getByRole('button', { name: 'Reset this camera to its own settings' }).click();
  await expect(
    window.getByText(
      'This camera is back on its own settings (autofocus, and automatic exposure and white balance where it has them), and its check is cleared.',
    ),
  ).toBeVisible();
  await expect(checked.getByRole('row', { name: /Example document camera/ })).toHaveCount(0);
  expect(await advancedSets()).toEqual([{ focusMode: 'continuous' }]);
  await expect(step).toHaveAccessibleName('Step 1 of 3: Empty mat');
  await accessible('Camera setup: reset');
});

test('Camera setup says plainly why a step fails', async () => {
  test.setTimeout(90_000);
  await fakeCamera(false, ['shadowedMat', 'lightMat', 'greyCard']);
  await openCameraSetup();
  const step = window.getByRole('region', { name: /^Step \d of 3/ });
  const checkMat = step.getByRole('button', { name: 'Check the empty mat' });
  await expect(checkMat).toBeEnabled({ timeout: 10_000 });
  await window.waitForTimeout(500);

  await checkMat.click();
  await expect(step.getByRole('alert')).toHaveText(
    "There's a shadow on the mat, darkest in the middle of the picture. Light it evenly: the camera's own lamp, or a lamp low to one side, not one light straight overhead.",
  );
  await show('lightMat');
  await checkMat.click();
  await expect(step.getByRole('alert')).toHaveText(
    'This mat is too light for holes to show clearly. Use a darker, matte mat.',
  );

  // A camera with no controls showing the column too grey: found, but too grey to pass, and what
  // to change in Windows.
  await window.getByRole('button', { name: 'Next step' }).click();
  await show('greyCard');
  await step.getByRole('button', { name: 'Check and tune' }).click();
  const alert = step.getByRole('alert');
  await expect(alert).toContainText('The camera shows the black column as grey (column ÷ paper', {
    timeout: 20_000,
  });
  await expect(alert).toContainText(
    'In Windows Settings, Bluetooth & devices, Cameras, choose this camera, then:',
  );
  await expect(alert.getByRole('listitem')).toHaveText(['raise Contrast', 'lower Brightness']);
  await expect(
    step.getByText("This camera has no picture settings tScore can change, so it wasn't tuned."),
  ).toBeVisible();
  await expect(window.getByTestId('setup-result')).toContainText(
    "This camera didn't pass every step.",
  );
  // The step that failed, and why, in the result and in the table (#325).
  await expect(window.getByTestId('setup-result')).toContainText(
    'Not passed: empty mat (the mat is too light).',
  );
  await expect(
    window.getByRole('table', { name: 'Cameras checked on this laptop' }).getByRole('row'),
  ).toContainText([/Not passed: empty mat \(the mat is too light\)/]);
  await accessible('Camera setup: failed steps');
});

test('a black mat under a blue colour cast passes, and the cast is pointed out with Reset (#325)', async () => {
  test.setTimeout(60_000);
  await fakeCamera(true, ['blueMat']);
  await openCameraSetup();
  const step = window.getByRole('region', { name: /^Step \d of 3/ });
  const checkMat = step.getByRole('button', { name: 'Check the empty mat' });
  await expect(checkMat).toBeEnabled({ timeout: 10_000 });
  await window.waitForTimeout(500);
  await checkMat.click();
  await expect(step.getByRole('status')).toHaveText('The mat is dark, matte and evenly lit.');
  const cast = step.getByTestId('mat-cast');
  await expect(cast).toContainText('The picture has a colour cast: the mat looks blue, not black.');
  await expect(
    cast.getByRole('button', { name: 'Reset this camera to its own settings' }),
  ).toBeVisible();
  await accessible('Camera setup: a colour cast');
});

test('a camera chosen and tuned in Camera setup is the one the other screens start with', async () => {
  test.setTimeout(120_000);
  await fakeCamera(true, ['greyCard']);
  // Another camera, used on this laptop before and not plugged in now.
  await window.evaluate(() => {
    const label = 'Older document camera (5678:cdef)';
    localStorage.setItem('tscore.scan.camera', 'older-camera');
    localStorage.setItem(
      'tscore.scan.cameraInfo',
      JSON.stringify({ deviceId: 'older-camera', label, usb: '5678:cdef' }),
    );
  });
  const select = window.getByLabel('Camera', { exact: true });
  await openCameraSetup();
  await window.getByLabel('Rotate', { exact: true }).selectOption('180');
  await window.getByRole('button', { name: 'Next step' }).click();
  const step = window.getByRole('region', { name: /^Step 2 of 3/ });
  await step.getByRole('button', { name: 'Check and tune' }).click();
  await expect(step.getByTestId('tuned')).toContainText('contrast 75', { timeout: 60_000 });
  await window.getByRole('button', { name: 'Home', exact: true }).click();

  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const nav = window.getByRole('navigation', { name: 'Event' });
  await window.evaluate(() => {
    (globalThis as unknown as { __applied: unknown[] }).__applied = [];
  });

  // The scan desk: the same camera, its turn and its tuning, nothing chosen again.
  await nav.getByRole('button', { name: 'Scan desk' }).click();
  await expect(select).toHaveValue('example-camera');
  await expect(window.getByLabel('Rotate', { exact: true })).toHaveValue('180');
  await expect.poll(advancedSets, { timeout: 15_000 }).toContainEqual({ contrast: 75 });

  // The pre-event check too.
  await nav.getByRole('button', { name: 'Pre-event check' }).click();
  await expect(select).toHaveValue('example-camera');
});

test('the scan desk offers the check for a camera not checked, and says when one passed', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await fakeCamera(true, ['mat']);
  const nav = () => window.getByRole('navigation', { name: 'Event' });
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({ label: CAMERA });
  const offer = window.getByTestId('camera-setup-status');
  await expect(offer).toContainText(
    "This camera hasn't had its Camera setup check on this laptop.",
  );
  await accessible('Scan desk: Camera setup offered');

  // The check opens for this camera; skipping it goes back to the desk.
  await offer.getByRole('button', { name: 'Check this camera' }).click();
  await expect(window.getByRole('heading', { name: 'Camera setup', level: 2 })).toBeVisible();
  await expect(window.getByLabel('Camera', { exact: true })).toHaveValue('example-camera');
  await window.getByRole('button', { name: 'Skip for now' }).click();
  await expect(window.getByRole('heading', { name: 'Scan desk' })).toBeVisible();

  // Not now: the desk stops offering it.
  await window.getByLabel('Camera', { exact: true }).selectOption({ label: CAMERA });
  await offer.getByRole('button', { name: 'Not now' }).click();
  await expect(offer).toHaveCount(0);
  // Kept on this laptop until the camera is checked (#297).
  expect(await window.evaluate(() => localStorage.getItem('tscore.camera.setupNotNow'))).toContain(
    CAMERA,
  );

  // A camera that didn't pass says why, and its settings aren't applied (#296).
  await window.evaluate((name) => {
    localStorage.setItem(
      'tscore.camera.setup',
      JSON.stringify({
        [name]: {
          name,
          usb: '1234:abcd',
          result: 'failed',
          steps: { mat: true, card: false },
          at: '2026-12-07T03:00:00.000Z',
          settings: { contrast: 25 },
          problems: ['blurred'],
        },
      }),
    );
  }, CAMERA);
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({ label: CAMERA });
  await expect(offer).toContainText(
    "Camera setup: didn't pass on 7 Dec 2026 (the blank card was blurred).",
    { timeout: 10_000 },
  );
  await expect(offer.getByRole('button', { name: 'Check again' })).toBeVisible();
  await window.waitForTimeout(1000);
  expect(await advancedSets()).not.toContainEqual({ contrast: 25 });

  // Dismissed: hidden for this camera until it is checked again, also after changing screens
  // (#297), and logged.
  await offer.getByRole('button', { name: 'Dismiss' }).hover();
  await expect(window.getByRole('tooltip')).toHaveText('Hide until this camera is checked again');
  await accessible('Scan desk: Camera setup line with Dismiss');
  await offer.getByRole('button', { name: 'Dismiss' }).click();
  await expect(offer).toHaveCount(0);
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({ label: CAMERA });
  await expect(window.getByTestId('camera-delivered')).toBeVisible({ timeout: 10_000 });
  await expect(offer).toHaveCount(0);
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/camera-setup: dismissed.*Example document camera/s);

  // A check that failed only at the test card: the blank card step passed with its settings,
  // so they're applied all the same, and the desk says both (#323).
  await window.evaluate((name) => {
    localStorage.setItem(
      'tscore.camera.setup',
      JSON.stringify({
        [name]: {
          name,
          usb: '1234:abcd',
          result: 'failed',
          steps: { mat: true, card: true, test: false },
          at: '2026-12-08T03:00:00.000Z',
          settings: { contrast: 60 },
          problems: [],
        },
      }),
    );
  }, CAMERA);
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({ label: CAMERA });
  await expect(offer).toContainText(
    "Camera tuned on 8 Dec 2026; check not passed: the test card didn't read right.",
    { timeout: 10_000 },
  );
  await expect.poll(advancedSets, { timeout: 10_000 }).toContainEqual({ contrast: 60 });

  // A camera that passed says so.
  await window.evaluate((name) => {
    localStorage.setItem(
      'tscore.camera.setup',
      JSON.stringify({
        [name]: {
          name,
          usb: '1234:abcd',
          result: 'passed',
          steps: { mat: true, card: true, test: true },
          at: '2026-12-05T10:00:00.000Z',
          settings: { contrast: 75 },
        },
      }),
    );
  }, CAMERA);
  await nav().getByRole('button', { name: 'Pre-event check' }).click();
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera', { exact: true }).selectOption({ label: CAMERA });
  await expect(offer).toHaveText('Camera setup: passed on 5 Dec 2026; its settings are applied.', {
    timeout: 10_000,
  });
});
