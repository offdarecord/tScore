import { describe, expect, it } from 'vitest';
import { drawnSize, isScreenSize, opensMaximised, sizeForKey, type Area } from './screen-size';

/** The room the screens get, in their own pixels, in a maximised window. */
const room = (area: Area) => {
  const k = drawnSize(area, 'fit');
  return { width: area.width / k, height: (area.height - 32) / k };
};

/** Each laptop's free area in Windows' pixels, less a 48-pixel taskbar. */
const LAPTOPS = {
  '1366 × 768 at 100%': { width: 1366, height: 720 },
  '1920 × 1080 at 150%': { width: 1280, height: 672 },
  '1920 × 1080 at 125%': { width: 1536, height: 816 },
  '1920 × 1200 at 150%': { width: 1280, height: 752 },
};

describe('how large the screens are drawn', () => {
  it.each(Object.entries(LAPTOPS))('%s has the room the screens are laid out for', (_n, area) => {
    expect(room(area).width).toBeGreaterThanOrEqual(1365);
    expect(room(area).height).toBeGreaterThanOrEqual(688);
  });

  it('draws at full size where there is room, and never below 90% to fit', () => {
    expect(drawnSize(LAPTOPS['1366 × 768 at 100%'], 'fit')).toBe(0.99);
    expect(drawnSize(LAPTOPS['1920 × 1080 at 125%'], 'fit')).toBe(1);
    expect(drawnSize({ width: 2560, height: 1400 }, 'fit')).toBe(1);
    expect(drawnSize({ width: 1097, height: 569 }, 'fit')).toBe(0.9);
  });

  it('draws smaller and larger against what fits', () => {
    const area = LAPTOPS['1920 × 1080 at 125%'];
    expect(drawnSize(area, 'smaller')).toBe(0.9);
    expect(drawnSize(area, 'larger')).toBe(1.2);
  });

  it('opens maximised only on a laptop with no room to spare', () => {
    expect(opensMaximised(LAPTOPS['1920 × 1080 at 150%'])).toBe(true);
    expect(opensMaximised(LAPTOPS['1366 × 768 at 100%'])).toBe(true);
    expect(opensMaximised({ width: 1920, height: 1032 })).toBe(false);
  });

  it('steps with + and −, stops at each end, and 0 fits the screen again', () => {
    const press = (key: string, now: 'smaller' | 'fit' | 'larger', mod = true, alt = false) =>
      sizeForKey({ key, mod, alt }, now);
    expect(press('-', 'larger')).toBe('fit');
    expect(press('-', 'fit')).toBe('smaller');
    expect(press('-', 'smaller')).toBe('smaller');
    expect(press('=', 'fit')).toBe('larger');
    expect(press('+', 'larger')).toBe('larger');
    expect(press('0', 'larger')).toBe('fit');
    // Typing, and AltGr on some keyboards.
    expect(press('-', 'fit', false)).toBeNull();
    expect(press('0', 'fit', true, true)).toBeNull();
    expect(press('z', 'fit')).toBeNull();
  });

  it('knows its own choices', () => {
    expect(isScreenSize('fit')).toBe(true);
    expect(isScreenSize('huge')).toBe(false);
    expect(isScreenSize(undefined)).toBe(false);
  });
});
