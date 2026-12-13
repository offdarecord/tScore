import { dateLocaleNow } from './i18n';

/** "2027-02-06" → "Sat 6 Feb 2027" (Australian order; the date is a calendar day, not a time). */
export function formatDate(iso: string): string {
  const t = Date.parse(`${iso}T00:00:00Z`);
  if (Number.isNaN(t)) return iso;
  return new Intl.DateTimeFormat(dateLocaleNow(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(t)
    .replace(/,/g, '');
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
