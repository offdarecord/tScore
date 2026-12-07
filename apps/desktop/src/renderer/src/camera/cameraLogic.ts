/**
 * The document camera's picture (#237): turning it in tScore, remembered per camera, and asking
 * for the camera's whole frame instead of a fixed landscape size that a turned camera crops.
 */

/** How far tScore turns the camera's picture, clockwise, in degrees. */
export type Rotation = 0 | 90 | 180 | 270;
export const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];

/** Where each camera's turn is remembered, by its name (or id when it has none). */
export const ROTATION_KEY = 'tscore.camera.rotation';

/** A width and a height, in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The scan desk reads the camera's picture with its long side this many pixels (or fewer). */
export const DESK_READ_SIDE = 1280;

/** The largest frame asked of a camera: no wider or taller than this. */
const MAX_SIDE = 4096;

/** The picture's size once turned. */
export function turnedSize(size: Size, rotation: Rotation): Size {
  return rotation === 90 || rotation === 270
    ? { width: size.height, height: size.width }
    : { width: size.width, height: size.height };
}

/** The scale that makes a picture's longer side at most `longSide`, never larger. */
export function readScale(size: Size, longSide: number): number {
  const long = Math.max(size.width, size.height);
  return long > 0 ? Math.min(1, longSide / long) : 1;
}

/** The camera's key for remembering its turn. */
export function cameraKey(camera: { readonly deviceId: string; readonly label: string }): string {
  return camera.label || camera.deviceId;
}

