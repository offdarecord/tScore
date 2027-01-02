import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { qrMatrix, qrPayload } from '@tscore/core';
import { syntheticCard, syntheticMat, withHand } from '@tscore/vision';
import type { TscoreApi } from '../src/shared/ipc';
import { chooseCardType, confirmReading, launchApp, type Launched } from './app';

// A card the scan desk can't read: its photo kept (#203), and sent to the Review queue (#207). Invented riders only; every picture is drawn by the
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
const lastCard = () => window.getByRole('log', { name: 'Last card' });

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

/** Rider 7's label for day 1, lap 1, as printed. */
const label = () => qrMatrix(qrPayload('ECT', 7, 1, 1));

/** How many sections rider 7 rides on day 1. */
async function sections(): Promise<number> {
  return window.evaluate(async () => {
    const r = await (window as unknown as { tscore: TscoreApi }).tscore.cardDesk();
    if (!r.ok) throw new Error(r.error.message);
    return r.value.riders.find((x) => x.number === 7)?.rides[1]?.sections ?? 0;
  });
}
const DATE = '2027-02-06';
const eventFolder = () => join(run.eventsDir, `${DATE} ECT`);
const unreadDir = () => join(eventFolder(), 'cards', 'unread');
const unread = () => (existsSync(unreadDir()) ? readdirSync(unreadDir()).sort() : []);

/** A new event with one rider, at the Scan desk. */
async function deskWithOneRider() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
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

/** A frame drawn by the test: RGBA pixels. */
interface Frame {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array | Uint8ClampedArray;
}

/** The dark mat, maybe with a plain white card on it, and maybe a label's QR on the card. */
function matFrame(card: boolean, qr?: readonly (readonly boolean[])[]): Frame {
  const width = 640;
  const height = 900;
  const data = new Uint8Array(width * height * 4);
  const grey = (x: number, y: number) => {
    if (!card || x < 200 || x >= 440 || y < 100 || y >= 820) return 26;
    if (qr) {
      const m = 6;
      const qx = Math.floor((x - 230) / m);
      const qy = Math.floor((y - 130) / m);
      if (qr[qy]?.[qx]) return 20;
    }
    return 240;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const g = grey(x, y);
      data.set([g, g, g, 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

/** The empty mat, with the camera's round shadow across it or a fine mesh catching the light. */
const shadowMat = () =>
  syntheticMat({
    width: 640,
    height: 900,
    mat: 140,
    shadow: { x: 0.45, y: 0.55, radius: 0.6, grey: 26 },
    noise: 3,
  });
const meshMat = () =>
  syntheticMat({ width: 640, height: 900, mesh: { cell: 12, grey: 210, thread: 2 }, noise: 3 });

/** Show a frame on the pretend camera, until the next. */
async function show(frame: Frame) {
  await window.evaluate(
    ({ width, height, b64 }) => {
      const bytes = Uint8ClampedArray.from(atob(b64), (c) => c.charCodeAt(0));
      (window as unknown as { __frame: ImageData }).__frame = new ImageData(bytes, width, height);
    },
    { width: frame.width, height: frame.height, b64: Buffer.from(frame.data).toString('base64') },
  );
}

/**
 * Show `frame` for `ms`, then `after`. Both are decoded first and swapped by a timer in the
 * page, so the glimpse is as short as asked: a `show` round trip can take longer than that.
 */
async function glimpse(frame: Frame, ms: number, after: Frame) {
  const encode = (f: Frame) => ({
    width: f.width,
    height: f.height,
    b64: Buffer.from(f.data).toString('base64'),
  });
  await window.evaluate(
    ({ a, b, ms }) => {
      const decode = (f: { width: number; height: number; b64: string }) =>
        new ImageData(
          Uint8ClampedArray.from(atob(f.b64), (c) => c.charCodeAt(0)),
          f.width,
          f.height,
        );
      const w = window as unknown as { __frame: ImageData };
      const [first, then] = [decode(a), decode(b)];
      w.__frame = first;
      setTimeout(() => (w.__frame = then), ms);
    },
    { a: encode(frame), b: encode(after), ms },
  );
  await window.waitForTimeout(ms);
}

/**
 * A plain white card slid across the mat, its left edge at each of `lefts` in turn for `ms`, then
 * the empty mat. The frames are drawn and swapped by a timer in the page, so each lasts as long
 * as asked whatever a round trip takes. Resolves once the card is gone.
 */
async function slide(lefts: readonly number[], ms: number) {
  await window.evaluate(
    ({ lefts, ms }) => {
      const draw = (left: number | null) => {
        const width = 640;
        const height = 900;
        const data = new Uint8ClampedArray(width * height * 4);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const card = left !== null && x >= left && x < left + 240 && y >= 100 && y < 820;
            const g = card ? 240 : 26;
            data.set([g, g, g, 255], (y * width + x) * 4);
          }
        }
        return new ImageData(data, width, height);
      };
      const frames = [...lefts.map(draw), draw(null)];
      const w = window as unknown as { __frame: ImageData };
      return new Promise<void>((done) => {
        let i = 0;
        w.__frame = frames[0] as ImageData;
        const timer = setInterval(() => {
          i++;
          w.__frame = frames[i] as ImageData;
          if (i === frames.length - 1) {
            clearInterval(timer);
            done();
          }
        }, ms);
      });
    },
    { lefts, ms },
  );
}

/** A pretend camera, showing the frames the test draws (see `show`). */
async function fakeCamera(first: Frame) {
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
}

async function scanDesk(first: Frame) {
  await fakeCamera(first);
  await nav().getByRole('button', { name: 'Scan desk' }).click();
  await window.getByLabel('Camera').selectOption('example-camera');
}

test('the frame of a card the desk can’t read is kept in the event folder, with a JSON', async () => {
  await deskWithOneRider();
  await scanDesk(matFrame(true));

  // After a couple of seconds of a card lying there unread, its frame is kept: once.
  await expect.poll(unread, { timeout: 15_000 }).toHaveLength(2);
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
    resolution: { width: 640, height: 900 },
    file: jpg,
  });
  // What the camera showed (#275): the mat's and the paper's levels at least.
  expect(record['measured']).toMatchObject({ mat: expect.any(Number), paper: expect.any(Number) });
  await window.waitForTimeout(1500);
  expect(unread()).toHaveLength(2);
});

