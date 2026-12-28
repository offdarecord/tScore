/**
 * Tuning a camera for reading cards (#277): try the picture controls the camera says it has
 * (`MediaStreamTrack.getCapabilities()`), one at a time, and keep the combination that gives
 * the darkest column against the paper and the sharpest card. What is kept is applied again
 * each time the camera is chosen.
 */
import { clearlyGood, compareForTuning, compareWhiteBalance, type CardStep } from '@tscore/vision';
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
  /**
   * Settings to try next, close to the best of `options` (a finer search): for a manual focus
   * distance, between the best coarse step and its neighbours (#296).
   */
  readonly refine?: (best: TunedSettings) => readonly TunedSettings[];
  /** The camera needs longer to settle after this control changes (a lens moving, #296). */
  readonly slow?: true;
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
 * Focus distances between the best coarse step and its neighbours: a quarter and a half of the
 * way to each, on the camera's steps, leaving out the coarse steps already tried.
 */
function finer(r: Range, coarse: readonly number[], best: unknown): TunedSettings[] {
  if (typeof best !== 'number') return [];
  const i = coarse.indexOf(best);
  if (i < 0) return [];
  const min = r.min ?? 0;
  const max = r.max ?? 0;
  const step = r.step && r.step > 0 ? r.step : 0;
  const out: number[] = [];
  for (const n of [coarse[i - 1], coarse[i + 1]]) {
    if (n === undefined) continue;
    for (const share of [0.25, 0.5]) {
      let v = best + (n - best) * share;
      if (step) v = min + Math.round((v - min) / step) * step;
      v = Math.round(Math.min(max, Math.max(min, v)) * 1000) / 1000;
      if (!coarse.includes(v) && !out.includes(v)) out.push(v);
    }
  }
  return out.map((d) => ({ focusMode: 'manual', focusDistance: d }));
}

/**
 * The camera's own automatic settings (#296): autofocus, auto exposure and auto white balance,
 * for each it has. "Reset this camera" asks for these, and the check starts from autofocus.
 */
