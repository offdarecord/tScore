import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { chooseCardType, launchApp, type Launched } from './app';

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

async function pick(path: string) {
  await run.app.evaluate(({ dialog }, picked) => {
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: false, filePaths: [picked] })) as typeof dialog.showOpenDialog;
  }, path);
}

test('backups are made, copied to a second place, and restored as a new event', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  const folder = join(run.eventsDir, '2027-02-06 ECT');

  // Its folder shows on hover, not printed. No cloud folder and no USB stick: amber, and no
  // cloud service named (#307).
  const card = window.getByRole('region', { name: 'Copies of this event' });
  await card.getByText('On this laptop', { exact: true }).hover();
  await expect(window.getByRole('tooltip')).toHaveText(folder);
  await expect(card.getByTestId('backup-verdict')).toContainText('Needs a look');
  await expect(card).toContainText('No copy off this laptop. If it dies, the event goes with it.');
  await expect(card).not.toContainText(/OneDrive|Dropbox|Google Drive|iCloud/);

  // Back up now, then add a USB stick: a backup is copied there too.
  await card.getByRole('button', { name: 'Back up now' }).click();
  await expect(card.getByRole('status')).toHaveText('Backup made.');
  const manual = readdirSync(join(folder, 'backups')).filter((f) => f.endsWith('-manual.sqlite'));
  expect(manual).toHaveLength(1);

  const usb = mkdtempSync(join(tmpdir(), 'tscore-usb-'));
  await pick(usb);
  await card.getByRole('button', { name: 'Add USB or drive…' }).click();
  await expect(card.getByRole('status')).toHaveText(
    'USB stick or drive set, and a backup made there.',
  );
  await expect(card.getByTestId('backup-verdict')).toContainText('Copied off this laptop');
  await expect(card).toContainText(/USB stick or drive \(.+\) · last \d\d:\d\d/);
  expect(readdirSync(join(usb, 'tScore backups', '2027-02-06 ECT')).length).toBeGreaterThan(0);

  // Every row's buttons end in one column, whatever icons follow them, and so do the cards'
  // header buttons (0.9.5 testing: the two Open folder buttons sat at different places).
  const rightEdge = async (name: string | RegExp, nth = 0) => {
    const box = await window.getByRole('button', { name }).nth(nth).boundingBox();
    return Math.round((box?.x ?? 0) + (box?.width ?? 0));
  };
  const column = await rightEdge('Back up now');
  expect(await rightEdge(/^Open folder:/, 0)).toBe(column);
  expect(await rightEdge(/^Open folder:/, 1)).toBe(column);
  expect(await rightEdge('Save as one file…')).toBe(column);

  // The stick taken out: amber, and scoring carries on.
  rmSync(usb, { recursive: true, force: true });
  await card.getByRole('button', { name: 'Back up now' }).click();
  await expect(card).toContainText("isn't plugged in. Scoring still works.");
  await expect(card.getByTestId('backup-verdict')).toContainText('Needs a look');

  // A change, then closing the event, makes an automatic backup.
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n1,Avery,Stone,Trial 3,,\r\n',
  );
  await pick(csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();
  await expect(window.getByText('1 rider imported.')).toBeVisible();
  await nav().getByRole('button', { name: 'All events' }).click();
  await expect(window.getByRole('heading', { name: 'Recent events' })).toBeVisible();
  await expect
    .poll(
      () => readdirSync(join(folder, 'backups')).filter((f) => f.endsWith('-auto.sqlite')).length,
    )
    .toBe(1);

  // Restore the first backup (before the rider): it opens as a new event folder.
  await pick(join(folder, 'backups', manual[0] ?? ''));
  await window.getByRole('button', { name: 'Restore from backup…' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  const restored = window.getByRole('region', { name: 'Copies of this event' });
  await restored.getByText('On this laptop', { exact: true }).hover();
  await expect(window.getByRole('tooltip')).toContainText('2027-02-06 ECT restored');
  await expect(nav().getByRole('button', { name: /Riders/ })).toHaveText('Riders');
  // The original is still there, with its rider.
  expect(existsSync(join(folder, 'event.sqlite'))).toBe(true);
  expect(readdirSync(run.eventsDir).filter((f) => f.includes('restored'))).toHaveLength(1);
});

test("restoring a file that isn't a backup says so, and changes nothing", async () => {
  const junk = join(run.userData, 'not-a-backup.sqlite');
  writeFileSync(junk, 'this is not a database');
  await pick(junk);
  await window.getByRole('button', { name: 'Restore from backup…' }).click();
  const alert = window.getByRole('alert').filter({ hasText: "The event didn't open" });
  await expect(alert).toContainText('TS-DB-003');
  expect(existsSync(run.eventsDir) ? readdirSync(run.eventsDir) : []).toEqual([]);
});

test('an event saved for another laptop opens there with its riders, as a new folder', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const csv = join(run.userData, 'riders.csv');
  writeFileSync(
    csv,
    'Number,Given name,Family name,Class,Club,Competition status\r\n1,Avery,Stone,Trial 3,,\r\n',
  );
  await pick(csv);
  await nav()
    .getByRole('button', { name: /Riders/ })
    .click();
  await window.getByRole('button', { name: 'Import from entry list…' }).click();
  await window.getByRole('button', { name: 'Import 1 rider' }).click();
  await expect(window.getByText('1 rider imported.')).toBeVisible();

  const file = join(mkdtempSync(join(tmpdir(), 'tscore-usb-')), 'Example.tscore');
  await run.app.evaluate(({ dialog }, saveTo) => {
    dialog.showSaveDialog = ((...args: unknown[]) => {
      const options = args.at(-1) as { defaultPath?: string };
      (globalThis as { suggested?: string }).suggested = options.defaultPath ?? '';
      return Promise.resolve({ canceled: false, filePath: saveTo });
    }) as typeof dialog.showSaveDialog;
  }, file);
  await nav().getByRole('button', { name: 'Event setup' }).click();
  const card = window.getByRole('region', { name: 'Share or move this event' });
  await card.getByRole('button', { name: 'Save as one file…' }).click();
  // The choice and the privacy line are in the dialog, not the card (#307).
  const ask = window.getByRole('dialog', { name: 'Save the event as one file' });
  await expect(ask).toContainText('Moving to another laptop:');
  await expect(ask).toContainText("The file holds riders' names and card photos");
  await ask.getByRole('button', { name: 'Choose where to save…' }).click();
  await expect(card.getByRole('status')).toContainText('Saved and checked: Example.tscore');
  await expect(card).toContainText(/Last saved as a file: \d\d:\d\d/);
  expect(existsSync(file)).toBe(true);
  // The suggested name has the date, code and event name, to be recognisable in an email.
  const suggested = await run.app.evaluate(
    () => (globalThis as { suggested?: string }).suggested ?? '',
  );
  expect(basename(suggested)).toBe('2027-02-06 ECT Example Club Trial.tscore');
  // The event folder says how to share it, rather than copying its working files.
  expect(readFileSync(join(run.eventsDir, '2027-02-06 ECT', 'README.txt'), 'utf8')).toContain(
    'Share or move this event',
  );

  // Something far bigger than a card photo in the event's folder: it says which file, and the
  // copy already saved is left alone.
  const good = readFileSync(file);
  const holiday = join(run.eventsDir, '2027-02-06 ECT', 'cards', 'holiday.mp4');
  writeFileSync(holiday, new Uint8Array(26 * 1024 * 1024));
  await card.getByRole('button', { name: 'Save as one file…' }).click();
  await ask.getByRole('button', { name: 'Choose where to save…' }).click();
  const refused = window.getByRole('alert').filter({ hasText: 'TS-DB-012' });
  await expect(refused).toContainText('cards/holiday.mp4 in its folder is 26 MB');
  expect(readFileSync(file).equals(good)).toBe(true);

  // "The other laptop": a fresh copy of tScore with its own folders.
  await run.app.close();
  run = await launchApp();
  ({ window } = run);
  // A file that says its event unpacks to 3 GB is refused, and leaves nothing behind.
  const huge = Buffer.from(good);
  huge.writeUInt32LE(3 * 1024 ** 3, huge.lastIndexOf('event.sqlite') - 46 + 24);
  const hugeFile = join(run.userData, 'Huge.tscore');
  writeFileSync(hugeFile, huge);
  await pick(hugeFile);
  await window.getByRole('button', { name: 'Open event file…' }).click();
  await expect(window.getByRole('alert').filter({ hasText: 'TS-DB-011' })).toBeVisible();
  expect(existsSync(run.eventsDir) ? readdirSync(run.eventsDir) : []).toEqual([]);

  await pick(file);
  await window.getByRole('button', { name: 'Open event file…' }).click();
  await expect(nav().getByRole('button', { name: /Riders/ })).toHaveText('Riders1 done');
  expect(readdirSync(run.eventsDir)).toEqual(['2027-02-06 ECT']);
});

