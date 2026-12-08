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
   * The controls tScore set, and the picture size chosen (`width` and `height`): applied each
   * time the camera is chosen, once the blank card step passed with them (#296, #323).
   */
  readonly settings: TunedSettings;
  /** What the blank card step found wrong (its problems' kinds), to say why it didn't pass. */
  readonly problems?: readonly string[];
  /** What the empty mat step found wrong (its problems' kinds), likewise (#325). */
  readonly matProblems?: readonly string[];
  /**
   * The desk was told to stop showing this check's result (#297): the check's time (`at`) when
   * it was, so a new check, which has a new time, shows again.
   */
  readonly dismissed?: string;
  /** What the blank card showed with those settings (#275's measures), for the record. */
  readonly measures?: {
    readonly columnPaper: number | null;
    readonly matPaper: number;
    readonly cardPx: number | null;
    readonly sharpness: number | null;
    /** The paper's grey level (#326: the scan desk keeps the camera near it). */
    readonly paper?: number;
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

/**
 * The settings to apply when the camera is chosen: those the blank card step passed with
 * (#323), whatever the empty mat and test card steps did, since neither is about the picture's
 * sharpness, contrast or colour. None when the blank card step didn't pass (#296): its settings
 * may be what made the picture worse. The step keeps the camera's own settings whenever the
 * tuned ones judge no better, so a step that passed never keeps worse ones.
 */
export function appliedSettings(record: CameraSetupRecord | null): TunedSettings {
  return record?.steps.card === true ? record.settings : {};
}

/** Why a camera's check didn't pass, as the scan desk says it (#296). */
export type FailedWhy =
  | 'mat'
  | 'matNotFilling'
  | 'matTooLight'
  | 'matShiny'
  | 'matPatterned'
  | 'matShadow'
  | 'blurred'
  | 'columnGrey'
  | 'small'
  | 'glare'
  | 'card'
  | 'test';

/** The step a reason belongs to (#325: the result names it). */
export function failedStep(why: FailedWhy): 'mat' | 'card' | 'test' {
  return why.startsWith('mat') ? 'mat' : why === 'test' ? 'test' : 'card';
}

const MAT_WHY: Readonly<Record<string, FailedWhy>> = {
  notFilling: 'matNotFilling',
  tooLight: 'matTooLight',
  shiny: 'matShiny',
  patterned: 'matPatterned',
  shadow: 'matShadow',
};

/** The first step that failed, and for the blank card, its main problem. Null: none failed. */
export function failedWhy(record: CameraSetupRecord): FailedWhy | null {
  if (record.result !== 'failed') return null;
  if (record.steps.mat === false) {
    const first = record.matProblems?.find((k) => MAT_WHY[k]);
    return (first ? MAT_WHY[first] : undefined) ?? 'mat';
  }
  if (record.steps.card === false) {
    const has = (...kinds: string[]) => kinds.some((k) => record.problems?.includes(k));
    if (has('blurred')) return 'blurred';
    if (has('columnGrey', 'noColumn')) return 'columnGrey';
    if (has('small')) return 'small';
    if (has('glare', 'columnGlare', 'clipped')) return 'glare';
    return 'card';
  }
  return record.steps.test === false ? 'test' : null;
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

/** Forget this camera's check and its settings ("Reset this camera", #296). */
export function deleteSetup(store: Store, key: string): void {
  try {
    const rest = Object.fromEntries(Object.entries(loadSetups(store)).filter(([k]) => k !== key));
    store.setItem(SETUP_KEY, JSON.stringify(rest));
  } catch {
    // Storage unavailable: nothing was kept.
  }
}

/** Stop the desk showing this camera's check result, until it is checked again (#297). */
export function dismissSetup(store: Store, key: string): void {
  const record = loadSetup(store, key);
  if (record) saveSetup(store, key, { ...record, dismissed: record.at });
}

/** The desk was told to stop showing this check's result, and it hasn't been checked since. */
export function isDismissed(record: CameraSetupRecord): boolean {
  return record.dismissed === record.at;
}

/** Where the cameras the desk was told "Not now" for are kept (#297). */
export const NOT_NOW_KEY = 'tscore.camera.setupNotNow';

/** The cameras the desk was told "Not now" for, by key. */
export function notNowCameras(store: Store): readonly string[] {
  try {
    const parsed: unknown = JSON.parse(store.getItem(NOT_NOW_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

/** "Not now" for checking this camera: remembered until it is checked (#297). */
export function saveNotNow(store: Store, key: string): void {
  try {
    const all = notNowCameras(store);
    if (!all.includes(key)) store.setItem(NOT_NOW_KEY, JSON.stringify([...all, key]));
  } catch {
    // Storage unavailable: asked again next time.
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
