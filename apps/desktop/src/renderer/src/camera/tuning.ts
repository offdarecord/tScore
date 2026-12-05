/**
 * Tuning a camera for reading cards (#277): try the picture controls the camera says it has
 * (`MediaStreamTrack.getCapabilities()`), one at a time, and keep the combination that gives
 * the darkest column against the paper and the sharpest card. What is kept is applied again
 * each time the camera is chosen.
 */
import type { Size } from './cameraLogic';
import type { TunedSettings } from './setupStore';

/** The controls tuned, in the order they're tried. */
export const TUNED_CONTROLS = [
  'size',
  'focus',
  'exposure',
  'brightness',
  'contrast',
  'sharpness',
  'whiteBalance',
] as const;
export type TunedControl = (typeof TUNED_CONTROLS)[number];

/** The constraint names each control sets (all of them dropped before an option is tried). */
const KEYS: Record<TunedControl, readonly string[]> = {
  size: ['width', 'height'],
  focus: ['focusMode', 'focusDistance'],
  exposure: ['exposureMode', 'exposureTime', 'exposureCompensation'],
  brightness: ['brightness'],
  contrast: ['contrast'],
  sharpness: ['sharpness'],
  whiteBalance: ['whiteBalanceMode', 'colorTemperature'],
};

/** A range a camera reports for a control. */
interface Range {
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
}

/** What a camera reports it can do: `getCapabilities()`, as far as tuning reads it. */
export type Capabilities = Readonly<Record<string, unknown>>;

/** One control to tune, and the settings to try for it. */
export interface ControlPlan {
  readonly control: TunedControl;
  readonly options: readonly TunedSettings[];
}

/** Points tried across a control's range: its ends, and evenly between. */
const STEPS = 5;

function range(caps: Capabilities, name: string): Range | null {
  const r = caps[name] as Range | undefined;
  if (!r || typeof r !== 'object') return null;
  if (typeof r.min !== 'number' || typeof r.max !== 'number' || !(r.max > r.min)) return null;
  return r;
}

function modes(caps: Capabilities, name: string): readonly string[] {
  const m = caps[name];
  return Array.isArray(m) ? m.filter((x): x is string => typeof x === 'string') : [];
}

