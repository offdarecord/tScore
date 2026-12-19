import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

// Invented riders only (fixtures/trp/ holds made-up results files).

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
const FIXTURES = join(__dirname, '..', '..', '..', 'fixtures', 'trp');

async function pick(path: string) {
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, path);
}

test('a results file becomes a past event with final results, saved as a PDF and a results file', async () => {
  await pick(join(FIXTURES, 'club-trial-ties-dnf-dns.json'));
  await window.getByRole('button', { name: 'Import a results file…' }).click();

  // What tScore left out is shown before the event opens.
  const dialog = window.getByRole('dialog', { name: 'Example Valley Club Trial imported' });
  await expect(dialog).toContainText('with its results marked final');
  await expect(dialog).toContainText('Rider 15 stopped part-way through day 1 lap 2');
  await expect(dialog).not.toContainText('differ from the file');
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );
  const axe = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  await dialog.getByRole('button', { name: 'Open the event' }).click();

  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByRole('region', { name: 'Final results' })).toContainText('FINAL');

  await run.app.evaluate(({ dialog: d }) => {
    d.showSaveDialog = ((_w: unknown, o?: Electron.SaveDialogOptions) =>
      Promise.resolve({
        canceled: false,
        filePath: (o ?? (_w as Electron.SaveDialogOptions)).defaultPath,
      })) as typeof d.showSaveDialog;
  });
  await window.getByRole('button', { name: 'Save PDF…' }).click();
  await window.getByRole('menuitem', { name: /Full results/ }).click();
  const saved = window.getByRole('status').filter({ hasText: 'Saved:' });
  await expect(saved).toContainText('EVCT results FINAL');
  const path = (await saved.textContent())
    ?.replace(/^Saved: /, '')
    .replace(/Open$/, '')
    .trim();
  expect(path && existsSync(path)).toBe(true);

  // And as a results file again: the open format, final, with no scores for the NC rider.
  await window.getByRole('button', { name: 'Save results file…' }).click();
  await expect(saved).toContainText('.json');
  const filePath = (await saved.textContent())
    ?.replace(/^Saved: /, '')
    .replace(/Open$/, '')
    .trim();
  const file = JSON.parse(readFileSync(filePath ?? '', 'utf8')) as {
    protocol: string;
    document: { status: string; version: string };
    event: { name: string };
    entries: { number: number; standing: { scores_public?: boolean }; grids?: unknown }[];
  };
  expect(file.protocol).toBe('trials-result/0.1');
  expect(file.document).toMatchObject({ status: 'official', version: '1' });
  expect(file.event.name).toBe('Example Valley Club Trial');
  const nc = file.entries.find((e) => e.number === 17);
  expect(nc?.standing.scores_public).toBe(false);
  expect(nc?.grids).toBeUndefined();
});

test("a file that can't be imported says why, and makes no event", async () => {
  const file = join(run.userData, 'totals-only.json');
  writeFileSync(
    file,
    JSON.stringify({
      protocol: 'trials-result/0.1',
      document: { detail_level: 'totals' },
      event: { name: 'Example Totals Trial', start_date: '2026-01-10' },
      entries: [],
    }),
  );
  await pick(file);
  await window.getByRole('button', { name: 'Import a results file…' }).click();
  const alert = window.getByRole('alert');
  await expect(alert).toContainText("This results file can't be imported.");
  await expect(alert).toContainText("not every section's score");
  await expect(alert).toContainText('TS-IMP-011');
  await expect(window.getByText('No events yet.')).toBeVisible();
});