function asRotation(n: unknown): Rotation {
  return ROTATIONS.includes(n as Rotation) ? (n as Rotation) : 0;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function remembered(store: Store): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(store.getItem(ROTATION_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/** The turn remembered for this camera: none if it was never turned. */
export function loadRotation(store: Store, key: string): Rotation {
  return asRotation(remembered(store)[key]);
}

/** Remember this camera's turn. */
export function saveRotation(store: Store, key: string, rotation: Rotation): void {
  try {
    store.setItem(ROTATION_KEY, JSON.stringify({ ...remembered(store), [key]: rotation }));
  } catch {
    // Storage unavailable: the turn lasts until tScore closes.
  }
}

/** What a camera says it can do, as far as tScore uses it. */
export interface Capabilities {
  readonly width?: { readonly max?: number };
  readonly height?: { readonly max?: number };
}

/**
 * The camera's whole frame, from its capabilities, to ask for in its own shape (e.g. 3264 × 2448
 * for an 8 MP 4:3 camera), not a fixed 16:9 size. Null when the camera doesn't say.
 */
export function fullFrame(caps: Capabilities | undefined): Size | null {
  const width = caps?.width?.max;
  const height = caps?.height?.max;
  if (!width || !height || width <= 0 || height <= 0) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * How the picture's shape compares with the shape asked for (the camera's whole frame, or the
 * size kept) (#298):
 * - `ok`: the same shape, or not a real picture (a tiny or empty frame is a camera not sending
 *   one, #273), or nothing to compare with;
 * - `turned`: the shape turned a quarter (wide for tall): the camera's picture is being rotated,
 *   such as by Windows' Video rotation;
 * - `wrongShape`: any other shape, such as a widescreen picture from a 4:3 camera. That comes from
 *   another app holding the camera in its own format, or the camera choosing its nearest mode,
 *   not from rotation.
 */
export type PictureShape = 'ok' | 'turned' | 'wrongShape';

/** Shapes within this share of each other count as the same. */
const SAME_SHAPE = 0.05;

export function pictureShape(delivered: Size, asked: Size | null): PictureShape {
  if (!asked || !realPicture(delivered) || !realPicture(asked)) return 'ok';
  const a = delivered.width / delivered.height;
  const b = asked.width / asked.height;
  const near = (x: number, y: number) => Math.abs(x - y) / y <= SAME_SHAPE;
  if (near(a, b)) return 'ok';
  if (near(a, 1 / b)) return 'turned';
  return 'wrongShape';
}

/** The picture is widescreen (about 16:9), either way up. */
export function widescreen(size: Size): boolean {
  const r = Math.max(size.width, size.height) / Math.min(size.width, size.height);
  return r >= 1.7 && r <= 1.85;
}

/** The picture isn't the shape asked for, either way (#237, #298). */
export function looksCropped(delivered: Size, whole: Size | null): boolean {
  return pictureShape(delivered, whole) !== 'ok';
}

/** A picture with a side shorter than this isn't a real picture (a camera stuck at 2 × 2, #273). */
export const MIN_PICTURE_SIDE = 320;

/** How long a size has to show a real picture before tScore tries a smaller one, in ms. */
export const PICTURE_WAIT_MS = 2000;

/** The size is a real picture, not a tiny or empty frame. */
export function realPicture(size: Size | null | undefined): boolean {
  return !!size && size.width >= MIN_PICTURE_SIDE && size.height >= MIN_PICTURE_SIDE;
}

/** The smaller sizes tried, landscape, largest first, after the camera's whole frame (#273). */
const STEP_DOWN: readonly Size[] = [
  { width: 2592, height: 1944 },
  { width: 1920, height: 1080 },
];

/**
 * The sizes to ask of a camera, in turn, until one shows a real picture (#273): its whole frame,
 * then 2592 × 1944 and 1920 × 1080 (in the camera's own shape, and only if smaller than its whole
 * frame), then whatever the camera gives when asked for no size (`null`).
 */
export function cameraSizes(whole: Size | null): readonly (Size | null)[] {
  if (!whole) return [null];
  const tall = whole.height > whole.width;
  const long = Math.max(whole.width, whole.height);
  const smaller = STEP_DOWN.filter((s) => s.width < long).map((s) =>
    tall ? { width: s.height, height: s.width } : s,
  );
  return [whole, ...smaller, null];
}

/** A size as the log shows it: `2592x1944`, or `default` for no size asked. */
export function sizeWords(size: Size | null): string {
  return size ? `${size.width}x${size.height}` : 'default';
}

/** The parts of a video element that show whether a picture is arriving. */
export interface FrameSource {
  readonly videoWidth: number;
  readonly videoHeight: number;
  readonly readyState: number;
  requestVideoFrameCallback?(
    cb: (now: number, meta: { readonly width: number; readonly height: number }) => void,
  ): number;
  cancelVideoFrameCallback?(handle: number): void;
}

/**
 * Wait until `frames` real-sized frames have arrived (counted with requestVideoFrameCallback), or
 * `wait` ms have passed (#273). True as soon as they arrive, so a camera that works costs no
 * more than a couple of frames. If the frames can't be counted (a video not on show), a real-sized
 * picture loaded by the end of the wait counts.
 */
export function waitForPicture(
  video: FrameSource,
  { wait = PICTURE_WAIT_MS, frames = 2 }: { readonly wait?: number; readonly frames?: number } = {},
): Promise<boolean> {
  return new Promise((resolve) => {
    let seen = 0;
    let handle: number | null = null;
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (handle !== null) video.cancelVideoFrameCallback?.(handle);
      resolve(ok);
    };
    const timer = setTimeout(
      () =>
        finish(
          video.readyState >= 2 &&
            realPicture({ width: video.videoWidth, height: video.videoHeight }),
        ),
      wait,
    );
    const next = () => {
      handle =
        video.requestVideoFrameCallback?.((_now, meta) => {
          handle = null;
          if (realPicture(meta)) seen += 1;
          if (seen >= frames) finish(true);
          else if (!done) next();
        }) ?? null;
    };
    next();
  });
}

/** How starting a camera went: the size that gave a picture, and the sizes that didn't. */
export interface Settled {
  /** A size gave a real picture. */
  readonly picture: boolean;
  /** The size asked for that gave it (`null`: no size asked). */
  readonly size: Size | null;
  /** The sizes tried first that gave no picture. */
  readonly failed: readonly (Size | null)[];
}

/**
 * Try each size in turn until `tryOne` says it gives a real picture (#273). `stopped` ends the
 * search early (the camera was changed or closed).
 */
export async function settleSize(
  sizes: readonly (Size | null)[],
  tryOne: (size: Size | null, first: boolean) => Promise<boolean>,
  stopped: () => boolean = () => false,
): Promise<Settled> {
  const failed: (Size | null)[] = [];
  for (const [i, size] of sizes.entries()) {
    const ok = await tryOne(size, i === 0).catch(() => false);
    if (ok) return { picture: true, size, failed };
    if (stopped()) break;
    failed.push(size);
  }
  return { picture: false, size: sizes[sizes.length - 1] ?? null, failed };
}
