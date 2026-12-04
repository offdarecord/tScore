/**
 * The Scan desk's decisions, kept apart from the screen so they can be tested: when a card is
 * lying still and what its frames read together, whose card it is, and whether it can be saved
 * without a person looking.
 */
import i18next from '../i18n';
import { canAutoAccept, type CardProfile } from '@tscore/core';
import type { CardReading, LabelId, ReadResult, RgbaImage } from '@tscore/vision';
import type { CardRow, DeskRider } from '../../../shared/ipc';

/**
 * The card lying still this many frames running (about 0.75 s) before its readings are combined
 * (#209).
 */
export const STEADY_FRAMES = 3;
/**
 * A row read clearly in too few of the steady frames waits for more, up to this many (about a
 * second), before it goes to a person.
 */
export const MOST_FRAMES = 4;

/** How far the card may move between frames and still be lying still (#209). */
const STILL = {
  /** The column's bottom, in column widths. */
  shift: 0.5,
  /** Column width, row height and the column's length, as a share. */
  size: 0.06,
  /** The column's direction: cos of about 2 degrees. */
  turn: Math.cos((2 * Math.PI) / 180),
};

/** A reading as a short string, to compare frames. */
export function readingKey(card: CardReading): string {
  return card.rows
    .map((r) => (r.value === null ? (r.flag ?? '?') : `${r.value}${r.inverse ? 'i' : ''}`))
    .join(',');
}

/** Whether two frames show the card in the same place: same row count, pose within tolerance. */
export function samePose(a: CardReading, b: CardReading): boolean {
  if (a.profile !== b.profile || a.rows.length !== b.rows.length) return false;
  const p = a.pose;
  const q = b.pose;
  const near = (x: number, y: number) => Math.abs(x - y) <= STILL.size * Math.max(x, y);
  return (
    Math.hypot(p.bottom.x - q.bottom.x, p.bottom.y - q.bottom.y) <=
      STILL.shift * Math.max(p.width, q.width) &&
    near(p.width, q.width) &&
    near(p.pitch, q.pitch) &&
    near(p.length, q.length) &&
    p.up.x * q.up.x + p.up.y * q.up.y >= STILL.turn
  );
}

type Row = CardReading['rows'][number];
const clearRow = (r: Row) => r.value !== null && !r.flag;
const rowKey = (r: Row) => `${r.value}${r.inverse ? 'i' : ''}`;

/**
 * One row from the steady frames (#209), or null to wait for another frame. A row takes the
 * score its clear readings all agree on, when at least two frames and at least half of them read
 * it clearly. Two clear readings that disagree send the row to a person (LOW_CONF), never pick a
 * score. A row no frame reads clearly keeps its flag; one read clearly too seldom waits for more
 * frames, then goes to a person.
 */
function combineRow(rows: readonly Row[], last: boolean): Row | null {
  const latest = rows[rows.length - 1] as Row;
  const clear = rows.filter(clearRow);
  const keys = new Set(clear.map(rowKey));
  if (keys.size > 1) return { ...latest, value: null, inverse: false, flag: 'LOW_CONF' };
  if (clear.length >= 2 && clear.length * 2 >= rows.length) {
    const best = clear[clear.length - 1] as Row;
    return { ...best, margin: Math.min(...clear.map((r) => r.margin)) };
  }
  if (clear.length > 0 && !last) return null;
  if (!clearRow(latest)) return latest;
  // Read clearly once only: a person looks.
  const flagged = rows.filter((r) => !clearRow(r));
  const other = flagged[flagged.length - 1];
  return { ...latest, value: null, inverse: false, flag: other?.flag ?? 'LOW_CONF' };
}

/**
 * Settles on the card, not the reading (#209): once the card has lain still for STEADY_FRAMES
 * frames, their readings are combined row by row. An edge punch that flickers between its score
 * and LOW_CONF from frame to frame no longer stops a still card being read.
 */
