import { cardProfile, qrMatrix, qrPayload, type CardProfile } from '@tscore/core';
import {
  checkFrame,
  cornersFromPose,
  readCard,
  syntheticCard,
  withHand,
  type RgbaImage,
} from '@tscore/vision';
import { describe, expect, it } from 'vitest';
import { LiftWatch, SWAP_LOOKS } from './liftWatch';
import { fromLabel, type Identity } from './scanLogic';

// Drawn cards and invented riders only.

const PROFILE = cardProfile('regional-16') as CardProfile;
const EVENT = 'LIFT';

function drawn(number: number, lap: number, x = 0.5): RgbaImage {
  return syntheticCard({
    punches: Array.from({ length: 16 }, () => [0]),
    width: 960,
    height: 960,
    columnWidth: 40,
    at: { x, y: 0.5 },
    mat: 4,
    label: qrMatrix(qrPayload(EVENT, number, 1, lap)),
    labelPlace: { v: -1.75, top: 2.1, size: 1.33 },
  });
}
const mat: RgbaImage = {
  width: 960,
  height: 960,
  data: new Uint8ClampedArray(960 * 960 * 4).fill(4),
};
/** The picture moved by this much, with the mat where nothing is left. */
function moved(from: RgbaImage, dx: number, dy: number): RgbaImage {
  const data = new Uint8ClampedArray(mat.data);
  const { width: w, height: h } = from;
  for (let y = Math.max(0, dy); y < Math.min(h, h + dy); y++) {
    const a = Math.max(0, dx);
    const n = w - Math.abs(dx);
    const start = ((y - dy) * w + a - dx) * 4;
    data.set(from.data.subarray(start, start + n * 4), (y * w + a) * 4);
  }
  return { width: w, height: h, data };
}

const seven = drawn(7, 1);
const id = (number: number, lap: number): Identity => ({ number, day: 1, lap, from: 'label' });

/** A desk that has just dealt with rider 7's card, for whom it read that. */
function dealtWith(who: Identity = id(7, 1)): LiftWatch {
  const r = readCard(seven);
  if (!r.ok) throw new Error(r.reason);
  const c = cornersFromPose(r.card.pose, PROFILE);
  if (!c) throw new Error('no corners');
  const lift = new LiftWatch();
  lift.taken(seven, [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft], who);
  return lift;
}
/** Who the label in a picture is for. */
function labelIn(frame: RgbaImage): Identity | null {
  const r = readCard(frame);
  const seen = r.ok && checkFrame(frame, r.card, PROFILE);
  return seen && seen.ok ? fromLabel(seen.label, EVENT) : null;
}

describe('waiting for a card to be lifted off', () => {
  it('sees it lying there, and nudged along a little', () => {
    const lift = dealtWith();
    expect(lift.see(seven, false)).toBe('there');
    expect(lift.see(moved(seven, 12, 8), true)).toBe('there');
  });

  it.each<[string, () => RgbaImage]>([
    ['the mat is empty', () => mat],
    ['the card is part-way out of the picture', () => moved(seven, 0, -560)],
    ['a hand is over the empty mat', () => withHand(mat, { from: 'bottom', at: 0.5, reach: 0.4 })],
  ])('sees it gone when %s', (_what, frame) => {
    expect(dealtWith().see(frame(), true)).toBe('gone');
  });

  it('keeps waiting for a card slid along the mat', () => {
    const lift = dealtWith();
    const slid = moved(seven, 270, 0);
    expect(lift.see(slid, true)).toBe('there');
    expect(lift.see(slid, false)).toBe('look');
    expect(lift.swapped(labelIn(slid))).toBe(false);
    expect(lift.see(slid, false)).toBe('there');
  });

  it('knows another card put in its place by its QR code', () => {
    const lift = dealtWith();
    const next = drawn(8, 1, 0.51);
    // Whether or not the desk saw anything move: a small card is little of the picture.
    expect(lift.see(next, false)).toBe('look');
    expect(lift.swapped(labelIn(next))).toBe(true);
  });

  it('knows the same rider’s next lap too', () => {
    const lift = dealtWith();
    lift.stir();
    const next = drawn(7, 2);
    expect(lift.see(next, false)).toBe('look');
    expect(lift.swapped(labelIn(next))).toBe(true);
  });

  it('doesn’t look for a label until something has moved, and gives up when there is none', () => {
    const lift = dealtWith();
    expect(lift.see(seven, false)).toBe('there');
    lift.stir();
    for (let i = 0; i < SWAP_LOOKS; i++) {
      expect(lift.see(seven, false)).toBe('look');
      expect(lift.swapped(null)).toBe(false);
    }
    expect(lift.see(seven, false)).toBe('there');
  });

  it('never takes a card known by its number for another when its QR code reads late', () => {
    for (const from of ['typed', 'printed'] as const) {
      const lift = dealtWith({ ...id(7, 2), from });
      lift.stir();
      expect(lift.see(seven, false)).toBe('there');
      expect(lift.swapped(id(7, 1))).toBe(false);
    }
  });

  it('says so when it can’t tell where the card lay', () => {
    const lift = new LiftWatch();
    expect(lift.see(seven, false)).toBe('unknown');
    lift.taken(seven, null, id(7, 1));
    expect(lift.see(mat, false)).toBe('unknown');
  });
});
