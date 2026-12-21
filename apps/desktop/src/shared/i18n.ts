/**
 * The app's wording, by language (#64, #310). English (`locales/en.json`) is the source; any
 * message a language doesn't have yet falls back to English, never to a blank. `en-XA` is a pseudo-language for testing
 * (and `en-XL` its long-word twin, see PSEUDO_LONG):
 * English with every letter accented and each message lengthened, so anything still written
 * straight into a screen, or cut off when a translation runs longer, stands out.
 *
 * To add a language, copy `locales/en.json`, translate the values (never the keys or the
 * `{{placeholders}}`), and add it to LANGUAGES and LANGUAGE_NAMES. A machine-drafted language keeps a glossary
 * (`locales/<lang>.glossary.md`) until a native trials speaker has reviewed it.
 */
import de from '../locales/de.json';
import en from '../locales/en.json';
import es from '../locales/es.json';
import fr from '../locales/fr.json';

export type Messages = typeof en;

/** A language's messages: the same keys as English, though some may be missing (#310). */
export type PartialMessages = { readonly [key: string]: string | PartialMessages };

export const LANGUAGES: Readonly<Record<string, PartialMessages>> = { en, es, fr, de };

/**
 * Each shipped language by its own name, as the Language choice lists it (#310). A name is
 * never translated: a scorer who can't read the screen's language can still find their own.
 */
export const LANGUAGE_NAMES: Readonly<Record<string, string>> = {
  en: 'English',
  es: 'Español',
  fr: 'Français',
  de: 'Deutsch',
};

export const PSEUDO = 'en-XA';

/**
 * A second pseudo-language, for layout (#310): like en-XA, but a short message (a button, tab,
 * heading or column) becomes one long word with nowhere to break, as German compounds do
 * ("Ergebnisberechnung"). A label that can only fit by wrapping between words shows up here.
 */
export const PSEUDO_LONG = 'en-XL';

/** Whether a language is one of the test pseudo-languages. */
export const isPseudo = (language: string): boolean =>
  language === PSEUDO || language === PSEUDO_LONG;

/**
 * The region dates follow when none is known (#65): an event made before 0.9.15 (every one of
 * them printed Australian dates), or a laptop whose region can't be read.
 */
export const DEFAULT_DATE_REGION = 'AU';

/** A locale's region as an ISO 3166 code ("en-AU" → "AU"), or null when it names none. */
export function regionOf(locale: string | null | undefined): string | null {
  if (!locale) return null;
  try {
    const region = new Intl.Locale(locale.replace(/_/g, '-')).region;
    return region && /^[A-Z]{2}$/.test(region) ? region : null;
  } catch {
    return null;
  }
}

/**
 * The one place a language and a region become the locale dates and times are written in
 * (#310, #65): the words (month and day names) are the language's, the order and the clock are
 * the region's. English on an Australian laptop is "en-AU" ("Sat 6 Feb 2027"), on an American
 * one "en-US" ("Sat, Feb 6, 2027"); German in Australia is "de-AU" (German words, German
 * order where the region has no German style of its own). The pseudo-languages write English.
 */
export function dateLocale(language: string, region: string = DEFAULT_DATE_REGION): string {
  const words = isPseudo(language) ? 'en' : (language.split('-')[0] ?? 'en');
  const tag = `${words}-${region}`;
  try {
    return Intl.DateTimeFormat.supportedLocalesOf([tag]).length > 0 ? tag : words;
  } catch {
    return words;
  }
}

/** The region an event's printed and published output follows (#65): its own, else Australia's. */
export function eventDateRegion(
  event: { readonly date_region?: string } | null | undefined,
): string {
  return event?.date_region ?? DEFAULT_DATE_REGION;
}

/** The language to show for a requested one (e.g. the laptop's "en-AU"): English if no match. */
export function pickLanguage(requested: string | null | undefined): string {
  if (!requested) return 'en';
  if (isPseudo(requested)) return requested;
  const base = requested.toLowerCase().split('-')[0] ?? 'en';
  return base in LANGUAGES ? base : 'en';
}

