/**
 * What the Camera setup check (#277) found for each camera on this laptop, and the settings it
 * chose: kept in the window's storage (as each camera's turn is), by the camera's name, which
 * on Windows ends with its USB id, e.g. "Document Camera (2bcf:38c4)".
 */

/** Where the results are kept. */
export const SETUP_KEY = 'tscore.camera.setup';

/** A camera control tScore can set (`MediaTrackConstraintSet` names), and its value. */
export type TunedSettings = Readonly<Record<string, number | string>>;

/** How a camera's check went. */
export type SetupResult = 'passed' | 'failed' | 'unfinished';

/** Each step: passed, failed, or not done yet (absent). */
export interface SetupSteps {
  readonly mat?: boolean;
  readonly card?: boolean;
  readonly test?: boolean;
}

/** One camera's check, as kept. */
export interface CameraSetupRecord {
  /** The camera's name as Windows gives it. */
  readonly name: string;
  /** Its USB id (vendor:product), when its name says. */
  readonly usb: string | null;
  readonly result: SetupResult;
  readonly steps: SetupSteps;
  /** When it was last checked (ISO time). */
  readonly at: string;
  /**
   * The controls tScore set, applied each time the camera is chosen, and the picture size chosen
   * (`width` and `height`), asked for first.
   */
  readonly settings: TunedSettings;
  /** What the blank card showed with those settings (#275's measures), for the record. */
  readonly measures?: {
    readonly columnPaper: number | null;
    readonly matPaper: number;
    readonly cardPx: number | null;
    readonly sharpness: number | null;
  };
}

/** The USB id in a camera's name, e.g. "2bcf:38c4" from "KB-700 (2bcf:38c4)". */
export function usbId(name: string): string | null {
  const m = /\(([0-9a-f]{4}:[0-9a-f]{4})\)\s*$/i.exec(name);
  return m?.[1]?.toLowerCase() ?? null;
}

/** The result for a camera's steps: passed only when all three passed. */
export function resultOf(steps: SetupSteps): SetupResult {
  if (steps.mat === false || steps.card === false || steps.test === false) return 'failed';
  return steps.mat && steps.card && steps.test ? 'passed' : 'unfinished';
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function isRecord(x: unknown): x is CameraSetupRecord {
  if (!x || typeof x !== 'object') return false;
  const r = x as Record<string, unknown>;
  return (
    typeof r['name'] === 'string' &&
    (r['result'] === 'passed' || r['result'] === 'failed' || r['result'] === 'unfinished') &&
    typeof r['at'] === 'string' &&
    !!r['settings'] &&
    typeof r['settings'] === 'object'
  );
}

/** Every camera's record, by key (see `cameraKey`). Unreadable entries are left out. */
export function loadSetups(store: Store): Record<string, CameraSetupRecord> {
  try {
    const parsed: unknown = JSON.parse(store.getItem(SETUP_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(
        (e): e is [string, CameraSetupRecord] => isRecord(e[1]),
      ),
    );
  } catch {
    return {};
  }
}

/** This camera's record, if it has been checked. */
export function loadSetup(store: Store, key: string): CameraSetupRecord | null {
  return loadSetups(store)[key] ?? null;
}

/** Keep this camera's record. */
export function saveSetup(store: Store, key: string, record: CameraSetupRecord): void {
  try {
    store.setItem(SETUP_KEY, JSON.stringify({ ...loadSetups(store), [key]: record }));
  } catch {
    // Storage unavailable: the result lasts until tScore closes.
  }
}

/** The window's storage, or null where there is none. */
export function windowStore(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
