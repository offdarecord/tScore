import type { CardProfile } from '@tscore/core';
import {
  cornersFromPose,
  CORNER_ORDER,
  homography,
  project,
  rowCentresMm,
  type CardPose,
  type RowReading,
} from '@tscore/vision';
import type { CardPhotoView } from '../../../shared/ipc';

/**
 * Where a read card lies in the frame it was read from (#227): its corners, and each section's
 * row on the card, so the Review queue can show the card straightened with the rows in question
 * ringed. Null when the card type doesn't say where its grid sits on the card.
 */
export function photoView(
  pose: CardPose,
  profile: CardProfile,
  frame: { readonly width: number; readonly height: number },
  read: readonly RowReading[] = [],
): CardPhotoView | null {
  const corners = cornersFromPose(pose, profile);
  const onCard = profile.grid.on_card;
  if (!corners || !onCard || !(frame.width > 0) || !(frame.height > 0)) return null;
  const H = profile.card.height_mm;
  const half = (pose.pitch * onCard.unit_mm) / 2;
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    width: frame.width,
    height: frame.height,
    corners: CORNER_ORDER.map((n) => ({ x: round(corners[n].x), y: round(corners[n].y) })),
    card: { width_mm: profile.card.width_mm, height_mm: H },
    rows: rowCentresMm(pose, profile).map((c) => ({
      top: round(Math.max(0, H - c - half)),
      bottom: round(Math.min(H, H - c + half)),
    })),
    // How each row read (#285), so real cards can tune the reader later.
    ...(read.length > 0 && {
      reading: read.map((r) => ({
        cells: r.darkness.map((d) => Math.round(d * 1000) / 1000),
        threshold: Math.round((r.threshold?.value ?? 0) * 1000) / 1000,
        from: r.threshold?.source ?? 'fixed',
        margin: Math.round(r.margin * 1000) / 1000,
      })),
    }),
  };
}

/** Pixels per millimetre for the straightened card: about as sharp as the photo holds. */
export function straightScale(view: CardPhotoView, photoWidth: number): number {
  const s = photoWidth / view.width;
  const [tl, tr, br, bl] = view.corners;
  if (!tl || !tr || !br || !bl) return 6;
  const tall = Math.max(Math.hypot(tl.x - bl.x, tl.y - bl.y), Math.hypot(tr.x - br.x, tr.y - br.y));
  const wide = Math.max(Math.hypot(tl.x - tr.x, tl.y - tr.y), Math.hypot(bl.x - br.x, bl.y - br.y));
  const px = Math.max((tall * s) / view.card.height_mm, (wide * s) / view.card.width_mm);
  return Math.min(16, Math.max(4, px));
}

/**
 * The card straightened out of its photo, upright, in colour (#227). Null if the corners don't
 * make a card shape or the photo can't be drawn.
 */
export function straightenPhoto(
  photo: HTMLImageElement,
  view: CardPhotoView,
): HTMLCanvasElement | null {
  const sw = photo.naturalWidth;
  const sh = photo.naturalHeight;
  if (!sw || !sh) return null;
  const s = sw / view.width;
  const px = straightScale(view, sw);
  const { width_mm: W, height_mm: H } = view.card;
  // Card millimetres (from the top-left corner, down) to the photo's pixels.
  const toPhoto = homography(
    [
      { x: 0, y: 0 },
      { x: W, y: 0 },
      { x: W, y: H },
      { x: 0, y: H },
    ],
    view.corners.map((p) => ({ x: p.x * s, y: p.y * s })),
  );
  if (!toPhoto) return null;
  const src = document.createElement('canvas');
  src.width = sw;
  src.height = sh;
  const sc = src.getContext('2d', { willReadFrequently: true });
  if (!sc) return null;
  sc.drawImage(photo, 0, 0);
  const from = sc.getImageData(0, 0, sw, sh).data;
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(W * px));
  out.height = Math.max(1, Math.round(H * px));
  const oc = out.getContext('2d');
  if (!oc) return null;
  const img = oc.createImageData(out.width, out.height);
  const to = img.data;
  for (let y = 0; y < out.height; y++) {
    for (let x = 0; x < out.width; x++) {
      const p = project(toPhoto, { x: (x + 0.5) / px, y: (y + 0.5) / px });
      const o = (y * out.width + x) * 4;
      // Bilinear, so holes keep their edges.
      const fx = p.x - 0.5;
      const fy = p.y - 0.5;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      if (x0 < 0 || y0 < 0 || x0 + 1 >= sw || y0 + 1 >= sh) {
        to[o + 3] = 255;
        continue;
      }
      const ax = fx - x0;
      const ay = fy - y0;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + sw * 4;
      const i11 = i01 + 4;
      for (let c = 0; c < 3; c++) {
        const top = (from[i00 + c] ?? 0) * (1 - ax) + (from[i10 + c] ?? 0) * ax;
        const bottom = (from[i01 + c] ?? 0) * (1 - ax) + (from[i11 + c] ?? 0) * ax;
        to[o + c] = top * (1 - ay) + bottom * ay;
      }
      to[o + 3] = 255;
    }
  }
  oc.putImageData(img, 0, 0);
  return out;
}
