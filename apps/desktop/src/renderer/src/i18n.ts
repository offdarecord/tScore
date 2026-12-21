import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import {
  coreTranslator,
  dateLocale,
  DEFAULT_DATE_REGION,
  messagesFor,
  pickLanguage,
  regionOf,
  resourcesFor,
} from '../../shared/i18n';

const inBrowser = typeof window !== 'undefined';

/**
 * The screens' language at start: the one the main process passed in the page's address
 * (`?lang=`), from the top bar's choice or the laptop's language setting, else the browser's. English when there's no translation, and
 * in unit tests (no window).
 */
export const language = pickLanguage(
  inBrowser
    ? (new URLSearchParams(window.location.search).get('lang') ?? navigator.language)
    : 'en',
);

void i18next.use(initReactI18next).init({
  lng: language,
  fallbackLng: 'en',
  resources: resourcesFor(language),
  interpolation: { escapeValue: false },
  returnNull: false,
  initAsync: false,
});

/** The page's `lang`: English stays Australian English, as tScore's English is. */
function htmlLang(lang: string): string {
  return lang === 'en' ? 'en-AU' : lang;
}
if (inBrowser) document.documentElement.lang = htmlLang(language);

/** Mac or Windows, for the few words that differ ("Match Windows" or "Match System"). */
export const isMac = inBrowser && /Mac/i.test(navigator.userAgent);

/** Core's wording (results phrases, …) in the screens' language. */
export const coreT = coreTranslator((key, options) =>
  String(i18next.t(key as never, options as never)),
);

export default i18next;

/**
 * The laptop's region (#65), which the main process passed in the page's address (`?region=`):
 * dates and times on screen follow it, and a new event starts with it.
 */
export const laptopRegion: string =
  (inBrowser &&
    regionOf(`en-${new URLSearchParams(window.location.search).get('region') ?? ''}`)) ||
  DEFAULT_DATE_REGION;

/** The locale for dates and times on screen: the Language choice's words in the laptop's region. */
export function dateLocaleNow(): string {
  return dateLocale(i18next.language || 'en', laptopRegion);
}

/**
 * Show the screens (or the big screen) in another language, in place (#310): nothing reloads,
 * so a half-filled form keeps what's typed. Every screen using `t` shows the new words at once.
 */
export async function switchLanguage(requested: string): Promise<void> {
  const lang = pickLanguage(requested);
  if (lang === i18next.language) return;
  if (!i18next.hasResourceBundle(lang, 'translation')) {
    i18next.addResourceBundle(lang, 'translation', messagesFor(lang));
  }
  await i18next.changeLanguage(lang);
  if (inBrowser) document.documentElement.lang = htmlLang(lang);
}
