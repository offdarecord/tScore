/**
 * How light a card's paper is in the picture, for the log: its commonest level, and how much of
 * the paper sits on it. Paper burnt out to white has lost its detail, so a large share is on one
 * level; and it still is when the camera darkens its picture afterwards, which the paper's level
 * alone, and the brightness the camera reports, both hide.
 *
 * On real cards: 0.08 to 0.2 in good light, 0.35 to 0.7 burnt out. Nothing is decided from it.
 */
import type { RgbaImage } from './image.js';
import type { CardPose } from './reader.js';

export interface PaperLevel {
  /** The commonest level (0–255), in the colour that's flattest. */
  readonly level: number;
  /** The share of the paper within one level of it, 0 to 1. */
  readonly flat: number;
}

/** Between samples, in column widths. */
const STEP = 0.03;
/** The paper looked at: beside the column on both sides, from this far out to this far. */
const FROM = 0.6;
const TO = 1.8;

export function paperLevel(frame: RgbaImage, pose: CardPose): PaperLevel | null {
  const { width: w, height: h, data } = frame;
  const counts = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
  let n = 0;
  const rows = Math.floor(pose.length / pose.width / STEP);
  const across = Math.floor((TO - FROM) / STEP);
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j <= across; j++) {
      for (const side of [-1, 1]) {
        const u = i * STEP * pose.width;
        const v = side * (FROM + j * STEP) * pose.width;
        const x = Math.round(pose.bottom.x + pose.up.x * u - pose.up.y * v);
        const y = Math.round(pose.bottom.y + pose.up.y * u + pose.up.x * v);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const at = (y * w + x) * 4;
        counts.forEach((c, k) => {
          const level = data[at + k] ?? 0;
          c[level] = (c[level] ?? 0) + 1;
        });
        n++;
      }
    }
  }
  if (n === 0) return null;
  let best = { level: 0, count: 0 };
  for (const c of counts) {
    for (let g = 0; g < 256; g++) {
      const count = (c[g - 1] ?? 0) + (c[g] ?? 0) + (c[g + 1] ?? 0);
      if (count > best.count) best = { level: g, count };
    }
  }
  return { level: best.level, flat: Math.round((best.count / n) * 100) / 100 };
}
