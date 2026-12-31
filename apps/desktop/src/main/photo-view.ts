import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CardPhotoView, RowReadingKept } from '../shared/ipc';

/**
 * Where a scanned card lies in its photo (#227), kept as JSON beside the photo
 * (`cards/12-1-2-….jpg` has `cards/12-1-2-….json`), so the Review queue can show the card itself.
 */

const finite = (n: unknown, max = 100_000): n is number =>
  typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max;

/** The view as sent by the scan desk, if it's a sensible one; otherwise null. */
export function photoViewOf(v: unknown): CardPhotoView | null {
  if (typeof v !== 'object' || v === null) return null;
  const x = v as Record<string, unknown>;
  const card = x.card as Record<string, unknown> | undefined;
  const corners = x.corners;
  const rows = x.rows;
  if (
    !finite(x.width) ||
    !finite(x.height) ||
    x.width <= 0 ||
    x.height <= 0 ||
    typeof card !== 'object' ||
    card === null ||
    !finite(card.width_mm, 1000) ||
    !finite(card.height_mm, 1000) ||
    card.width_mm <= 0 ||
    card.height_mm <= 0 ||
    !Array.isArray(corners) ||
    corners.length !== 4 ||
    !corners.every((p: { x?: unknown; y?: unknown }) => finite(p?.x) && finite(p.y)) ||
    !Array.isArray(rows) ||
    rows.length > 60 ||
    !rows.every((r: { top?: unknown; bottom?: unknown }) => finite(r?.top) && finite(r.bottom))
  ) {
    return null;
  }
  return {
    width: x.width,
    height: x.height,
    corners: (corners as { x: number; y: number }[]).map((p) => ({ x: p.x, y: p.y })),
    card: { width_mm: card.width_mm, height_mm: card.height_mm },
    rows: (rows as { top: number; bottom: number }[]).map((r) => ({
      top: r.top,
      bottom: r.bottom,
    })),
    ...readingOf(x.reading),
  };
}

const share = (n: unknown): n is number => finite(n, 1) && n >= 0;

/** How each row read (#285), if sent and sensible; otherwise nothing. */
function readingOf(r: unknown): { reading?: RowReadingKept[] } {
  if (!Array.isArray(r) || r.length === 0 || r.length > 60) return {};
  const rows: RowReadingKept[] = [];
  for (const row of r as Record<string, unknown>[]) {
    const { cells, threshold, from, margin } = row ?? {};
    if (
      !Array.isArray(cells) ||
      cells.length > 20 ||
      !cells.every(share) ||
      !share(threshold) ||
      (from !== 'row' && from !== 'card' && from !== 'fixed' && from !== 'hole') ||
      !finite(margin, 10)
    ) {
      return {};
    }
    rows.push({ cells: [...(cells as number[])], threshold, from, margin });
  }
  return { reading: rows };
}

/** The JSON file beside a card photo. */
const besidePhoto = (folder: string, imagePath: string) =>
  join(folder, imagePath.replace(/\.jpg$/, '.json'));

/** Keep the view beside the photo. */
export function keepPhotoView(folder: string, imagePath: string, view: CardPhotoView): void {
  writeFileSync(besidePhoto(folder, imagePath), JSON.stringify(view));
}

/** The view kept beside a photo, or null (none kept, as for cards scanned before 0.9.0). */
export function photoViewFor(folder: string, imagePath: string | null): CardPhotoView | null {
  if (!imagePath || !/^cards\/[\w.-]+\.jpg$/.test(imagePath)) return null;
  const file = besidePhoto(folder, imagePath);
  if (!existsSync(file)) return null;
  try {
    return photoViewOf(JSON.parse(readFileSync(file, 'utf8')));
  } catch {
    // Damaged: the photo is shown whole, as with none kept.
    return null;
  }
}
