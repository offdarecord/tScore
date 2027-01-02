import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { qrMatrix, qrPayload } from '@tscore/core';
import { REGIONAL_16, syntheticCard, type RgbaImage, type SyntheticCard } from '@tscore/vision';
import type { TscoreApi } from '../src/shared/ipc';
import { chooseCardType, launchApp, type Launched } from './app';

// Probable readings at the scan desk (#315): a row with one clear winner that isn't read clearly
// (a hole punched off-centre) is filled in, highlighted, for a person to check and save with
// Enter. Invented riders only; every picture is drawn by the test: no real cards.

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

test('a hole punched off-centre is offered as a probable score, highlighted, and saved with Enter (#315)', async () => {
  await deskWithOneRider();
  // Section 2's hole partly off its cell: about half a hole's darkness, against the VIC card's
  // shipped blank card, read as printing every row alike (#442).
  await scanDesk(
    card(1, {
      width: 640,
      height: 900,
      columnWidth: 36,
      holeOffsets: [undefined, { du: 0.15, dv: 0 }],
    }),
  );
  await expect(window.getByRole('status').first()).toHaveText(
    'Check section 2 against the card: its score is probable, not clear. Press Enter to save it, R to send it to the Review queue, or Esc to read it again.',
    { timeout: 15_000 },
  );
  const read = window.getByRole('region', { name: 'Card read' });
  await expect(
    read.getByText('Probable, not clear: section 2. Check it against the card.'),
  ).toBeVisible();
  // The likely score is filled in, in its own colour: a 1, punched off-centre.
  await expect(read.locator('span[title="Probable: check it against the card"]')).toHaveText('1');
  await expect(read.getByRole('button', { name: 'Save this reading' })).toBeVisible();
  await window.screenshot({ path: test.info().outputPath('probable-reading.png') });
  await accessible('Scan desk: a probable reading');
  // Nothing is saved until a person does.
  await window.waitForTimeout(2000);
  await expect(lastCard()).toHaveCount(0);
  // Enter at the desk, not on the switch last clicked.
  await window.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await window.keyboard.press('Enter');
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 1/);
  await expect(lastCard()).toContainText('S2 probable, confirmed');
  await expect(stats()).toContainText('Probable readings1, changed by a person 0');
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/card scanned \{[^}]*probable\W+2/);
});

test('a half-moon punched over the card edge is offered as a probable 0, and saved with Enter (#317)', async () => {
  await deskWithOneRider();
  // Section 2's 0 punched over the card's left edge: a half-moon, three-quarters off the card.
  const { rows, pitch } = REGIONAL_16;
  await scanDesk(
    card(1, {
      width: 640,
      height: 900,
      columnWidth: 36,
      punches: Array.from({ length: sections }, (_, i) =>
        i === 1 ? [] : [[0, 1, 2, 3, 5][i % 5] ?? 0],
      ),
      edgeCuts: [{ kind: 'half-moon', side: 'left', u: (rows - 2 + 0.5) * pitch, depth: 0.12 }],
    }),
  );
  await expect(window.getByRole('status').first()).toHaveText(
    'Check section 2 against the card: its score is probable, not clear. Press Enter to save it, R to send it to the Review queue, or Esc to read it again.',
    { timeout: 15_000 },
  );
  const read = window.getByRole('region', { name: 'Card read' });
  // The 0 is filled in and highlighted, and the desk says where it came from.
  await expect(
    read.locator(
      `span[title="Probable: read from a half-moon punched over the card's edge. Check it against the card."]`,
    ),
  ).toHaveText('0');
  await expect(
    read.getByText("Read from a half-moon on the card's edge: section 2."),
  ).toBeVisible();
  await window.screenshot({ path: test.info().outputPath('edge-notch.png') });
  await accessible('Scan desk: a half-moon on the edge');
  await expect(lastCard()).toHaveCount(0);
  await window.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await window.keyboard.press('Enter');
  await expect(lastCard()).toContainText(/Last card saved: 7 · .+ · Lap 1/);
  await expect(lastCard()).toContainText('S2 probable, confirmed');
  await expect(stats()).toContainText('Probable readings1, changed by a person 0');
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/card scanned \{[^}]*edgeNotch\W+2/);
});

