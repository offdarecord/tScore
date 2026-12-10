/**
 * The Scan desk's decisions, kept apart from the screen so they can be tested: when a card is
 * lying still and what its frames read together, whose card it is, and whether it can be saved
 * without a person looking.
 */
import i18next from '../i18n';
import type { ParseKeys } from 'i18next';
import { canAutoAccept, type CardProfile } from '@tscore/core';
import type {
  CardReading,
  CardShape,
  LabelId,
  MatView,
  ReadResult,
  RgbaImage,
} from '@tscore/vision';
import { MISSED_SCORE, type CardRow, type DeskRider, type ScanRider } from '../../../shared/ipc';
import { EDGE_NOTCH, PROBABLE } from '@tscore/vision';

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
  // Read clearly once only: a person looks. Probable in the other frames, with the same score:
  // still probable, for a person to confirm (#315).
  const flagged = rows.filter((r) => !clearRow(r));
  const other = flagged[flagged.length - 1];
  if (
    other?.flag === PROBABLE &&
    flagged.every((r) => r.flag === PROBABLE && r.value === latest.value)
  ) {
    return { ...latest, inverse: false, flag: PROBABLE };
  }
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

/** How far a card-shaped area may move between frames and still be lying still (#272). */
const SHAPE_STILL = {
  /** Its centre, as a share of its length. */
  shift: 0.04,
  /** Its length and width, as a share. */
  size: 0.06,
  /** Its direction: about 3 degrees. */
  turn: (3 * Math.PI) / 180,
};

/** Whether two frames show the card-shaped area in the same place, the same size. */
export function sameShape(a: CardShape, b: CardShape): boolean {
  const near = (x: number, y: number) => Math.abs(x - y) <= SHAPE_STILL.size * Math.max(x, y);
  const turn = Math.abs(a.angle - b.angle) % Math.PI;
  return (
    Math.hypot(a.centre.x - b.centre.x, a.centre.y - b.centre.y) <=
      SHAPE_STILL.shift * Math.max(a.length, b.length) &&
    near(a.length, b.length) &&
    near(a.width, b.width) &&
    Math.min(turn, Math.PI - turn) <= SHAPE_STILL.turn
  );
}

/**
 * Whether a card-shaped area has lain still for the settle time (#272): there, in the same place,
 * with nothing moving in view, for STEADY_FRAMES frames running (as a card the reader places must
 * be, #209). A card on its way in or out of view never has.
 */
