import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, settled, type Launched } from './app';
import { filesIn, saveResultsTo } from './save-results';

// Invented riders only.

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

/** The usual classes at 10 sections × 4 laps, and four riders (one NC, one junior). */
async function eventWithRiders() {
  await window.getByRole('button', { name: 'New event' }).click();
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();

  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    [
      'Number,Given name,Family name,Class,Club,Competition status',
      '1,Avery,Stone,Trial 3,Example MCC,',
      '2,Blake,River,Trial 3,Example MCC,',
      '3,Casey,Hill,Trial 3,,NC',
      '4,Riley,Moss,Juniors,Example MCC,',
    ].join('\r\n'),
  );
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await stubDialog('showOpenDialog', csv);
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 4 riders' }).click();
  await expect(window.getByText('4 riders imported.')).toBeVisible();
}

/** Stand in for a Windows file dialog: the desk picks this path. */
async function stubDialog(which: 'showOpenDialog' | 'showSaveDialog', path: string) {
  await run.app.evaluate(
    ({ dialog }, [kind, picked]) => {
      if (kind === 'showOpenDialog') {
        dialog.showOpenDialog = (() =>
          Promise.resolve({
            canceled: false,
            filePaths: [picked],
          })) as typeof dialog.showOpenDialog;
      } else {
        dialog.showSaveDialog = (() =>
          Promise.resolve({ canceled: false, filePath: picked })) as typeof dialog.showSaveDialog;
      }
    },
    [which, path] as const,
  );
}

async function typeCards(cards: readonly [number, string][]) {
  await nav().getByRole('button', { name: 'Manual entry' }).click();
  const rider = window.getByLabel('Rider: number or name');
  const scores = window.getByLabel('Scores, section 1 onwards');
  for (const [number, typed] of cards) {
    await rider.fill(String(number));
    await rider.press('Enter');
    await scores.fill(typed);
    await scores.press('Enter');
    await expect(window.getByText(new RegExp(`Saved rider ${number} lap`))).toBeVisible();
  }
}

const ALL_LAPS = (n: number, lap: string) =>
  Array.from({ length: 4 }, () => [n, lap] as [number, string]);

test('results rank the class, stay provisional until every card is in, and hide NC scores', async () => {
  await eventWithRiders();
  await typeCards([
    ...ALL_LAPS(1, '0000000001'), // 4
    ...ALL_LAPS(2, '0000000000'), // 0
    ...ALL_LAPS(3, '0000000000'), // 0, but non-competitive
    [4, '0102000000'], // junior: one lap in of four
  ]);

  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByRole('heading', { name: 'Results', level: 2 })).toBeVisible();
  const provisional = window.getByRole('region', { name: 'Provisional' });
  await expect(provisional).toContainText('3 cards still missing. Positions may change.');
  await provisional.getByRole('button', { name: 'See what’s missing' }).click();
  await expect(provisional).toContainText('Rider 4 (Juniors): lap 2 not in yet');

  const table = window.getByRole('table', { name: 'Trial 3 results' });
  const rows = table.getByRole('row');
  await expect(rows.nth(1)).toContainText('1st2Blake River');
  await expect(rows.nth(2)).toContainText('2nd1Avery Stone');
  const nc = rows.nth(3);
  await expect(nc).toContainText('NC3Casey Hill');
  await expect(nc).toContainText('Non-competitive: scores not shown');
  // Counts only: 40 cleans, and no lap totals or total.
  await expect(nc.getByRole('cell')).toHaveText([
    'NC', '3', /Casey Hill/, '', '', '', '', '', '', '40', '0', '0', '0', '0', 'Sheet',
  ]); // prettier-ignore
  // No rider club on the results anyone reads (#371).
  await expect(table.getByRole('columnheader', { name: 'Club' })).toHaveCount(0);

  await window.getByRole('tab', { name: /Juniors/ }).click();
  await expect(window.getByRole('table', { name: 'Juniors results' })).toContainText(
    'Waiting for lap 2, 3, 4',
  );
});

