import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import log from 'electron-log/main';
import { DEFAULT_DATE_REGION, isPseudo, LANGUAGES, regionOf } from '../shared/i18n';

/**
 * The screens' language (#310): the one chosen in the top bar, kept per laptop in
 * language.json (not in the event), else the laptop's (Electron reads Windows' setting). Tests
 * can ask for another, e.g. the `en-XA` pseudo-language, in a development build only.
 */
const file = () => join(app.getPath('userData'), 'language.json');

/** The language chosen on this laptop, or null to match the laptop's own. */
export function chosenLanguage(): string | null {
  try {
    const data = JSON.parse(readFileSync(file(), 'utf8')) as Record<string, unknown>;
    const chosen = data['language'];
    return typeof chosen === 'string' && isChoosable(chosen) ? chosen : null;
  } catch {
    // Never chosen, or damaged: match the laptop's language.
    return null;
  }
}

/** A language the top bar may save: a shipped one, or the pseudo-language in a development build. */
export function isChoosable(language: string): boolean {
  return language in LANGUAGES || (isPseudo(language) && !app.isPackaged);
}

/** Keep the choice on this laptop; null goes back to matching the laptop's language. */
export function chooseLanguage(language: string | null): void {
  try {
    writeFileSync(file(), JSON.stringify(language ? { language } : {}));
  } catch (err) {
    log.warn('language: could not save language.json', err);
  }
}

export function uiLanguage(): string {
  const test = process.env['TSCORE_TEST_LOCALE'];
  if (test && !app.isPackaged) return chosenLanguage() ?? test;
  return chosenLanguage() ?? app.getLocale();
}

/**
 * The laptop's region (#65), for the style of dates and times on its screens and the region a
 * new event starts with: Windows' or macOS's regional format, e.g. "AU". Tests can ask for
 * another in a development build (TSCORE_TEST_REGION).
 */
export function laptopRegion(): string {
  const test = process.env['TSCORE_TEST_REGION'];
  if (test && !app.isPackaged && regionOf(`en-${test}`)) return test;
  return regionOf(app.getSystemLocale()) ?? regionOf(app.getLocale()) ?? DEFAULT_DATE_REGION;
}
