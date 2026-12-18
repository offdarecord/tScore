/**
 * Two laps on one card (#513, ADR 0019). Some clubs hand each rider one card that holds two laps:
 * lap 1 is punched on the card's first rows, and lap 2, riding the same sections again, on the
 * rows after them (section 3 of lap 2 is row 13 on a 20-row card with 10-section laps).
 *
 * The event chooses it (`event.laps_on_card`: 1, the usual, or 2), for every class and day. Each
 * lap is still kept as its own card (number, day, lap), so results don't change: only labels,
 * the scan desk and progress need to know which laps share a card. Cards are grouped two laps at
 * a time from lap 1, per class: 4 laps are laps 1–2 and 3–4; 3 laps are laps 1–2, then lap 3 on
 * a card of its own, on its first rows.
 */
import type { EventSetup } from './generated/event-setup.js';

/** Where lap 2's section 1 is punched when a lap is shorter than half the card. */
export type Lap2Start = 'next_row' | 'half_card';

/** How many laps each card holds: 1 (a card per lap) or 2. */
export function lapsOnCard(event: Pick<EventSetup['event'], 'laps_on_card'>): 1 | 2 {
  return event.laps_on_card === 2 ? 2 : 1;
}

/** The first lap on the card that holds `lap`. */
export function cardFirstLap(lap: number, perCard: number): number {
  if (perCard < 2 || lap < 1) return lap;
  return lap - ((lap - 1) % perCard);
}

/** The laps on the card starting at `firstLap`, for a class riding `laps` laps. */
export function lapsOfCard(firstLap: number, laps: number, perCard: number): number[] {
  const first = cardFirstLap(firstLap, perCard);
  const last = Math.min(first + Math.max(1, perCard) - 1, laps);
  const out: number[] = [];
  for (let lap = first; lap <= last; lap++) out.push(lap);
  return out.length > 0 ? out : [firstLap];
}

/** Every card a class rides on a day, as its laps: [[1, 2], [3, 4]] or [[1, 2], [3]]. */
export function cardsOfDay(laps: number, perCard: number): number[][] {
  const cards: number[][] = [];
  for (let lap = 1; lap <= laps; lap += Math.max(1, perCard)) {
    cards.push(lapsOfCard(lap, laps, perCard));
  }
  return cards;
}

/** Lap 2's first row could be one of two: a lap shorter than half the card (#513, decision B). */
export function asksLap2Start(sections: number, rows: number): boolean {
  return sections >= 1 && sections < Math.floor(rows / 2);
}

/**
 * The card's first row for each lap on it (0 = the card's row 1). Lap 1 starts on row 1. Lap 2
 * starts straight after lap 1, or on the first row of the card's second half when the event says
 * so and the lap is shorter than half the card.
 */
export function lapFirstRows(
  lapsHere: number,
  sections: number,
  rows: number,
  start?: Lap2Start,
): number[] {
  const out: number[] = [];
  for (let i = 0; i < lapsHere; i++) {
    if (i === 0) out.push(0);
    else
      out.push(
        start === 'half_card' && asksLap2Start(sections, rows) ? Math.floor(rows / 2) : sections,
      );
  }
  return out;
}

/** The rows a card needs for two laps of `sections`: lap 2's start plus its sections. */
export function rowsForTwoLaps(sections: number, rows: number, start?: Lap2Start): number {
  return (lapFirstRows(2, sections, rows, start)[1] ?? sections) + sections;
}

/** Any class riding two or more laps on a day whose lap is shorter than half the card. */
export function setupAsksLap2Start(setup: EventSetup, rows: number): boolean {
  return setup.classes.some(
    (c) =>
      c.scored !== false &&
      Object.values(c.days).some((d) => d.laps >= 2 && asksLap2Start(d.sections, rows)),
  );
}
