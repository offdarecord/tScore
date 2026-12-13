/**
 * The big screen's paging, kept apart from React so it can be tested with fake timers.
 *
 * The screen remembers *which class and page* it's on (not an index into the list of pages), so
 * when scores refresh and the pages are worked out again, it stays on the same class (#159).
 */

/** The little the paging needs to know about a page. */
export interface PageLike {
  readonly cls: { readonly name: string };
  readonly page: number;
}

/** Where the screen is: a class, and a page of it (1-based). `null` is "the first page". */
export interface Spot {
  readonly cls: string;
  readonly page: number;
}

/**
 * The index of the page to show for `spot`. Same class, same page if it still has one (else its
 * last page); if the class has gone, the first page of all.
 */
export function pageIndex(pages: readonly PageLike[], spot: Spot | null): number {
  if (!spot) return 0;
  let last = -1;
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    if (p?.cls.name !== spot.cls) continue;
    if (p.page === spot.page) return i;
    last = i;
  }
  return Math.max(0, last);
}

const spotOf = (p: PageLike | undefined): Spot | null =>
  p ? { cls: p.cls.name, page: p.page } : null;

/** The next page in the rotation, wrapping round to the first. */
export function nextSpot(pages: readonly PageLike[], spot: Spot | null): Spot | null {
  if (pages.length === 0) return spot;
  return spotOf(pages[(pageIndex(pages, spot) + 1) % pages.length]);
}

/** Page 1 of a class (a tab click), or `null` if the class has nothing to show. */
export function firstPageOf(pages: readonly PageLike[], cls: string): Spot | null {
  return spotOf(pages.find((p) => p.cls.name === cls));
}

/** Page 1 of the next (`1`) or previous (`-1`) class, wrapping round (← / → keys). */
export function stepClass(
  pages: readonly PageLike[],
  spot: Spot | null,
  step: 1 | -1,
): Spot | null {
  const names = [...new Set(pages.map((p) => p.cls.name))];
  if (names.length === 0) return spot;
  const at = pages[pageIndex(pages, spot)]?.cls.name;
  const i = at === undefined ? 0 : names.indexOf(at);
  const name = names[(i + step + names.length) % names.length];
  return name === undefined ? spot : firstPageOf(pages, name);
}

/**
 * The rotation timer: calls `tick` every `ms` and never stops by itself. `restart()` starts the
 * count again from now, so a page the scorer picked gets its full time before rotation carries on.
 */
export class Rotation {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly ms: number,
    private readonly tick: () => void,
  ) {}

  restart(): void {
    this.stop();
    this.timer = setInterval(this.tick, this.ms);
  }

  stop(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
  }
}

/** Room for the table rows on a page, in px, and the height of one row. */
export interface Fit {
  readonly room: number;
  readonly row: number;
}

/**
 * Rows per page from what's really on screen (#160): as many whole rows as fit, never fewer than
 * one. A half-pixel of slack absorbs rounding at fractional display scaling.
 */
export function rowsThatFit({ room, row }: Fit): number {
  if (!(row > 0) || !Number.isFinite(room)) return 1;
  return Math.max(1, Math.floor((room + 0.5) / row));
}

/** The little the lap columns need to know about a class and its riders. */
export interface ClassLike {
  readonly days: readonly { readonly day: number; readonly laps: number }[];
  readonly entries: readonly RiderLike[];
}

export interface RiderLike {
  readonly days?: readonly {
    readonly day: number;
    readonly total: number;
    readonly laps: readonly { readonly lap: number; readonly total: number | null }[];
  }[];
}

/**
 * A score column on the big screen (#415): a lap of the day being ridden (`lap` set), or the
 * total of an earlier day (`lap` null). `rule` marks the first lap of the day after earlier-day
 * totals, where a vertical line separates them.
 */
export interface LiveColumn {
  readonly day: number;
  readonly lap: number | null;
  readonly rule: boolean;
}

const hasCard = (r: RiderLike, day: number) =>
  r.days?.some((d) => d.day === day && d.laps.some((l) => l.total !== null)) ?? false;

/** The day being ridden: the class's latest day with a card in, or its first day before any. */
export function currentDay(cls: ClassLike): number {
  const withCards = cls.days.filter((d) => cls.entries.some((e) => hasCard(e, d.day)));
  return (withCards[withCards.length - 1] ?? cls.days[0])?.day ?? 1;
}

/**
 * The score columns for a class (#415): one per lap of the day being ridden (L1 … L5). From day 2
 * on, each earlier day comes first as one total (D1, D2), then a line, then today's laps.
 */
export function liveColumns(cls: ClassLike): LiveColumn[] {
  const today = currentDay(cls);
  const earlier = cls.days
    .filter((d) => d.day < today)
    .map((d): LiveColumn => ({ day: d.day, lap: null, rule: false }));
  const laps = cls.days.find((d) => d.day === today)?.laps ?? 0;
  return [
    ...earlier,
    ...Array.from({ length: laps }, (_, i): LiveColumn => ({
      day: today,
      lap: i + 1,
      rule: i === 0 && earlier.length > 0,
    })),
  ];
}

/** A rider's score in a column: the lap's total, or the day's; null when no card is in for it. */
export function columnScore(r: RiderLike, col: LiveColumn): number | null {
  const day = r.days?.find((d) => d.day === col.day);
  if (!day) return null;
  if (col.lap === null) return hasCard(r, col.day) ? day.total : null;
  return day.laps.find((l) => l.lap === col.lap)?.total ?? null;
}
