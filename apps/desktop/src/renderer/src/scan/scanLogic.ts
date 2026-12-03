/**
 * The Scan desk's decisions, kept apart from the screen so they can be tested: when a reading
 * is steady, whose card it is, and whether it can be saved without a person looking.
 */
import i18next from '../i18n';
import { canAutoAccept, type CardProfile } from '@tscore/core';
import type { CardReading, LabelId, ReadResult, RgbaImage } from '@tscore/vision';
import type { CardRow, DeskRider } from '../../../shared/ipc';

/** The same reading this many frames in a row (about 0.75 s) before anything happens. */
export const STEADY_FRAMES = 3;

/** A reading as a short string, to compare frames. */
export function readingKey(card: CardReading): string {
  return card.rows
    .map((r) => (r.value === null ? (r.flag ?? '?') : `${r.value}${r.inverse ? 'i' : ''}`))
    .join(',');
}

/** Keeps the last few readings and says when one has been steady long enough. */
export class SteadyGate {
  #keys: string[] = [];
  /** Add a frame's reading (null = no card in this frame). True once it's steady. */
  push(card: CardReading | null): boolean {
    this.#keys.push(card ? readingKey(card) : '');
    if (this.#keys.length > STEADY_FRAMES) this.#keys.shift();
    return (
      card !== null &&
      this.#keys.length === STEADY_FRAMES &&
      this.#keys.every((k) => k === this.#keys[0])
    );
  }
  reset(): void {
    this.#keys = [];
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
