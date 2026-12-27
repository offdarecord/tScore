import { qrMatrix } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { simulateCamera, type CameraStep } from './camera-sim.js';
import { checkFrame } from './frame-checks.js';
import type { RgbaImage } from './image.js';
import {
  evenTones,
  locateLabel,
  locateLabelFullSize,
  locateLabelSoftened,
  scaledBy,
} from './label.js';
import { readCard, type FrameBox } from './reader.js';
import { syntheticCard } from './synthetic.js';

// The label's QR code read again from the camera's full-size picture (#299): drawn cards and
// invented riders only.

const SLOW = { timeout: 60_000 };

/** Rider 26's lap 3 card in a 2560 × 1920 camera picture, its label near the QR reader's limit once scaled to the desk's reading size. */
// A label printed up to 0.9.17: the shorter code since (ADR 0022) reads through this glare as it is.
const drawn = syntheticCard({
  punches: [[0], [1]],
  label: qrMatrix('TS1;E=ECT;R=26;D=1;L=3'),
  width: 2560,
  height: 1920,
  columnWidth: 56,
  at: { x: 0.5, y: 0.5 },
  angle: 3,
});

/** A point on the drawn card, `u` column widths above the column's top and `v` across, as a share of the picture. */
function onCard(u: number, v: number) {
  const r = readCard(drawn);
  if (!r.ok) throw new Error('the drawn card should read');
  const p = r.card.pose;
  return {
    x: (p.bottom.x + p.up.x * (p.length + u * p.width) + p.right.x * v * p.width) / drawn.width,
    y: (p.bottom.y + p.up.y * (p.length + u * p.width) + p.right.y * v * p.width) / drawn.height,
  };
}

/** The camera's picture: a glare spot beside the QR code, a little blur, noise and JPEG. */
function camera(glare: { u: number; v: number; add: number; radius: number }): RgbaImage {
  const steps: CameraStep[] = [
    { kind: 'glare', at: onCard(glare.u, glare.v), radius: glare.radius, add: glare.add },
    { kind: 'blur', sigma: 1.2 },
    { kind: 'noise', grey: 3 },
    { kind: 'jpeg', quality: 70 },
  ];
  return simulateCamera(drawn, { name: 'glare by the label', steps });
}

/** Cut a box of the desk's reading frame from the full-size picture, as the desk's camera does. */
const fullResolution =
  (full: RgbaImage, k: number) =>
  (b: FrameBox): RgbaImage => {
    const x = Math.round(b.x * k);
    const y = Math.round(b.y * k);
    const w = Math.round(b.width * k);
    const h = Math.round(b.height * k);
    const data = new Uint8ClampedArray(w * h * 4);
    for (let r = 0; r < h; r++) {
      const from = ((y + r) * full.width + x) * 4;
      data.set(full.data.subarray(from, from + w * 4), r * w * 4);
    }
    return { width: w, height: h, data };
  };

describe('the label read again at full size (#299)', () => {
  it('reads a label the reading frame misses for glare, from the full-size picture', SLOW, () => {
    const full = camera({ u: 1.65, v: -0.45, add: 200, radius: 20 });
    const desk = scaledBy(full, 0.5);
    const card = readCard(desk);
    if (!card.ok) throw new Error('the card should read');
    // At the desk's reading size the QR code is lost to the glare…
    expect(locateLabel(desk, card.card.pose)).toBeNull();
    expect(checkFrame(desk, card.card)).toEqual({ ok: true, label: null });
    // …and the full-size picture shows it.
    expect(checkFrame(desk, card.card, undefined, fullResolution(full, 2))).toEqual({
      ok: true,
      label: { event: 'ECT', number: 26, day: 1, lap: 3 },
      fullSize: true,
    });
    // Its corners come back in the reading frame, on the card's header.
    const look = locateLabelFullSize(desk, card.card.pose, fullResolution(full, 2));
    expect(look.found?.corners).toHaveLength(4);
    const deskLabel = locateLabel(scaledBy(drawn, 0.5), card.card.pose);
    const near = (a: number, b: number) => Math.abs(a - b) < 4;
    look.found?.corners.forEach((c, i) => {
      expect(near(c.x, deskLabel?.corners[i]?.x ?? NaN)).toBe(true);
      expect(near(c.y, deskLabel?.corners[i]?.y ?? NaN)).toBe(true);
    });
  });

  it('says so when even the full-size picture shows no label', SLOW, () => {
    const full = simulateCamera(
      syntheticCard({
        punches: [[0]],
        width: 2560,
        height: 1920,
        columnWidth: 32,
        at: { x: 0.5, y: 0.5 },
      }),
      { name: 'plain', steps: [{ kind: 'noise', grey: 3 }] },
    );
    const desk = scaledBy(full, 0.5);
    const card = readCard(desk);
    if (!card.ok) throw new Error('the card should read');
    expect(checkFrame(desk, card.card, undefined, fullResolution(full, 2))).toEqual({
      ok: true,
      label: null,
      fullSize: false,
    });
  });

  it('doesn’t look again when the reading frame is the full size', () => {
    const desk = scaledBy(drawn, 0.5);
    const card = readCard(desk);
    if (!card.ok) throw new Error('the card should read');
    expect(locateLabelFullSize(desk, card.card.pose, (b) => fullResolution(desk, 1)(b))).toEqual({
      found: null,
    });
  });

  /** The card at the desk's reading size, its label's print patchy: this share of its dark missing. */
  function patchy(share: number): RgbaImage {
    const full = { ...drawn, data: new Uint8ClampedArray(drawn.data) };
    // A fixed run of numbers, so the same specks every time.
    let seed = 7;
    const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < full.width * full.height; i++) {
      const speck = next() < share;
      const v = full.data[i * 4] ?? 0;
      // Washed out as well: the dark no darker than mid grey.
      const c = speck ? 235 : 120 + (v * 115) / 255;
      full.data[i * 4] = full.data[i * 4 + 1] = full.data[i * 4 + 2] = c;
    }
    return scaledBy(full, 0.5);
  }

  it('reads a patchy, washed-out label once it’s softened, and says so', SLOW, () => {
    const clear = readCard(scaledBy(drawn, 0.5));
    if (!clear.ok) throw new Error('the card should read');
    const desk = patchy(0.15);
    expect(locateLabel(desk, clear.card.pose)).toBeNull();
    expect(checkFrame(desk, clear.card)).toEqual({
      ok: true,
      label: { event: 'ECT', number: 26, day: 1, lap: 3 },
      softened: true,
    });
    // Its corners come back in the reading frame, where the clear label's are.
    const at = locateLabel(scaledBy(drawn, 0.5), clear.card.pose)?.corners ?? [];
    const corners = locateLabelSoftened(desk, clear.card.pose)?.corners ?? [];
    expect(corners).toHaveLength(4);
    corners.forEach((c, i) => {
      expect(Math.hypot(c.x - (at[i]?.x ?? NaN), c.y - (at[i]?.y ?? NaN))).toBeLessThan(4);
    });
  });

  it('evens a label’s tones: its darkest black, its lightest white', () => {
    const img: RgbaImage = {
      width: 100,
      height: 1,
      data: Uint8ClampedArray.from({ length: 400 }, (_, i) => (i % 4 === 3 ? 255 : 100 + (i >> 2))),
    };
    const out = evenTones(img);
    expect(out.data[0]).toBe(0);
    expect(out.data[99 * 4]).toBe(255);
    expect(scaledBy(img, 0.5).width).toBe(50);
  });
});