test('a card whose label reads but whose grid doesn’t goes to the Review queue, entered by hand', async () => {
  await deskWithOneRider();
  await scanDesk(matFrame(true, label()));
  await expect(lastCard()).toContainText(/Last card sent to review: 7 · .+ · Lap 1/, {
    timeout: 10_000,
  });

  // In the Review queue, with its photo, flagged to enter by hand.
  await nav().getByRole('button', { name: 'Review queue' }).click();
  const item = window.getByRole('region', {
    name: /Rider 7 \(Avery Stone\), Trial 3, day 1 lap 1/,
  });
  await expect(item).toContainText("Couldn't read: enter by hand");
  await expect(item.getByRole('img', { name: "Photo of rider 7's card" })).toBeVisible();
  await accessible('Review queue with a card not read');

  // Progress: in, not scored. Results: provisional.
  await nav().getByRole('button', { name: 'Progress' }).click();
  await expect(window.getByTitle(/In, not scored/).first()).toBeVisible();
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByText('PROVISIONAL').first()).toBeVisible();

  // Opening it goes to Manual entry for that card, with its photo; saving clears it.
  await nav().getByRole('button', { name: 'Review queue' }).click();
  await item.getByRole('button', { name: 'Enter by hand' }).click();
  await expect(window.getByRole('heading', { name: 'Manual entry', level: 2 })).toBeVisible();
  await expect(window.getByText('Editing an earlier card: rider 7, lap 1.')).toBeVisible();
  await expect(window.getByRole('img', { name: "Photo of rider 7's card" })).toBeVisible();
  await accessible('Manual entry for a card not read');
  const count = await sections();
  await window.getByLabel(/Scores, section 1 onwards/).fill('1'.repeat(count));
  await window.keyboard.press('Enter');
  await expect(window.getByText(/Changed rider 7 lap 1: total now/)).toBeVisible();
  await nav().getByRole('button', { name: 'Review queue' }).click();
  await expect(window.getByText('Nothing to review.')).toBeVisible();
});

test('a card not read is replaced when it’s scanned again and read', async () => {
  await deskWithOneRider();
  await scanDesk(matFrame(true, label()));
  await expect(lastCard()).toContainText("Couldn't read the card: sent with its photo", {
    timeout: 10_000,
  });
  // Lifted off, then put back flat: read this time, and saved over the item.
  await show(matFrame(false));
  await expect(window.getByRole('status').first()).toHaveText(/Place/, { timeout: 5_000 });
  const count = await sections();
  await show(
    syntheticCard({
      punches: Array.from({ length: count }, () => [2]),
      label: label(),
      width: 640,
      height: 900,
      columnWidth: 36,
      angle: 4,
    }),
  );
  await confirmReading(window);
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 1/, { timeout: 10_000 });
  await nav().getByRole('button', { name: 'Review queue' }).click();
  await expect(window.getByText('Nothing to review.')).toBeVisible();
});