export class SettleWatch {
  #last: CardShape | null = null;
  #run = 0;
  /** Add a frame's card-shaped area (or null) and whether anything moved: true once settled. */
  push(shape: CardShape | null, moving: boolean): boolean {
    if (!shape) this.#run = 0;
    else if (moving) this.#run = 0;
    else if (this.#last && !sameShape(this.#last, shape)) this.#run = 1;
    else this.#run++;
    this.#last = shape;
    return this.#run >= STEADY_FRAMES;
  }
  reset(): void {
    this.#last = null;
    this.#run = 0;
  }
}

/**
 * What a frame shows, for keeping cards not read (#203, #272): the mat empty; something there
 * that isn't a card lying still (a card moving, a hand); a card lying still that the reader
 * can't place; or a card read.
 */
export type MatState = 'empty' | 'unsettled' | 'there' | 'read';

/**
 * A frame's state (#272): a card is there, unread, only when a card-shaped area has lain still
 * for the settle time and no hand is in view. Not for the empty mat with a shadow or a mesh, a
 * card being slid in or lifted off, or a hand over a card.
 */
export function matState(read: boolean, view: MatView | null, settled: boolean): MatState {
  if (read) return 'read';
  if (!view || (!view.card && !view.hand)) return 'empty';
  return view.card && settled && !view.hand ? 'there' : 'unsettled';
}

/** The messages said when the reader can't place a card. */
export type NotReadKey =
  | 'scan.settling'
  | 'scan.handAway'
  | 'scan.cutOff'
  | 'scan.tilted'
  | 'scan.tooSmall'
  | 'scan.unsure'
  | 'scan.cardThere'
  | 'scan.place';

/**
 * What the desk says, as a message key, when the reader can't place a card (#211, #233, #272),
 * or null to go on saying what it says (a card-shaped area that is settling).
 */
export function notReadSays(
  reason: Unread,
  seen: { readonly moving: boolean; readonly view: MatView | null; readonly there: boolean },
): NotReadKey | null {
  const { moving, view, there } = seen;
  // While something moves, one calm message, not the reader's reasons (#233).
  if (moving && (!!view?.card || !!view?.hand || reason !== 'NO_CARD')) return 'scan.settling';
  if (view?.hand) return 'scan.handAway';
  if (reason === 'CARD_CUT_OFF') return 'scan.cutOff';
  if (reason === 'TILTED') return 'scan.tilted';
  if (reason === 'TOO_SMALL') return 'scan.tooSmall';
  if (reason === 'UNSURE') return 'scan.unsure';
  // Something on the mat the reader can't place (#211): not an empty mat.
  if (there) return 'scan.cardThere';
  if (view?.card) return null;
  return 'scan.place';
}

/**
 * What the desk says when a card is there but it can't find or read it, so it points to Manual
 * entry beside (#158). Not "Place a card", a hand, a card moving, or a moment's "Hold it still".
 */
export const NOT_FOUND_SAYS: ReadonlySet<NotReadKey> = new Set([
  'scan.cardThere',
  'scan.cutOff',
  'scan.tilted',
  'scan.tooSmall',
]);

/**
 * Whether the desk's shown message is one that points to Manual entry (#158), so the hint beside
 * it follows the held message, not each frame's (#328): the two always agree and change together.
 */
export function saysNotFound(shown: Said): boolean {
  return (NOT_FOUND_SAYS as ReadonlySet<string>).has(shown.key);
}

/** "Card cut off" frames running, with no card read, before the desk logs it (#328): ~15 s. */
export const CUT_OFF_LOG_FRAMES = 60;

/**
 * Frames the reader called "card cut off" while no card was read or seen on the mat (#328), so a
 * long run of them on an empty mat is logged once, for diagnosis.
 */
export class CutOffRun {
  #run = 0;
  #logged = false;
  /** A frame: its reader result and whether a card is there; true once, when the run is long. */
  push(reason: string | null, cardThere: boolean): boolean {
    if (reason === null) {
      this.#run = 0;
      this.#logged = false;
      return false;
    }
    if (reason !== 'CARD_CUT_OFF' || cardThere) return false;
    this.#run++;
    if (this.#run < CUT_OFF_LOG_FRAMES || this.#logged) return false;
    this.#logged = true;
    return true;
  }
}

/**
 * A card there but not read this many frames running (about two seconds) before its frame is
 * kept (#203).
 */
export const UNREAD_FRAMES = 8;

/**
 * Watches the frames the reader fails on (#203): says when a card has lain there unread long
 * enough for its frame to be kept, once, until the mat is empty again. A hand over the card, or
 * the card moved, pauses the count but doesn't keep the same card again (#272).
 */
export class UnreadWatch {
  #run = 0;
  #kept = false;
  /** Add a frame's state. True when this frame should be kept. */
  push(state: MatState): boolean {
    if (state === 'empty') {
      this.#run = 0;
      this.#kept = false;
      return false;
    }
    if (state !== 'there') {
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
  /**
   * From the label's QR, typed by the desk, or suggested from the label's printed number and
   * confirmed by the desk (#299).
   */
  readonly from: 'label' | 'typed' | 'printed';
  /** For a printed number: the rider it suggested (the desk may have changed it). */
  readonly suggested?: number;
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

/** How the desk found a card's rider (#313), as it keeps it with the card. */
export function riderFound(id: Identity): ScanRider {
  if (id.from === 'printed') {
    const suggested = id.suggested ?? id.number;
    return { by: 'printed-number', suggested, accepted: suggested === id.number };
  }
  return { by: id.from === 'label' ? 'qr' : 'typed' };
}

/**
 * A reading for a rider suggested from the printed number (#299) is never saved by itself: one
 * the desk would have saved waits for Enter, as an assisted card type's readings do.
 */
export function confirmed(v: Verdict): Verdict {
  if (v.kind !== 'save') return v;
  return {
    kind: 'review',
    scores: v.scores,
    confidence: v.confidence,
    reasons: v.scores.map(() => null),
    extraRows: [],
    confirm: true,
    probable: [],
  };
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
       * Every section was read clearly: a person confirms the reading before it's saved (#314),
       * as automatic saving is off or the card's type can't save by itself.
       */
      readonly confirm: boolean;
      /**
       * Sections read as probable (#315): their likely score filled in, for a person to check by
       * eye before Save. Only on a card that is otherwise clear; with anything else unclear they
       * go to the Review queue undecided, as before.
       */
      readonly probable: readonly number[];
    }
  | { readonly kind: 'problem'; readonly said: Said };

/** The reason on every section of a card the desk couldn't read (#207), as the store has it. */
export const UNREAD_REASON = 'UNREAD';

/** A desk message's values. A list of sections is put into words when shown ("3 and 5"). */
export type SaidValues = Readonly<Record<string, string | number | readonly number[]>>;

/**
 * What the desk says: a message key and its values, not the finished words (#310). The line is
 * put into words each time it's drawn, in the language chosen then, so changing the language
 * changes it at once.
 */
export interface Said {
  readonly key: SaidKey;
  readonly values?: SaidValues;
}

/** The desk's own messages. */
export type SaidKey = Extract<ParseKeys, `scan.${string}`> | '';

export const said = (key: SaidKey, values?: SaidValues): Said =>
  values ? { key, values } : { key };

/** Nothing to say. */
export const SAY_NOTHING: Said = { key: '' };

/** Two messages are the same when their key and values are. */
export const saidId = (message: Said): string =>
  `${message.key} ${JSON.stringify(message.values ?? {})}`;

/** A desk message in words, in the language chosen now. */
export function sayWords(
  message: Said,
  t: (key: Exclude<SaidKey, ''>, values: Record<string, string | number>) => string,
): string {
  if (message.key === '') return '';
  const values = Object.fromEntries(
    Object.entries(message.values ?? {}).map(([k, v]) => [
      k,
      typeof v === 'object' ? sectionList(v) : v,
    ]),
  );
  return t(message.key, values);
}

/**
 * Why a card can't be taken for this rider, day and lap, or null if it can: an unknown rider,
 * one who didn't start, a day or lap their class doesn't ride, or a card already in. A card in as
 * one the desk couldn't read (#207) can be: it's replaced.
 */
export function identityProblem(
  id: Identity,
  riders: readonly DeskRider[],
  cards: readonly CardRow[],
): Said | null {
  const rider = riders.find((r) => r.number === id.number);
  if (!rider) return said('scan.notListed', { number: id.number });
  if (rider.status === 'dns') return said('scan.dns', { number: id.number });
  const ride = rider.rides[id.day];
  if (!ride) return said('scan.notThatDay', { number: id.number, day: id.day });
  if (id.lap < 1 || id.lap > ride.laps) {
    return said('scan.laps', { number: id.number, laps: ride.laps, day: id.day });
  }
  if (
    cards.some((c) => c.number === id.number && c.day === id.day && c.lap === id.lap && !c.unread)
  ) {
    return said('scan.alreadyIn', { number: id.number, lap: id.lap });
  }
  return null;
}

/** The reason given for a section the card has no row for. */
export const NO_ROW = 'NO_ROW';

/**
 * What to do with a steady reading for a rider. By default a person confirms every card (#314):
 * a clear one waits for Enter. It is saved by itself ('save', after the desk's delay) only when
 * the desk has switched automatic saving on, every section the class rides is read clearly,
 * nothing is punched past them (architecture §5.4), and the card's profile is trusted (#105): an
 * assisted profile's cards are always confirmed by a person, and so is a card read with another
 * number of rows than its profile has (#186).
 */
export function verdict(
  card: CardReading,
  id: Identity,
  riders: readonly DeskRider[],
  cards: readonly CardRow[],
  profile: Pick<CardProfile, 'trust'> & Partial<Pick<CardProfile, 'rows'>>,
  autoSaving = false,
): Verdict {
  const problem = identityProblem(id, riders, cards);
  if (problem !== null) return { kind: 'problem', said: problem };
  const ride = riders.find((r) => r.number === id.number)?.rides[id.day];
  if (!ride) return { kind: 'problem', said: SAY_NOTHING };
  const active = card.rows.slice(0, ride.sections);
  const extraRows = card.rows
    .slice(ride.sections)
    .filter((r) => r.punched.some(Boolean))
    .map((r) => r.section);
  // A card with fewer rows than the class rides (#186): the sections it hasn't got are left to
  // a person, never scored.
  const missing = Math.max(0, ride.sections - active.length);
  const clear = missing === 0 && active.every((r) => r.value !== null && !r.flag);
  // Every section read, some only as probable (#315): a person confirms it, never saved by itself.
  const isProbable = (r: (typeof active)[number]) => r.flag === PROBABLE && r.value !== null;
  const confirmable =
    missing === 0 &&
    extraRows.length === 0 &&
    active.every((r) => (r.value !== null && !r.flag) || isProbable(r));
  const probable = confirmable ? active.filter(isProbable).map((r) => r.section) : [];
  const kept = (r: (typeof active)[number]) =>
    confirmable && isProbable(r) ? r.value : r.flag ? null : r.value;
  const why = (r: (typeof active)[number]) =>
    isProbable(r)
      ? confirmable
        ? r.edge
          ? EDGE_NOTCH
          : PROBABLE
        : 'LOW_CONF'
      : (r.flag ?? null);
  // A card read with another row count than its profile's (#186) is always confirmed.
  const sameRows = profile.rows === undefined || card.rows.length === profile.rows;
  if (autoSaving && clear && extraRows.length === 0 && sameRows && canAutoAccept(profile)) {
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
    scores: [...active.map(kept), ...none],
    confidence: [...active.map((r) => r.margin), ...none],
    reasons: [...active.map(why), ...none.map(() => NO_ROW)],
    extraRows,
    confirm: confirmable,
    probable,
  };
}

/**
 * The sections the desk may score as missed (#291): every undecided section has no punch at
 * all, and nothing else on the card is in doubt (no punch past the class's sections, no section
 * the card has no row for). Empty when the choice isn't offered. tScore never scores a miss by
 * itself (decision 21): this only says the desk may choose to.
 */
export function missedSections(v: Verdict): number[] {
  if (v.kind !== 'review' || v.extraRows.length > 0) return [];
  const undecided = v.scores.flatMap((score, i) => (score === null ? [i] : []));
  if (undecided.length === 0) return [];
  if (!undecided.every((i) => v.reasons[i] === 'NO_PUNCH')) return [];
  return undecided.map((i) => i + 1);
}

/** A reading with its empty sections scored as missed (#291): 5, with the reason MISSED. */
export function scoredMissed(
  v: Extract<Verdict, { kind: 'review' }>,
  missed: readonly number[],
): { scores: number[]; reasons: (string | null)[] } {
  const isMissed = (i: number) => missed.includes(i + 1);
  return {
    scores: v.scores.map((score, i) => (isMissed(i) ? MISSED_SCORE : (score ?? 0))),
    reasons: v.reasons.map((reason, i) => (isMissed(i) ? MISSED_REASON : reason)),
  };
}

/** Sections as words, in the app's language: "6 and 7", "3, 6 and 7". */
export function sectionList(sections: readonly number[]): string {
  return new Intl.ListFormat(i18next.language || 'en', { type: 'conjunction' }).format(
    sections.map(String),
  );
}

/** The reason kept with a section scored as missed (#291), as the store has it. */
export const MISSED_REASON = 'MISSED';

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
  #shown: Said | null = null;
  #next: string | null = null;
  #run = 0;
  /** Say this now. */
  say(message: Said): Said {
    this.#shown = message;
    this.#next = null;
    this.#run = 0;
    return message;
  }
  /** A frame's message: the message to show, which stays the old one until the new one holds. */
  hold(message: Said): Said {
    if (this.#shown === null) return this.say(message);
    const id = saidId(message);
    if (id === saidId(this.#shown)) {
      this.#next = null;
      this.#run = 0;
      return this.#shown;
    }
    this.#run = id === this.#next ? this.#run + 1 : 1;
    this.#next = id;
    return this.#run >= HOLD_FRAMES ? this.say(message) : this.#shown;
  }
}

/** Frames running with no card before a card taken is counted as lifted off (#233). */
export const LIFT_FRAMES = 3;

/** A frame cut into this many cells across (and as many down as fit), each its mean grey. */
const THUMB_CELLS = 32;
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

/** A cell changed when its grey moved this much from the last frame (camera noise is far less). */
const CELL_CHANGE = 24;
/** The frame is moving when this share of its cells changed: a hand in view, a card slid. */
const MOVING_SHARE = 0.03;
/**
 * A camera on auto-exposure brightens or darkens the whole picture by a step (#393): the change
 * in brightness is taken out before comparing, as the middle of the cells' ratios, now to last.
 * Cells darker than this are left out of it (their ratio is mostly noise)...
 */
const GAIN_FLOOR = 12;
/** ...and the step taken out is never more than this either way. */
const GAIN_MAX = 2;
/** A cell this bright may be clipped at white: it can't get brighter with the step. */
const CLIPPED = 250;

/** The overall brightness change from `last` to `now`: the middle of the cells' ratios. */
function brightnessStep(last: Thumb, now: Thumb): number {
  const ratios: number[] = [];
  for (let c = 0; c < now.grey.length; c++) {
    const a = last.grey[c] ?? 0;
    const b = now.grey[c] ?? 0;
    if (a >= GAIN_FLOOR && b >= GAIN_FLOOR && a < CLIPPED && b < CLIPPED) ratios.push(b / a);
  }
  if (ratios.length === 0) return 1;
  ratios.sort((x, y) => x - y);
  const middle = ratios[Math.floor(ratios.length / 2)] ?? 1;
  return Math.min(GAIN_MAX, Math.max(1 / GAIN_MAX, middle));
}

/**
 * Whether a frame differs a lot from the last one: something is moving in view (#233). The
 * picture brightening or darkening all over (the camera's exposure, #393) isn't movement.
 */
export function frameMoved(last: Thumb | null, now: Thumb): boolean {
  if (!last || last.width !== now.width || last.height !== now.height) return false;
  const step = brightnessStep(last, now);
  let changed = 0;
  for (let c = 0; c < now.grey.length; c++) {
    const a = last.grey[c] ?? 0;
    const b = now.grey[c] ?? 0;
    // A cell clipped at white in one frame can't follow the step: brighter is no change.
    if (a >= CLIPPED && b / step >= a) continue;
    if (b >= CLIPPED && a * step >= b) continue;
    if (Math.abs(b / step - a) > CELL_CHANGE) changed++;
  }
  return changed / now.grey.length >= MOVING_SHARE;
}

/** What the desk does with a frame, from comparing it with those before (#233, #393). */
export interface FrameStep {
  /** Something is moving in view. */
  readonly moving: boolean;
  /**
   * Leave this frame be (not read, not checked): it changed from a still picture, and the next
   * frame says whether it was damaged on its way from the camera or something really moved.
   */
  readonly skip: boolean;
  /** The frame before was damaged: it changed, and this one is as the one before it again. */
  readonly damaged: boolean;
}

/**
 * The desk's frames, one by one (#233, #393). A frame damaged on its way from the camera (a
 * jiggled cable, a USB problem) shows a still card jumped sideways for one frame, then back: A,
 * B, A. So a frame that changes a still picture is held back a frame: if the next is as the one
 * before it, it was damaged and is skipped; if not, something really moved. Only a change from a
 * still picture is held back, so a card settling after a hand leaves is read without waiting.
 */
export class FrameWatch {
  #last: Thumb | null = null;
  #still = false;
  #held: Thumb | null = null;

  push(now: Thumb): FrameStep {
    if (this.#held) {
      this.#held = null;
      if (!frameMoved(this.#last, now)) {
        // As it was before the held frame: that one was damaged.
        this.#last = now;
        this.#still = true;
        return { moving: false, skip: false, damaged: true };
      }
      // Something really moved: said now, a frame late.
      this.#last = now;
      this.#still = false;
      return { moving: true, skip: false, damaged: false };
    }
    const moving = frameMoved(this.#last, now);
    if (moving && this.#still) {
      this.#held = now;
      return { moving: false, skip: true, damaged: false };
    }
    this.#still = !!this.#last && !moving;
    this.#last = now;
    return { moving, skip: false, damaged: false };
  }
}

/** The camera's picture is breaking up when this many frames were damaged... */
export const DAMAGED_FRAMES = 5;
/** ...in this many frames (about ten seconds)... */
export const DAMAGED_WINDOW = 40;

/**
 * Damaged frames counted (#393), for the log, and whether to tell the volunteer to check the
 * camera's cable: several damaged in the last few seconds. Said until a window passes with none.
 */
export class DamagedFrames {
  #recent: boolean[] = [];
  #total = 0;
  #frames = 0;
  #warn = false;

  /** The next frame: whether to warn, and `log` when the count reaches 1, 10, 100… or it warns. */
  push(damaged: boolean): {
    readonly warn: boolean;
    readonly log: boolean;
    readonly total: number;
    readonly frames: number;
  } {
    this.#frames++;
    this.#recent.push(damaged);
    if (this.#recent.length > DAMAGED_WINDOW) this.#recent.shift();
    if (damaged) this.#total++;
    const lately = this.#recent.filter(Boolean).length;
    const was = this.#warn;
    if (lately >= DAMAGED_FRAMES) this.#warn = true;
    else if (lately === 0) this.#warn = false;
    const tens = damaged && /^10*$/.test(String(this.#total));
    return {
      warn: this.#warn,
      log: (this.#warn && !was) || tens,
      total: this.#total,
      frames: this.#frames,
    };
  }
}
