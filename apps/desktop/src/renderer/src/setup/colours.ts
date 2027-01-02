import {
  EXTRA_COLOURS,
  LINE_COLOURS,
  LINE_PLUS,
  LINES,
  type ClassColour,
  type ExtraColour,
  type Line,
  type OwnColour,
} from '@tscore/core';
import type { DraftClass } from './draft';

/** One text for each colour, to tell them apart in a list. */
export const colourKey = (c: ClassColour): string =>
  typeof c === 'string' ? c : `${c.hex} ${c.name ?? ''}`;

/** The extra and mixed colours this event's classes use, each once, to offer to the others. */
export function coloursInUse(classes: readonly Pick<DraftClass, 'line'>[]): OwnColour[] {
  const own = classes.map((c) => c.line).filter((l) => typeof l === 'object');
  return [...new Map(own.map((c) => [colourKey(c), c])).values()];
}

/** The plain colours a mixed one may be called after: every one with a single colour and no plus. */
const NAMED: readonly (readonly [Line | ExtraColour, string])[] = [
  ...LINES.filter((l) => LINE_COLOURS[l].length === 1 && !LINE_PLUS.has(l)).map(
    (l) => [l, LINE_COLOURS[l][0]] as const,
  ),
  ...(Object.entries(EXTRA_COLOURS) as [ExtraColour, string][]),
];

/** How far apart two colours are, in their red, green and blue. */
const distance = (a: string, b: string) =>
  [1, 3, 5]
    .map((i) => parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16))
    .reduce((sum, d) => sum + d * d, 0);

/** The named colour nearest to this one, to suggest what to call it. */
export function nearestColour(hex: string): Line | ExtraColour {
  return NAMED.reduce((best, c) => (distance(c[1], hex) < distance(best[1], hex) ? c : best))[0];
}
