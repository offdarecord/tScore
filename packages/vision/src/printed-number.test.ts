import { qrMatrix, qrPayload } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import type { RgbaImage } from './image.js';
import { scaledBy } from './label.js';
import { digitTemplates, matchDigit, readPrintedNumber } from './printed-number.js';
import { readCard, type FrameBox } from './reader.js';
import { standInDigitPictures, syntheticCard, type SyntheticCard } from './synthetic.js';

// Invented numbers only. tScore's own stand-in digits play the label's font.
const templates = digitTemplates(standInDigitPictures());

/** A printed label in its true proportions: a 13 mm QR, the number 17 pt beside it. */
const labelled = (number: number, qr = false): Partial<SyntheticCard> => ({
  ...(qr && { label: qrMatrix(qrPayload('WR1', number, 1, 1)) }),
  labelPlace: { v: -1.85, top: 2.1, size: 1.33 },
  printed: { number, u: 1.62, v: -0.35, height: 0.44 },
});

function read(card: SyntheticCard, riders: readonly number[]) {
  const frame = syntheticCard(card);
  const r = readCard(frame);
  if (!r.ok) throw new Error(`card not read: ${r.reason}`);
  return readPrintedNumber(frame, r.card.pose, templates, new Set(riders));
}

describe("the rider's printed number (#299)", () => {
  it('matches each stand-in digit to itself, clearly', () => {
    for (const t of templates) {
      const m = matchDigit(t, templates);
      expect(m?.digit).toBe(t.digit);
      expect(m?.margin).toBeGreaterThan(0.1);
    }
  });

  it.each([0, -10, 15])('reads the number on a label with no QR, card at %i°', (angle) => {
    const r = read(
      { punches: [], angle, columnWidth: 44, width: 900, height: 1200, ...labelled(26) },
      [7, 26, 140],
    );
    expect(r.number).toBe(26);
  });

  it.each([1, 8, 10, 38, 147, 256, 9, 1093])('reads %i', (number) => {
    const r = read(
      { punches: [], columnWidth: 40, width: 800, height: 1100, angle: 3, ...labelled(number) },
      [number, 5, 66],
    );
    expect(r.number).toBe(number);
  });

  it('reads it beside a QR code too', () => {
    const r = read(
      { punches: [], columnWidth: 44, width: 900, height: 1200, ...labelled(31, true) },
      [31],
    );
    expect(r.number).toBe(31);
  });

  it("suggests no number that isn't a rider's", () => {
    const r = read(
      { punches: [], columnWidth: 44, width: 900, height: 1200, ...labelled(26) },
      [7, 62],
    );
    expect(r.number).toBeNull();
    expect(r.others).toEqual([26]);
  });

  it('finds nothing on a card with no label', () => {
    const r = read({ punches: [], columnWidth: 44, width: 900, height: 1200 }, [1, 2, 3]);
    expect(r).toEqual({ number: null, others: [] });
  });

  it('never suggests the wrong rider, through noise, shade, lean and small cards', () => {
    let right = 0;
    let wrong = 0;
    const riders = Array.from({ length: 200 }, (_, i) => i + 1);
    for (let i = 0; i < 16; i++) {
      const number = 1 + ((i * 37) % 200);
      const card: SyntheticCard = {
        punches: [],
        seed: i + 1,
        angle: ((i * 7) % 30) - 15,
        columnWidth: 30 + (i % 4) * 6,
        width: 800,
        height: 1000,
        noise: i % 3 === 0 ? 8 : 3,
        shade: (i % 5) * 0.1,
        lean: i % 4 === 1 ? 0.01 : 0,
        ...labelled(number, i % 2 === 0),
      };
      const r = read(card, riders);
      if (r.number === number) right++;
      else if (r.number !== null) wrong++;
    }
    expect(wrong).toBe(0);
    expect(right).toBeGreaterThanOrEqual(13);
  }, 60_000);

  it("reads small digits from the camera's full-size picture", () => {
    const card: SyntheticCard = {
      punches: [],
      columnWidth: 48,
      width: 960,
      height: 1280,
      angle: 5,
      noise: 3,
      ...labelled(58),
    };
    const big = syntheticCard(card);
    const frame = scaledBy(big, 0.4);
    const r = readCard(frame);
    if (!r.ok) throw new Error('card not read');
    const k = big.width / frame.width;
    const full = (box: FrameBox): RgbaImage => {
      const x0 = Math.round(box.x * k);
      const y0 = Math.round(box.y * k);
      const w = Math.min(big.width - x0, Math.round(box.width * k));
      const h = Math.min(big.height - y0, Math.round(box.height * k));
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) {
        const from = ((y0 + y) * big.width + x0) * 4;
        data.set(big.data.subarray(from, from + w * 4), y * w * 4);
      }
      return { width: w, height: h, data };
    };
    const riders = new Set([58, 3]);
    expect(readPrintedNumber(frame, r.card.pose, templates, riders, full).number).toBe(58);
  });
});
