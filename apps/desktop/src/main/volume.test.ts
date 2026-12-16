import { mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resultsCsv, resultsHtml, sectionsCsv, sectionsCsvPath } from '@tscore/core';
import { copyBackup, EventStore } from '@tscore/store';
import { afterAll, describe, expect, it, vi } from 'vitest';
import {
  buildVolumeEvent,
  folderBytes,
  mb,
  VOLUME,
  VOLUME_CARDS,
  volumeContext,
} from '../../e2e/volume-event';

// The large-event volume test (#289): 250 invented riders, 2 days, 4 laps, 2,000 cards with
// photos. Times what the app does with it, through the main process's own code (Electron stood
// in for), each with a generous limit so a slow CI runner never fails it but a real slowdown
// does. The results PDF itself (Electron's printToPDF) and opening the event in the app are
// timed in the end-to-end volume test (e2e/volume.spec.ts). With VOLUME_OUT set, the report is
// written there as volume.md and volume.json.

vi.mock('electron', () => ({
  app: { getVersion: () => '0.0.0-test', getLocale: () => 'en', isPackaged: false },
  BrowserWindow: vi.fn(),
  dialog: {},
  shell: {},
}));

const { liveScores, logoUris, resultsView } = await import('./results');
const { photoViewFor } = await import('./photo-view');
const { coreT } = await import('./i18n');

const OUT = process.env['VOLUME_OUT'];

/**
 * Limits, in milliseconds: what a scorer would call slow, and 20 times or more what a laptop
 * takes (#289's run: saving 3.9 s, opening 24 ms, recalculating 85 ms, card list 0.2 s, live 43 ms, review 15 ms,
 * CSV 91 ms, PDF page 114 ms, backup 39 ms, its copy with photos 2.2 s).
 */
const LIMIT = {
  saveCards: 120_000,
  open: 3_000,
  recalculate: 2_000,
  cardLog: 3_000,
  live: 2_000,
  review: 1_000,
  csv: 2_000,
  pdfPage: 3_000,
  backup: 5_000,
  backupCopy: 60_000,
} as const;

type Step = keyof typeof LIMIT;