test('a probable score still shows when another section is unclear, and goes to review undecided', async () => {
  await deskWithOneRider();
  // Section 2's 0 is a half-moon over the left edge; section 3 has two holes.
  const { rows, pitch } = REGIONAL_16;
  await scanDesk(
    card(1, {
      width: 640,
      height: 900,
      columnWidth: 36,
      punches: Array.from({ length: sections }, (_, i) =>
        i === 1 ? [] : i === 2 ? [1, 3] : [[0, 1, 2, 3, 5][i % 5] ?? 0],
      ),
      edgeCuts: [{ kind: 'half-moon', side: 'left', u: (rows - 2 + 0.5) * pitch, depth: 0.12 }],
    }),
  );
  // The card as a whole needs a look: the desk never offers to save it.
  await expect(window.getByRole('status').first()).toHaveText(
    'Needs a look: press Enter to send it to the Review queue, or Esc to read it again.',
    { timeout: 15_000 },
  );
  const read = window.getByRole('region', { name: 'Card read' });
  await expect(
    read.locator(
      `span[title="Probable: read from a half-moon punched over the card's edge. Check it against the card."]`,
    ),
  ).toHaveText('0');
  await expect(read.locator('span[title="MULTI_PUNCH"]')).toHaveText('?');
  await expect(read.getByRole('button', { name: 'Send to Review queue' })).toBeVisible();
  await accessible('Scan desk: a probable score beside an unclear one');
  await window.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await window.keyboard.press('Enter');
  await expect(lastCard()).toBeVisible();
  // Both sections wait for a person: the probable 0 wasn't kept as a score.
  const undecided = await window.evaluate(async () => {
    const r = await (window as unknown as { tscore: TscoreApi }).tscore.reviewQueue();
    if (!r.ok) throw new Error(r.error.message);
    return r.value[0]?.sections.map((s) => s.section);
  });
  expect(undecided).toEqual([2, 3]);
});

test('a probable reading can go to the Review queue with R, to check later', async () => {
  await deskWithOneRider();
  await scanDesk(
    card(1, {
      width: 640,
      height: 900,
      columnWidth: 36,
      holeOffsets: [undefined, { du: 0.15, dv: 0 }],
    }),
  );
  await expect(window.getByRole('status').first()).toHaveText(
    'Check section 2 against the card: its score is probable, not clear. Press Enter to save it, R to send it to the Review queue, or Esc to read it again.',
    { timeout: 15_000 },
  );
  const read = window.getByRole('region', { name: 'Card read' });
  const send = read.getByRole('button', { name: 'Send to Review queue' });
  await expect(send).toBeVisible();
  await expect(send).toHaveAttribute('aria-keyshortcuts', 'R');
  await window.screenshot({ path: test.info().outputPath('send-probable.png') });
  await accessible('Scan desk: a probable reading, with Send to Review queue');
  await window.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await window.keyboard.press('r');
  await expect(lastCard()).toContainText(/Last card sent to review: 7 · .+ · Lap 1/);
  // Section 2 waits for a person; the probable score wasn't kept.
  const queued = await window.evaluate(async () => {
    const r = await (window as unknown as { tscore: TscoreApi }).tscore.reviewQueue();
    if (!r.ok) throw new Error(r.error.message);
    return r.value.map((c) => ({ number: c.number, sections: c.sections.map((x) => x.section) }));
  });
  expect(queued).toEqual([{ number: 7, sections: [2] }]);
  await expect
    .poll(() => readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8'), {
      timeout: 10_000,
    })
    .toMatch(/card scanned \{[^}]*desk-r/);
  // Undo brings the reading back as it was, probable score and all, to choose again.
  await window.keyboard.press('Control+z');
  await expect(lastCard()).toContainText('Card for rider 7, lap 1 undone: choose again.');
  await expect(read.locator('span[title="Probable: check it against the card"]')).toHaveText('1');
  await expect(send).toBeVisible();
});
