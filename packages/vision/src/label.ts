/**
 * The rider label's QR code (card labels, architecture §8.1): `T2/<event code>/<number>/<day>/
 * <lap>`, or `<first>-<last>` for the lap on a card holding two (#513). Labels printed up to
 * 0.9.17 say `TS1;E=<event code>;R=<number>;D=<day>;L=<lap>`, and still read (ADR 0022). It gives
 * identity only; the grid comes from the card itself, because labels are stuck on by hand a few
 * millimetres differently every time.
 */
import jsQR, { type QRCode } from 'jsqr';
import type { RgbaImage } from './image.js';
import type { CardPose, FrameBox, Point } from './reader.js';

export interface LabelId {
  readonly event: string;
  readonly number: number;
  readonly day: number;
  /** The card's first lap. */
  readonly lap: number;
  /** The card's last lap, on a card holding two laps (#513). */
  readonly lastLap?: number;
}

/** The two label texts: `TS1;…` on labels printed up to 0.9.17, and the shorter `T2/…` since. */
const TEXTS = [
  /^TS1;E=([A-Z0-9][A-Z0-9-]{0,15});R=(\d{1,5});D=(\d{1,2});L=(\d{1,2})(?:-(\d{1,2}))?$/,
  /^T2\/([A-Z0-9][A-Z0-9-]{0,15})\/(\d{1,5})\/(\d{1,2})\/(\d{1,2})(?:-(\d{1,2}))?$/,
];

/** Parse a label's QR text, old or new, or null if it isn't one of ours. */
export function parseLabel(text: string): LabelId | null {
  const tidy = text.trim();
  const m = TEXTS.map((t) => t.exec(tidy)).find((found) => found !== null);
  if (!m) return null;
  const id = { event: m[1] ?? '', number: Number(m[2]), day: Number(m[3]), lap: Number(m[4]) };
  if (m[5] === undefined) return id;
  const lastLap = Number(m[5]);
  return lastLap > id.lap ? { ...id, lastLap } : null;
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

/**
 * The card's header, where its label is stuck: from the top of the column up about 5 column
 * widths, the card's full width; as a box in the frame. Null if it's too small to hold one.
 */
export function headerBox(
  frame: { width: number; height: number },
  pose: CardPose,
): FrameBox | null {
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
  const x0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.x))));
  const y0 = Math.max(0, Math.floor(Math.min(...corners.map((c) => c.y))));
  const x1 = Math.min(frame.width, Math.ceil(Math.max(...corners.map((c) => c.x))));
  const y1 = Math.min(frame.height, Math.ceil(Math.max(...corners.map((c) => c.y))));
  if (x1 - x0 < 20 || y1 - y0 < 20) return null;
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** A picture's pixels, as the QR reader takes them. */
function clamped(img: RgbaImage): Uint8ClampedArray {
  const d = img.data;
  return d instanceof Uint8ClampedArray
    ? d
    : new Uint8ClampedArray(d.buffer, d.byteOffset, d.length);
}

/** Part of a picture. */
export function cropOf(
  frame: RgbaImage,
  box: FrameBox,
): { width: number; height: number; data: Uint8ClampedArray } {
  const { x: x0, y: y0, width: w, height: h } = box;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const from = ((y0 + y) * frame.width + x0) * 4;
    data.set(frame.data.subarray(from, from + w * 4), y * w * 4);
  }
  return { width: w, height: h, data };
}

/** As {@link readLabel}, with where the QR code lies in the frame. */
export function locateLabel(frame: RgbaImage, pose?: CardPose): FoundLabel | null {
  const box = pose ? headerBox(frame, pose) : { x: 0, y: 0, ...frame };
  if (!box) return null;
  const crop = cropOf(frame, box);
  const found = jsQR(crop.data, crop.width, crop.height, { inversionAttempts: 'dontInvert' });
  const id = found && parseLabel(found.data);
  return found && id ? { id, corners: cornersOf(found, box.x, box.y) } : null;
}

/**
 * The label's tones evened out (#299), as #275 does for the card: its grey levels stretched so
 * the darkest 2% are black and the lightest 2% white, so a dim or glary label's QR code shows
 * the contrast the reader needs.
 */
export function evenTones(img: RgbaImage): RgbaImage {
  const n = img.width * img.height;
  const grey = new Uint8Array(n);
  const counts = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const g = Math.round(
      0.299 * (img.data[i * 4] ?? 0) +
        0.587 * (img.data[i * 4 + 1] ?? 0) +
        0.114 * (img.data[i * 4 + 2] ?? 0),
    );
    grey[i] = g;
    counts[g] = (counts[g] ?? 0) + 1;
  }
  const at = (share: number) => {
    let seen = 0;
    for (let g = 0; g < 256; g++) {
      seen += counts[g] ?? 0;
      if (seen >= share * n) return g;
    }
    return 255;
  };
  const lo = at(0.02);
  const hi = Math.max(lo + 1, at(0.98));
  const data = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const v = (((grey[i] ?? 0) - lo) * 255) / (hi - lo);
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  return { width: img.width, height: img.height, data };
}

/** A picture made `k` times as large (k < 1), each pixel the average of those it covers. */
export function scaledBy(img: RgbaImage, k: number): RgbaImage {
  const w = Math.max(1, Math.round(img.width * k));
  const h = Math.max(1, Math.round(img.height * k));
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy0 = Math.floor(y / k);
    const sy1 = Math.min(img.height, Math.max(sy0 + 1, Math.floor((y + 1) / k)));
    for (let x = 0; x < w; x++) {
      const sx0 = Math.floor(x / k);
      const sx1 = Math.min(img.width, Math.max(sx0 + 1, Math.floor((x + 1) / k)));
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const i = (sy * img.width + sx) * 4;
          r += img.data[i] ?? 0;
          g += img.data[i + 1] ?? 0;
          b += img.data[i + 2] ?? 0;
          count++;
        }
      }
      const o = (y * w + x) * 4;
      data[o] = r / count;
      data[o + 1] = g / count;
      data[o + 2] = b / count;
      data[o + 3] = 255;
    }
  }
  return { width: w, height: h, data };
}

