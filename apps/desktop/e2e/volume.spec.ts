import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchApp, type Launched } from './app';
import { buildVolumeEvent, mb, VOLUME, VOLUME_CARDS } from './volume-event';

// The large event in the app (#289): 250 invented riders, 2 days, 4 laps, 2,000 cards. Times
// opening it, the Results screen, saving the results PDF (Electron lays it out) and the Review
// queue, each with a generous limit. The rest of the large-event steps, and the photos, are timed
// in src/main/volume.test.ts; here the cards have no photos, which the app doesn't read for these.

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

/**
 * Generous limits, in milliseconds, for a slow CI runner (macOS too): about five times or more
 * what a laptop takes (#289's run: open 0.8 s, results 0.4 s, PDF 3.0 s, Review queue 2.3 s).
 */
const LIMIT = { open: 10_000, results: 10_000, pdf: 30_000, review: 15_000 } as const;

test('a large event opens, shows its results, saves its PDF and its Review queue in good time', async () => {
  test.setTimeout(180_000);
  run = await launchApp();
  const { window } = run;
  const folder = join(run.eventsDir, 'Volume Test Trial');
  const built = buildVolumeEvent(folder, { photos: false });
  built.store.close();
  const took: Record<string, number> = {};
  const time = async (step: keyof typeof LIMIT, f: () => Promise<void>) => {
    const started = Date.now();
    await f();
    took[step] = Date.now() - started;
  };

  // Opened from the file dialog, as a desk opens an event file.
  await run.app.evaluate(
    ({ dialog }, picked) => {
      dialog.showOpenDialog = (() =>
        Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
    },
    join(folder, 'event.sqlite'),
  );
  await time('open', async () => {
    await window.getByRole('button', { name: 'Open event file…' }).click();
    await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible({
      timeout: LIMIT.open,
    });
  });
  const nav = window.getByRole('navigation', { name: 'Event' });

  await time('results', async () => {
    await nav.getByRole('button', { name: 'Results' }).click();
    await expect(window.getByRole('table', { name: 'Expert results' })).toBeVisible({
      timeout: LIMIT.results,
    });
  });
  await expect(window.getByRole('table', { name: 'Expert results' }).getByRole('row')).toHaveCount(
    VOLUME.riders / VOLUME.classes.length + 1,
  );

  const pdf = join(run.userData, 'volume.pdf');
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: false, filePath: picked })) as typeof dialog.showSaveDialog;
  }, pdf);
  await time('pdf', async () => {
    await window.getByRole('button', { name: 'Save PDF…' }).click();
    await window.getByRole('menuitem', { name: /Full results/ }).click();
    await expect(window.getByRole('status').filter({ hasText: 'Saved:' })).toContainText(pdf, {
      timeout: LIMIT.pdf,
    });
  });
  expect(readFileSync(pdf).subarray(0, 5).toString()).toBe('%PDF-');

  await time('review', async () => {
    await nav.getByRole('button', { name: /^Review queue/ }).click();
    await expect(window.getByRole('region', { name: /^Rider \d+/ }).first()).toBeVisible({
      timeout: LIMIT.review,
    });
  });

  const report = {
    cards: VOLUME_CARDS,
    ms: took,
    limits: LIMIT,
    pdfMb: mb(statSync(pdf).size),
  };
  console.log(`Large event in the app (#289): ${JSON.stringify(report)}`);
  test.info().annotations.push({ type: 'volume', description: JSON.stringify(report) });
  for (const [step, ms] of Object.entries(took)) {
    expect(ms, step).toBeLessThanOrEqual(LIMIT[step as keyof typeof LIMIT]);
  }
});
