import type { CardProfile } from '@tscore/core';
import {
  cornersFromPose,
  CORNER_ORDER,
  rowCentresMm,
  straightenColour,
  straightScale as scaleFor,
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
  return scaleFor(
    view.corners.map((p) => ({ x: p.x * s, y: p.y * s })),
    view.card,
  );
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
  const src = document.createElement('canvas');
  src.width = sw;
  src.height = sh;
  const sc = src.getContext('2d', { willReadFrequently: true });
  if (!sc) return null;
  sc.drawImage(photo, 0, 0);
  const straight = straightenColour(
    { width: sw, height: sh, data: sc.getImageData(0, 0, sw, sh).data },
    view.corners.map((p) => ({ x: p.x * s, y: p.y * s })),
    view.card,
    straightScale(view, sw),
  );
  if (!straight) return null;
  const out = document.createElement('canvas');
  out.width = straight.width;
  out.height = straight.height;
  const oc = out.getContext('2d');
  if (!oc) return null;
  const img = oc.createImageData(out.width, out.height);
  img.data.set(straight.data);
  oc.putImageData(img, 0, 0);
  return out;
}