test('a card with no label read says so, then offers to type the rider number and send it', async () => {
  await deskWithOneRider();
  await scanDesk(matFrame(true));
  // Not "Place a card": the desk says it sees a card it can't read (#211).
  await expect(window.getByRole('status').first()).toHaveText(
    "A card is there but it can't be read. Hold it still, flat and square to the camera.",
    { timeout: 5_000 },
  );
  const offer = window.getByRole('region', { name: 'Card not read' });
  await expect(offer).toBeVisible({ timeout: 10_000 });
  const send = offer.getByRole('button', { name: 'Send to the review queue' });
  await expect(send).toBeDisabled();
  await accessible('Scan desk offering to send a card not read');
  await offer.getByRole('button', { name: 'Type the rider number' }).click();
  await expect(window.getByLabel('Rider for a card with no label: number or name')).toBeFocused();
  await window.keyboard.type('7');
  // The lap is a guess until it's chosen, so the card can't go to the wrong lap's place.
  await expect(offer.getByText("Choose the lap: it didn't read.")).toBeVisible();
  await expect(send).toBeDisabled();
  await accessible('Scan desk asking the lap of a card not read');
  await offer.getByRole('radiogroup', { name: 'Lap L' }).getByText('2', { exact: true }).click();
  await send.click();
  await expect(lastCard()).toContainText("Couldn't read the card: sent with its photo");
  await expect(offer).toHaveCount(0);
  await nav().getByRole('button', { name: 'Review queue' }).click();
  await expect(window.getByText("Couldn't read: enter by hand")).toBeVisible();
  // The rider was typed, and that's kept with the card (#313).
  await expect(window.getByText('Rider typed')).toBeVisible();
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/card not read: sent to review \{[^}]*rider\W+typed[^}]*lapFrom\W+chosen/);
});

test('a card the desk can’t find points to Manual entry, with no corners to mark (#158)', async () => {
  await deskWithOneRider();
  await scanDesk(matFrame(true));
  await expect(window.getByRole('status').first()).toHaveText(
    "A card is there but it can't be read. Hold it still, flat and square to the camera.",
    { timeout: 5_000 },
  );
  const hint = window.getByTestId('not-found');
  await expect(hint).toContainText(
    "Can't find the card? Move it into the middle of the mat, or type it in.",
  );
  // Marking corners is gone from the desk: no button, hint, prompt or M key.
  await expect(window.getByRole('button', { name: /Mark the corners/ })).toHaveCount(0);
  await expect(window.getByRole('button', { name: /mark its corners/ })).toHaveCount(0);
  await expect(window.getByText(/mark its four corners|mark them on the picture/)).toHaveCount(0);
  await window.locator('body').click({ position: { x: 5, y: 5 } });
  await window.keyboard.press('m');
  await expect(window.getByRole('application', { name: /mark its corners/ })).toHaveCount(0);
  await expect(window.getByText(/top-left corner/)).toHaveCount(0);
  await accessible('Scan desk pointing to Manual entry');

  // With the rider typed, Manual entry opens ready for their next lap.
  await window.getByLabel('Rider for a card with no label: number or name').fill('7');
  await hint.getByRole('button', { name: 'Manual entry' }).click();
  await expect(window.getByRole('heading', { name: 'Manual entry', level: 2 })).toBeVisible();
  await expect(window.getByLabel(/^Rider: number or name/)).toHaveValue('7 Avery Stone');
  await expect(window.getByRole('textbox', { name: /^Scores/ })).toBeFocused();
});

test('an empty mat still says to place a card, and nothing is kept or offered', async () => {
  await deskWithOneRider();
  await scanDesk(matFrame(false));
  await expect(window.getByRole('status').first()).toHaveText('Place a card on the mat.', {
    timeout: 5_000,
  });
  await window.waitForTimeout(3_000);
  await expect(window.getByRole('status').first()).toHaveText('Place a card on the mat.');
  await expect(window.getByRole('region', { name: 'Card not read' })).toHaveCount(0);
  expect(unread()).toEqual([]);
  await accessible('Scan desk with an empty mat');
});

test('a message holds for a moment before it changes, so a passing card doesn’t flicker (#233)', async () => {
  await deskWithOneRider();
  await scanDesk(matFrame(false));
  const status = window.getByRole('status').first();
  await expect(status).toHaveText('Place a card on the mat.', { timeout: 5_000 });
  // Note every message the status line shows from now on.
  await window.evaluate(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
    const line = document.querySelector('[role="status"]');
    if (!line) throw new Error('no status line');
    new MutationObserver(() => {
      const text = line.textContent ?? '';
      if (w.__said[w.__said.length - 1] !== text) w.__said.push(text);
    }).observe(line, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  });
  const said = () =>
    window.evaluate(() => (window as unknown as { __said: string[] }).__said.join(' | '));

  // A card in view for a moment, then gone: the message doesn't change.
  await glimpse(matFrame(true), 150, matFrame(false));
  await window.waitForTimeout(2_000);
  expect(await said()).toBe('');
  await expect(status).toHaveText('Place a card on the mat.');

  // A card left there: the message changes once it has held, and only once.
  await show(matFrame(true));
  await expect(status).toHaveText(
    "A card is there but it can't be read. Hold it still, flat and square to the camera.",
    { timeout: 5_000 },
  );
  await window.waitForTimeout(1_000);
  expect(await said()).toBe(
    "A card is there but it can't be read. Hold it still, flat and square to the camera.",
  );
});