/** `count` values across a range, on its steps, without repeats. */
function across(r: Range, count = STEPS): number[] {
  const min = r.min ?? 0;
  const max = r.max ?? 0;
  const step = r.step && r.step > 0 ? r.step : 0;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    let v = min + ((max - min) * i) / (count - 1);
    if (step) v = Math.min(max, min + Math.round((v - min) / step) * step);
    v = Math.round(v * 1000) / 1000;
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

/**
 * The controls this camera has, and the settings to try for each. `sizes` are the picture
 * sizes worth trying (from #273's step-down list); none, or only one, and size isn't tuned.
 */
export function tuningPlan(caps: Capabilities, sizes: readonly Size[] = []): ControlPlan[] {
  const plan: ControlPlan[] = [];
  if (sizes.length > 1) {
    plan.push({
      control: 'size',
      options: sizes.map((s) => ({ width: s.width, height: s.height })),
    });
  }
  const focus = range(caps, 'focusDistance');
  const focusModes = modes(caps, 'focusMode');
  if (focus && focusModes.includes('manual')) {
    plan.push({
      control: 'focus',
      options: [
        ...(focusModes.includes('continuous') ? [{ focusMode: 'continuous' }] : []),
        ...across(focus).map((d) => ({ focusMode: 'manual', focusDistance: d })),
      ],
    });
  }
  const time = range(caps, 'exposureTime');
  const exposureModes = modes(caps, 'exposureMode');
  const compensation = range(caps, 'exposureCompensation');
  if (time && exposureModes.includes('manual')) {
    plan.push({
      control: 'exposure',
      options: [
        ...(exposureModes.includes('continuous') ? [{ exposureMode: 'continuous' }] : []),
        ...across(time).map((t) => ({ exposureMode: 'manual', exposureTime: t })),
      ],
    });
  } else if (compensation) {
    plan.push({
      control: 'exposure',
      options: across(compensation).map((c) => ({ exposureCompensation: c })),
    });
  }
  for (const control of ['brightness', 'contrast', 'sharpness'] as const) {
    const r = range(caps, control);
    if (r) plan.push({ control, options: across(r).map((v) => ({ [control]: v })) });
  }
  const temperature = range(caps, 'colorTemperature');
  const balanceModes = modes(caps, 'whiteBalanceMode');
  if (temperature && balanceModes.includes('manual')) {
    plan.push({
      control: 'whiteBalance',
      options: [
        ...(balanceModes.includes('continuous') ? [{ whiteBalanceMode: 'continuous' }] : []),
        ...across(temperature, 3).map((k) => ({ whiteBalanceMode: 'manual', colorTemperature: k })),
      ],
    });
  }
  return plan;
}

/** The camera has picture controls tScore can set (the picture size aside). */
export function hasControls(plan: readonly ControlPlan[]): boolean {
  return plan.some((p) => p.control !== 'size');
}

/** The settings with one control's keys taken out. */
function without(settings: TunedSettings, control: TunedControl): TunedSettings {
  const drop = KEYS[control];
  return Object.fromEntries(Object.entries(settings).filter(([k]) => !drop.includes(k)));
}

/** The picture size in a set of settings, if it has one. */
export function sizeOf(settings: TunedSettings): Size | null {
  const { width, height } = settings;
  return typeof width === 'number' && typeof height === 'number' ? { width, height } : null;
}

/** Which control a constraint name belongs to. */
function controlOf(key: string): TunedControl | null {
  return TUNED_CONTROLS.find((c) => KEYS[c].includes(key)) ?? null;
}

/**
 * The constraints that ask the camera for these settings: the size as the ideal size, and each
 * control as its own advanced set, so a control the camera refuses doesn't stop the others.
 */
export function toConstraints(settings: TunedSettings): MediaTrackConstraints {
  const size = sizeOf(settings);
  const groups = new Map<TunedControl, Record<string, number | string>>();
  for (const [key, value] of Object.entries(settings)) {
    const c = controlOf(key);
    if (!c || c === 'size') continue;
    groups.set(c, { ...(groups.get(c) ?? {}), [key]: value });
  }
  return {
    ...(size && { width: { ideal: size.width }, height: { ideal: size.height } }),
    ...(groups.size && { advanced: [...groups.values()] as MediaTrackConstraintSet[] }),
  };
}

/** What tuning found. */
export interface Tuned<T> {
  /** The settings kept (empty: the camera as it was). */
  readonly settings: TunedSettings;
  /** What the picture showed with them (null: no picture). */
  readonly seen: T | null;
  /** How many settings were tried. */
  readonly tried: number;
}

/**
 * Try each control's options in turn, starting from `start` (the camera as it is, or settings
 * kept before), keeping an option when `look` finds its picture better (`better(a, b) < 0`:
 * `a` is better). `look` applies the settings and judges the picture; null means it gave no
 * picture. `trying` is told each option as it is tried; `stopped` ends tuning early.
 */
export async function tune<T>(
  plan: readonly ControlPlan[],
  start: TunedSettings,
  look: (settings: TunedSettings) => Promise<T | null>,
  better: (a: T, b: T) => number,
  hooks: {
    readonly trying?: (control: TunedControl, option: TunedSettings) => void;
    readonly stopped?: () => boolean;
  } = {},
): Promise<Tuned<T>> {
  let settings = start;
  let seen = await look(settings);
  let tried = 1;
  for (const { control, options } of plan) {
    for (const option of options) {
      if (hooks.stopped?.()) return { settings, seen, tried };
      const candidate = { ...without(settings, control), ...option };
      if (JSON.stringify(candidate) === JSON.stringify(settings)) continue;
      hooks.trying?.(control, option);
      const now = await look(candidate);
      tried++;
      if (now !== null && (seen === null || better(now, seen) < 0)) {
        settings = candidate;
        seen = now;
      }
    }
  }
  return { settings, seen, tried };
}

/** Plain advice for a camera tScore can't tune: which Windows camera settings to change. */
export type Advice = 'raiseContrast' | 'lowerBrightness' | 'focus';

/** What to change in Windows' camera settings, for the problems a blank card showed. */
export function adviceFor(problems: readonly { readonly kind: string }[]): Advice[] {
  const has = (k: string) => problems.some((p) => p.kind === k);
  const out: Advice[] = [];
  if (has('columnGrey') || has('noColumn')) out.push('raiseContrast');
  if (has('columnGrey') || has('clipped')) out.push('lowerBrightness');
  if (has('blurred')) out.push('focus');
  return out;
}