/** How much larger the softened look makes the header, its blur (in those pixels), and its tone. */
const SOFTEN = { scale: 2.5, blur: 1.4, gamma: 2.4 };

/**
 * Look for the card's label a last time with its picture softened: evened, enlarged, blurred a
 * little and its mid greys darkened. Strong light or a camera's sharpening breaks a QR code's
 * dark modules into specks and thins their edges; this joins them up again. The text still has to
 * pass the code's own error correction, so it's read right or not at all.
 */
export function locateLabelSoftened(frame: RgbaImage, pose: CardPose): FoundLabel | null {
  const box = headerBox(frame, pose);
  if (!box) return null;
  const { scale } = SOFTEN;
  const soft = softened(evenTones(cropOf(frame, box)));
  const found = jsQR(clamped(soft), soft.width, soft.height, { inversionAttempts: 'dontInvert' });
  const id = found && parseLabel(found.data);
  if (!found || !id) return null;
  const corners = cornersOf(found, 0, 0).map((c) => ({
    x: box.x + c.x / scale,
    y: box.y + c.y / scale,
  }));
  return { id, corners };
}

/** A grey picture (its red channel) enlarged, blurred and darkened in its mid tones. */
function softened(img: RgbaImage): RgbaImage {
  const { scale, blur, gamma } = SOFTEN;
  const w = Math.round(img.width * scale);
  const h = Math.round(img.height * scale);
  const grey = (x: number, y: number) => img.data[(y * img.width + x) * 4] ?? 0;
  /** Where an enlarged pixel lies in the picture: the pixel before it, and how far past that. */
  const from = (i: number, size: number) => {
    const at = Math.min(size - 1, Math.max(0, (i + 0.5) / scale - 0.5));
    const before = Math.min(Math.max(0, size - 2), Math.floor(at));
    return { before, past: at - before };
  };
  const across = Array.from({ length: w }, (_, x) => from(x, img.width));
  let picture = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const { before: y0, past: ay } = from(y, img.height);
    const y1 = Math.min(img.height - 1, y0 + 1);
    across.forEach(({ before: x0, past: ax }, x) => {
      const x1 = Math.min(img.width - 1, x0 + 1);
      const top = (1 - ax) * grey(x0, y0) + ax * grey(x1, y0);
      const under = (1 - ax) * grey(x0, y1) + ax * grey(x1, y1);
      picture[y * w + x] = (1 - ay) * top + ay * under;
    });
  }
  const reach = Math.ceil(blur * 2.5);
  const weights = Array.from({ length: 2 * reach + 1 }, (_, i) =>
    Math.exp(-((i - reach) ** 2) / (2 * blur * blur)),
  );
  const all = weights.reduce((a, b) => a + b, 0);
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
  ] as const) {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let i = 0; i < weights.length; i++) {
          const px = Math.min(w - 1, Math.max(0, x + dx * (i - reach)));
          const py = Math.min(h - 1, Math.max(0, y + dy * (i - reach)));
          sum += (picture[py * w + px] ?? 0) * (weights[i] ?? 0);
        }
        out[y * w + x] = sum / all;
      }
    }
    picture = out;
  }
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 255 * ((picture[i] ?? 0) / 255) ** gamma;
    data[i * 4 + 3] = 255;
  }
  return { width: w, height: h, data };
}

/** How the full-size look for a label went (#299). */
export type FullSizeLook =
  | { readonly found: FoundLabel; readonly how: 'asIs' | 'evened' | 'smaller' }
  | { readonly found: null };

/**
 * Look for the card's label again in the camera's full-size picture (#299), when the desk's
 * reading frame (scaled to `DESK_READ_SIDE`) showed none: the QR code's modules there can be
 * near the reader's limit, and glare, a little blur or a camera's sharpening tip it over. The
 * header is cut from the full-size picture (`fullResolution`, given a box in the reading frame)
 * and read as it is, with its tones evened out, then smaller. Corners are in the reading frame.
 */
export function locateLabelFullSize(
  frame: { width: number; height: number },
  pose: CardPose,
  fullResolution: (box: FrameBox) => RgbaImage | null,
): FullSizeLook {
  const box = headerBox(frame, pose);
  const big = box && fullResolution(box);
  if (!box || !big || big.width <= box.width) return { found: null };
  const k = big.width / box.width;
  const evened = evenTones(big);
  const tries: { img: RgbaImage; how: 'asIs' | 'evened' | 'smaller' }[] = [
    { img: big, how: 'asIs' },
    { img: evened, how: 'evened' },
    { img: scaledBy(evened, 0.75), how: 'smaller' },
    { img: scaledBy(evened, 0.5), how: 'smaller' },
  ];
  for (const { img, how } of tries) {
    const found = jsQR(clamped(img), img.width, img.height, { inversionAttempts: 'dontInvert' });
    const id = found && parseLabel(found.data);
    if (!found || !id) continue;
    // From the crop (at its own size) back to the reading frame.
    const r = img.width / big.width;
    const corners = cornersOf(found, 0, 0).map((c) => ({
      x: box.x + c.x / r / k,
      y: box.y + c.y / r / k,
    }));
    return { found: { id, corners }, how };
  }
  return { found: null };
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
