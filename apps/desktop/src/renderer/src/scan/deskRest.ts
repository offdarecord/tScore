/**
 * The scan desk resting, to save a laptop's battery: reading every picture of a mat where nothing
 * happens keeps the laptop as busy as a queue of cards does. With the mat empty, or a card taken
 * and not yet lifted off, and nothing moving for a few seconds, the desk only glances: it compares
 * a small picture with the one it last read, which costs next to nothing. Anything different wakes
 * it, and it reads the picture that woke it.
 *
 * A glance can't make a card go unnoticed for long: while resting, the desk still reads a whole
 * picture every REST_CHECK_MS. A card found that way, that no glance noticed, is counted for the
 * log, and after REST_MISSES of them the desk stops resting until it's next opened.
 *
 * Pure: the scan desk passes the pictures and the time. How a card is read isn't touched.
 */
import { frameChange, frameThumb, type Thumb } from './scanLogic';

/** Nothing has to happen for this long before the desk rests... */
export const REST_AFTER_MS = 3_000;
/** ...and for this many pictures read, on a laptop slow to read them. */
export const REST_AFTER_FRAMES = 8;
/** While resting, a whole picture is read this often all the same. */
export const REST_CHECK_MS = 3_000;
/** Cards a glance missed before the desk stops resting. */
export const REST_MISSES = 3;
/** The share of a glance's cells that wakes the desk: far less than counts as moving. */
const WAKE_SHARE = 0.005;
/** The glance's longer side, in pixels. */
const GLANCE_SIDE = 128;

/**
 * What a picture read showed: the mat empty; the card taken, still to be lifted off; a card; or
 * anything else (a hand, a frame skipped, the desk paused).
 */
export type RestView = 'empty' | 'lift' | 'card' | 'other';

/** The desk's resting since the last line in the log. */
export interface RestReading {
  readonly restedMs: number;
  /** Times something different in the picture woke it. */
  readonly woke: number;
  /** Cards found by the regular check that no glance had noticed. */
  readonly missed: number;
  /** It stopped resting, having missed too many. */
  readonly stopped: boolean;
}

export class DeskRest {
  /** What it rests on, or null when awake. */
  #on: 'empty' | 'lift' | null = null;
  /** The glance of the last picture read. */
  #anchor: Thumb | null = null;
  #readAt = 0;
  #lookedAt = 0;
  /** Pictures running that showed the same quiet view, and since when. */
  #run: { view: RestView; frames: number; since: number } | null = null;
  #misses = 0;
  #restedMs = 0;
  #woke = 0;
  #missed = 0;

  /**
   * The next glance, and whether a card taken is still to be lifted off: whether to read the
   * whole picture now. No glance (resting switched off): always.
   */
  next(glance: Thumb | null, lifting: boolean, now: number): boolean {
    if (!this.#on) return true;
    if (!glance || lifting !== (this.#on === 'lift')) {
      this.wake();
      return true;
    }
    this.#restedMs += now - this.#lookedAt;
    this.#lookedAt = now;
    // Not its sway: on a plain mat that is only the camera's noise, and a card shows as a change.
    if (frameChange(this.#anchor, glance).changed >= WAKE_SHARE) {
      this.#woke++;
      this.wake();
      return true;
    }
    if (now - this.#readAt < REST_CHECK_MS) return false;
    this.#readAt = now;
    return true;
  }

  /** What the picture read showed, with the glance taken just before it. */
  saw(view: RestView, moving: boolean, glance: Thumb | null, now: number): void {
    if (this.#on) {
      if (view === this.#on && !moving) {
        this.#anchor = glance;
        return;
      }
      if (view === 'card' && this.#on === 'empty') {
        this.#missed++;
        this.#misses++;
      }
      this.wake();
      return;
    }
    if ((view !== 'empty' && view !== 'lift') || moving || !glance) {
      this.#run = null;
      return;
    }
    if (this.#run?.view !== view) this.#run = { view, frames: 0, since: now };
    this.#run.frames++;
    if (this.#stopped || this.#run.frames < REST_AFTER_FRAMES) return;
    if (now - this.#run.since < REST_AFTER_MS) return;
    this.#on = view;
    this.#anchor = glance;
    this.#readAt = now;
    this.#lookedAt = now;
  }

  /** Back to reading every picture. */
  wake(): void {
    this.#on = null;
    this.#anchor = null;
    this.#run = null;
  }

  get #stopped(): boolean {
    return this.#misses >= REST_MISSES;
  }

  take(): RestReading {
    const r = {
      restedMs: Math.round(this.#restedMs),
      woke: this.#woke,
      missed: this.#missed,
      stopped: this.#stopped,
    };
    this.#restedMs = 0;
    this.#woke = 0;
    this.#missed = 0;
    return r;
  }
}

/** Takes glances at the camera: its picture drawn small, on one canvas kept for it. */
export function glancer(): (video: HTMLVideoElement | null) => Thumb | null {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  return (video) => {
    if (!ctx || !video || video.readyState < 2 || !video.videoWidth) return null;
    const scale = GLANCE_SIDE / Math.max(video.videoWidth, video.videoHeight);
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(video, 0, 0, width, height);
    return frameThumb(ctx.getImageData(0, 0, width, height));
  };
}
