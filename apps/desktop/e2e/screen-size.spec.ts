import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';
import { LAPTOP } from './fit';

// The screens are drawn to fit the laptop: a 1920 × 1080 one that Windows sets to 150% has only
// 1280 × 720 to give, less than the 1366 × 768 the screens are laid out for.

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

const room = (window: Page) =>
  window.evaluate(() => ({ width: globalThis.innerWidth, height: globalThis.innerHeight }));

const drawn = () =>
  run.app.evaluate(({ BrowserWindow }) =>
    Number(BrowserWindow.getAllWindows()[0]?.webContents.getZoomFactor().toFixed(2)),
  );

test('on a 1080p laptop at 150% every screen has the room it is laid out for', async () => {
  run = await launchApp(undefined, { TSCORE_TEST_SCREEN: '1280x672' });
  const { window } = run;
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();
  await expect.poll(drawn).toBe(0.92);
  const has = await room(window);
  expect(has.width).toBeGreaterThanOrEqual(LAPTOP.width - 20); // the test window's own frame
  expect(has.height).toBeGreaterThanOrEqual(LAPTOP.height - 20);
});

test('the size is chosen under Display or with the keys, and is kept on this laptop', async () => {
  run = await launchApp();
  let { window } = run;
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();
  await expect.poll(drawn).toBe(1);

  await window.getByRole('button', { name: 'Display' }).click();
  const sizes = window.getByRole('radiogroup', { name: 'Size' });
  await expect(sizes.getByRole('radio', { name: 'Fit screen' })).toBeChecked();
  await sizes.getByText('Larger', { exact: true }).click();
  await expect.poll(drawn).toBe(1.2);

  await run.app.close();
  run = await launchApp(run);
  ({ window } = run);
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();
  await expect.poll(drawn).toBe(1.2);

  const mod = process.platform === 'darwin' ? 'meta' : 'control';
  const press = (keyCode: string) =>
    run.app.evaluate(
      ({ BrowserWindow }, k) => {
        const page = BrowserWindow.getAllWindows()[0]?.webContents;
        page?.sendInputEvent({ type: 'keyDown', keyCode: k.keyCode, modifiers: [k.mod] });
        page?.sendInputEvent({ type: 'keyUp', keyCode: k.keyCode, modifiers: [k.mod] });
      },
      { keyCode, mod } as const,
    );
  await press('0');
  await expect.poll(drawn).toBe(1);
  await press('-');
  await expect.poll(drawn).toBe(0.9);
});
