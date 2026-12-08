/**
 * The camera the desk uses, remembered by more than its `deviceId` (#324). A cheap camera can
 * come back from a moment off USB (after its settings change, say) with a new `deviceId`; the
 * desk then finds it again by its USB id and name, rather than saying it isn't plugged in.
 */
import { usbId } from './setupStore';

/** The camera's `deviceId` (kept as before, for older versions). */
export const CAMERA_KEY = 'tscore.scan.camera';
/** The camera's name and USB id, with its `deviceId`. */
const INFO_KEY = 'tscore.scan.cameraInfo';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export interface SavedCamera {
  readonly deviceId: string;
  /** The camera's name as Windows gives it ('' when not known: saved by an older version). */
  readonly label: string;
  /** Its USB id (vvvv:pppp), when its name says. */
  readonly usb: string | null;
}

/** A camera as `enumerateDevices` lists it. */
export interface ListedCamera {
  readonly deviceId: string;
  readonly label: string;
}

/** A listed camera as remembered: its id, name and USB id. */
export function savedOf(camera: ListedCamera): SavedCamera {
  return { deviceId: camera.deviceId, label: camera.label, usb: usbId(camera.label) };
}

/** Remember the desk's camera (none: forget it). */
export function rememberCamera(store: Store | null, camera: ListedCamera | null): void {
  if (!store) return;
  try {
    store.setItem(CAMERA_KEY, camera?.deviceId ?? '');
    store.setItem(
      INFO_KEY,
      camera
        ? JSON.stringify({
            deviceId: camera.deviceId,
            label: camera.label,
            usb: usbId(camera.label),
          } satisfies SavedCamera)
        : '',
    );
  } catch {
    // Not remembered: fine.
  }
}

/** The camera remembered, if any. */
export function savedCamera(store: Store | null): SavedCamera | null {
  if (!store) return null;
  try {
    const id = store.getItem(CAMERA_KEY);
    if (!id) return null;
    const info = JSON.parse(store.getItem(INFO_KEY) || 'null') as Partial<SavedCamera> | null;
    if (info && info.deviceId === id && typeof info.label === 'string') {
      return { deviceId: id, label: info.label, usb: info.usb ?? usbId(info.label) };
    }
    return { deviceId: id, label: '', usb: null };
  } catch {
    return null;
  }
}

/** Where the remembered camera is among those listed. */
export type CameraFound =
  /** Nothing remembered. */
  | { readonly kind: 'none' }
  /** Listed: `moved` when found by its USB id and name, its `deviceId` having changed. */
  | { readonly kind: 'found'; readonly deviceId: string; readonly moved: boolean }
  /** Not listed. */
  | { readonly kind: 'gone'; readonly saved: SavedCamera }
  /** Its `deviceId` changed, and more than one camera has its USB id and name: not guessed. */
  | { readonly kind: 'ambiguous'; readonly saved: SavedCamera; readonly count: number };

/** Find the remembered camera among those listed (#324). */
export function findSaved(
  saved: SavedCamera | null,
  cameras: readonly ListedCamera[],
): CameraFound {
  if (!saved) return { kind: 'none' };
  if (cameras.some((c) => c.deviceId === saved.deviceId)) {
    return { kind: 'found', deviceId: saved.deviceId, moved: false };
  }
  // Not by its id: by its USB id and name, when both are known.
  if (!saved.label) return { kind: 'gone', saved };
  const alike = cameras.filter(
    (c) => c.label === saved.label && (saved.usb === null || usbId(c.label) === saved.usb),
  );
  if (alike.length === 1 && alike[0]) {
    return { kind: 'found', deviceId: alike[0].deviceId, moved: true };
  }
  if (alike.length > 1) return { kind: 'ambiguous', saved, count: alike.length };
  return { kind: 'gone', saved };
}

/** The camera's name for a message: "Document Camera, 04fc:2680". */
export function cameraWords(saved: SavedCamera): string {
  const name = saved.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '').trim();
  return [name, saved.usb].filter(Boolean).join(', ');
}

/** Log how the remembered camera was found, or not, with the cameras listed (#324). */
export function logFound(
  what: 'matched' | 'missing' | 'ambiguous',
  saved: SavedCamera,
  cameras: readonly ListedCamera[],
): void {
  void window.tscore
    ?.cameraFound?.({
      what,
      camera: saved.label,
      usb: saved.usb,
      listed: cameras.map((c) => ({ name: c.label, usb: usbId(c.label) })),
    })
    .catch(() => undefined);
}

/** The window's storage, or none (storage off). */
export function localStore(): Store | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
