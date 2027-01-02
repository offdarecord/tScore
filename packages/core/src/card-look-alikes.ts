/**
 * Card types so alike that the camera could read one as the other (#658). The reader refuses a
 * card with another row count or row height, but not one whose score boxes sit elsewhere: a hole
 * is then read as the score printed in that place on the other card, with every row clear. So
 * cards of a look-alike type always wait for a person at an event that accepts both.
 *
 * Worked out from the card types' measurements alone, so it's the same for a built-in type, one
 * set up on the laptop and one imported. The limits are wider than where misreads began in
 * packages/vision/src/look-alikes.test.ts: a card confirmed for nothing is cheap.
 */
import type { CardProfile } from './card-profiles.js';

/** What a card type's likeness is judged on. */
export type CardShape = Pick<CardProfile, 'id' | 'rows' | 'card' | 'grid' | 'columns' | 'locator'>;

/**
 * Row heights further apart than this share are told apart by the reader (it allows a tenth, plus
 * what a leaning camera adds).
 */
const SAME_HEIGHT = 0.15;
/** A hole this far from a box, or further, doesn't mark it (in section column widths). */
const REACH = 0.65;
/** How much nearer its own score's box a hole must land to be safe (in section column widths). */
const CLEARLY_NEARER = 0.2;
/** One section column's width, mm, for cards that haven't one: as on the built-in cards. */
const COLUMN_MM = 9;
/** Rows further out of step than this share of a row could be read as the next section's. */
const OUT_OF_STEP = 0.3;

interface Box {
  readonly score: number;
  readonly at: number;
}

const near = (a: number, b: number) => Math.abs(Math.log(a / b)) <= Math.log(1 + SAME_HEIGHT);

/** Whether a hole in one of these boxes could be read as another score on the other card. */
function readsAsAnother(holes: readonly Box[], boxes: readonly Box[]): boolean {
  return holes.some((hole) => {
    const distance = (own: boolean) =>
      Math.min(
        ...boxes
          .filter((b) => (b.score === hole.score) === own)
          .map((b) => Math.abs(b.at - hole.at)),
      );
    const other = distance(false);
    return other < REACH && other < distance(true) + CLEARLY_NEARER;
  });
}

/** Whether the camera could read a card of one type as the other, with a wrong score. */
export function looksAlike(a: CardShape, b: CardShape): boolean {
  if (a.id === b.id || a.rows !== b.rows) return false;
  // Two cards found by their black column: everything is measured from it, in its widths.
  if (a.locator === 'black-column' && b.locator === 'black-column') {
    const boxes = (p: CardShape) => p.columns.map((c) => ({ score: c.score, at: c.across }));
    return (
      near(a.grid.row_pitch, b.grid.row_pitch) &&
      (readsAsAnother(boxes(a), boxes(b)) || readsAsAnother(boxes(b), boxes(a)))
    );
  }
  // Otherwise by the card's edges: everything is measured from them.
  const ga = a.grid.on_card;
  const gb = b.grid.on_card;
  if (!ga || !gb) return false;
  if (!near(a.card.width_mm, b.card.width_mm) || !near(a.card.height_mm, b.card.height_mm)) {
    return false;
  }
  const row = (p: CardShape, unit: number) => p.grid.row_pitch * unit;
  if (!near(row(a, ga.unit_mm), row(b, gb.unit_mm))) return false;
  if (Math.abs(ga.origin_y_mm - gb.origin_y_mm) > OUT_OF_STEP * row(a, ga.unit_mm)) return true;
  const boxes = (p: CardShape, g: typeof ga) =>
    p.columns.map((c) => ({
      score: c.score,
      at: (g.origin_x_mm + c.across * g.unit_mm) / COLUMN_MM,
    }));
  return readsAsAnother(boxes(a, ga), boxes(b, gb)) || readsAsAnother(boxes(b, gb), boxes(a, ga));
}

/** The card types among these that the camera could take a card of this type for. */
export function lookAlikesOf<T extends CardShape>(type: CardShape, among: readonly T[]): T[] {
  return among.filter((other) => looksAlike(type, other));
}

/** These card types' look-alikes, each set together, in the order given. Empty: none. */
export function lookAlikeSets<T extends CardShape>(types: readonly T[]): T[][] {
  const left = [...types];
  const sets: T[][] = [];
  while (left.length > 0) {
    const set = left.splice(0, 1);
    for (const one of set) {
      for (const other of lookAlikesOf(one, left)) {
        set.push(other);
        left.splice(left.indexOf(other), 1);
      }
    }
    if (set.length > 1) sets.push(types.filter((t) => set.includes(t)));
  }
  return sets;
}
