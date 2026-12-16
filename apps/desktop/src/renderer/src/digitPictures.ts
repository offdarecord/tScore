import type { RgbaImage } from '@tscore/vision';

const SIDE = 160;

/**
 * The digits 0–9 in one of this computer's own fonts, each dark on light in the middle of its
 * picture. Nothing drawn from a font is kept in tScore. Empty if there's no canvas to draw on.
 * `font` is a CSS font, such as `bold 120px Arial`: at most 120 px.
 */
export function digitPictures(font: string): RgbaImage[] {
  const canvas = document.createElement('canvas');
  canvas.width = SIDE;
  canvas.height = SIDE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  return Array.from({ length: 10 }, (_, digit) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SIDE, SIDE);
    ctx.fillStyle = '#000';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(digit), SIDE / 2, SIDE / 2);
    const img = ctx.getImageData(0, 0, SIDE, SIDE);
    return { width: img.width, height: img.height, data: img.data };
  });
}
