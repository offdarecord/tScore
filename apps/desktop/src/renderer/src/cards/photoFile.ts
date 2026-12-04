/**
 * A photo file of a card (#155), for Teach a card and setting up a card type from one photo:
 * a JPEG or PNG from a phone, a scanner, or a club's email. Turned as the phone says, and scaled
 * down to the working size of a camera picture.
 */
import type { RgbaImage } from '@tscore/vision';

/** The photo is read at most this long, as camera pictures are in Teach a card. */
export const PHOTO_SIDE = 1600;

/** The photo types a card can be taught from. */
export const PHOTO_TYPES = 'image/jpeg,image/png';

/** The size to read a photo at: its longer side at most `longSide`, never larger. */
export function photoSize(
  width: number,
  height: number,
  longSide = PHOTO_SIDE,
): { width: number; height: number } {
  const scale = Math.min(1, longSide / Math.max(width, height, 1));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The photo's pixels, or null if it isn't a picture tScore can open. */
export async function readPhotoFile(file: Blob): Promise<RgbaImage | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return null;
  }
  try {
    const size = photoSize(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    const d = ctx.getImageData(0, 0, size.width, size.height);
    return { width: d.width, height: d.height, data: d.data };
  } finally {
    bitmap.close();
  }
}
