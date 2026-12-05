import { readFileSync } from 'node:fs';
import { qrMatrix, qrPayload, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { cardOutline, checkFrame, inside } from './frame-checks.js';
import type { RgbaImage } from './image.js';
import { readCard, type CardReading } from './reader.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';

// Synthetic frames only: invented riders and scores, drawn in code (#202).

const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 0, 0, 2];
const label = (lap: number) => qrMatrix(qrPayload('EX', 7, 1, lap));
const SIZE = { width: 1100, height: 960, columnWidth: 40 } as const;

function card(extra: Partial<SyntheticCard> = {}): RgbaImage {
  return syntheticCard({ punches: scores.map((s) => [s]), ...SIZE, ...extra });
}

/** Two drawn cards in one frame: each lies on the dark mat, so the lighter pixel is the card. */
function together(a: RgbaImage, b: RgbaImage): RgbaImage {
  const data = new Uint8ClampedArray(a.data.length);
  for (let i = 0; i < data.length; i++) data[i] = Math.max(a.data[i] ?? 0, b.data[i] ?? 0);
  return { width: a.width, height: a.height, data };
}

/** A label stuck on the mat by itself, its top left corner at (x, y), `module` pixels a square. */
function labelOnMat(frame: RgbaImage, lap: number, x: number, y: number, module = 5): RgbaImage {
  const data = new Uint8ClampedArray(frame.data);
  const m = label(lap);
  const quiet = 2;
  const n = m.length + quiet * 2;
  for (let j = 0; j < n * module; j++) {
    for (let i = 0; i < n * module; i++) {
      const mx = Math.floor(i / module) - quiet;
      const my = Math.floor(j / module) - quiet;
      const dark = m[my]?.[mx] ?? false;
      const p = ((y + j) * frame.width + x + i) * 4;
      data.fill(dark ? 20 : 235, p, p + 3);
    }
  }
  return { width: frame.width, height: frame.height, data };
}

function read(frame: RgbaImage): CardReading {
  const r = readCard(frame);
  if (!r.ok) throw new Error(`no card: ${r.reason}`);
  return r.card;
}

const REGIONAL = JSON.parse(
  readFileSync(new URL('../../../presets/card-profiles/regional-16.json', import.meta.url), 'utf8'),
) as CardProfile;

describe('one card at a time (#202)', () => {
  it('passes a card alone in dim, uneven light, as its card type', () => {
    const frame = card({ label: label(1), shade: 0.5, paper: 200, noise: 18, seed: 7, angle: -6 });
    expect(checkFrame(frame, read(frame), REGIONAL)).toMatchObject({ ok: true });
  });

  it('refuses two cards side by side as its card type too', () => {
    const frame = together(card({ at: { x: 0.3, y: 0.55 } }), card({ at: { x: 0.72, y: 0.5 } }));
    expect(checkFrame(frame, read(frame), REGIONAL)).toEqual({ ok: false, reason: 'MANY_CARDS' });
  });

  it('passes a card alone on the mat, with its own label as its identity', () => {
    const frame = card({ label: label(3), at: { x: 0.5, y: 0.55 }, angle: 5 });
    expect(checkFrame(frame, read(frame))).toEqual({
      ok: true,
      label: { event: 'EX', number: 7, day: 1, lap: 3 },
    });
  });

  it('passes a card with the table showing below a small mat, with its label (#271)', () => {
    // A 4:3 picture shows the table along the bottom, from corner to corner: not a second card.
    const frame = syntheticCard({
      punches: scores.slice(0, 10).map((s) => [s]),
      label: qrMatrix(qrPayload('EX', 7, 1, 1)),
      width: 640,
      height: 900,
      columnWidth: 36,
      angle: 3,
      background: (_x, y) => (y > 850 ? [200, 190, 175] : [22, 22, 22]),
    });
    expect(checkFrame(frame, read(frame), REGIONAL)).toEqual({
      ok: true,
      label: { event: 'EX', number: 7, day: 1, lap: 1 },
    });
  });

  it('still refuses a second card cut off by the bottom of the picture', () => {
    const frame = together(card({ at: { x: 0.3, y: 0.5 } }), card({ at: { x: 0.75, y: 0.85 } }));
    expect(checkFrame(frame, read(frame), REGIONAL)).toEqual({ ok: false, reason: 'MANY_CARDS' });
  });

  it('passes a card with no label, with no identity', () => {
    const frame = card({ angle: -4 });
    expect(checkFrame(frame, read(frame))).toEqual({ ok: true, label: null });
  });

  it('places the outline round the card read', () => {
    const frame = card({ at: { x: 0.5, y: 0.55 } });
    const outline = cardOutline(read(frame).pose);
    // The card's middle is inside; the mat beside it isn't.
    expect(inside({ x: 550, y: 528 }, outline)).toBe(true);
    expect(inside({ x: 400, y: 528 }, outline)).toBe(false);
    expect(inside({ x: 700, y: 528 }, outline)).toBe(false);
  });

  it('refuses two cards side by side, each with its label', () => {
    const frame = together(
      card({ label: label(3), at: { x: 0.3, y: 0.55 } }),
      card({ label: label(2), at: { x: 0.72, y: 0.55 }, angle: 6 }),
    );
    expect(checkFrame(frame, read(frame))).toMatchObject({ ok: false });
  });

  it('refuses two cards side by side, neither labelled', () => {
    const frame = together(card({ at: { x: 0.3, y: 0.55 } }), card({ at: { x: 0.72, y: 0.5 } }));
    expect(checkFrame(frame, read(frame))).toEqual({ ok: false, reason: 'MANY_CARDS' });
  });

  it('refuses a second card cut off by the edge of the picture', () => {
    const frame = together(
      card({ label: label(3), at: { x: 0.4, y: 0.55 } }),
      card({ label: label(2), at: { x: 0.97, y: 0.55 } }),
    );
    expect(checkFrame(frame, read(frame))).toMatchObject({ ok: false });
  });

  it('refuses a card read whose label is on the card beside it', () => {
    const bare = card({ at: { x: 0.3, y: 0.55 } });
    const frame = together(bare, card({ label: label(3), at: { x: 0.72, y: 0.55 } }));
    expect(checkFrame(frame, read(bare))).toMatchObject({ ok: false });
  });

  it('refuses a label lying on the mat beside the card, not on it', () => {
    const frame = labelOnMat(card({ at: { x: 0.4, y: 0.55 } }), 3, 780, 300);
    expect(checkFrame(frame, read(frame))).toEqual({ ok: false, reason: 'LABEL_OFF_CARD' });
  });

  it('refuses two labels, one on the card and one on the mat', () => {
    const frame = labelOnMat(card({ label: label(3), at: { x: 0.4, y: 0.55 } }), 2, 780, 300);
    expect(checkFrame(frame, read(frame))).toEqual({ ok: false, reason: 'MANY_LABELS' });
  });

  it('is not fooled by a hand by the card', () => {
    // Skin is light but coloured: not a second card.
    const frame = card({ label: label(3), at: { x: 0.4, y: 0.55 } });
    const data = new Uint8ClampedArray(frame.data);
    for (let y = 400; y < 900; y++) {
      for (let x = 760; x < 1000; x++) data.set([215, 160, 125], (y * frame.width + x) * 4);
    }
    const withHand = { ...frame, data };
    expect(checkFrame(withHand, read(withHand))).toMatchObject({ ok: true });
  });
});
