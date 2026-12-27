import { ease } from '../usePlayed';

/** How long the "print at best quality" animation takes, once round, in milliseconds. */
export const PRINT_MS = 10_000;

/** The frame it rests on: the solid label, scanned. */
export const PRINT_REST = 0.92;

/** The choices in the picture's Print quality list. */
export const QUALITIES = ['draft', 'normal', 'best'] as const;

/** What the picture shows at one moment. Everything from 0 to 1 is how far something has got. */
export interface PrintFrame {
  /** What the closed Print quality box says, and so how the label below was printed. */
  readonly quality: 'draft' | 'best';
  /** How far the label has come out of the printer, and how solid it looks (it fades at the end). */
  readonly out: number;
  readonly shown: number;
  /** The scan line's way down the QR code, or null when it isn't scanning. */
  readonly scan: number | null;
  /** The cross or tick. */
  readonly verdict: number;
  /** The open list, the row the pointer is on, and the pointer's way in and down the list. */
  readonly list: number;
  readonly row: number;
  readonly pointer: { readonly shown: number; readonly arrive: number; readonly down: number };
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The animation at `at` (0 to 1 through the loop): a label prints on Draft and is too patchy to
 * scan, the pointer opens the Print quality list and picks Best, and the next label prints solid
 * and scans.
 */
export function printFrame(at: number): PrintFrame {
  const best = at >= 0.62;
  const start = best ? 0.67 : 0.04;
  const end = best ? 0.97 : 0.4;
  const scan = (at - start - 0.11) / 0.07;
  const down = ease((at - 0.51) / 0.08);
  const shown = 1 - clamp((at - end) / 0.03);
  return {
    quality: best ? 'best' : 'draft',
    out: ease((at - start) / 0.1),
    shown,
    scan: scan > 0 && scan < 1 ? ease(scan) : null,
    verdict: clamp((at - start - 0.18) / 0.02) * shown,
    list: clamp((at - 0.48) / 0.015) * (1 - clamp((at - 0.63) / 0.015)),
    row: Math.round(2 * down),
    pointer: {
      shown: clamp((at - 0.41) / 0.02) * (1 - clamp((at - 0.65) / 0.02)),
      arrive: ease((at - 0.42) / 0.05),
      down,
    },
  };
}
