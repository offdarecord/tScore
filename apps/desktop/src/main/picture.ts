/**
 * Cutting a class picture (#547) to what's on it. Pure: no Electron, so it's unit-tested
 * (picture.test.ts).
 */

/** A pixel this close to white on every channel counts as background. */
const WHITE = 245;

/** White space kept under the last thing on the picture, in pixels. */
export const PICTURE_MARGIN = 32;

/**
 * How tall the picture needs to be: down to its lowest pixel that isn't white, plus a margin.
 * `bitmap` is 4 bytes a pixel (BGRA or RGBA: only how white each pixel is matters).
 */
export function contentHeight(bitmap: Uint8Array, width: number, height: number): number {
  for (let y = height - 1; y >= 0; y--) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      const i = row + x * 4;
      if (
        (bitmap[i] ?? 255) < WHITE ||
        (bitmap[i + 1] ?? 255) < WHITE ||
        (bitmap[i + 2] ?? 255) < WHITE
      ) {
        return Math.min(height, y + 1 + PICTURE_MARGIN);
      }
    }
  }
  // Nothing drawn: keep a sliver rather than an empty picture, which can't be saved.
  return Math.min(height, PICTURE_MARGIN);
}
