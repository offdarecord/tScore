/**
 * The printed sheet's own colours: a drawing of white labels in black ink, the same in Light and
 * Dark, so not the theme's (like the card preview).
 */
export const PRINT = {
  paper: '#fff',
  ink: '#000',
  faint: '#404040',
  edge: '1px dashed #adb5bd',
  used: '#e9ecef',
} as const;

/** The dark squares of a QR code (a string of 0s and 1s per row), one unit each. */
export const qrPath = (rows: readonly string[]) =>
  rows
    .flatMap((row, y) => [...row].map((c, x) => (c === '1' ? `M${x} ${y}h1v1h-1z` : '')))
    .join('');

/** A font size that keeps drawn `text` inside `width`, whatever the language. */
export const fitted = (text: string, size: number, width: number) =>
  Math.min(size, width / (Math.max(1, text.length) * 0.6));
