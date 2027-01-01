import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { launchApp, type Launched } from './app';

// The window always shows tScore, and asks the laptop only for what the screens use (ADR 0010).

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

test('the window stays on tScore, and still works after a reload', async () => {
  run = await launchApp();
  const { window, userData } = run;
  const heading = window.getByRole('button', { name: 'New event' });
  await expect(heading).toBeVisible();
  const page = join(userData, 'page.html');
  writeFileSync(page, '<title>Another page</title>');
  const before = window.url();
  await window.evaluate((url) => {
    globalThis.location.href = url;
  }, pathToFileURL(page).href);
  await expect
    .poll(() => readFileSync(join(userData, 'logs', 'main.log'), 'utf8'))
    .toContain('window kept on its page');
  expect(window.url()).toBe(before);
  await window.reload();
  await expect(heading).toBeVisible();
});

test('the screens can copy and use the camera, and nothing more', async () => {
  run = await launchApp();
  const { window } = run;
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();
  const state = (name: string) =>
    window.evaluate(
      async (n) => (await navigator.permissions.query({ name: n as PermissionName })).state,
      name,
    );
  expect(await state('camera')).toBe('granted');
  expect(await state('microphone')).toBe('denied');
  expect(await state('geolocation')).toBe('denied');
  expect(await state('notifications')).toBe('denied');
  await window.evaluate(() => navigator.clipboard.writeText('copied'));
  expect(await run.app.evaluate(({ clipboard }) => clipboard.readText())).toBe('copied');
});
