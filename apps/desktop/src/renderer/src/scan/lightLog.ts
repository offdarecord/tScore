/**
 * The camera's light, for the log: its exposure settings and how bright its picture is, so
 * flicker or exposure hunting at a venue shows up in the problem report. Before this, the log
 * said only when tScore itself stepped the camera (#326), not what the camera was doing.
 *
 * Pure: the scan desk passes each frame's mean grey level, whether the frame moved, the time,
 * and the camera's settings; this says when to log and what.
 */
import { DESK_LIGHT_SETTINGS as LIGHT_SETTINGS, type DeskLightRange } from '../../../shared/ipc';

export type LightSetting = (typeof LIGHT_SETTINGS)[number];
export type LightSettings = Partial<Record<LightSetting, number | string>>;

/** A reading of the light logged this often while the desk is open... */
export const LIGHT_LOG_MS = 2 * 60_000;
/** ...and sooner when the camera's settings change, but never more often than this. */
export const LIGHT_LOG_GAP_MS = 30_000;
/**
 * The whole picture's mean grey changing this much from one still frame to the next counts as a
 * flicker: a hand or a card moving is left out, and a camera's noise is far less.
 */
export const FLICKER_STEP = 8;

/** The camera's light settings, from `track.getSettings()`: known keys, numbers and short words. */
export function lightSettings(raw: Record<string, unknown>): LightSettings {
  const out: LightSettings = {};
  for (const k of LIGHT_SETTINGS) {
    const v = raw[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.round(v * 1000) / 1000;
    else if (typeof v === 'string' && /^[a-z-]{1,24}$/i.test(v)) out[k] = v;
  }
  return out;
}

/** What the camera lets tScore change, from `track.getCapabilities()`: only its light's settings. */
export function lightRanges(raw: Record<string, unknown>): Record<string, DeskLightRange> {
  return Object.fromEntries(
    LIGHT_SETTINGS.flatMap((k) => (raw[k] === undefined ? [] : [[k, raw[k] as DeskLightRange]])),
  );
}

const same = (a: LightSettings, b: LightSettings) => LIGHT_SETTINGS.every((k) => a[k] === b[k]);

/** One line for the log: the settings, and the picture's levels since the last line. */
export interface LightReading {
  readonly settings: LightSettings;
  /** Why now: the desk's first frame, the time came round, or the settings changed. */
  readonly why: 'start' | 'every' | 'changed';
  /** Frames looked at since the last line. */
  readonly frames: number;
  /** The whole picture's mean grey level (0–255): lowest, average and highest. */
  readonly level: { readonly min: number; readonly mean: number; readonly max: number } | null;
  /** Still frames whose level jumped at least FLICKER_STEP from the frame before. */
  readonly flickers: number;
  /** The biggest jump in level between two still frames. */
  readonly biggestStep: number;
  /** Seconds since the last line. */
  readonly seconds: number;
}

export class LightLog {
  #settings: LightSettings | null = null;
  #at = 0;
  #frames = 0;
  #min = Infinity;
  #max = -Infinity;
  #sum = 0;
  #flickers = 0;
  #biggest = 0;
  #last: number | null = null;

  /**
   * The next frame: its mean grey `level`, whether it `moved` (a hand, a card sliding: its
   * level change isn't the light's), the time, and the camera's settings now. Returns a reading
   * to log, or null.
   */
  push(level: number, moved: boolean, now: number, settings: LightSettings): LightReading | null {
    this.#frames++;
    this.#min = Math.min(this.#min, level);
    this.#max = Math.max(this.#max, level);
    this.#sum += level;
    if (this.#last !== null && !moved) {
      const step = Math.abs(level - this.#last);
      this.#biggest = Math.max(this.#biggest, step);
      if (step >= FLICKER_STEP) this.#flickers++;
    }
    this.#last = level;

    const why: LightReading['why'] | null =
      this.#settings === null
        ? 'start'
        : now - this.#at >= LIGHT_LOG_MS
          ? 'every'
          : !same(this.#settings, settings) && now - this.#at >= LIGHT_LOG_GAP_MS
            ? 'changed'
            : null;
    if (!why) return null;

    const r1 = (x: number) => Math.round(x * 10) / 10;
    const reading: LightReading = {
      settings,
      why,
      frames: this.#frames,
      level: { min: r1(this.#min), mean: r1(this.#sum / this.#frames), max: r1(this.#max) },
      flickers: this.#flickers,
      biggestStep: r1(this.#biggest),
      seconds: why === 'start' ? 0 : Math.round((now - this.#at) / 1000),
    };
    this.#settings = settings;
    this.#at = now;
    this.#frames = 0;
    this.#min = Infinity;
    this.#max = -Infinity;
    this.#sum = 0;
    this.#flickers = 0;
    this.#biggest = 0;
    return reading;
  }
}

/** The mean of a small grey picture's cells: the whole frame's level. */
export function meanLevel(grey: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < grey.length; i++) sum += grey[i] ?? 0;
  return grey.length > 0 ? sum / grey.length : 0;
}

/** A pass of the reading loop slower than this held up the next frame. */
export const SLOW_FRAME_MS = 250;

/** How fast the desk is going since the last line: frames, cards saved, and their times. */
export interface DeskPaceReading {
  readonly frames: number;
  /** The reading loop's time for one frame, in ms. */
  readonly loopMs: { readonly mean: number; readonly max: number } | null;
  /** The part of that the screen's own thread was busy for: the rest is the background reader's. */
  readonly screenMs: { readonly mean: number; readonly max: number } | null;
  readonly slowFrames: number;
  readonly cards: number;
  /** Saving a card, from the desk asking to its answer, in ms. */
  readonly saveMs: { readonly mean: number; readonly max: number } | null;
  /** From the first frame a card dealt with was gone from, to the desk being ready again, in ms. */
  readonly liftMs: { readonly mean: number; readonly max: number } | null;
  /** Cards swapped for the next without the desk seeing the first go: known by the QR code. */
  readonly swaps: number;
}

/** The scan desk's pace (#413), counted between the light's lines and taken with each. */
export class DeskPace {
  #loop: number[] = [];
  #screen: number[] = [];
  #save: number[] = [];
  #lift: number[] = [];
  #swaps = 0;

  frame(ms: number, onScreen: number): void {
    this.#loop.push(ms);
    this.#screen.push(onScreen);
  }

  saved(ms: number): void {
    this.#save.push(ms);
  }

  lifted(ms: number): void {
    this.#lift.push(ms);
  }

  swapped(): void {
    this.#swaps++;
  }

  take(): DeskPaceReading {
    const stats = (xs: number[]) =>
      xs.length
        ? {
            mean: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length),
            max: Math.round(Math.max(...xs)),
          }
        : null;
    const r: DeskPaceReading = {
      frames: this.#loop.length,
      loopMs: stats(this.#loop),
      screenMs: stats(this.#screen),
      slowFrames: this.#loop.filter((ms) => ms > SLOW_FRAME_MS).length,
      cards: this.#save.length,
      saveMs: stats(this.#save),
      liftMs: stats(this.#lift),
      swaps: this.#swaps,
    };
    this.#loop = [];
    this.#screen = [];
    this.#save = [];
    this.#lift = [];
    this.#swaps = 0;
    return r;
  }
}
