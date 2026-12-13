/**
 * A card straightened out of its photo, upright, in colour (#227): what the Review queue shows,
 * and the picture printed on a rider's score sheet.
 *
 * Pure: pixels in, pixels out, so it runs in the window (a canvas's pixels) and in the main
 * process (a decoded photo's pixels) alike.
 */
import { homography, project } from './corners.js';
import type { RgbaImage } from './image.js';
import type { Point } from './reader.js';
import type { CardSize } from './teach.js';

/**
 * Pixels per millimetre for the straightened card: about as sharp as the photo holds, between 4
 * and 16. `corners` are top left, top right, bottom right, bottom left, in the photo's pixels.
 */
export function straightScale(corners: readonly Point[], card: CardSize): number {
  const [tl, tr, br, bl] = corners;
  if (!tl || !tr || !br || !bl) return 6;
  const tall = Math.max(Math.hypot(tl.x - bl.x, tl.y - bl.y), Math.hypot(tr.x - br.x, tr.y - br.y));
  const wide = Math.max(Math.hypot(tl.x - tr.x, tl.y - tr.y), Math.hypot(bl.x - br.x, bl.y - br.y));
  const px = Math.max(tall / card.height_mm, wide / card.width_mm);
  return Math.min(16, Math.max(4, px));
}

/**
 * The card cut out of the photo and straightened, `px` pixels per millimetre. `corners` are top
 * left, top right, bottom right, bottom left (header at the top), in the photo's pixels. The
 * four channels are copied as they are (RGBA or BGRA alike); the last is made opaque. Null if
 * the corners don't make a card shape.
 */
export function straightenColour(
  photo: RgbaImage,
  corners: readonly Point[],
  card: CardSize,
  px: number,
): RgbaImage | null {
  const { width: sw, height: sh, data: from } = photo;
  const { width_mm: W, height_mm: H } = card;
  if (!sw || !sh || corners.length !== 4 || !(px > 0)) return null;
  // Card millimetres (from the top-left corner, down) to the photo's pixels.
  const toPhoto = homography(
    [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: H },
      { x: 0, y: H },
    ],
    corners,
  );
  if (!toPhoto) return null;
  const width = Math.max(1, Math.round(W * px));
  const height = Math.max(1, Math.round(H * px));
  const to = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = project(toPhoto, { x: (x + 0.5) / px, y: (y + 0.5) / px });
      const o = (y * width + x) * 4;
      // Bilinear, so holes keep their edges.
      const fx = p.x - 0.5;
      const fy = p.y - 0.5;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      to[o + 3] = 255;
      if (x0 < 0 || y0 < 0 || x0 + 1 >= sw || y0 + 1 >= sh) continue;
      const ax = fx - x0;
      const ay = fy - y0;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;
      for (let c = 0; c < 3; c++) {
        const top = (from[i00 + c] ?? 0) * (1 - ax) + (from[i10 + c] ?? 0) * ax;
        const bottom = (from[i01 + c] ?? 0) * (1 - ax) + (from[i11 + c] ?? 0) * ax;
        to[o + c] = top * (1 - ay) + bottom * ay;
      }
    }
  }
  return { width, height, data: to };
}
