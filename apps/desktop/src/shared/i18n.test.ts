import i18next from 'i18next';
import { describe, expect, it } from 'vitest';
import en from '../locales/en.json';
import {
  dateLocale,
  DEFAULT_DATE_REGION,
  eventDateRegion,
  LANGUAGE_NAMES,
  LANGUAGES,
  messagesFor,
  pickLanguage,
  pseudo,
  PSEUDO,
  PSEUDO_LONG,
  pseudoLong,
  regionOf,
  resourcesFor,
} from './i18n';

describe('choosing the language', () => {
  it('uses English for any language without a translation yet', () => {
    expect(pickLanguage('en-AU')).toBe('en');
    expect(pickLanguage('fr-FR')).toBe('fr');
    expect(pickLanguage('de-CH')).toBe('de');
    expect(pickLanguage('es-419')).toBe('es');
    expect(pickLanguage('it-IT')).toBe('en');
    expect(pickLanguage(undefined)).toBe('en');
    expect(pickLanguage(PSEUDO)).toBe(PSEUDO);
    expect(pickLanguage(PSEUDO_LONG)).toBe(PSEUDO_LONG);
  });
});

describe('the long-word pseudo-language (en-XL)', () => {
  it('runs a short message together into one long word, keeping placeholders', () => {
    const p = pseudoLong('Import {{count}} riders');
    expect(p).toContain('{{count}}');
    expect(p).not.toMatch(/\s/);
    expect(p.length).toBeGreaterThan(pseudo('Import {{count}} riders').length - 5);
    expect(pseudoLong('Copies of this event')).not.toMatch(/\s/);
  });

  it('keeps the spaces in a sentence, as German does', () => {
    expect(pseudoLong('Saved as each change is made: nothing to set.')).toMatch(/\s/);
  });

  it('covers every message', () => {
    const flat = (o: unknown): string[] =>
      typeof o === 'string' ? [o] : Object.values(o as object).flatMap(flat);
    expect(flat(messagesFor(PSEUDO_LONG)).length).toBe(flat(en).length);
  });
});

describe('the pseudo-language', () => {
  it('accents and lengthens a message, keeping placeholders and tags', () => {
    const p = pseudo('Open {{name}} and <strong>save</strong>');
    expect(p).toMatch(/^\[.*\]$/);
    expect(p).toContain('{{name}}');
    expect(p).toContain('<strong>');
    expect(p).toContain('</strong>');
    expect(p).not.toMatch(/Open|save/);
    expect(p.length).toBeGreaterThan('Open {{name}} and <strong>save</strong>'.length);
  });

  it('covers every message', () => {
    const flat = (o: unknown): string[] =>
      typeof o === 'string' ? [o] : Object.values(o as object).flatMap(flat);
    const all = flat(messagesFor(PSEUDO));
    expect(all.length).toBe(flat(en).length);
    for (const m of all) expect(m.startsWith('[')).toBe(true);
  });
});

describe('the English messages', () => {
  it('has no empty message', () => {
    const flat = (o: unknown): string[] =>
      typeof o === 'string' ? [o] : Object.values(o as object).flatMap(flat);
    for (const m of flat(en)) expect(m.trim()).not.toBe('');
  });
});

describe('a message a language does not have yet', () => {
  it('shows in English, never as its key or a blank (#310)', () => {
    const instance = i18next.createInstance();
    void instance.init({
      lng: 'xx',
      fallbackLng: 'en',
      resources: { ...resourcesFor('en'), xx: { translation: { home: { newEvent: 'Nuevo' } } } },
      interpolation: { escapeValue: false },
      initAsync: false,
    });
    expect(instance.t('home.newEvent')).toBe('Nuevo');
    expect(instance.t('home.openFile')).toBe(en.home.openFile);
  });

  it('every shipped language is listed by its own name', () => {
    expect(Object.keys(LANGUAGE_NAMES).sort()).toEqual(Object.keys(LANGUAGES).sort());
  });
});

describe('each shipped language', () => {
  const flatKeys = (o: unknown, at = ''): string[] =>
    typeof o === 'string'
      ? [at]
      : Object.entries(o as object).flatMap(([k, v]) => flatKeys(v, at ? `${at}.${k}` : k));
  const PLURAL = /_(zero|one|two|few|many|other)$/;
  const bases = (keys: string[], ordinal: boolean) =>
    new Set(
      keys
        .filter((k) => PLURAL.test(k) && k.includes('_ordinal_') === ordinal)
        .map((k) => k.replace(PLURAL, '')),
    );

  for (const lang of Object.keys(LANGUAGES).filter((l) => l !== 'en')) {
    it(`${lang} has every plural form its language uses (#310)`, () => {
      const keys = new Set(flatKeys(LANGUAGES[lang]));
      const enKeys = flatKeys(en);
      for (const ordinal of [false, true]) {
        const forms = new Intl.PluralRules(lang, {
          type: ordinal ? 'ordinal' : 'cardinal',
        }).resolvedOptions().pluralCategories;
        // A message not translated yet shows in English, whole: only a translated one needs them all.
        const translated = [...bases(enKeys, ordinal)].filter((base) =>
          forms.some((form) => keys.has(`${base}_${form}`)),
        );
        for (const base of translated)
          for (const form of forms) expect(keys, `${base}_${form}`).toContain(`${base}_${form}`);
      }
    });

    it(`${lang} counts in its own words`, () => {
      const instance = i18next.createInstance();
      void instance.init({
        lng: lang,
        fallbackLng: 'en',
        resources: resourcesFor(lang),
        interpolation: { escapeValue: false },
        initAsync: false,
      });
      const one = instance.t('core.cardsMissing', { count: 1 });
      const many = instance.t('core.cardsMissing', { count: 1000000 });
      expect(one).not.toBe(en.core.cardsMissing_one.replace('{{count}}', '1'));
      expect(many).toContain('1000000');
      expect(many).not.toMatch(/core\./);
    });
  }
});