/** Note every message the status line shows from now on; `said` lists them. */
async function noteSaid() {
  await window.evaluate(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
    const line = document.querySelector('[role="status"]');
    if (!line) throw new Error('no status line');
    new MutationObserver(() => {
      const text = line.textContent ?? '';
      if (w.__said[w.__said.length - 1] !== text) w.__said.push(text);
    }).observe(line, { childList: true, characterData: true, subtree: true });
  });
}
const said = () => window.evaluate(() => (window as unknown as { __said: string[] }).__said);
const status = () => window.getByRole('status').first();
const offer = () => window.getByRole('region', { name: 'Card not read' });
const CARD_THERE =
  "A card is there but it can't be read. Hold it still, flat and square to the camera.";

test('an empty mat with the camera’s shadow or a mesh keeps nothing and offers nothing (#272)', async () => {
  await deskWithOneRider();
  await scanDesk(shadowMat());
  await expect(status()).toHaveText('Place a card on the mat.', { timeout: 5_000 });
  await noteSaid();
  await window.waitForTimeout(3_500);
  await show(meshMat());
  await window.waitForTimeout(3_500);
  expect(await said()).not.toContain(CARD_THERE);
  await expect(status()).toHaveText('Place a card on the mat.');
  await expect(offer()).toHaveCount(0);
  expect(unread()).toEqual([]);
});

test('a card slid across the mat and off keeps nothing and offers nothing (#272)', async () => {
  await deskWithOneRider();
  await scanDesk(matFrame(false));
  await expect(status()).toHaveText('Place a card on the mat.', { timeout: 5_000 });
  await noteSaid();
  // In from the left, across, out to the right and back: about seven seconds, never still.
  const across = Array.from({ length: 22 }, (_, i) => -220 + i * 30);
  await slide([...across, ...[...across].reverse()], 160);
  await window.waitForTimeout(1_500);
  expect(await said()).not.toContain(CARD_THERE);
  await expect(offer()).toHaveCount(0);
  expect(unread()).toEqual([]);
});

test('a hand over a card says to take it away, and the card is kept once it has gone (#272)', async () => {
  await deskWithOneRider();
  const hand = withHand(matFrame(true), { from: 'right', at: 0.5, reach: 0.4 });
  await scanDesk(hand);
  await expect(status()).toHaveText('Take your hand away.', { timeout: 5_000 });
  await window.waitForTimeout(3_500);
  await expect(status()).toHaveText('Take your hand away.');
  await expect(offer()).toHaveCount(0);
  expect(unread()).toEqual([]);
  await accessible('Scan desk asking for a hand to be taken away');

  // The hand taken away: the card lying there is kept, once.
  await show(matFrame(true));
  await expect(status()).toHaveText(CARD_THERE, { timeout: 5_000 });
  await expect.poll(unread, { timeout: 15_000 }).toHaveLength(2);
  await expect(offer()).toBeVisible();
  // A hand back over it, then gone again: not kept a second time.
  await show(hand);
  await expect(status()).toHaveText('Take your hand away.', { timeout: 5_000 });
  await show(matFrame(true));
  await expect(status()).toHaveText(CARD_THERE, { timeout: 5_000 });
  await window.waitForTimeout(3_000);
  expect(unread()).toHaveLength(2);
});

test('the desk stats count a card as not read only once it has lain still (#272)', async () => {
  await deskWithOneRider();
  const labelled = matFrame(true, label());
  await scanDesk(withHand(labelled, { from: 'bottom', at: 0.55, reach: 0.3 }));
  await window.getByRole('switch', { name: 'Show stats' }).click();
  const stats = window.getByRole('region', { name: 'Scan desk stats for this event' });
  await expect(stats).toContainText('Cards not read at all0');
  await expect(status()).toHaveText('Take your hand away.', { timeout: 5_000 });
  await window.waitForTimeout(3_500);
  await expect(stats).toContainText('Cards not read at all0');
  expect(unread()).toEqual([]);

  // Lying still with no hand: sent to the Review queue, and counted.
  await show(labelled);
  await expect(lastCard()).toContainText(/Last card sent to review: 7 · .+ · Lap 1/, {
    timeout: 10_000,
  });
  await expect(stats).toContainText('Cards not read at all1');
});
