import { describe, expect, it } from 'vitest';
import { encodePng } from './png-file.js';
import { decodePng } from './test-png.js';

describe('encodePng (#515)', () => {
  it('writes a colour picture that reads back the same', () => {
    const data = new Uint8ClampedArray([
      255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 9, 9, 9, 255,
    ]);
    const back = decodePng(encodePng({ width: 2, height: 2, data }));
    expect([back.width, back.height]).toEqual([2, 2]);
    expect([...back.data]).toEqual([...data]);
  });

  it('writes a grey picture', () => {
    const back = decodePng(encodePng({ width: 3, height: 1, data: new Uint8Array([0, 128, 255]) }));
    expect([...back.data]).toEqual([0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255]);
  });
});
