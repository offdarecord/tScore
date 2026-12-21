import i18next from 'i18next';
import type { EventSetup } from '@tscore/core';
import {
  coreTranslator,
  dateLocale,
  eventDateRegion,
  pickLanguage,
  resourcesFor,
} from '../shared/i18n';
import { laptopRegion, uiLanguage } from './locale';

/**
 * The main process's wording (dialog titles, the results PDF, …) from the same message files.
 * Dialogs follow the screens' language; published output (results PDF and CSV, big screen, card
 * labels) follows the event's results language (#310). One i18next instance per language, made
 * when first used, after the app is ready (the screens' language needs it).
 */
const instances = new Map<string, typeof i18next>();

function messages(language: string): typeof i18next {
  const made = instances.get(language);
  if (made) return made;
  const instance = i18next.createInstance();
  void instance.init({
    lng: language,
    fallbackLng: 'en',
    resources: resourcesFor(language),
    interpolation: { escapeValue: false },
    initAsync: false,
  });
  instances.set(language, instance);
  return instance;
}

/** The screens' language now, e.g. "en" or "en-XA" (the Language choice can change it). */
export function screenLanguage(): string {
  return pickLanguage(uiLanguage());
}

/** A message in the screens' language, with values filled in. */
export function t(key: string, values?: Record<string, unknown>): string {
  return messages(screenLanguage()).t(key, values ?? {}) as string;
}

/** Core's wording in the screens' language. */
export const coreT = coreTranslator(
  (key, options) => messages(screenLanguage()).t(key, options) as string,
);

/** The page language for printed output that has no event (the series PDF), e.g. "en". */
export function pageLanguage(): string {
  return screenLanguage();
}

/** The locale for dates in printed output that has no event (the series PDF): this laptop's. */
export function pageDateLocale(): string {
  return dateLocale(pageLanguage(), laptopRegion());
}

/**
 * The language an event publishes in (#310): its results language if one is set and shipped,
 * else the screens' language.
 */
export function resultsLanguage(setup: Pick<EventSetup, 'event'> | null | undefined): string {
  const chosen = setup?.event.results_language;
  return chosen ? pickLanguage(chosen) : screenLanguage();
}

/** Wording for an event's published output: the results language's `t`, `coreT` and page `lang`. */
export function resultsWords(setup: Pick<EventSetup, 'event'> | null | undefined) {
  const lang = resultsLanguage(setup);
  const instance = messages(lang);
  return {
    lang,
    /**
     * The locale for dates and times in this output, e.g. "en-AU" or "de-AU": the results
     * language's words in the event's region (#65), so it prints the same on any laptop.
     */
    locale: dateLocale(lang, eventDateRegion(setup?.event)),
    t: (key: string, values?: Record<string, unknown>) => instance.t(key, values ?? {}) as string,
    coreT: coreTranslator((key, options) => instance.t(key, options) as string),
  };
}
