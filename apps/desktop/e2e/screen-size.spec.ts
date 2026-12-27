import { expect, test, type Page } from '@playwright/test';
import { launchApp, type Launched } from './app';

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

test('on a 1080p laptop at 150% the screens are drawn smaller to fit', async () => {
  run = await launchApp(undefined, { TSCORE_TEST_SCREEN: '1280x672' });
  const { window } = run;
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();
  await expect.poll(drawn).toBe(0.92);
  // The page has that much more room than the window's own size. (Not a fixed size: a test runner's
  // screen may be smaller than the laptop's. screen-size.test.ts has the room each laptop gets.)
  const size = await run.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0]?.getContentSize(),
  );
  const has = await room(window);
  expect(Math.abs(has.width - (size?.[0] ?? 0) / 0.92)).toBeLessThan(3);
  expect(Math.abs(has.height - (size?.[1] ?? 0) / 0.92)).toBeLessThan(3);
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