export class SteadyGate {
  #frames: CardReading[] = [];
  /**
   * Add a frame's reading (null = no card in this frame). The combined reading once the card has
   * been still long enough and every row is settled, else null.
   */
  push(card: CardReading | null): CardReading | null {
    if (!card) {
      this.#frames = [];
      return null;
    }
    const prev = this.#frames[this.#frames.length - 1];
    if (prev && !samePose(prev, card)) this.#frames = [];
    this.#frames.push(card);
    if (this.#frames.length > MOST_FRAMES) this.#frames.shift();
    if (this.#frames.length < STEADY_FRAMES) return null;
    const last = this.#frames.length >= MOST_FRAMES;
    const rows: Row[] = [];
    for (let i = 0; i < card.rows.length; i++) {
      const row = combineRow(
        this.#frames.map((f) => f.rows[i] as Row),
        last,
      );
      if (!row) return null;
      rows.push(row);
    }
    return { ...card, rows };
  }
  reset(): void {
    this.#frames = [];
  }
}

/** The share of the frame a card covers at the least (a card fills about a fifth of it). */
const ON_MAT_SHARE = 0.03;

/**
 * Whether something lies on the mat (#203, #211): a large light area on the dark mat, such as a
 * card the reader can't place. The mat is the frame's usual brightness; a point is light when it
 * is well above that and bright in itself. An empty mat, or one with a little glare, is not.
 */
export function somethingOnMat(frame: RgbaImage): boolean {
  const step = Math.max(2, Math.round(Math.max(frame.width, frame.height) / 160));
  const greys: number[] = [];
  for (let y = step >> 1; y < frame.height; y += step) {
    for (let x = step >> 1; x < frame.width; x += step) {
      const i = (y * frame.width + x) * 4;
      greys.push(
        0.299 * (frame.data[i] ?? 0) +
          0.587 * (frame.data[i + 1] ?? 0) +
          0.114 * (frame.data[i + 2] ?? 0),
      );
    }
  }
  if (greys.length === 0) return false;
  const mat = [...greys].sort((a, b) => a - b)[Math.floor(greys.length / 2)] ?? 0;
  const light = greys.filter((g) => g > 110 && g > mat + 60).length;
  return light / greys.length >= ON_MAT_SHARE;
}

/**
 * A card there but not read this many frames running (about two seconds) before its frame is
 * kept (#203).
 */
export const UNREAD_FRAMES = 8;

/**
 * Watches the frames the reader fails on (#203): says when a card has lain there unread long
 * enough for its frame to be kept, once, until the mat is empty again.
 */
export class UnreadWatch {
  #run = 0;
  #kept = false;
  /**
   * Add a frame: `there` is whether a card is on the mat, `read` whether the reader placed it.
   * True when this frame should be kept.
   */
  push(there: boolean, read: boolean): boolean {
    if (!there) {
      this.#run = 0;
      this.#kept = false;
      return false;
    }
    if (read) {
      this.#run = 0;
      return false;
    }
    this.#run++;
    if (this.#run >= UNREAD_FRAMES && !this.#kept) {
      this.#kept = true;
      return true;
    }
    return false;
  }
  /** Frames running a card has lain there unread. */
  get run(): number {
    return this.#run;
  }
  reset(): void {
    this.#run = 0;
    this.#kept = false;
  }
}

/** Why a frame wasn't read, as the reader said. */
export type Unread = Extract<ReadResult, { ok: false }>['reason'];

export interface Identity {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  /** From the label's QR, or typed by the desk. */
  readonly from: 'label' | 'typed';
}

/** The lap to expect from a rider on a day: the first lap not in yet (or the last lap). */
export function nextLap(rider: DeskRider, day: number, cards: readonly CardRow[]): number {
  const laps = rider.rides[day]?.laps ?? 1;
  for (let lap = 1; lap <= laps; lap++) {
    if (!cards.some((c) => c.number === rider.number && c.day === day && c.lap === lap)) return lap;
  }
  return laps;
}

/** Identity from a label, if it's for this event. */
export function fromLabel(label: LabelId | null, eventCode: string): Identity | null {
  if (!label || label.event !== eventCode) return null;
  return { number: label.number, day: label.day, lap: label.lap, from: 'label' };
}

export type Verdict =
  | {
      readonly kind: 'save';
      readonly scores: readonly number[];
      readonly confidence: readonly number[];
      readonly inverse: readonly number[];
    }
  | {
      readonly kind: 'review';
      readonly scores: readonly (number | null)[];
      readonly confidence: readonly (number | null)[];
      readonly reasons: readonly (string | null)[];
      /** Sections past the class's count that have a punch (EXTRA_ROWS). */
      readonly extraRows: readonly number[];
      /**
       * Every section was read clearly, but the card's profile is assisted: a person confirms
       * the reading before it's saved.
       */
      readonly confirm: boolean;
    }
  | { readonly kind: 'problem'; readonly message: string };

/** The reason on every section of a card the desk couldn't read (#207), as the store has it. */
export const UNREAD_REASON = 'UNREAD';

/**
 * Why a card can't be taken for this rider, day and lap, or null if it can: an unknown rider,
 * one who didn't start, a day or lap their class doesn't ride, or a card already in. A card in as
 * one the desk couldn't read (#207) can be: it's replaced.
 */
export function identityProblem(
  id: Identity,
  riders: readonly DeskRider[],
  cards: readonly CardRow[],
): string | null {
  const rider = riders.find((r) => r.number === id.number);
  if (!rider) return i18next.t('scan.notListed', { number: id.number });
  if (rider.status === 'dns') return i18next.t('scan.dns', { number: id.number });
  const ride = rider.rides[id.day];
  if (!ride) return i18next.t('scan.notThatDay', { number: id.number, day: id.day });
  if (id.lap < 1 || id.lap > ride.laps) {
    return i18next.t('scan.laps', { number: id.number, laps: ride.laps, day: id.day });
  }
  if (
    cards.some((c) => c.number === id.number && c.day === id.day && c.lap === id.lap && !c.unread)
  ) {
    return i18next.t('scan.alreadyIn', { number: id.number, lap: id.lap });
  }
  return null;
}

/** The reason given for a section the card has no row for. */
export const NO_ROW = 'NO_ROW';

/**
 * What to do with a steady reading for a rider: save it straight away only when every section
 * the class rides is read clearly, nothing is punched past them (architecture §5.4), and the
 * card's profile is trusted (#105). An assisted profile's cards are always confirmed by a person,
 * and so is a card read with another number of rows than its profile has (#186).
 */
export function verdict(
  card: CardReading,
  id: Identity,
  riders: readonly DeskRider[],
  cards: readonly CardRow[],
  profile: Pick<CardProfile, 'trust'> & Partial<Pick<CardProfile, 'rows'>>,
): Verdict {
  const problem = identityProblem(id, riders, cards);
  if (problem !== null) return { kind: 'problem', message: problem };
  const ride = riders.find((r) => r.number === id.number)?.rides[id.day];
  if (!ride) return { kind: 'problem', message: '' };
  const active = card.rows.slice(0, ride.sections);
  const extraRows = card.rows
    .slice(ride.sections)
    .filter((r) => r.punched.some(Boolean))
    .map((r) => r.section);
  // A card with fewer rows than the class rides (#186): the sections it hasn't got are left to
  // a person, never scored.
  const missing = Math.max(0, ride.sections - active.length);
  const clear = missing === 0 && active.every((r) => r.value !== null && !r.flag);
  // A card read with another row count than its profile's (#186) is always confirmed.
  const sameRows = profile.rows === undefined || card.rows.length === profile.rows;
  if (clear && extraRows.length === 0 && sameRows && canAutoAccept(profile)) {
    return {
      kind: 'save',
      scores: active.map((r) => r.value ?? 0),
      confidence: active.map((r) => r.margin),
      inverse: active.filter((r) => r.inverse).map((r) => r.section),
    };
  }
  const none = Array.from({ length: missing }, () => null);
  return {
    kind: 'review',
    scores: [...active.map((r) => (r.flag ? null : r.value)), ...none],
    confidence: [...active.map((r) => r.margin), ...none],
    reasons: [...active.map((r) => r.flag ?? null), ...none.map(() => NO_ROW)],
    extraRows,
    confirm: clear && extraRows.length === 0,
  };
}

/**
 * A new status replaces the one shown only once the frames have asked for it this many times
 * running (about three quarters of a second), so a hand placing a card doesn't make the desk
 * flick between messages (#233).
 */
export const HOLD_FRAMES = 3;

/**
 * The desk's status line (#233). What happens (a card saved, a reading to confirm) is said at
 * once with `say`; what each frame sees goes through `hold`, and replaces the message shown only
 * when it has held for HOLD_FRAMES frames.
 */
export class StatusHold {
  #shown: string | null = null;
  #next: string | null = null;
  #run = 0;
  /** Say this now. */
  say(text: string): string {
    this.#shown = text;
    this.#next = null;
    this.#run = 0;
    return text;
  }
  /** A frame's message: the message to show, which stays the old one until the new one holds. */
  hold(text: string): string {
    if (this.#shown === null) return this.say(text);
    if (text === this.#shown) {
      this.#next = null;
      this.#run = 0;
      return text;
    }
    this.#run = text === this.#next ? this.#run + 1 : 1;
    this.#next = text;
    return this.#run >= HOLD_FRAMES ? this.say(text) : this.#shown;
  }
}

/** Frames running with no card before a card taken is counted as lifted off (#233). */
export const LIFT_FRAMES = 3;

/** A frame cut into this many cells across (and as many down as fit), each its mean grey. */
const THUMB_CELLS = 32;
/** A cell changed when its grey moved this much from the last frame (camera noise is far less). */
const CELL_CHANGE = 24;
/** The frame is moving when this share of its cells changed: a hand in view, a card slid. */
const MOVING_SHARE = 0.03;

/** A small grey picture of a frame, to compare with the next (#233). */
export interface Thumb {
  readonly width: number;
  readonly height: number;
  readonly grey: Float32Array;
}

export function frameThumb(frame: RgbaImage): Thumb {
  const width = Math.min(THUMB_CELLS, frame.width);
  const height = Math.max(1, Math.round((width * frame.height) / frame.width));
  const grey = new Float32Array(width * height);
  const counts = new Uint32Array(width * height);
  // Every second pixel each way is plenty for a mean.
  for (let y = 0; y < frame.height; y += 2) {
    const cy = Math.min(height - 1, Math.floor((y * height) / frame.height));
    for (let x = 0; x < frame.width; x += 2) {
      const cx = Math.min(width - 1, Math.floor((x * width) / frame.width));
      const i = (y * frame.width + x) * 4;
      const c = cy * width + cx;
      grey[c] =
        (grey[c] ?? 0) +
        0.299 * (frame.data[i] ?? 0) +
        0.587 * (frame.data[i + 1] ?? 0) +
        0.114 * (frame.data[i + 2] ?? 0);
      counts[c] = (counts[c] ?? 0) + 1;
    }
  }
  for (let c = 0; c < grey.length; c++) grey[c] = (grey[c] ?? 0) / Math.max(1, counts[c] ?? 1);
  return { width, height, grey };
}

/** Whether a frame differs a lot from the last one: something is moving in view (#233). */
export function frameMoved(last: Thumb | null, now: Thumb): boolean {
  if (!last || last.width !== now.width || last.height !== now.height) return false;
  let changed = 0;
  for (let c = 0; c < now.grey.length; c++) {
    if (Math.abs((now.grey[c] ?? 0) - (last.grey[c] ?? 0)) > CELL_CHANGE) changed++;
  }
  return changed / now.grey.length >= MOVING_SHARE;
}
