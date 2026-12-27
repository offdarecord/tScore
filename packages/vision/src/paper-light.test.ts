import { describe, expect, it } from 'vitest';
import type { RgbaImage } from './image.js';
import { paperLevel } from './paper-light.js';
import { readCard } from './reader.js';
import { syntheticCard } from './synthetic.js';

const clear = syntheticCard({ punches: [], paper: 215, noise: 12 });
const read = readCard(clear);
if (!read.ok) throw new Error('the drawn card should read');
const pose = read.card.pose;

/** The picture with every level changed. */
function through(change: (v: number) => number): RgbaImage {
  const data = new Uint8ClampedArray(clear.data);
  for (let i = 0; i < data.length; i++) if (i % 4 !== 3) data[i] = change(data[i] ?? 0);
  return { ...clear, data };
}

describe('how light the paper is in the picture', () => {
  it('spreads over many levels in good light', () => {
    const p = paperLevel(clear, pose);
    expect(p?.flat).toBeLessThan(0.3);
    expect(Math.abs((p?.level ?? 0) - 215)).toBeLessThan(15);
  });

  it('is flat when it is burnt out, and still is once the camera darkens the picture', () => {
    const burnt = (v: number) => Math.min(255, v * 1.6);
    const white = paperLevel(through(burnt), pose);
    expect(white?.level).toBeGreaterThanOrEqual(254);
    expect(white?.flat).toBeGreaterThan(0.6);
    const darkened = paperLevel(
      through((v) => burnt(v) - 64),
      pose,
    );
    expect(Math.abs((darkened?.level ?? 0) - 191)).toBeLessThanOrEqual(1);
    expect(darkened?.flat).toBeGreaterThan(0.6);
  });

  it('is unknown when no paper is in the picture', () => {
    const away = { ...pose, bottom: { x: -5000, y: -5000 } };
    expect(paperLevel(clear, away)).toBeNull();
  });
});
