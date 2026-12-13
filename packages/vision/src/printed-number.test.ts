import { cardProfile, qrMatrix, qrPayload } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import type { RgbaImage } from './image.js';
import { scaledBy } from './label.js';
import { digitTemplates, matchDigit, readPrintedNumber } from './printed-number.js';
import { readCard, type FrameBox } from './reader.js';
import { standInDigitPictures, syntheticCard, type SyntheticCard } from './synthetic.js';

// Invented numbers only. tScore's own stand-in digits play the label's font.
const templates = digitTemplates(standInDigitPictures());

/**
 * The label's sizes below were set in widths of the column as first drawn, 9.307 mm; the real
 * VIC card's column, measured on a blank one, is 9.207 mm, so the same label is a little larger.
 */
const LABEL_SCALE = 9.307 / (cardProfile('regional-16')?.grid.on_card?.unit_mm ?? 9.307);

/** A printed label in its true proportions: a 13 mm QR, the number 17 pt beside it. */
const labelled = (number: number, qr = false, lap?: string): Partial<SyntheticCard> => ({
  ...(qr && { label: qrMatrix(qrPayload('WR1', number, 1, 1)) }),
  labelPlace: { v: -1.85 * LABEL_SCALE, top: 1.9 * LABEL_SCALE, size: 1.33 * LABEL_SCALE },
  printed: {
    number,
    u: 1.4 * LABEL_SCALE,
    v: -0.35 * LABEL_SCALE,
    height: 0.44 * LABEL_SCALE,
    ...(lap && { lap: { text: lap, share: 0.5 } }),
  },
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
    expect(r).toEqual({ number: null, others: [], lap: null });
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

  describe('the lap printed after it (#408)', () => {
    const card = (number: number, lap: string, extra: Partial<SyntheticCard> = {}) =>
      read(
        {
          punches: [],
          columnWidth: 64,
          width: 1000,
          height: 1400,
          angle: 4,
          noise: 3,
          ...labelled(number, false, lap),
          ...extra,
        },
        number === 88 ? [2] : [number, 5, 66],
      );

    it.each([
      [39, 'LAP 2', 2],
      [7, 'LAP 1', 1],
      [140, 'LAP 4', 4],
      [26, 'D2·LAP 3', 3],
      [12, 'LAP 5', 5],
    ])('reads rider %i, "%s", as lap %i', (number, text, lap) => {
      const r = card(number, text);
      expect(r.number).toBe(number);
      expect(r.lap).toBe(lap);
    });

    it('reads it on a card at an angle', () => {
      expect(card(39, 'LAP 2', { angle: -12 }).lap).toBe(2);
    });

    it('reads it at the smallest size a label prints it (6 pt)', () => {
      const r = read(
        {
          punches: [],
          columnWidth: 72,
          width: 1100,
          height: 1500,
          ...labelled(31, false),
          printed: {
            number: 31,
            u: 1.4,
            v: -0.35,
            height: 0.44,
            lap: { text: 'LAP 3', share: 0.36 },
          },
        },
        [31],
      );
      expect(r.lap).toBe(3);
    });

    it('reads no lap when there is no lap word, or the last word is not digits', () => {
      expect(card(39, '2').lap).toBeNull();
      expect(card(39, 'LAP').lap).toBeNull();
      expect(card(39, 'LAP 2X').lap).toBeNull();
    });

    it('reads no lap when its digits are too few pixels high to trust', () => {
      const r = read(
        { punches: [], columnWidth: 44, width: 900, height: 1200, ...labelled(26, false, 'LAP 2') },
        [26],
      );
      expect(r.number).toBe(26);
      expect(r.lap).toBeNull();
    });

    it('never suggests the lap as the rider', () => {
      // Rider 2 is entered; the number printed (88) isn't a rider's, so nobody is suggested.
      const r = card(88, 'LAP 2');
      expect(r.number).toBeNull();
      expect(r.lap).toBeNull();
    });

    it('never reads the wrong lap, through noise, shade and angle', () => {
      let right = 0;
      let wrong = 0;
      for (let i = 0; i < 12; i++) {
        const lap = 1 + (i % 4);
        const r = card(10 + i * 7, `LAP ${lap}`, {
          seed: i + 1,
          angle: ((i * 7) % 24) - 12,
          noise: i % 3 === 0 ? 8 : 3,
          shade: (i % 4) * 0.1,
        });
        if (r.lap === lap) right++;
        else if (r.lap !== null) wrong++;
      }
      expect(wrong).toBe(0);
      expect(right).toBeGreaterThanOrEqual(9);
    }, 60_000);
  });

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
