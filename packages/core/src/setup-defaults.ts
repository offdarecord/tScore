import type { EventSetup } from './generated/event-setup.js';

/**
 * What a new scored class rides until the club says otherwise. A new event has no classes (#380):
 * they come from the entry list, the catalogue's usual set, or the desk.
 */
export const STARTER_SECTIONS = 10;
export const STARTER_LAPS = 4;

/** A new one-day event on `date` (YYYY-MM-DD), with no classes yet. Name and code empty. */
export function newEventSetup(date: string): EventSetup {
  return {
    schema: 'tscore.event_setup/1',
    event: { name: '', code: '' },
    days: [{ day: 1, date }],
    classes: [],
  };
}

/**
 * A suggested event code from the event name: the first letter of each word plus any number in
 * it, e.g. "Summer Series Round 3" → "SSR3". The desk can change it.
 */
export function suggestEventCode(name: string): string {
  const words = name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const code = words.map((w) => (/^\d+$/.test(w) ? w : w[0])).join('');
  return code.slice(0, 16);
}

/** True for a code that fits `event.code`: 2–16 capital letters, digits and hyphens. */
export function isEventCode(code: string): boolean {
  return /^[A-Z0-9][A-Z0-9-]{1,15}$/.test(code);
}
