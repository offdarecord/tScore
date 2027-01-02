import { dateLocale } from '../../shared/i18n';
import i18next, { dateLocaleNow } from './i18n';

/**
 * "2027-02-06" → "Sat 6 Feb 2027" on an Australian laptop, "Sat Feb 6 2027" on an American one
 * (#65; the date is a calendar day, not a time). `locale`: another locale, e.g. an event's.
 */
export function formatDate(iso: string, locale: string = dateLocaleNow()): string {
  const t = Date.parse(`${iso}T00:00:00Z`);
  if (Number.isNaN(t)) return iso;
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(t)
    .replace(/,/g, '');
}

/** 0.27 → "27%", or "27 %" where the laptop's language writes it that way. */
export function formatPercent(part: number, locale: string = dateLocaleNow()): string {
  return new Intl.NumberFormat(locale, { style: 'percent' }).format(part);
}

/** Names as words, in the screens' language: "Trial 1, Trial 2 and Juniors". */
export function listOf(words: readonly string[]): string {
  return new Intl.ListFormat(i18next.language || 'en', { type: 'conjunction' }).format(words);
}

/** Names as a choice, in the screens' language: "Trial 1, Trial 2 or Juniors". */
export function eitherOf(words: readonly string[]): string {
  return new Intl.ListFormat(i18next.language || 'en', { type: 'disjunction' }).format(words);
}

/** Today in the laptop's time zone, as YYYY-MM-DD. */
export function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** On a multi-day event, today's day if it's one of them, else day 1. */
export function dayToday(
  days: readonly { readonly day: number; readonly date?: string }[],
): number {
  const now = today();
  return days.find((d) => d.date === now)?.day ?? 1;
}

/**
 * Regions an event's dates can be printed in (#65): where trials are run and tScore has been
 * asked about. The laptop's own and the event's current one are added when not listed.
 */
const DATE_REGIONS = ['AU', 'NZ', 'GB', 'IE', 'US', 'CA', 'ZA', 'ES', 'FR', 'DE', 'IT'] as const;

/** The date region choices, each named in the screens' language with a sample date in its style. */
export function dateRegionChoices(
  ...also: readonly string[]
): { readonly value: string; readonly label: string }[] {
  const language = i18next.language || 'en';
  let names: Intl.DisplayNames | null = null;
  try {
    names = new Intl.DisplayNames([dateLocale(language)], { type: 'region' });
  } catch {
    // No region names: the codes alone.
  }
  const codes = [...new Set([...DATE_REGIONS, ...also.filter((c) => /^[A-Z]{2}$/.test(c))])];
  return codes
    .map((code) => ({
      value: code,
      name: names?.of(code) ?? code,
      sample: formatDate('2027-02-06', dateLocale(language, code)),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, language))
    .map(({ value, name, sample }) => ({ value, label: `${name} (${sample})` }));
}
