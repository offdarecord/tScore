import { cardProfile, type CardProfile } from '@tscore/core';
import { readCard, syntheticCard } from '@tscore/vision';
import { describe, expect, it } from 'vitest';
import { photoView, straightScale } from './reviewPhoto';

// Drawn cards only.

const REGIONAL = cardProfile('regional-16') as CardProfile;

function read(angle = 0) {
  const frame = syntheticCard({
    punches: Array.from({ length: 16 }, () => [1]),
    width: 600,
    height: 860,
    columnWidth: 34,
    angle,
  });
  const r = readCard(frame);
  if (!r.ok) throw new Error(r.reason);
  return { frame, pose: r.card.pose };
}

describe('photoView (#227)', () => {
  it('places the card and every row, section 1 at the top', () => {
    const { frame, pose } = read();
    const view = photoView(pose, REGIONAL, frame)!;
    expect(view).not.toBeNull();
    expect(view.width).toBe(600);
    expect(view.height).toBe(860);
    expect(view.corners).toHaveLength(4);
    const [tl, tr, br, bl] = view.corners;
    // Upright: the top corners are above the bottom ones, left of the right ones.
    expect(tl!.y).toBeLessThan(bl!.y);
    expect(tr!.y).toBeLessThan(br!.y);
    expect(tl!.x).toBeLessThan(tr!.x);
    expect(view.card).toEqual({ width_mm: 43, height_mm: 173 });
    expect(view.rows).toHaveLength(16);
    for (let i = 1; i < 16; i++) {
      expect(view.rows[i]!.top).toBeGreaterThan(view.rows[i - 1]!.top);
      // Rows touch: each starts about where the last ended.
      expect(Math.abs(view.rows[i]!.top - view.rows[i - 1]!.bottom)).toBeLessThan(0.1);
    }
    for (const r of view.rows) {
      expect(r.top).toBeGreaterThanOrEqual(0);
      expect(r.bottom).toBeLessThanOrEqual(173);
      expect(r.bottom - r.top).toBeGreaterThan(5);
      expect(r.bottom - r.top).toBeLessThan(8);
    }
  });

  it('follows a card turned in the picture', () => {
    const { frame, pose } = read(8);
    const view = photoView(pose, REGIONAL, frame)!;
    const [tl, , , bl] = view.corners;
    // Turned clockwise: the card's left edge leans, its top further right than its bottom.
    expect(tl!.x).toBeGreaterThan(bl!.x);
  });

  it("is null for a card type that doesn't say where its grid sits", () => {
    const { frame, pose } = read();
    const grid = { ...REGIONAL.grid };
    delete grid.on_card;
    expect(photoView(pose, { ...REGIONAL, grid }, frame)).toBeNull();
  });

  it('straightens at about the photo’s own sharpness, within bounds', () => {
    const { frame, pose } = read();
    const view = photoView(pose, REGIONAL, frame)!;
    const px = straightScale(view, 600);
    expect(px).toBeGreaterThanOrEqual(4);
    expect(px).toBeLessThanOrEqual(16);
    // A photo saved at twice the size is straightened at twice the pixels (within the bounds).
    expect(straightScale(view, 2400)).toBeCloseTo(straightScale(view, 1200) * 2, 5);
    expect(straightScale(view, 60_000)).toBe(16);
  });
});
