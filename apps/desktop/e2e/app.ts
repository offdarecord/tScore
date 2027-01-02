import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  _electron as electron,
  expect,
  type ElectronApplication,
  type Locator,
  type Page,
} from '@playwright/test';

export interface Launched {
  app: ElectronApplication;
  window: Page;
  /** Where this run saves new events (instead of Documents\tScore). */
  eventsDir: string;
  userData: string;
}

/**
 * Launch the built app (out/) with fresh, throwaway data and events folders, so tests never
 * touch or collide with a real copy of tScore open on the same machine. Pass `from` to start
 * again with a previous run's folders (a restart).
 */
export async function launchApp(
  from?: Pick<Launched, 'eventsDir' | 'userData'>,
  /** Extra environment, e.g. TSCORE_TEST_LOCALE for the pseudo-language. */
  env: Record<string, string> = {},
): Promise<Launched> {
  const root = join(__dirname, '..');
  const userData = from?.userData ?? mkdtempSync(join(tmpdir(), 'tscore-e2e-'));
  const eventsDir =
    from?.eventsDir ?? join(mkdtempSync(join(tmpdir(), 'tscore-e2e-events-')), 'tScore');
  // Launch the app folder (not out/main/index.js) so Electron reads package.json, giving the
  // real app name and version as an installed copy would.
  const app = await electron.launch({
    args: [root],
    cwd: root,
    env: {
      ...process.env,
      ELECTRON_RENDERER_URL: '',
      TSCORE_TEST_USER_DATA: userData,
      TSCORE_TEST_EVENTS_DIR: eventsDir,
      // The scan desk's practice cards stand in for a camera (#232); never in a normal build.
      TSCORE_TEST_PRACTICE_CARDS: '1',
      // Dates in Australian style whatever the machine's region (#65); a test may ask for another.
      TSCORE_TEST_REGION: 'AU',
      // On a laptop, the windows open off-screen without taking focus, so a test run doesn't
      // get in the way. CI shows them as usual; TSCORE_TEST_SHOW=1 shows them locally.
      ...(!process.env['CI'] && !process.env['TSCORE_TEST_SHOW'] && { TSCORE_TEST_HIDDEN: '1' }),
      ...env,
    },
  });
  const window = await app.firstWindow();
  await window.waitForLoadState('domcontentloaded');
  return { app, window, eventsDir, userData };
}

/** Unfold the settings a club rarely changes, on New event and Event setup. */
export async function openMoreSettings(window: Page): Promise<void> {
  await window.getByRole('button', { name: 'Change more settings' }).click();
}

/** The box on New event and Event setup for the event's card type: the first, or the nth. */
export const cardTypeBox = (window: Page, n = 1): Locator =>
  window.getByRole('combobox', { name: n === 1 ? /^Card type( 1)?( \*)?$/ : `Card type ${n}` });

/** Choose the event's card type: a club tScore doesn't know, or none, starts with none (#347). */
export async function chooseCardType(
  window: Page,
  name = 'VIC 16 sections',
  box: Locator = window.locator('[data-field="event.card_profiles"]'),
): Promise<void> {
  await box.click();
  await window.getByRole('option').filter({ hasText: name }).first().click();
  await expect(box).toHaveValue(name);
}

/** Confirm the clear reading the scan desk shows (#314): by default a person confirms every card. */
export async function confirmReading(window: Page, timeout = 15_000): Promise<void> {
  await window.getByRole('button', { name: 'Save this reading' }).click({ timeout });
}

/** Choose Light, Dark or Match… under Display in the top bar, and close it again. */
export async function chooseColours(window: Page, name: string): Promise<void> {
  const display = window.getByRole('button', { name: 'Display' });
  await display.click();
  const choices = window.getByRole('radiogroup', { name: 'Colour scheme' });
  await choices.getByText(name, { exact: true }).click();
  await display.click();
  await expect(choices).toBeHidden();
}

/** Choose the screens' language under Display, whose words are given as the screens show them. */
export async function chooseLanguage(
  window: Page,
  words: { display: string; label: string },
  value: string,
): Promise<void> {
  await window.getByRole('button', { name: words.display }).click();
  await window.getByRole('combobox', { name: words.label }).selectOption(value);
  await window.getByRole('dialog').press('Escape');
  await expect(window.getByRole('dialog')).toBeHidden();
}

/**
 * Wait until the page has laid itself out at its new size and every slide or fade has ended
 * (a panel sliding in would otherwise be measured half off the window, and half-faded words fail
 * the contrast check).
 */
export async function settled(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(done));
    await frame();
    await frame();
    for (let i = 0; i < 20; i++) {
      const running = document.getAnimations();
      if (running.length === 0) break;
      await Promise.race([
        Promise.all(running.map((a) => a.finished.catch(() => undefined))),
        new Promise((done) => setTimeout(done, 100)),
      ]);
    }
    await frame();
  });
}