describe('dates in a language and region (#65)', () => {
  it('are Australian when no region is given, as every event before 0.9.15 printed', () => {
    expect(dateLocale('en')).toBe('en-AU');
    expect(dateLocale(PSEUDO)).toBe('en-AU');
    expect(dateLocale('de')).toBe('de-AU');
  });

  it("write the language's words in the region's order", () => {
    const moment = Date.UTC(2027, 1, 6, 4, 5);
    const show = (locale: string) =>
      new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(moment);
    expect(show(dateLocale('en', 'AU'))).toBe('6 Feb 2027');
    expect(show(dateLocale('en', 'US'))).toBe('Feb 6, 2027');
    expect(show(dateLocale('es', 'ES'))).toBe('6 feb 2027');
    // German words on an Australian laptop: German has no Australian style, so German order.
    expect(show(dateLocale('de', 'AU'))).toBe('6. Feb. 2027');
  });

  it('reads the region from a laptop locale, or none', () => {
    expect(regionOf('en-AU')).toBe('AU');
    expect(regionOf('en_US')).toBe('US');
    expect(regionOf('de')).toBeNull();
    expect(regionOf('')).toBeNull();
    expect(regionOf('not a locale')).toBeNull();
  });

  it("prints an event in its own region, or Australia's for an event made before 0.9.15", () => {
    expect(eventDateRegion({ date_region: 'US' })).toBe('US');
    expect(eventDateRegion({})).toBe(DEFAULT_DATE_REGION);
    expect(eventDateRegion(null)).toBe('AU');
  });
});

describe('times put inside a sentence', () => {
  it('never end in a full stop, which would double the sentence’s own ("51 Min..")', () => {
    for (const lang of Object.keys(LANGUAGES)) {
      const { minutes, hours } = (messagesFor(lang) as typeof en).course;
      expect([lang, minutes.endsWith('.'), hours.endsWith('.')]).toEqual([lang, false, false]);
    }
  });
});

describe('a label that has a shortcut', () => {
  // Spoken names of arrow buttons: there's no visible label to put a drawn key beside.
  const SPOKEN = new Set(['help.previousHit', 'help.nextHit']);
  // "(L)", "(F1)", "(Ctrl+Z)", "(Umschalt+Eingabe)"; `named` is the language's own key names.
  const bracketedKey = (named: readonly string[]) =>
    new RegExp(
      `\\((?:[\\p{L}⌘⌥⇧]+ ?\\+ ?)*(?:[A-Z]|F\\d{1,2}|[←→↑↓]|${named
        .map((k) => k.replace('+', '\\+'))
        .join('|')})\\)`,
      'u',
    );
  const flat = (o: object, at = ''): [string, string][] =>
    Object.entries(o).flatMap(([k, v]: [string, unknown]) =>
      typeof v === 'string' ? [[at + k, v] as [string, string]] : flat(v as object, `${at}${k}.`),
    );

  it('never has its key in brackets: draw it with Kbd or KeyLabel (#617)', () => {
    const found = Object.keys(LANGUAGES).flatMap((lang) => {
      const messages = messagesFor(lang) as typeof en;
      const key = bracketedKey(Object.values(messages.keys));
      // A sentence may name a key in brackets; a label (no full stop) may not.
      return flat(messages)
        .filter(([k, words]) => !SPOKEN.has(k) && !words.endsWith('.') && key.test(words))
        .map(([k, words]) => `${lang} ${k}: ${words}`);
    });
    expect(found).toEqual([]);
  });

  it('is recognised whichever way the key is written', () => {
    const key = bracketedKey(['Eingabe']);
    for (const s of ['Lap (L)', 'Help (F1)', 'Undo (Ctrl+Z)', 'Vor (Umschalt+Eingabe)']) {
      expect([s, key.test(s)]).toEqual([s, true]);
    }
    for (const s of ['Total (points)', 'Lap ({{lap}})', 'Results (PDF)']) {
      expect([s, key.test(s)]).toEqual([s, false]);
    }
  });
});