/** Every letter has an accented look-alike, so no plain English survives in pseudo text. */
const ACCENTS: Record<string, string> = {
  a: 'á', b: 'ƀ', c: 'ç', d: 'ď', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'í', j: 'ĵ', k: 'ķ',
  l: 'ĺ', m: 'ṁ', n: 'ñ', o: 'ö', p: 'ṗ', q: 'ʠ', r: 'ŕ', s: 'š', t: 'ţ', u: 'ü', v: 'ṽ',
  w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ď', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Í', J: 'Ĵ', K: 'Ķ',
  L: 'Ĺ', M: 'Ṁ', N: 'Ñ', O: 'Ö', P: 'Ṗ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Ü', V: 'Ṽ',
  W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
}; // prettier-ignore

/**
 * One message in the pseudo-language: letters accented, about 35% longer, in [brackets].
 * `{{placeholders}}` and `<tags>` are left exactly as they are.
 */
export function pseudo(text: string): string {
  const parts = text.split(/(\{\{[^}]+\}\}|<[^>]+>)/);
  const keep = (p: string) => p.startsWith('{{') || p.startsWith('<');
  const body = parts
    .map((p) => (keep(p) ? p : p.replace(/[A-Za-z]/g, (ch) => ACCENTS[ch] ?? ch)))
    .join('');
  // Lengthen by the wording only, not the placeholders and tags.
  const letters = parts.filter((p) => !keep(p)).join('').length;
  return `[${body}${'·'.repeat(Math.ceil(letters * 0.35))}]`;
}

/** Up to this many words, a message becomes one word in en-XL. */
const COMPOUND_WORDS = 4;

/**
 * One message in en-XL: as pseudo(), but a short message is run together into one word, and
 * lengthened by 40% with no break anywhere in it. `{{placeholders}}` and `<tags>` are kept.
 */
export function pseudoLong(text: string): string {
  const parts = text.split(/(\{\{[^}]+\}\}|<[^>]+>)/);
  const keep = (p: string) => p.startsWith('{{') || p.startsWith('<');
  const words = parts
    .filter((p) => !keep(p))
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length > COMPOUND_WORDS || text.includes('\n')) return pseudo(text);
  const body = parts
    .map((p) =>
      keep(p) ? p : p.replace(/\s+/g, '').replace(/[A-Za-z]/g, (ch) => ACCENTS[ch] ?? ch),
    )
    .join('');
  const letters = words.join('').length;
  return `[${body}${'·'.repeat(Math.ceil(letters * 0.4))}]`;
}

/** Every message in a set, made pseudo (or, with `long`, made en-XL). */
export function pseudoMessages<T>(messages: T, long = false): T {
  if (typeof messages === 'string') return (long ? pseudoLong(messages) : pseudo(messages)) as T;
  if (messages && typeof messages === 'object') {
    return Object.fromEntries(
      Object.entries(messages).map(([k, v]) => [k, pseudoMessages(v, long)]),
    ) as T;
  }
  return messages;
}

/** The messages for a language picked by pickLanguage. */
export function messagesFor(language: string): PartialMessages {
  if (language === PSEUDO) return pseudoMessages(en);
  if (language === PSEUDO_LONG) return pseudoMessages(en, true);
  return LANGUAGES[language] ?? en;
}

/**
 * i18next resources for a language, with English beside it, so a message the language doesn't
 * have yet shows in English (with `fallbackLng: 'en'`) rather than as its key.
 */
export function resourcesFor(language: string): Record<string, { translation: PartialMessages }> {
  return { en: { translation: en }, [language]: { translation: messagesFor(language) } };
}

/**
 * Core's wording (results phrases, …) through an i18next `t`: the key in the message files, and
 * the English core passed as the fallback.
 */
export function coreTranslator(
  t: (key: string, options: Record<string, unknown>) => string,
): (
  key: string,
  english: string,
  values?: Readonly<Record<string, string | number | boolean>>,
) => string {
  return (key, english, values) => t(key, { ...values, defaultValue: english });
}