describe('a large event (#289)', () => {
  const root = mkdtempSync(join(tmpdir(), 'tscore-volume-'));
  const folder = join(root, 'Volume Test Trial');
  const took: Partial<Record<Step, number>> = {};
  const sizes: Record<string, number> = {};
  const time = <T>(step: Step, f: () => T): T => {
    const started = performance.now();
    const out = f();
    took[step] = Math.round(performance.now() - started);
    return out;
  };

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('stays quick with 250 riders, 2 days and 4 laps: 2,000 cards with photos', () => {
    const built = buildVolumeEvent(folder, { photos: true, leaveOut: 1 });
    took.saveCards = Math.round(built.saveMs);
    built.store.close();

    // Opening the event, as the app does when it's picked.
    let store = time('open', () => EventStore.open(folder, volumeContext()));
    // One more card in, and the results worked out again, as the Results screen shows them.
    const last = built.left[0];
    if (!last) throw new Error('no card left to save');
    const view = time('recalculate', () => {
      store.recordCard(last);
      return resultsView(store);
    });
    expect(view.results.classes.flatMap((c) => c.entries)).toHaveLength(VOLUME.riders);
    // Every card in, as the scan desk lists them after each save (and the Review queue and
    // opening the event do): a minute before #289's fix.
    const log = time('cardLog', () => store.cardLog());
    expect(log).toHaveLength(VOLUME_CARDS);
    // The big screen's live scores.
    const live = time('live', () => liveScores(store));
    expect(live.results.classes).toHaveLength(VOLUME.classes.length);
    // The Review queue: the cards waiting, with where each card lies in its photo.
    const review = time('review', () =>
      store.reviewCards().map((c) => ({ ...c, view: photoViewFor(store.folder, c.imagePath) })),
    );
    expect(review.length).toBeGreaterThanOrEqual(45);
    expect(review.length).toBeLessThanOrEqual(55);
    // The results CSV and its sections CSV, as saved.
    const exports = join(folder, 'exports');
    mkdirSync(exports, { recursive: true });
    time('csv', () => {
      const { results } = resultsView(store);
      const csv = join(exports, 'results.csv');
      writeFileSync(csv, resultsCsv(results), 'utf8');
      writeFileSync(sectionsCsvPath(csv), sectionsCsv(results), 'utf8');
    });
    // The results PDF's page (Electron lays it out as a PDF: timed in the app's e2e test).
    const html = time('pdfPage', () => {
      const { results, gaps } = resultsView(store);
      return resultsHtml(results, {
        gaps,
        dates: 'Sat 6 Mar 2027 – Sun 7 Mar 2027',
        footer: 'Produced by tScore',
        logos: logoUris(store),
        t: coreT,
        lang: 'en',
      });
    });
    expect(html.length).toBeGreaterThan(100_000);
    // A backup, and its copy to a second place with the card photos. The backup is timed as the
    // best of three (#461): SQLite flushes the new file to disk (synchronous=FULL), and on a CI
    // runner that flush can wait seconds behind the ~400 MB of photos just written, which says
    // nothing about the backup. A real slowdown in making one slows all three.
    const backups = [0, 1, 2].map(() => {
      const started = performance.now();
      const path = store.backup('auto');
      return { path, ms: performance.now() - started };
    });
    took.backup = Math.round(Math.min(...backups.map((b) => b.ms)));
    const backupTries = backups.map((b) => Math.round(b.ms));
    const backup = backups[backups.length - 1]?.path ?? '';
    const second = join(root, 'USB stick');
    const copy = time('backupCopy', () =>
      copyBackup(second, folder, backup, { keep: 20, photos: true }),
    );
    store.close();
    store = EventStore.open(folder, volumeContext());
    store.close();

    sizes['eventFile'] = statSync(join(folder, 'event.sqlite')).size;
    sizes['photo'] = statSync(join(folder, `cards/1-1-1.jpg`)).size;
    sizes['eventFolder'] = folderBytes(folder);
    sizes['backup'] = statSync(backup).size;
    sizes['backupCopyWithPhotos'] = folderBytes(join(second));
    expect(statSync(copy).size).toBe(sizes['backup']);

    const steps: [Step, string][] = [
      ['saveCards', `Saving ${VOLUME_CARDS - 1} cards and their photos, one by one`],
      ['open', 'Opening the event (the store)'],
      ['recalculate', 'One more card saved and the results worked out again'],
      ['cardLog', "The event's cards listed (the scan desk after each save)"],
      ['live', 'Live scores for the big screen'],
      ['review', `Loading the Review queue (${review.length} cards)`],
      ['csv', 'Results CSV and sections CSV'],
      ['pdfPage', "The results PDF's page (before Electron lays it out)"],
      ['backup', `A backup (best of three: ${backupTries.join(', ')} ms)`],
      ['backupCopy', 'Its copy to a second place, with the photos'],
    ];
    const words = [
      '## Large event (#289)',
      '',
      `${VOLUME.riders} invented riders in ${VOLUME.classes.length} classes, ${VOLUME.days} days × ${VOLUME.laps} laps of ` +
        `${VOLUME.sections} sections: ${VOLUME_CARDS} cards, each with a ${Math.round((sizes['photo'] ?? 0) / 1000)} KB photo.`,
      '',
      '| Step | Time | Limit |',
      '| --- | ---: | ---: |',
      ...steps.map(([k, what]) => `| ${what} | ${took[k]} ms | ${LIMIT[k]} ms |`),
      '',
      `- Event folder: ${mb(sizes['eventFolder'] ?? 0)} MB (the event file ${mb(sizes['eventFile'] ?? 0)} MB, the rest photos)`,
      `- A backup: ${mb(sizes['backup'] ?? 0)} MB; with the photos copied too: ${mb(sizes['backupCopyWithPhotos'] ?? 0)} MB`,
    ].join('\n');
    console.log(words);
    if (OUT) {
      mkdirSync(OUT, { recursive: true });
      writeFileSync(join(OUT, 'volume.md'), words + '\n');
      writeFileSync(
        join(OUT, 'volume.json'),
        JSON.stringify(
          {
            volume: VOLUME,
            cards: VOLUME_CARDS,
            ms: took,
            backupTries,
            limits: LIMIT,
            bytes: sizes,
          },
          null,
          2,
        ) + '\n',
      );
    }
    for (const [k] of steps) expect(took[k], k).toBeLessThanOrEqual(LIMIT[k]);
  }, 600_000);
});
