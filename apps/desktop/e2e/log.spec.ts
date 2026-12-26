import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type ElectronApplication } from '@playwright/test';
import { launchApp } from './app';

const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8')) as {
  version: string;
};

let app: ElectronApplication | undefined;

test.afterEach(async () => {
  await app?.close();
  app = undefined;
});

test('every start writes its own line to the log, and About lists where tScore keeps things', async () => {
  const launched = await launchApp();
  app = launched.app;
  const { window, userData, eventsDir } = launched;
  const mainLog = join(userData, 'logs', 'main.log');

  const text = readFileSync(mainLog, 'utf8');
  expect(text).toContain(`[start] tScore ${pkg.version} starting (pid `);
  expect(text).toContain(`logging to ${mainLog}`);
  // Which local time the log's times are in, and the laptop it runs on (#413).
  expect(text).toMatch(/times UTC[+-]\d\d:\d\d/);
  await expect.poll(() => readFileSync(mainLog, 'utf8')).toMatch(/\[info\] +laptop /);
  await expect.poll(() => readFileSync(mainLog, 'utf8')).toMatch(/\[info\] +memory /);
  // electron-log's own first message arrived too, so no file of its own.
  expect(text).toMatch(/\[info\] +tScore starting/);
  expect(readdirSync(join(userData, 'logs'))).toEqual(['main.log']);

  await window.getByRole('button', { name: 'About' }).click();
  const dialog = window.getByRole('dialog', { name: 'About tScore' });
  // Where tScore keeps things (#388): no cloud-backups line when Documents isn't synced.
  const places = dialog.getByRole('region', { name: 'Where tScore keeps things' });
  await expect(places.getByTestId(/^about-place-/)).toHaveCount(3);
  await expect(places.getByTestId('about-events-path')).toHaveText(eventsDir);
  await expect(places.getByTestId('about-settings-path')).toHaveText(userData);
  await expect(places.getByTestId('about-log-path')).toHaveText(mainLog);
  await expect(places.getByTestId('about-place-backups')).toHaveCount(0);

  // Open folder opens the real folder, making the events folder if no event has been made yet.
  await app.evaluate(({ shell }) => {
    const opened: string[] = [];
    (globalThis as { opened?: string[] }).opened = opened;
    shell.openPath = (path: string) => {
      opened.push(path);
      return Promise.resolve('');
    };
  });
  await places.getByRole('button', { name: 'Open folder: Events' }).click();
  await places.getByRole('button', { name: 'Open folder: Log' }).click();
  await expect
    .poll(() => app?.evaluate(() => (globalThis as { opened?: string[] }).opened))
    .toEqual([eventsDir, join(userData, 'logs')]);
  expect(existsSync(eventsDir)).toBe(true);

  // The libraries' licences open as the text file installed with tScore.
  await dialog.getByRole('button', { name: 'Open-source licences' }).click();
  await expect
    .poll(() => app?.evaluate(() => (globalThis as { opened?: string[] }).opened?.at(-1)))
    .toMatch(/open-source-licences\.txt$/);

  // The path wraps only after a folder separator, never mid-name (#177).
  const breaks = await dialog
    .getByTestId('about-log-path')
    .evaluate((el) =>
      [...el.querySelectorAll('wbr')].map((w) => w.previousSibling?.textContent ?? ''),
    );
  expect(breaks.length).toBeGreaterThan(2);
  expect(breaks.every((b) => b.endsWith('\\') || b.endsWith('/'))).toBe(true);
  // Let the box finish fading in: half-faded text fails the contrast check.
  await window.waitForFunction(() =>
    [...document.querySelectorAll('.mantine-Modal-content, .mantine-Modal-overlay')].every(
      (el) => getComputedStyle(el).opacity === '1' || getComputedStyle(el).opacity === '0.6',
    ),
  );

  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length} element(s))`),
  ).toEqual([]);
});

test("if electron-log's first message doesn't arrive, the session logs to its own file and says why", async () => {
  const launched = await launchApp(undefined, { TSCORE_TEST_LOSE_FIRST_LOG: '1' });
  app = launched.app;
  const { window, userData } = launched;
  const logs = join(userData, 'logs');

  const own = readdirSync(logs).find((f) => /^main-\d+\.log$/.test(f));
  expect(own).toBeDefined();
  const ownLog = join(logs, own ?? '');
  const ownText = readFileSync(ownLog, 'utf8');
  expect(ownText).toContain(`[start] tScore ${pkg.version} starting`);
  expect(ownText).toContain("electron-log's first message didn't reach the file");

  // The usual file still has the start line, and says where this session went.
  const usual = readFileSync(join(logs, 'main.log'), 'utf8');
  expect(usual).toContain(`[start] tScore ${pkg.version} starting`);
  expect(usual).toContain(`logs to ${ownLog}`);

  await window.getByRole('button', { name: 'About' }).click();
  await expect(window.getByTestId('about-log-path')).toHaveText(ownLog);
});
