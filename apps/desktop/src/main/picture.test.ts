import { describe, expect, it } from 'vitest';
import { contentHeight, PICTURE_MARGIN } from './picture';

/** A white picture with one dark pixel at (x, y), if given. */
function picture(width: number, height: number, dark?: { x: number; y: number }) {
  const bitmap = new Uint8Array(width * height * 4).fill(255);
  if (dark) bitmap.fill(0, (dark.y * width + dark.x) * 4, (dark.y * width + dark.x) * 4 + 3);
  return bitmap;
}

describe('contentHeight', () => {
  it('cuts to the lowest drawn pixel, with a margin', () => {
    expect(contentHeight(picture(10, 500, { x: 3, y: 99 }), 10, 500)).toBe(100 + PICTURE_MARGIN);
  });
  it('never grows the picture', () => {
    expect(contentHeight(picture(10, 100, { x: 9, y: 90 }), 10, 100)).toBe(100);
  });
  it('keeps a sliver of a blank picture', () => {
    expect(contentHeight(picture(10, 500), 10, 500)).toBe(PICTURE_MARGIN);
  });
  it('treats near-white as background', () => {
    const bitmap = picture(4, 50);
    bitmap.fill(250, 40 * 16, 40 * 16 + 3);
    expect(contentHeight(bitmap, 4, 50)).toBe(PICTURE_MARGIN);
  });
});
