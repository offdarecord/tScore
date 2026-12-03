import { qrMatrix, qrPayload } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import type { RgbaImage } from './image.js';
import { readCard, REGIONAL_16, SMALL_COLUMN, type CardReading, type FrameBox } from './reader.js';
import { leanFor, syntheticCard, type SyntheticCard } from './synthetic.js';

// Synthetic cards only: a 15-row card in the Tasmanian layout (two-digit section numbers right
// across the column, a short header, a Total box below), drawn in code. No real card is used.

const VALUES = REGIONAL_16.values;
/** A card type for the 15-row card. */
const FIFTEEN = { ...REGIONAL_16, id: 'fifteen', rows: 15 };
/** The 15-row card's layout. */
const LAYOUT: Partial<SyntheticCard> = {
  digitWidth: 1,
  narrowSingles: true,
  header: 0.7,
  footerLine: 1.5,
  width: 1280,
  height: 720,
};
/** Its black column as a camera sees it at the desk: dark grey on a black mat, white paper. */
const GREY = { columnInk: 60, mat: 5, paper: 240 } as const;

/** Repeatable scores for a card. */
function scores(seed: number, rows = 15): number[] {
  let s = seed * 4517;
  const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  return Array.from({ length: rows }, () => VALUES[Math.floor(next() * VALUES.length)]!);
}

const punched = (truth: readonly number[]) => truth.map((v) => [v]);
const wrongRows = (card: CardReading, truth: readonly (number | null)[]) =>
  card.rows.filter((r, i) => r.value !== null && r.value !== truth[i]).length;

/** Poses at the desk: column 30 to 40 pixels wide in a 1280 frame, turned and leaning. */
const POSES: Partial<SyntheticCard>[] = [
  { columnWidth: 32 },
  { columnWidth: 30, angle: -8, at: { x: 0.4, y: 0.5 } },
  { columnWidth: 36, angle: 6, noise: 8 },
  { columnWidth: 34, angle: 3, lean: leanFor(0.93, 15), noise: 4 },
  { columnWidth: 38, angle: -4, lean: leanFor(1.1, 15) },
  { columnWidth: 32, angle: 10, lean: leanFor(0.9, 15), noise: 6, at: { x: 0.6, y: 0.5 } },
];

describe('a 15-row card in the Tasmanian layout', () => {
  it('finds a black column that prints dark grey on camera, in every pose (#208)', () => {
    POSES.forEach((pose, i) => {
      const truth = scores(i + 1);
      const frame = syntheticCard(
        { punches: punched(truth), ...LAYOUT, ...GREY, ...pose, seed: i + 1 },
        FIFTEEN,
      );
      const r = readCard(frame, FIFTEEN);
      if (!r.ok) throw new Error(`pose ${i}: ${r.reason}`);
      expect(r.card.rows).toHaveLength(15);
      expect(wrongRows(r.card, truth)).toBe(0);
    });
  }, 120_000);

  it('never finds a card on the bare mat (#208)', () => {
    for (const mat of [5, 22]) {
      for (const noise of [0, 8, 16]) {
        const frame = syntheticCard({
          punches: [],
          at: { x: 5, y: 5 },
          mat,
          noise,
          seed: noise + 1,
          width: 1280,
          height: 720,
        });
        expect(readCard(frame).ok).toBe(false);
        expect(readCard(frame, FIFTEEN).ok).toBe(false);
      }
    }
  }, 60_000);

  it('is never read by the regional card type, however it lies (#204)', () => {
    const leans = [1, 0.85, 0.93, 1.1, 1.15];
    let read = 0;
    let tried = 0;
    for (const ink of [{}, GREY]) {
      leans.forEach((change, i) => {
        for (const pose of [
          { columnWidth: 40 },
          { columnWidth: 30, angle: -7, noise: 6 },
          { columnWidth: 44, angle: 5, width: 1000, height: 1300 },
        ]) {
          const frame = syntheticCard(
            {
              punches: punched(scores(i + 7)),
              ...LAYOUT,
              ...ink,
              lean: change === 1 ? 0 : leanFor(change, 15),
              seed: i + 3,
              ...pose,
            },
            FIFTEEN,
          );
          tried++;
          if (readCard(frame).ok) read++;
        }
      });
    }
    expect(tried).toBe(30);
    expect(read).toBe(0);
  }, 240_000);

  it('is read only with its own 15 rows, with a line written above the header (#210)', () => {
    for (const [i, headerLine] of [0.6, 1, 1.4].entries()) {
      const truth = scores(i + 20);
      const frame = syntheticCard(
        {
          punches: punched(truth),
          ...LAYOUT,
          headerLine,
          columnWidth: 34,
          angle: i * 4 - 4,
          seed: i,
        },
        FIFTEEN,
      );
      const r = readCard(frame, FIFTEEN);
      if (!r.ok) throw new Error(`line at ${headerLine}: ${r.reason}`);
      expect(r.card.rows).toHaveLength(15);
      expect(wrongRows(r.card, truth)).toBe(0);
    }
  }, 60_000);

  it('reads a card with a label stuck over its header (#206, like card 22-1-1)', () => {
    // On the black mat, a rider's label covering part of the header, holes at 5 3 3 3 2 5 5 in
    // the first seven sections and none below.
    const truth = [5, 3, 3, 3, 2, 5, 5];
    const label = qrMatrix(qrPayload('TAS', 22, 1, 1));
    for (const [i, labelOver] of [0, 0.2, 0.3].entries()) {
      for (const pose of [{ columnWidth: 34 }, { columnWidth: 40, angle: -5, noise: 6 }]) {
        const frame = syntheticCard(
          { punches: punched(truth), label, labelOver, ...LAYOUT, mat: 5, seed: i, ...pose },
          FIFTEEN,
        );
        const r = readCard(frame, FIFTEEN);
        if (!r.ok) throw new Error(`label over ${labelOver}: ${r.reason}`);
        expect(r.card.rows.slice(0, 7).map((row) => row.value)).toEqual(truth);
        expect(r.card.rows.slice(7).every((row) => row.flag === 'NO_PUNCH')).toBe(true);
      }
    }
  }, 60_000);
});

