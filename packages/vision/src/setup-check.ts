/**
 * The picture a maintainer checks a card type by (#515): its straightened blank card with a
 * circle on every cell the reader will look at, so a misplaced row or column shows at a glance.
 * Pure: no files.
 */
import type { GreyImage, RgbaImage } from './image.js';
import { TEACH_PX_PER_MM, type CardSize, type TeachColumn, type TeachGrid } from './teach.js';

export interface CheckLayout {
  readonly card: CardSize;
  readonly rows: number;
  readonly grid: TeachGrid;
  readonly columns: readonly TeachColumn[];
  /** The radius of the area read in each cell. */
  readonly cell_mm: number;
}

/** Each cell's centre on the straightened card, in pixels: rows top to bottom, columns left to right. */
export function cellCentres(
  layout: CheckLayout,
  px = TEACH_PX_PER_MM,
): { x: number; y: number }[][] {
  const { card, rows, grid, columns } = layout;
  const top = (card.height_mm - grid.origin_y_mm - (rows - 0.5) * grid.row_mm) * px;
  const across = [...columns].sort((a, b) => a.x_mm - b.x_mm);
  return Array.from({ length: rows }, (_, r) =>
    across.map((c) => ({ x: c.x_mm * px, y: top + r * grid.row_mm * px })),
  );
}

/** The blank card in grey, with a red ring round every cell read. */
export function drawLayout(straight: GreyImage, layout: CheckLayout): RgbaImage {
  const { width, height } = straight;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const v = straight.data[i] ?? 0;
    data.set([v, v, v, 255], i * 4);
  }
  const radius = Math.max(3, layout.cell_mm * TEACH_PX_PER_MM);
  for (const row of cellCentres(layout)) {
    for (const { x, y } of row) {
      for (let a = 0; a < 360; a += 2) {
        for (const r of [radius, radius + 1]) {
          const px = Math.round(x + r * Math.cos((a * Math.PI) / 180));
          const py = Math.round(y + r * Math.sin((a * Math.PI) / 180));
          if (px >= 0 && py >= 0 && px < width && py < height) {
            data.set([220, 0, 0, 255], (py * width + px) * 4);
          }
        }
      }
    }
  }
  return { width, height, data };
}