test('Save results saves everything into one folder, with junior surnames as an initial (#551)', async () => {
  await eventWithRiders();
  await typeCards([
    [4, '0102000000'],
    [3, '0000000000'],
  ]);
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByRole('table', { name: 'Trial 3 results' })).toBeVisible();

  // One primary button, with its key; the old buttons have gone.
  await expect(window.getByRole('button', { name: /^Rider sheets…/ })).toHaveCount(0);
  await expect(window.getByRole('button', { name: 'Save CSV…' })).toHaveCount(0);
  await window.keyboard.press('ControlOrMeta+s');
  const dialog = window.getByRole('dialog', { name: 'Save results' });
  await expect(dialog).toContainText('Rider sheets folder: 2 PDFs, one per rider');
  await expect(dialog).toContainText('Results are provisional');
  await expect(dialog.getByRole('button', { name: /^Save all/ })).toBeFocused();
  await expectAccessible();

  const folder = join(run.userData, 'shared results');
  await saveResultsTo(run, folder);
  const files = filesIn(folder);
  expect(files.filter((f) => !f.includes('/'))).toHaveLength(3);
  expect(files.filter((f) => f.startsWith('Rider sheets/'))).toEqual([
    'Rider sheets/003 Casey Hill.pdf',
    'Rider sheets/004 Riley M.pdf',
  ]);
  // Pages to share and read on a phone (#96): self-contained, the NC rider's scores left out.
  const pages = files.filter((f) => f.startsWith('HTML/'));
  expect(pages).toHaveLength(2);
  const page = readFileSync(join(folder, pages[0] ?? ''), 'utf8');
  expect(page).toContain('name="viewport"');
  expect(page).not.toMatch(/<script|src="http/);
  expect(page).toContain('Riley M.');
  expect(page).not.toContain('Moss');
  // A picture per class with riders (#547).
  const pictures = files.filter((f) => f.startsWith('Pictures/'));
  expect(pictures).toHaveLength(2);
  expect(pictures.some((f) => f.endsWith(' Trial 3.png'))).toBe(true);
  expect(pictures.some((f) => f.endsWith(' Juniors.png'))).toBe(true);
  for (const f of pictures) {
    const png = readFileSync(join(folder, f));
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    // 1080 wide whatever the screen's scaling, and cut to what's drawn (IHDR width and height).
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.readUInt32BE(20)).toBeGreaterThan(200);
  }
  const csvFiles = files.filter((f) => f.startsWith('CSV/'));
  expect(csvFiles).toHaveLength(3);
  for (const f of files.filter((f) => f.endsWith('.pdf'))) {
    expect(readFileSync(join(folder, f)).subarray(0, 5).toString()).toBe('%PDF-');
  }

  const csv = join(folder, csvFiles.find((f) => /\d\.csv$/.test(f)) ?? '');
  const text = readFileSync(csv, 'utf8');
  // No rider numbers in published results (#163).
  expect(text).toContain('Juniors,1st,Riley M.,Example MCC,,3,,,,,3,');
  expect(text).not.toContain('Moss');
  // The NC rider: no lap scores, penalties or total; counts only.
  expect(text).toContain(
    ['Trial 3', 'NC', 'Casey Hill', ...Array<string>(8).fill(''), '10', '0', '0', '0', '0'].join(
      ',',
    ),
  );

  // Beside it, every section's score: one row per rider per lap.
  const sections = readFileSync(
    join(folder, csvFiles.find((f) => f.endsWith(' sections.csv')) ?? ''),
    'utf8',
  );
  expect(sections).toContain(
    'class,place,rider,club,day,lap,S1,S2,S3,S4,S5,S6,S7,S8,S9,S10,lap_total',
  );
  expect(sections).toContain('Juniors,1st,Riley M.,Example MCC,1,1,0,1,0,2,0,0,0,0,0,0,3');
  expect(sections).not.toContain('Casey Hill');

  // Choose what to save: only the CSVs, with full names. The choice is kept for next time.
  await window
    .getByRole('switch', { name: /Show junior riders' surnames as an initial/ })
    .click({ force: true });
  await window.getByRole('button', { name: /^Save results…/ }).click();
  await dialog.getByRole('button', { name: 'Choose what to save' }).click();
  for (const box of await dialog.getByRole('checkbox').all()) await box.uncheck();
  await expect(dialog).toContainText('Nothing ticked');
  await expect(dialog.getByRole('button', { name: /^Save chosen/ })).toBeDisabled();
  await dialog.getByRole('checkbox', { name: /CSV folder: 2 CSV files/ }).check();
  await expectAccessible();
  const csvOnly = join(run.userData, 'csv only');
  await saveResultsTo(run, csvOnly);
  expect(filesIn(csvOnly)).toHaveLength(2);
  expect(readFileSync(join(csvOnly, filesIn(csvOnly)[0] ?? ''), 'utf8')).toContain('Riley Moss');

  await window.getByRole('button', { name: /^Save results…/ }).click();
  await expect(dialog.getByRole('checkbox', { name: /CSV folder: 2 CSV files/ })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: 'Full results PDF' })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Tick all' }).click();
  await expect(dialog.getByRole('button', { name: /^Save all/ })).toBeVisible();

  // Open folder opens the folder just saved to.
  await window.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  const opened = await run.app.evaluate(async ({ shell }) => {
    const seen: string[] = [];
    shell.openPath = ((p: string) => {
      seen.push(p);
      return Promise.resolve('');
    }) as typeof shell.openPath;
    (globalThis as { seen?: string[] }).seen = seen;
    return true;
  });
  expect(opened).toBe(true);
  await window.getByRole('button', { name: 'Open folder' }).click();
  await expect
    .poll(() => run.app.evaluate(() => (globalThis as { seen?: string[] }).seen ?? []))
    .toEqual([csvOnly]);
});

