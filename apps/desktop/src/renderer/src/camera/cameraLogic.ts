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
 * The camera delivers a picture of a different shape from its whole frame: a sign that it is
 * being turned (by Windows' Video rotation) and the picture cut down to fit.
 */
export function looksCropped(delivered: Size, whole: Size | null): boolean {
  if (!whole || !delivered.width || !delivered.height) return false;
  const a = delivered.width / delivered.height;
  const b = whole.width / whole.height;
  return Math.abs(a - b) / b > 0.05;
}
