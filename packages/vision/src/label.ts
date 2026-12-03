/**
 * The rider label's QR code (card labels, architecture §8.1): `TS1;E=<event code>;R=<number>;
 * D=<day>;L=<lap>`. It gives identity only; the grid comes from the card itself, because labels
 * are stuck on by hand a few millimetres differently every time.
 */
import jsQR, { type QRCode } from 'jsqr';
import type { RgbaImage } from './image.js';
import type { CardPose, Point } from './reader.js';

export interface LabelId {
  readonly event: string;
  readonly number: number;
  readonly day: number;
  readonly lap: number;
}

/** Parse a label's QR text, or null if it isn't one of ours. */
export function parseLabel(text: string): LabelId | null {
  const m = /^TS1;E=([A-Z0-9][A-Z0-9-]{0,15});R=(\d{1,5});D=(\d{1,2});L=(\d{1,2})$/.exec(
    text.trim(),
  );
  if (!m) return null;
  return { event: m[1] ?? '', number: Number(m[2]), day: Number(m[3]), lap: Number(m[4]) };
}

/**
 * Look for the label's QR in the card's header area (above the column), or anywhere in the
 * frame if no pose is given. Null if there isn't a readable tScore label.
 */
export function readLabel(frame: RgbaImage, pose?: CardPose): LabelId | null {
  return locateLabel(frame, pose)?.id ?? null;
}

/** A tScore label found in the frame, and where its QR code lies (its four corners). */
export interface FoundLabel {
  readonly id: LabelId;
  readonly corners: readonly Point[];
}

/** As {@link readLabel}, with where the QR code lies in the frame. */
export function locateLabel(frame: RgbaImage, pose?: CardPose): FoundLabel | null {
  let x0 = 0;
  let y0 = 0;
  let x1 = frame.width;
  let y1 = frame.height;
  if (pose) {
    // The header: from the top of the column up about 5 column widths, the card's full width.
    const top = {
      x: pose.bottom.x + pose.up.x * pose.length,
      y: pose.bottom.y + pose.up.y * pose.length,
    };
    const corners = [-2.4, 2.9].flatMap((v) =>
      [-1, 5.5].map((u) => ({
        x: top.x + (pose.up.x * u + pose.right.x * v) * pose.width,
        y: top.y + (pose.up.y * u + pose.right.y * v) * pose.width,
      })),
    );
    x0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.x))));
    y0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.y))));
    x1 = Math.min(frame.width, Math.ceil(Math.max(...corners.map((c) => c.x))));
    y1 = Math.min(frame.height, Math.ceil(Math.max(...corners.map((c) => c.y))));
    if (x1 - x0 < 20 || y1 - y0 < 20) return null;
  }
  const w = x1 - x0;
  const h = y1 - y0;
  const crop = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const from = ((y0 + y) * frame.width + x0) * 4;
    crop.set(frame.data.subarray(from, from + w * 4), y * w * 4);
  }
  const found = jsQR(crop, w, h, { inversionAttempts: 'dontInvert' });
  const id = found && parseLabel(found.data);
  return found && id ? { id, corners: cornersOf(found, x0, y0) } : null;
}

/** A QR code's four corners in the frame, from where it lay in a crop at (x0, y0). */
function cornersOf(found: QRCode, x0: number, y0: number): Point[] {
  const l = found.location;
  return [l.topLeftCorner, l.topRightCorner, l.bottomRightCorner, l.bottomLeftCorner].map((c) => ({
    x: c.x + x0,
    y: c.y + y0,
  }));
}

/**
 * Every tScore label in the frame, up to `most` (#202): each one found is painted out and the
 * frame looked at again, so a second label is never missed for the first.
 */
export function findLabels(frame: RgbaImage, most = 3): FoundLabel[] {
  const { width: w, height: h } = frame;
  const data = new Uint8ClampedArray(frame.data);
  const out: FoundLabel[] = [];
  for (let i = 0; i < most; i++) {
    const found = jsQR(data, w, h, { inversionAttempts: 'dontInvert' });
    if (!found) break;
    const corners = cornersOf(found, 0, 0);
    const id = parseLabel(found.data);
    if (id) out.push({ id, corners });
    // Paint the code out, with a little to spare, so the next look finds another.
    const xs = corners.map((c) => c.x);
    const ys = corners.map((c) => c.y);
    const spare = 0.15 * (Math.max(...xs) - Math.min(...xs));
    const x0 = Math.max(0, Math.floor(Math.min(...xs) - spare));
    const x1 = Math.min(w, Math.ceil(Math.max(...xs) + spare));
    const y0 = Math.max(0, Math.floor(Math.min(...ys) - spare));
    const y1 = Math.min(h, Math.ceil(Math.max(...ys) + spare));
    for (let y = y0; y < y1; y++) data.fill(255, (y * w + x0) * 4, (y * w + x1) * 4);
  }
  return out;
}