test('Save all turns into a bar with Stop beside it, then into Open folder, in one spot', async () => {
  await eventWithRiders();
  await typeCards([[4, '0102000000']]);
  await nav().getByRole('button', { name: 'Results' }).click();
  // Each file waits its turn here, so the bar can be looked at and stopped part-way.
  await run.app.evaluate(({ BrowserWindow }) => {
    const g = globalThis as unknown as { printing: number; hold: boolean; opened: string[] };
    g.printing = 0;
    g.hold = true;
    const proto = Object.getPrototypeOf(BrowserWindow.getAllWindows()[0]?.webContents) as {
      printToPDF: (o: Electron.PrintToPDFOptions) => Promise<Buffer>;
    };
    const real = proto.printToPDF;
    proto.printToPDF = async function (o) {
      g.printing++;
      while (g.hold && g.printing > 1) await new Promise((r) => setTimeout(r, 20));
      return real.call(this, o);
    };
  });
  const hold = (on: boolean) =>
    run.app.evaluate((_, h) => {
      const g = globalThis as unknown as { printing: number; hold: boolean };
      g.printing = 0;
      g.hold = h;
    }, on);

  // The key does nothing until the results have loaded and the button shows.
  await expect(window.getByRole('button', { name: /^Save results…/ })).toBeEnabled();
  await window.keyboard.press('ControlOrMeta+s');
  const dialog = window.getByRole('dialog', { name: 'Save results' });
  await expect(dialog.getByText(/^Results are provisional/)).toBeVisible();
  await window.keyboard.press('Enter');
  const line = dialog.getByRole('status');
  const bar = dialog.getByRole('progressbar', { name: 'Saving results' });
  await expect(bar).toBeVisible();
  await expect(line).toContainText('Summary results: 1 of 1');
  await expect(dialog.getByRole('button', { name: /^Save all/ })).toHaveCount(0);
  await expectAccessible();
  // A second Enter, or Esc, neither stops the save nor closes the box.
  await window.keyboard.press('Enter');
  await window.keyboard.press('Escape');
  await expect(bar).toBeVisible();

  // Stop: the file being written is finished, and the box offers to save again.
  await dialog.getByRole('button', { name: 'Stop' }).click();
  await hold(false);
  await expect(line).toContainText('Stopped: 2 files saved', {
    timeout: 30_000,
  });
  await expect(dialog.getByRole('button', { name: /^Save all/ })).toBeFocused();
  await expect(bar).toBeHidden();

  // Saved: Enter opens the folder, and the box stays until it's closed.
  await window.keyboard.press('Enter');
  await expect(dialog.getByRole('button', { name: /^Open folder/ })).toBeFocused({
    timeout: 60_000,
  });
  await expect(line).toContainText(/Saved \d+ files to/);
  await expectAccessible();
  await run.app.evaluate(({ shell }) => {
    const g = globalThis as unknown as { opened: string[] };
    g.opened = [];
    shell.openPath = ((p: string) => {
      g.opened.push(p);
      return Promise.resolve('');
    }) as typeof shell.openPath;
  });
  await window.keyboard.press('Enter');
  await expect
    .poll(() => run.app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toHaveLength(1);

  // Changing what to save makes it a save again.
  await dialog.getByRole('button', { name: 'Choose what to save' }).click();
  await dialog.getByRole('checkbox', { name: 'Full results PDF' }).uncheck();
  await expect(dialog.getByRole('button', { name: /^Save chosen/ })).toBeVisible();
  await window.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(window.getByRole('status').filter({ hasText: /Saved \d+ files to/ })).toBeVisible();
});

test('nothing moves when the laptop is set to reduce motion', async () => {
  await window.emulateMedia({ reducedMotion: 'reduce' });
  await eventWithRiders();
  await nav().getByRole('button', { name: 'Results' }).click();
  await window.getByRole('tab').nth(1).click();
  const moving = () =>
    window.evaluate(
      () =>
        document
          .getAnimations()
          .filter((a) => Number(a.effect?.getComputedTiming().duration ?? 0) > 0).length,
    );
  expect(await moving()).toBe(0);
  await window
    .getByRole('switch', { name: /Show junior riders' surnames as an initial/ })
    .click({ force: true });
  expect(await moving()).toBe(0);
  await window.getByRole('button', { name: /^Save results…/ }).click();
  await expect(window.getByRole('dialog', { name: 'Save results' })).toBeVisible();
  expect(await moving()).toBe(0);
});

test("a rider's score sheet is saved from their row", async () => {
  await eventWithRiders();
  await typeCards([...ALL_LAPS(1, '0000000001'), [2, '0000000000'], [3, '0000000000']]);
  await nav().getByRole('button', { name: 'Results' }).click();
  await expect(window.getByRole('table', { name: 'Trial 3 results' })).toBeVisible();

  // One rider, from their row: who it is, and that their laps were typed in (no photos).
  await window.getByRole('button', { name: 'Sheet for rider 1' }).click();
  const dialog = window.getByRole('dialog', { name: 'Rider score sheets' });
  await expect(dialog.getByLabel('Rider number')).toHaveValue('1');
  await expect(dialog).toContainText('1 · Avery Stone');
  await expect(dialog).toContainText(/Trial 3 · (1st|2nd) of 2 · 4 points · 4 of 4 cards in/);
  await expect(dialog).toContainText('Lap 1, Lap 2, Lap 3, Lap 4 were entered by hand');
  await expect(dialog).toContainText('Results are provisional. The sheet will say so.');
  await expectAccessible();
  await dialog.getByLabel('Rider number').fill('2');
  await expect(dialog).toContainText('2 · Blake River');
  await dialog.getByLabel('Rider number').fill('1');
  const one = join(run.userData, 'rider 1.pdf');
  await stubDialog('showSaveDialog', one);
  await dialog.getByLabel('Rider number').press('Enter');
  await expect(dialog).toBeHidden();
  await expect(window.getByRole('status').filter({ hasText: 'Saved:' })).toContainText(one);
  expect(readFileSync(one).subarray(0, 5).toString()).toBe('%PDF-');

  // A non-competitive rider's sheet has counts only.
  await window.getByRole('button', { name: 'Sheet for rider 3' }).click();
  await expect(dialog).toContainText('Non-competitive: their scores are never shown');

  // A junior's surname follows the results' choice: an initial, or in full when unticked.
  await dialog.getByLabel('Rider number').fill('4');
  await expect(dialog).toContainText('4 · Riley M.');
  await window.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await window
    .getByRole('switch', { name: /Show junior riders' surnames as an initial/ })
    .click({ force: true });
  await window.getByRole('button', { name: 'Sheet for rider 1' }).click();
  await dialog.getByLabel('Rider number').fill('4');
  await expect(dialog).toContainText('4 · Riley Moss');
});

async function expectAccessible() {
  await settled(window);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);
}

test('the Results screen meets WCAG 2.2 AA (automated check)', async () => {
  await eventWithRiders();
  await typeCards([[1, '0000000001']]);
  await nav().getByRole('button', { name: 'Results' }).click();
  await window.getByRole('button', { name: 'See what’s missing' }).click();
  // The smallest window tScore allows, so the table has to scroll sideways (as on CI).
  await window.setViewportSize({ width: 1024, height: 700 });
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
    ),
  ).toEqual([]);
});
