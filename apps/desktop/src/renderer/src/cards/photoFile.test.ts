import { describe, expect, it } from 'vitest';
import { PHOTO_SIDE, photoSize } from './photoFile';

describe('photo files (#155)', () => {
  it('scales a large photo down to the working size, by its longer side', () => {
    expect(photoSize(4032, 3024)).toEqual({ width: PHOTO_SIDE, height: 1200 });
    expect(photoSize(3024, 4032)).toEqual({ width: 1200, height: PHOTO_SIDE });
  });

  it('leaves a small photo as it is', () => {
    expect(photoSize(640, 900)).toEqual({ width: 640, height: 900 });
  });
});
