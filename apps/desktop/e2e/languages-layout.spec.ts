import { expect, test, type Page } from '@playwright/test';
import { LANGUAGES, messagesFor } from '../src/shared/i18n';
import { launchApp, type Launched } from './app';

// Each shipped language fits a 1366 × 768 laptop (#310): the top bar, the menu and the
// first screens show without a sideways scroll or a cut-off label. Screenshots go to the
// test output for a person to look over.

let run: Launched;

test.afterEach(async () => {
  await run?.app.close();
});

/** A maximised window on a 1366 × 768 screen at 100%, under the taskbar and title bar. */
const LAPTOP = { width: 1366, height: 689 };

type Words = { [key: string]: string | Words };
const word = (lang: string, path: string): string => {
  const found = path
    .split('.')
    .reduce<string | Words | undefined>(
      (at, k) => (typeof at === 'object' ? at[k] : undefined),
      messagesFor(lang) as Words,
    );
  if (typeof found !== 'string') throw new Error(`${lang} has no ${path}`);
  return found;
};

/** Visible controls and headings whose text runs past their own box, and any sideways scroll. */
async function overflows(window: Page): Promise<string[]> {
  return window.evaluate(() => {
    const out: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth + 1)
      out.push(`page scrolls sideways (${root.scrollWidth}px)`);
    for (const el of document.querySelectorAll<HTMLElement>(
      'header *, nav button, button, label, h1, h2, h3',
    )) {
      if (!el.checkVisibility() || el.children.length > 0) continue;
      const s = getComputedStyle(el);
      if (s.overflowX === 'visible' && s.textOverflow !== 'ellipsis') continue;
      if (el.scrollWidth > el.clientWidth + 1) out.push(el.textContent?.trim() ?? el.tagName);
    }
    return out;
  });
}

for (const lang of Object.keys(LANGUAGES).filter((l) => l !== 'en')) {
  // eslint-disable-next-line no-empty-pattern -- Playwright needs the fixtures destructured
  test(`${lang}: Home and Event setup fit a 1366 × 768 laptop`, async ({}, info) => {
    run = await launchApp(undefined, { TSCORE_TEST_LOCALE: lang });
    const { window } = run;
    await window.setViewportSize(LAPTOP);
    const newEvent = window.getByRole('button', { name: word(lang, 'home.newEvent') });
    await expect(newEvent).toBeVisible();
    await expect(window.locator('html')).toHaveAttribute('lang', lang);
    await expect(
      window.getByRole('combobox', { name: word(lang, 'language.label') }),
    ).toBeVisible();
    expect(await overflows(window)).toEqual([]);
    await window.screenshot({ path: info.outputPath(`${lang}-home.png`) });

    await newEvent.click();
    await expect(window.getByRole('textbox', { name: word(lang, 'setup.name') })).toBeVisible();
    expect(await overflows(window)).toEqual([]);
    await window.screenshot({ path: info.outputPath(`${lang}-setup.png`), fullPage: true });
  });
}