/** A picture shrunk by a whole factor, each pixel the average of the ones it covers. */
function shrunk(img: RgbaImage, f: number): RgbaImage {
  const w = Math.floor(img.width / f);
  const h = Math.floor(img.height / f);
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        for (let dy = 0; dy < f; dy++) {
          for (let dx = 0; dx < f; dx++)
            sum += img.data[((y * f + dy) * img.width + x * f + dx) * 4 + c] ?? 0;
        }
        data[(y * w + x) * 4 + c] = sum / (f * f);
      }
    }
  }
  return { width: w, height: h, data };
}

/** A camera's slight blur, as a small card in a scaled-down frame shows it. */
function blurred(img: RgbaImage): RgbaImage {
  const { width: w, height: h } = img;
  const data = new Uint8ClampedArray(img.data.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      for (let c = 0; c < 4; c++) {
        let sum = 0;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = x + dx;
            const yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            sum += img.data[(yy * w + xx) * 4 + c] ?? 0;
            n++;
          }
        }
        data[(y * w + x) * 4 + c] = sum / n;
      }
    }
  }
  return { width: w, height: h, data };
}

/** Part of a full-resolution picture, `f` times the frame's size. */
function cut(img: RgbaImage, box: FrameBox, f: number): RgbaImage {
  const x0 = Math.round(box.x * f);
  const y0 = Math.round(box.y * f);
  const w = Math.min(img.width - x0, Math.round(box.width * f));
  const h = Math.min(img.height - y0, Math.round(box.height * f));
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const from = ((y0 + y) * img.width + x0) * 4;
    data.set(img.data.subarray(from, from + w * 4), y * w * 4);
  }
  return { width: w, height: h, data };
}

describe('a card small in the frame (#206)', () => {
  it('is read again from the full-resolution picture, more clearly', () => {
    // The camera's picture is twice the frame's size; in the frame the column is 16 pixels
    // wide, and the holes are a little off their cells' centres.
    let without = 0;
    let withFull = 0;
    let sharperRows = 0;
    let plainRows = 0;
    for (const seed of [1, 2, 3]) {
      const truth = scores(seed + 40);
      const full = syntheticCard(
        {
          punches: punched(truth),
          ...LAYOUT,
          width: 1920,
          height: 1080,
          columnWidth: 32,
          mat: 5,
          noise: 4,
          seed,
          angle: seed * 3 - 6,
          holeOffset: { du: 0.05, dv: 0.05 },
        },
        FIFTEEN,
      );
      const frame = blurred(shrunk(full, 2));
      const plain = readCard(frame, FIFTEEN);
      const asked: FrameBox[] = [];
      const sharper = readCard(frame, FIFTEEN, undefined, {
        fullResolution: (box) => {
          asked.push(box);
          return cut(full, box, 2);
        },
      });
      expect(asked.length).toBe(1);
      if (plain.ok) {
        without++;
        expect(wrongRows(plain.card, truth)).toBe(0);
        plainRows += plain.card.rows.filter((r) => r.value !== null).length;
        expect(plain.card.pose.width).toBeLessThan(SMALL_COLUMN);
      }
      if (!sharper.ok) throw new Error(`seed ${seed}: ${sharper.reason}`);
      withFull++;
      expect(wrongRows(sharper.card, truth)).toBe(0);
      sharperRows += sharper.card.rows.filter((r) => r.value !== null).length;
      // Placed in the frame's own pixels.
      expect(sharper.card.pose.width).toBeGreaterThan(14);
      expect(sharper.card.pose.width).toBeLessThan(18);
    }
    expect(withFull).toBe(3);
    expect(withFull).toBeGreaterThan(without);
    expect(sharperRows).toBeGreaterThan(plainRows);
  }, 120_000);

  it('is not read again when the card is large in the frame', () => {
    const frame = syntheticCard(
      { punches: punched(scores(9)), ...LAYOUT, columnWidth: 36 },
      FIFTEEN,
    );
    let asked = 0;
    const r = readCard(frame, FIFTEEN, undefined, {
      fullResolution: () => {
        asked++;
        return null;
      },
    });
    expect(r.ok).toBe(true);
    expect(asked).toBe(0);
  }, 30_000);
});
