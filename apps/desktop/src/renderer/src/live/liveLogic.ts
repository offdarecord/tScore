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
