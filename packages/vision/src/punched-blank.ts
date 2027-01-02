import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CardProfile } from '@tscore/core';
import { toGrey, type GreyImage, type RgbaImage } from './image.js';
import { decodePng } from './test-png.js';

// For tests: a built-in card type's shipped blank card, laid on a drawn black mat and punched in
// code with invented scores. No real card is used.

/** The blank card's picture shipped with a built-in card type. */
export function blankOf(profile: CardProfile): GreyImage {
  const file = join(
    import.meta.dirname,
    '../../../presets/card-profiles',
    profile.blank_image as string,
  );
  return toGrey(decodePng(new Uint8Array(readFileSync(file))));
}

/** A punch: section (from 1), the score punched, and how far off the cell's middle, in mm. */
export interface Punch {
  readonly section: number;
  readonly score: number;
  readonly dx?: number;
  readonly dy?: number;
}

/** How the card lies under the camera, and how the picture is taken. */
export interface PhotoOptions {
  readonly angle: number;
  /** Pixels a millimetre. */
  readonly mm: number;
  /** A hole's radius, mm. */
  readonly holeMm: number;
  readonly width?: number;
  readonly height?: number;
  /** The blank's grey as the camera sees it: its black prints dark grey, its paper off white. */
  readonly ink?: (grey: number) => number;
}

/** Where a cell's middle is on the card, mm from its top left. */
function cell(profile: CardProfile, section: number, score: number): { x: number; y: number } {
  const grid = profile.grid.on_card;
  const column = profile.columns.find((c) => c.score === score);
  if (!grid || !column) throw new Error(`${profile.id} has no place for a ${score}`);
  const up =
    grid.origin_y_mm + (profile.rows - section + 0.5) * profile.grid.row_pitch * grid.unit_mm;
  return { x: grid.origin_x_mm + column.across * grid.unit_mm, y: profile.card.height_mm - up };
}

/** The punched card on a black mat, as the desk camera sees it. */
export function photoOfPunched(
  profile: CardProfile,
  blank: GreyImage,
  punches: readonly Punch[],
  options: PhotoOptions,
): RgbaImage {
  const { angle, mm, holeMm, width = 1280, height = 960, ink = (g: number) => g } = options;
  const data = new Uint8ClampedArray(width * height * 4);
  const { width_mm: W, height_mm: H } = profile.card;
  const holes = punches.map((p) => {
    const c = cell(profile, p.section, p.score);
    return { x: c.x + (p.dx ?? 0), y: c.y + (p.dy ?? 0) };
  });
  const cos = Math.cos((angle * Math.PI) / 180);
  const sin = Math.sin((angle * Math.PI) / 180);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      // The frame's pixel on the card, in mm from its top left (the card in the middle, turned).
      const fx = (px - width / 2) / mm;
      const fy = (py - height / 2) / mm;
      const x = fx * cos + fy * sin + W / 2;
      const y = -fx * sin + fy * cos + H / 2;
      let v = 8;
      const onCard = x >= 0 && y >= 0 && x < W && y < H;
      if (onCard && !holes.some((h) => (h.x - x) ** 2 + (h.y - y) ** 2 < holeMm ** 2)) {
        const bx = Math.min(blank.width - 1, Math.floor((x / W) * blank.width));
        const by = Math.min(blank.height - 1, Math.floor((y / H) * blank.height));
        v = ink(blank.data[by * blank.width + bx] ?? 0);
      }
      const at = (py * width + px) * 4;
      data[at] = data[at + 1] = data[at + 2] = v;
      data[at + 3] = 255;
    }
  }
  return { width, height, data };
}