test('Open folder opens the event folder and its backups, and says when a folder has gone', async () => {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-06');
  await window.getByRole('button', { name: 'Create event' }).click();
  const folder = join(run.eventsDir, '2027-02-06 ECT');
  await run.app.evaluate(({ shell }) => {
    const g = globalThis as { opened?: string[] };
    g.opened = [];
    shell.showItemInFolder = ((path: string) => {
      g.opened?.push(path);
    }) as typeof shell.showItemInFolder;
    shell.openPath = ((path: string) => {
      g.opened?.push(path);
      return Promise.resolve('');
    }) as typeof shell.openPath;
  });
  const opened = () => run.app.evaluate(() => (globalThis as { opened?: string[] }).opened ?? []);

  const card = window.getByRole('region', { name: 'Copies of this event' });
  await card.getByRole('button', { name: 'Open folder: the event' }).click();
  await expect.poll(opened).toEqual([join(folder, 'event.sqlite')]);

  await card.getByRole('button', { name: 'Back up now' }).click();
  await card.getByRole('button', { name: 'More: On this laptop' }).click();
  await window.getByRole('menuitem', { name: 'Open the backups folder' }).click();
  await expect.poll(opened).toEqual([join(folder, 'event.sqlite'), join(folder, 'backups')]);

  // The backups folder deleted outside tScore: a message, not silence.
  rmSync(join(folder, 'backups'), { recursive: true, force: true });
  await card.getByRole('button', { name: 'More: On this laptop' }).click();
  await window.getByRole('menuitem', { name: 'Open the backups folder' }).click();
  await expect(card.getByRole('alert')).toContainText("isn't there any more");
  expect(await opened()).toHaveLength(2);
});