export function autoSettings(caps: Capabilities): TunedSettings {
  const out: Record<string, string> = {};
  if (modes(caps, 'focusMode').includes('continuous')) out['focusMode'] = 'continuous';
  if (modes(caps, 'exposureMode').includes('continuous')) out['exposureMode'] = 'continuous';
  if (modes(caps, 'whiteBalanceMode').includes('continuous')) {
    out['whiteBalanceMode'] = 'continuous';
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
  // Focus: a camera that focuses itself is left to (#296). One picture after a manual jump
  // doesn't give its autofocus time to find the card again, so a fixed distance that happened
  // to be near won, and a card at another height then stayed blurred. Only a camera without
  // autofocus has its focus distance tuned: coarsely, then finely around the best.
  const focus = range(caps, 'focusDistance');
  const focusModes = modes(caps, 'focusMode');
  if (focus && focusModes.includes('manual') && !focusModes.includes('continuous')) {
    const coarse = across(focus);
    plan.push({
      control: 'focus',
      options: coarse.map((d) => ({ focusMode: 'manual', focusDistance: d })),
      refine: (best) => finer(focus, coarse, best['focusDistance']),
      slow: true,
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

/** The same settings, whatever order their keys are in. */
export function sameSettings(a: TunedSettings, b: TunedSettings): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
}

/** A fixed exposure time, if these settings set one (#397). */
function exposureTime(settings: TunedSettings): number | null {
  const t = settings['exposureTime'];
  return settings['exposureMode'] === 'manual' && typeof t === 'number' ? t : null;
}

/**
 * Whether both settings fix the exposure time (#397): between two such, a camera that reads the
 * card clearly with both keeps the shorter, which freezes a camera swaying in the wind.
 */
export function bothFixedExposures(a: TunedSettings, b: TunedSettings): boolean {
  return exposureTime(a) !== null && exposureTime(b) !== null;
}

/**
 * Which of two blank-card pictures is better while tuning `control`, `a` first when < 0. White
 * balance is judged by how neutral the paper is, not the column (#325). Two fixed exposure times
 * that both read the card clearly are as good, so `preferSettings` keeps the shorter: it freezes
 * a camera swaying in the wind (#397). Anything else: `compareForTuning`.
 */
export function compareTuned(
  a: CardStep,
  b: CardStep,
  control: TunedControl,
  settings: { readonly a: TunedSettings; readonly b: TunedSettings },
): number {
  if (control === 'whiteBalance') return compareWhiteBalance(a, b);
  if (
    control === 'exposure' &&
    bothFixedExposures(settings.a, settings.b) &&
    clearlyGood(a) &&
    clearlyGood(b)
  ) {
    return 0;
  }
  return compareForTuning(a, b);
}

/**
 * Which of two settings to keep when their pictures are as good (#325), `a` first when < 0: the
 * camera's automatic exposure and white balance (they follow the light through the day), then
 * the shorter of two fixed exposure times (#397: it freezes a swaying camera), then a value not
 * at the very end of its control's range, then the larger picture (label QR codes read better,
 * #299).
 */
export function preferSettings(caps: Capabilities): (a: TunedSettings, b: TunedSettings) => number {
  const score = (s: TunedSettings) => {
    let auto = 0;
    if (s['exposureMode'] === 'continuous') auto++;
    if (s['whiteBalanceMode'] === 'continuous') auto++;
    let ends = 0;
    for (const [k, v] of Object.entries(s)) {
      const r = range(caps, k);
      if (typeof v === 'number' && r && (v <= (r.min ?? 0) || v >= (r.max ?? 0))) ends++;
    }
    const size = sizeOf(s);
    return { auto, ends, area: size ? size.width * size.height : 0, time: exposureTime(s) };
  };
  return (a, b) => {
    const x = score(a);
    const y = score(b);
    if (x.auto !== y.auto) return y.auto - x.auto;
    if (x.time !== null && y.time !== null && x.time !== y.time) return x.time - y.time;
    if (x.ends !== y.ends) return x.ends - y.ends;
    return y.area - x.area;
  };
}

/** Exposure fixed by tuning (#325): the desk says to check again if the light changes. */
export function exposureFixed(settings: TunedSettings): boolean {
  return settings['exposureMode'] === 'manual';
}

/**
 * Whether tuning kept the camera's brightness (or exposure compensation) at an end of its range
 * (#326): at the bottom, cards that still come out too bright need the camera's own brightness −
 * button, as tScore can't go further; at the top, its + button. Null: neither is at an end.
 */
export function lightAtEnd(settings: TunedSettings, caps: Capabilities): 'bright' | 'dark' | null {
  for (const name of ['exposureCompensation', 'brightness']) {
    const v = settings[name];
    const r = range(caps, name);
    if (typeof v !== 'number' || !r || r.min === undefined || r.max === undefined) continue;
    if (!(r.max > r.min)) continue;
    if (v <= r.min) return 'bright';
    if (v >= r.max) return 'dark';
  }
  return null;
}

/** How long each look takes, near enough, for the progress bar: a lens moving settles slowly. */
const lookTime = (slow: boolean) => (slow ? 2 : 1);
/** The most finer settings a control's `refine` gives (`finer`: two each side of the best). */
const MOST_FINER = 4;
/** The last look at what was kept, after `tune`: it settles as long as the start does. */
export const LAST_LOOK_TIME = lookTime(true);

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
 * Try each control's options in turn, then its finer ones (`refine`), starting from `start` (the
 * camera as it is, or settings kept before), keeping an option only when `look` finds its picture
 * better (`better(a, b) < 0`: `a` is better; a tie keeps what was there). `look` applies the
 * settings and judges the picture, told which control changed (none: the start); null means it
 * gave no picture. `better` is told the control being tuned, and each picture's settings. When
 * two pictures are as good, `prefer` breaks the tie (#325: `preferSettings`). `trying` is told
 * each option as it is tried; `progress` how much of the work is done, out of `total`, after
 * each option (it only goes up, and ends on `total`); `stopped` ends tuning early.
 */
export async function tune<T>(
  plan: readonly ControlPlan[],
  start: TunedSettings,
  look: (settings: TunedSettings, changed?: ControlPlan) => Promise<T | null>,
  better: (
    a: T,
    b: T,
    control: TunedControl,
    settings: { readonly a: TunedSettings; readonly b: TunedSettings },
  ) => number,
  hooks: {
    readonly trying?: (control: TunedControl, option: TunedSettings) => void;
    readonly progress?: (done: number, total: number) => void;
    readonly stopped?: () => boolean;
    readonly prefer?: (a: TunedSettings, b: TunedSettings) => number;
  } = {},
): Promise<Tuned<T>> {
  const planned = (p: ControlPlan) =>
    (p.options.length + (p.refine ? MOST_FINER : 0)) * lookTime(!!p.slow);
  const total = plan.reduce((sum, p) => sum + planned(p), lookTime(true));
  let done = lookTime(true);
  let settings = start;
  let seen = await look(settings);
  let tried = 1;
  hooks.progress?.(done, total);
  const tryEach = async (p: ControlPlan, options: readonly TunedSettings[]) => {
    for (const option of options) {
      if (hooks.stopped?.()) return false;
      const candidate = { ...without(settings, p.control), ...option };
      done += lookTime(!!p.slow);
      if (sameSettings(candidate, settings)) continue;
      hooks.trying?.(p.control, option);
      const now = await look(candidate, p);
      tried++;
      const verdict =
        now === null || seen === null
          ? 0
          : better(now, seen, p.control, { a: candidate, b: settings });
      const preferred = (hooks.prefer?.(candidate, settings) ?? 0) < 0;
      if (now !== null && (seen === null || verdict < 0 || (verdict === 0 && preferred))) {
        settings = candidate;
        seen = now;
      }
      hooks.progress?.(done, total);
    }
    return true;
  };
  for (const p of plan) {
    const after = done + planned(p);
    if (!(await tryEach(p, p.options))) break;
    if (p.refine && !(await tryEach(p, p.refine(settings)))) break;
    // Fewer finer settings than there could be, or the last one skipped, still counts as done.
    done = after;
    hooks.progress?.(done, total);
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
