/**
 * Keeping the camera's brightness right as the light changes during an event (#326). The desk
 * reads each card's paper, mat and column levels (#275); over the last few cards their middle
 * value is watched, and when it stays outside the good range the camera's own control is
 * stepped once, between cards. When the control is at the end of its range, only the camera's
 * own buttons can help, and the desk says so.
 *
 * Nothing here touches a score: every card is still read against its own paper.
 */
import type { FrameMeasures } from './measure.js';

/** What a camera reports it can do: `getCapabilities()`, as far as this reads it. */
type Capabilities = Readonly<Record<string, unknown>>;

/** The levels a card's picture reads well within. */
export interface LightRange {
  /** The paper's grey level: at least this… */
  readonly paperLow: number;
  /** …and at most this (near 255 the paper is clipped, and holes' edges with it). */
  readonly paperHigh: number;
  /** The column's level as a share of the paper's: above this, the camera lifts its blacks. */
  readonly columnHigh: number | null;
  /** The mat's level as a share of the paper's: above this, the mat shows too light. */
  readonly matHigh: number | null;
}

/** The paper is never read below this level, nor above that: whatever the check found. */
const PAPER_FLOOR = 120;
const PAPER_CEILING = 250;
/** Around the paper level the camera's check passed with, this far either way is fine. */
const PAPER_BAND = 35;

/**
 * The range for this camera: around the paper level its Camera setup check's blank card step
 * passed with (#323), or the check's own pass marks when there's none.
 */
export function lightRange(
  marks: { readonly columnPaper: number | null; readonly matPaper: number | null },
  checkedPaper: number | null,
): LightRange {
  return {
    paperLow:
      checkedPaper === null ? PAPER_FLOOR : Math.max(PAPER_FLOOR, checkedPaper - PAPER_BAND),
    paperHigh:
      checkedPaper === null ? PAPER_CEILING : Math.min(PAPER_CEILING, checkedPaper + PAPER_BAND),
    columnHigh: marks.columnPaper,
    matHigh: marks.matPaper,
  };
}

/** The control tScore steps, where it is now and how far it reaches. */
export interface LightControl {
  readonly name: 'exposureCompensation' | 'brightness';
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
}

/**
 * The control to step: exposure compensation when the camera sets its own exposure and has it
 * (it works with the automatic exposure), brightness otherwise. Null: the camera has neither.
 */
export function lightControl(
  caps: Capabilities,
  settings: Readonly<Record<string, unknown>>,
): LightControl | null {
  const auto = settings['exposureMode'] !== 'manual';
  const names = auto
    ? (['exposureCompensation', 'brightness'] as const)
    : (['brightness'] as const);
  for (const name of names) {
    const r = caps[name] as { min?: unknown; max?: unknown; step?: unknown } | undefined;
    const value = settings[name];
    if (!r || typeof r.min !== 'number' || typeof r.max !== 'number' || !(r.max > r.min)) continue;
    if (typeof value !== 'number') continue;
    const step = typeof r.step === 'number' && r.step > 0 ? r.step : 1;
    return { name, min: r.min, max: r.max, step, value };
  }
  return null;
}

/** How a card's picture sits against the range. */
export type LightJudged = 'ok' | 'bright' | 'dark';

/** Cards whose middle value is watched. */
export const LIGHT_WINDOW = 5;
/** Cards measured since the last step before the next one may be taken. */
export const LIGHT_EVERY = 3;
/** How much of a control's range one step moves. */
const STEP_SHARE = 1 / 16;

/** What to do between cards. */
export type LightDecision =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'step';
      readonly control: LightControl['name'];
      readonly from: number;
      readonly to: number;
      readonly why: Exclude<LightJudged, 'ok'>;
    }
  /** tScore's control is at its end: only the camera's own buttons can help. */
  | { readonly kind: 'button'; readonly why: Exclude<LightJudged, 'ok'> };

function middle(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? (s[(n - 1) / 2] as number) : ((s[n / 2 - 1] as number) + (s[n / 2] as number)) / 2;
}

/** The cards' middle values against the range. */
export function judgeLight(cards: readonly FrameMeasures[], range: LightRange): LightJudged {
  if (cards.length === 0) return 'ok';
  const paper = middle(cards.map((c) => c.paper));
  const columns = cards.flatMap((c) => (c.columnShare === null ? [] : [c.columnShare]));
  const column = columns.length ? middle(columns) : null;
  const mat = middle(cards.map((c) => c.matShare));
  if (paper > range.paperHigh) return 'bright';
  if (range.columnHigh !== null && column !== null && column > range.columnHigh) return 'bright';
  if (range.matHigh !== null && mat > range.matHigh) return 'bright';
  if (paper < range.paperLow) return 'dark';
  return 'ok';
}

/**
 * Watches the cards the desk reads, and decides between cards whether to step the camera's
 * control: only once the middle of the last few cards is outside the range, only after a few
 * cards since the last step (measured with it), and only while the mat is clear.
 */
export class LightAdjuster {
  #cards: FrameMeasures[] = [];
  #range: LightRange;
  /** The advice already given, so it's said once until the light comes back into range. */
  #advised: LightJudged = 'ok';

  constructor(range: LightRange) {
    this.#range = range;
  }

  /** A card read (once per card, not per frame). */
  add(measures: FrameMeasures | undefined): void {
    if (!measures) return;
    this.#cards = [...this.#cards, measures].slice(-LIGHT_WINDOW);
  }

  /** The cards measured since the last step. */
  get measured(): number {
    return this.#cards.length;
  }

  /** The picture now, as the last few cards show it. */
  judged(): LightJudged {
    return this.#cards.length >= LIGHT_EVERY ? judgeLight(this.#cards, this.#range) : 'ok';
  }

  /**
   * What to do now. `clear`: no card on the mat and nothing waiting for Enter; never a step
   * otherwise. A step starts the count again, so the next is judged on cards read with it.
   */
  decide(control: LightControl | null, clear: boolean): LightDecision {
    if (!clear || this.#cards.length < LIGHT_EVERY) return { kind: 'none' };
    const why = judgeLight(this.#cards, this.#range);
    if (why === 'ok') {
      this.#advised = 'ok';
      return { kind: 'none' };
    }
    const size = control
      ? Math.max(
          control.step,
          Math.round(((control.max - control.min) * STEP_SHARE) / control.step) * control.step,
        )
      : 0;
    const to = control
      ? why === 'bright'
        ? Math.max(control.min, control.value - size)
        : Math.min(control.max, control.value + size)
      : null;
    if (!control || to === null || to === control.value) {
      if (this.#advised === why) return { kind: 'none' };
      this.#advised = why;
      return { kind: 'button', why };
    }
    this.#cards = [];
    return { kind: 'step', control: control.name, from: control.value, to, why };
  }
}
