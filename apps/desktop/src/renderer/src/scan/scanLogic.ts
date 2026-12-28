/**
 * The Scan desk's decisions, kept apart from the screen so they can be tested: when a card is
 * lying still and what its frames read together, whose card it is, and whether it can be saved
 * without a person looking.
 */
import i18next from '../i18n';
import type { ParseKeys } from 'i18next';
import { cardFirstLap, lapFirstRows, lapsOfCard } from '@tscore/core';
import type { CardProfile, Lap2Start } from '@tscore/core';
import type {
  CardReading,
  CardShape,
  LabelId,
  MatView,
  ReadResult,
  RgbaImage,
  PrintedNumber,
} from '@tscore/vision';
import type { CardDesk, CardRow, DeskRider, ScanRider } from '../../../shared/ipc';
import { EDGE_NOTCH, PROBABLE, reachesSecond } from '@tscore/vision';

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
 * score. So does a frame showing the hole reach a second number, however clear the others are: a
 * hole between two scores is a person's to decide. A row no frame reads clearly keeps its flag; one read clearly too seldom waits for more
 * frames, then goes to a person.
 */
function combineRow(rows: readonly Row[], last: boolean): Row | null {
  const latest = rows[rows.length - 1] as Row;
  const clear = rows.filter(clearRow);
  const keys = new Set(clear.map(rowKey));
  if (keys.size > 1) return { ...latest, value: null, inverse: false, flag: 'LOW_CONF' };
  const between = clear.length > 0 && rows.findLast((r) => !clearRow(r) && reachesSecond(r));
  if (between) return { ...between, value: null, inverse: false, flag: 'LOW_CONF' };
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

/** Rows (from 1) the steady frames didn't agree were clear, for the log. */
export interface FramesDiffer {
  /** Read clearly in enough frames, and not in others: the clear reading was taken. */
  readonly outvoted: readonly number[];
  /** Clear in some frames, with the hole reaching a second number in others: sent to a person. */
  readonly between: readonly number[];
}

/** Which rows the frames differed on, given what they came to. Null when none. */
function framesDiffer(
  frames: readonly CardReading[],
  combined: readonly Row[],
): FramesDiffer | null {
  const outvoted: number[] = [];
  const between: number[] = [];
  combined.forEach((row, i) => {
    const rows = frames.map((f) => f.rows[i] as Row);
    const unclear = rows.filter((r) => !clearRow(r));
    if (unclear.length === 0 || unclear.length === rows.length) return;
    if (clearRow(row)) outvoted.push(i + 1);
    else if (unclear.some(reachesSecond)) between.push(i + 1);
  });
  return outvoted.length + between.length > 0 ? { outvoted, between } : null;
}

/**
 * A frame whose sharpness is under this share of the sharpest of the recent frames is blurred
 * (#397): taken mid-sway, or as the card was put down. Judged against the recent frames, not a
 * fixed level, as cameras differ (architecture §5.6).
 */
const BLURRED = 0.7;
/** The recent frames whose sharpness a frame is judged against. */
const SHARP_FRAMES = 8;

/**
 * Settles on the card, not the reading (#209): once the card has lain still for STEADY_FRAMES
 * frames, their readings are combined row by row. An edge punch that flickers between its score
 * and LOW_CONF from frame to frame no longer stops a still card being read. A frame clearly less
 * sharp than the recent ones (the camera swaying in the wind, #397) is left out, so the card is
 * read from the sharp frames between gusts; never more than MOST_FRAMES running, so a card that
 * stays blurred is read from what there is, and goes to a person if it must.
 */
export class SteadyGate {
  #frames: CardReading[] = [];
  #sharpness: number[] = [];
  #blurredRun = 0;
  #blurred = 0;
  #differ: FramesDiffer | null = null;
  /**
   * Add a frame's reading (null = no card in this frame). The combined reading once the card has
   * been still long enough and every row is settled, else null.
   */
  push(card: CardReading | null): CardReading | null {
    if (!card) {
      this.#frames = [];
      return null;
    }
    if (this.#isBlurred(card)) return null;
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
    this.#differ = framesDiffer(this.#frames, rows);
    return { ...card, rows };
  }
  /** The rows the frames of the last combined reading differed on, for the log. */
  get differ(): FramesDiffer | null {
    return this.#differ;
  }
  /** Whether to leave this frame out as blurred (#397), and remember its sharpness. */
  #isBlurred(card: CardReading): boolean {
    const sharpness = card.measured?.sharpness;
    if (sharpness === undefined || sharpness === null) return false;
    const sharpest = Math.max(0, ...this.#sharpness);
    this.#sharpness.push(sharpness);
    if (this.#sharpness.length > SHARP_FRAMES) this.#sharpness.shift();
    if (sharpness >= BLURRED * sharpest) {
      this.#blurredRun = 0;
      return false;
    }
    // Blurred MOST_FRAMES running: read the blurred frames until a sharp one comes.
    if (this.#blurredRun >= MOST_FRAMES) return false;
    this.#blurredRun++;
    this.#blurred++;
    return true;
  }
  /** Frames left out as blurred since the desk opened (#397), for the log. */
  get blurred(): number {
    return this.#blurred;
  }
  reset(): void {
    this.#frames = [];
    this.#blurredRun = 0;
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
  /**
   * Where the lap came from when not from the QR (#408): the label's printed "LAP n", the next
   * lap not in yet (a guess), or chosen by the desk.
   */
  readonly lapFrom?: 'printed' | 'next' | 'chosen';
}

/** The event's laps on one card (#513), as the desk has them: 1 lap a card, or 2. */
export interface CardLaps {
  readonly perCard: number;
  /** Where lap 2's section 1 is, when a lap is shorter than half the card. */
  readonly lap2Start?: Lap2Start;
}

/** The event's laps on one card (#513), from what the desk has. */
export function cardLapsOf(desk: Pick<CardDesk, 'lapsOnCard' | 'lap2Start'>): CardLaps {
  return {
    perCard: desk.lapsOnCard,
    ...(desk.lap2Start !== undefined && { lap2Start: desk.lap2Start }),
  };
}

/** One lap on a card (#513): the lap, and the card's rows its sections are on (0 = row 1). */
export interface LapOnCard {
  readonly lap: number;
  readonly rows: readonly number[];
}

/**
 * The laps on the card whose first lap is `id.lap`, and where each lap's sections are on it
 * (#513). One lap, on the card's first rows, unless the event has two laps on one card and the
 * rider's class rides another lap on this card.
 */
export function lapsOnThisCard(
  id: Pick<Identity, 'number' | 'day' | 'lap'>,
  riders: readonly DeskRider[],
  laps: CardLaps,
  cardRows: number,
): LapOnCard[] {
  const ride = riders.find((r) => r.number === id.number)?.rides[id.day];
  const sections = ride?.sections ?? 0;
  const here = ride && laps.perCard > 1 ? lapsOfCard(id.lap, ride.laps, laps.perCard) : [id.lap];
  const firsts = lapFirstRows(here.length, sections, cardRows, laps.lap2Start);
  return here.map((lap, k) => ({
    lap,
    rows: Array.from({ length: sections }, (_, i) => (firsts[k] ?? 0) + i),
  }));
}

/**
 * A card holding two laps (#513) with its rows in lap order: lap 1's sections, then lap 2's,
 * numbered on (1 to 20 for two 10-section laps), then the rows no lap uses, so a punch there is
 * still a punch past the class's sections. A card with one lap is as read.
 */
export function rowsInLapOrder(card: CardReading, onCard: readonly LapOnCard[]): CardReading {
  if (onCard.length < 2) return card;
  const used = new Set<number>();
  const rows: Row[] = [];
  for (const l of onCard) {
    for (const i of l.rows) {
      used.add(i);
      const row = card.rows[i];
      // A card with fewer rows than the laps need (#186): the rest are left to a person.
      if (row && rows.length === used.size - 1) rows.push(row);
    }
  }
  card.rows.forEach((row, i) => {
    if (!used.has(i)) rows.push(row);
  });
  return { ...card, rows: rows.map((row, i) => ({ ...row, section: i + 1 })) };
}

/** The card's laps to expect from a rider on a day: the first card not all in yet (or the last). */
export function nextLap(
  rider: DeskRider,
  day: number,
  cards: readonly CardRow[],
  perCard = 1,
): number {
  const laps = rider.rides[day]?.laps ?? 1;
  for (let lap = 1; lap <= laps; lap++) {
    if (!cards.some((c) => c.number === rider.number && c.day === day && c.lap === lap)) {
      return cardFirstLap(lap, perCard);
    }
  }
  return cardFirstLap(laps, perCard);
}

/**
 * What two looks running at a label's print agree on: its number, and its lap if that's the same
 * too. Null until they agree, so a digit misread in one flickering frame suggests nobody.
 */
export function printAgreed(
  before: PrintedNumber | null,
  now: PrintedNumber | null,
): { readonly number: number; readonly lap: number | null } | null {
  if (!before || !now || now.number === null || now.number !== before.number) return null;
  return { number: now.number, lap: now.lap === before.lap ? now.lap : null };
}

/**
 * The lap for a card whose QR code didn't read (#408): the lap printed on its label when that
 * read and the rider rides it that day, otherwise the next lap not in yet. A printed lap that's
 * already in is kept, so the desk sees the card is in already rather than saving it as another lap.
 */
export function lapFor(
  rider: DeskRider,
  day: number,
  cards: readonly CardRow[],
  printed: number | null,
  perCard = 1,
): Pick<Identity, 'lap' | 'lapFrom'> {
  const laps = rider.rides[day]?.laps ?? 1;
  if (printed !== null && printed >= 1 && printed <= laps) {
    // "LAPS 1–2" may read as either lap (#513): its card is the same.
    return { lap: cardFirstLap(printed, perCard), lapFrom: 'printed' };
  }
  return { lap: nextLap(rider, day, cards, perCard), lapFrom: 'next' };
}

/**
 * The laps a rider rides on a day, for the desk to choose from (#408): 1 to the class's laps, or
 * with two laps on one card (#513), each card's first lap (1, 3 …).
 */
export function lapChoices(rider: DeskRider | undefined, day: number, perCard = 1): number[] {
  return cardStarts(rider?.rides[day]?.laps ?? 0, perCard);
}

/**
 * The lap is only a guess (the next one not in yet) and the rider rides more than one: the desk
 * must choose it before the card is saved, so a card is never saved on a lap nobody looked at.
 */
export function lapIsGuess(id: Identity, rider: DeskRider | undefined, perCard = 1): boolean {
  return (
    id.from !== 'label' && id.lapFrom === 'next' && lapChoices(rider, id.day, perCard).length > 1
  );
}

/** The lap a number key chooses: that card's first lap, or null when the rider doesn't ride it. */
export function lapForKey(
  key: string,
  rider: DeskRider | undefined,
  day: number,
  perCard = 1,
): number | null {
  if (!/^[1-9]$/.test(key) || Number(key) > (rider?.rides[day]?.laps ?? 0)) return null;
  return cardFirstLap(Number(key), perCard);
}

/**
 * The rider number typed so far, once it can only be that rider: with riders 2 and 26, "2" may be
 * the start of 26, so it waits for Enter (or a pick from the list). '' until then.
 */
export function typedNumber(query: string, riders: readonly { readonly number: number }[]): string {
  const q = query.trim();
  if (!q) return '';
  const starts = riders.map((r) => String(r.number)).filter((n) => n.startsWith(q));
  return starts.length === 1 && starts[0] === q ? q : '';
}

/** Each card's first lap, for a class riding `laps` laps: 1, 2, 3 …, or 1, 3 … (#513). */
function cardStarts(laps: number, perCard: number): number[] {
  const step = Math.max(1, perCard);
  return Array.from({ length: Math.ceil(Math.max(0, laps) / step) }, (_, i) => i * step + 1);
}

/** A lap choice's words: "2", or "1–2" for a card holding two laps (#513). */
export function lapChoiceText(lap: number, laps: number, perCard = 1): string {
  const here = lapsOfCard(lap, laps, perCard);
  const last = here[here.length - 1] ?? lap;
  return last > lap ? `${lap}–${last}` : String(lap);
}

/** The lap after `lap`, back to 1 after the last: what L steps the lap to (#408). */
export function stepLap(lap: number, laps: number, perCard = 1): number {
  const choices = cardStarts(laps, perCard);
  const i = choices.indexOf(cardFirstLap(lap, perCard));
  return choices[(i + 1) % choices.length] ?? lap;
}

/** The lap before this one, going round from lap 1 to the last (#60). */
export function stepLapBack(lap: number, laps: number, perCard = 1): number {
  const choices = cardStarts(laps, perCard);
  const i = choices.indexOf(cardFirstLap(lap, perCard));
  return choices[(i + choices.length - 1) % choices.length] ?? lap;
}

/**
 * Identity from a label, if it's for this event. With two laps on one card (#513) it's the card's
 * first lap, whatever the label says (a label printed before the event chose two laps a card).
 */
export function fromLabel(label: LabelId | null, eventCode: string, perCard = 1): Identity | null {
  if (!label || label.event !== eventCode) return null;
  return {
    number: label.number,
    day: label.day,
    lap: cardFirstLap(label.lap, perCard),
    from: 'label',
  };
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
 * the desk would have saved waits for Enter.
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
    ...(v.laps !== undefined && { laps: v.laps }),
  };
}

export type Verdict =
  | {
      readonly kind: 'save';
      readonly scores: readonly number[];
      readonly confidence: readonly number[];
      readonly inverse: readonly number[];
      /** The laps on the card the scores are for, in order (#513); one lap when not said. */
      readonly laps?: number;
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
       * eye before Save. With anything else on the card unclear (`confirm` false) they still show,
       * but their `scores` are null: they go to the Review queue undecided.
       */
      readonly probable: readonly number[];
      /** The laps on the card the scores are for, in order (#513); one lap when not said. */
      readonly laps?: number;
      /**
       * A card holding two laps whose lap 2 rows have no punch at all (#513): only lap 1 is read,
       * for a person to save; lap 2 stays due.
       */
      readonly lap2Empty?: true;
      /**
       * Lap 1's sections whose row has two punches while lap 2's row for the same section has
       * none (#513): lap 2's punch is probably on lap 1's row. Both are left to a person.
       */
      readonly wrongRow?: readonly number[];
      /** The card's second lap (#513), for words about it: set with `lap2Empty` or `wrongRow`. */
      readonly secondLap?: number;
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
  /** The laps on this card (#513), when it holds more than its first. */
  onCard?: readonly LapOnCard[],
): Said | null {
  const rider = riders.find((r) => r.number === id.number);
  if (!rider) return said('scan.notListed', { number: id.number });
  if (rider.status === 'dns') return said('scan.dns', { number: id.number });
  const ride = rider.rides[id.day];
  if (!ride) return said('scan.notThatDay', { number: id.number, day: id.day });
  if (id.lap < 1 || id.lap > ride.laps) {
    return said('scan.laps', { number: id.number, laps: ride.laps, day: id.day });
  }
  for (const lap of onCard?.map((l) => l.lap) ?? [id.lap]) {
    if (
      cards.some((c) => c.number === id.number && c.day === id.day && c.lap === lap && !c.unread)
    ) {
      return said('scan.alreadyIn', { number: id.number, lap });
    }
  }
  return null;
}

/** The reason given for a section the card has no row for. */
export const NO_ROW = 'NO_ROW';

/**
 * The reason given to a section of lap 1 whose row has two punches, and to the same section of
 * lap 2 whose row has none, on a card holding two laps (#513): lap 2's punch is probably on lap
 * 1's row. Never scored by itself, and never offered as missed.
 */
export const LAP2_ON_LAP1 = 'LAP2_ON_LAP1';

/**
 * What to do with a steady reading for a rider. By default a person confirms every card (#314):
 * a clear one waits for Enter. It is saved by itself ('save', after the desk's delay) only when
 * the desk has switched automatic saving on, every section the class rides is read clearly,
 * nothing is punched past them (architecture §5.4). Automatic saving is the desk's choice, the
 * same for every card type: a card type never saves by itself, or stops one saving. A card read
 * with another number of rows than its profile has is always confirmed by a person (#186).
 */
export function verdict(
  card: CardReading,
  id: Identity,
  riders: readonly DeskRider[],
  cards: readonly CardRow[],
  profile: Partial<Pick<CardProfile, 'rows'>>,
  autoSaving = false,
  /**
   * The laps on this card and their rows (#513), from `lapsOnThisCard`. Omit for a card holding
   * one lap on its first rows.
   */
  onCard?: readonly LapOnCard[],
): Verdict {
  const problem = identityProblem(id, riders, cards, onCard);
  if (problem !== null) return { kind: 'problem', said: problem };
  const ride = riders.find((r) => r.number === id.number)?.rides[id.day];
  if (!ride) return { kind: 'problem', said: SAY_NOTHING };
  const laps = onCard && onCard.length > 1 ? onCard.length : 1;
  const read = laps > 1 && onCard ? rowsInLapOrder(card, onCard) : card;
  const sections = ride.sections * laps;
  // Lap 2's rows all empty (#513): the card came in after lap 1 (a rider who retired, say). Only
  // lap 1 is read, and a person saves it; lap 2 stays due. Never scored as missed by itself.
  const lap2 = read.rows.slice(ride.sections, sections);
  if (laps > 1 && onCard && lap2.length > 0 && lap2.every((r) => !r.punched.some(Boolean))) {
    const one = verdict(card, id, riders, cards, profile, false, onCard.slice(0, 1));
    if (one.kind !== 'review') return one;
    return { ...one, laps: 1, lap2Empty: true, secondLap: onCard[1]?.lap ?? id.lap + 1 };
  }
  const active = read.rows.slice(0, sections);
  // Lap 2's punch on lap 1's row (#513): lap 1's row has two punches and lap 2's row none.
  const wrongRow =
    laps > 1
      ? active.slice(0, ride.sections).flatMap((r, i) => {
          const other = active[ride.sections + i];
          return r.flag === 'MULTI_PUNCH' && other && !other.punched.some(Boolean) ? [i] : [];
        })
      : [];
  const isWrongRow = (position: number) =>
    wrongRow.includes(position % ride.sections) && position < sections;
  const extraRows = read.rows
    .slice(sections)
    .filter((r) => r.punched.some(Boolean))
    .map((r) => r.section);
  // A card with fewer rows than the class rides (#186): the sections it hasn't got are left to
  // a person, never scored.
  const missing = Math.max(0, sections - active.length);
  const clear = missing === 0 && active.every((r) => r.value !== null && !r.flag);
  // Every section read, some only as probable (#315): a person confirms it, never saved by itself.
  const isProbable = (r: (typeof active)[number]) => r.flag === PROBABLE && r.value !== null;
  const confirmable =
    missing === 0 &&
    extraRows.length === 0 &&
    active.every((r) => (r.value !== null && !r.flag) || isProbable(r));
  // With another section unclear, the likely scores still show, but stay undecided: the card goes
  // to the Review queue, where a person picks them, so none is kept without being confirmed.
  const probable = active.filter(isProbable).map((r) => r.section);
  const kept = (r: (typeof active)[number]) =>
    confirmable && isProbable(r) ? r.value : r.flag ? null : r.value;
  const why = (r: (typeof active)[number]) =>
    isWrongRow(r.section - 1)
      ? LAP2_ON_LAP1
      : isProbable(r)
        ? confirmable
          ? r.edge
            ? EDGE_NOTCH
            : PROBABLE
          : 'LOW_CONF'
        : (r.flag ?? null);
  // A card read with another row count than its profile's (#186) is always confirmed.
  const sameRows = profile.rows === undefined || card.rows.length === profile.rows;
  const forLaps = laps > 1 ? { laps } : {};
  if (autoSaving && clear && extraRows.length === 0 && sameRows) {
    return {
      kind: 'save',
      scores: active.map((r) => r.value ?? 0),
      confidence: active.map((r) => r.margin),
      inverse: active.filter((r) => r.inverse).map((r) => r.section),
      ...forLaps,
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
    ...forLaps,
    ...(wrongRow.length > 0 && {
      wrongRow: wrongRow.map((i) => i + 1),
      secondLap: onCard?.[1]?.lap ?? id.lap + 1,
    }),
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

/**
 * The desk may send a card whose only doubt is a probable section (#315) to the Review queue (R)
 * instead of checking it now, to keep the queue at the desk moving. Not offered when the card asks
 * anything else first: a missed section, lap 2 empty or on lap 1's row (#513).
 */
export function canSendProbable(v: Verdict): v is Extract<Verdict, { kind: 'review' }> {
  return (
    v.kind === 'review' &&
    v.confirm &&
    v.probable.length > 0 &&
    !v.lap2Empty &&
    (v.wrongRow?.length ?? 0) === 0
  );
}

/**
 * A probable reading sent to the Review queue (R): its probable sections left undecided, as
 * LOW_CONF, like probable sections beside an unclear one. Nobody confirmed them, so none is kept.
 */
export function probableToReview(
  v: Extract<Verdict, { kind: 'review' }>,
): Extract<Verdict, { kind: 'review' }> {
  const isProbable = (i: number) => v.reasons[i] === PROBABLE || v.reasons[i] === EDGE_NOTCH;
  return {
    ...v,
    confirm: false,
    scores: v.scores.map((s, i) => (isProbable(i) ? null : s)),
    reasons: v.reasons.map((r, i) => (isProbable(i) ? 'LOW_CONF' : r)),
  };
}

/**
 * A reading with its empty sections scored as missed (#291), with the reason MISSED: 5, or 0 in a
 * gate trial (ADR 0018), as `missedSectionScore` says.
 */
export function scoredMissed(
  v: Extract<Verdict, { kind: 'review' }>,
  missed: readonly number[],
  score: number,
): { scores: number[]; reasons: (string | null)[] } {
  const isMissed = (i: number) => missed.includes(i + 1);
  return {
    scores: v.scores.map((s, i) => (isMissed(i) ? score : (s ?? 0))),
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

/**
 * A camera swaying on its arm in the wind (#397) shifts the whole picture: the shift is looked
 * for this many cells each way (an eighth of the picture's width), and taken out before
 * comparing.
 */
const SWAY_CELLS = 4;
/** A cell's difference counts for at most this when finding the shift, so a hand doesn't steer it. */
const SWAY_CAP = 2 * CELL_CHANGE;
/** Each cell of shift costs this much, so a plain picture (an empty mat) is taken as not shifted. */
const SWAY_COST = 0.05;
/** With the picture shifted, a cell at an edge may change by this share of the edge's height. */
const SWAY_EDGE = 0.5;

/**
 * A thumbnail's grey at a point between its cells (straight between the four around it). A point
 * beyond its edge takes the edge's grey: what came into view as the camera swayed is taken to be
 * more of what was at the edge (the mat), so a card or a hand coming in at the edge isn't sway.
 */
function greyAt(t: Thumb, x: number, y: number): number {
  const cx = Math.min(t.width - 1, Math.max(0, x));
  const cy = Math.min(t.height - 1, Math.max(0, y));
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const fx = cx - x0;
  const fy = cy - y0;
  const at = (gx: number, gy: number) => t.grey[gy * t.width + gx] ?? 0;
  const x1 = Math.min(t.width - 1, x0 + 1);
  const y1 = Math.min(t.height - 1, y0 + 1);
  const top = at(x0, y0) * (1 - fx) + at(x1, y0) * fx;
  const bottom = at(x0, y1) * (1 - fx) + at(x1, y1) * fx;
  return top * (1 - fy) + bottom * fy;
}

/**
 * Each cell of `now` paired with where it was in `last`, the picture shifted by (dx, dy) cells,
 * as [last's grey, now's grey, (x, y) in last].
 */
function pairs(
  last: Thumb,
  now: Thumb,
  dx: number,
  dy: number,
): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (let y = 0; y < now.height; y++) {
    for (let x = 0; x < now.width; x++) {
      const lx = Math.min(last.width - 1, Math.max(0, x + dx));
      const ly = Math.min(last.height - 1, Math.max(0, y + dy));
      out.push([greyAt(last, lx, ly), now.grey[y * now.width + x] ?? 0, lx, ly]);
    }
  }
  return out;
}

/**
 * How far the grey ranges round a point of a thumbnail (the cells either side of it, and one
 * more): large at an edge. A cell's mean, shifted by part of a cell, can be anything in it.
 */
function rangeAround(t: Thumb, x: number, y: number): number {
  let low = Infinity;
  let high = -Infinity;
  const x1 = Math.min(t.width - 1, Math.ceil(x) + 1);
  const y1 = Math.min(t.height - 1, Math.ceil(y) + 1);
  for (let cy = Math.max(0, Math.floor(y) - 1); cy <= y1; cy++) {
    for (let cx = Math.max(0, Math.floor(x) - 1); cx <= x1; cx++) {
      const g = t.grey[cy * t.width + cx] ?? 0;
      if (g < low) low = g;
      if (g > high) high = g;
    }
  }
  return high - low;
}

/** The middle of the cells' brightness ratios, now to last (#393). */
function brightnessStep(cells: readonly (readonly [number, number, ...number[]])[]): number {
  const ratios: number[] = [];
  for (const [a, b] of cells) {
    if (a >= GAIN_FLOOR && b >= GAIN_FLOOR && a < CLIPPED && b < CLIPPED) ratios.push(b / a);
  }
  if (ratios.length === 0) return 1;
  ratios.sort((x, y) => x - y);
  const middle = ratios[Math.floor(ratios.length / 2)] ?? 1;
  return Math.min(GAIN_MAX, Math.max(1 / GAIN_MAX, middle));
}

/** How badly the picture lines up shifted by (dx, dy): the cells' capped mean difference. */
function misfit(last: Thumb, now: Thumb, dx: number, dy: number, step: number): number {
  let sum = 0;
  for (let y = 0; y < now.height; y++) {
    for (let x = 0; x < now.width; x++) {
      const b = (now.grey[y * now.width + x] ?? 0) / step;
      sum += Math.min(SWAY_CAP, Math.abs(b - greyAt(last, x + dx, y + dy)));
    }
  }
  return sum / now.grey.length + SWAY_COST * Math.hypot(dx, dy);
}

/**
 * The whole picture's shift from `last` to `now`, in cells (#397): where each of `now`'s cells
 * was in `last`. Found to the nearest half cell (a shift of part of a cell blurs edges, so whole
 * cells alone can miss it), then to an eighth of one.
 */
function swayOf(last: Thumb, now: Thumb, step: number): { dx: number; dy: number } {
  let best = { dx: 0, dy: 0 };
  let least = misfit(last, now, 0, 0, step);
  const search = (from: { dx: number; dy: number }, reach: number, by: number) => {
    for (let i = -reach; i <= reach; i++) {
      for (let j = -reach; j <= reach; j++) {
        const dx = from.dx + j * by;
        const dy = from.dy + i * by;
        const m = misfit(last, now, dx, dy, step);
        if (m < least) {
          least = m;
          best = { dx, dy };
        }
      }
    }
  };
  search({ dx: 0, dy: 0 }, 2 * SWAY_CELLS, 0.5);
  search(best, 2, 0.125);
  return best;
}

/** How a frame differs from the last one (#233, #393, #397). */
export interface FrameChange {
  /** The share of the picture's cells that changed, once the sway and any brightness step are taken out. */
  readonly changed: number;
  /** The whole picture's shift (the camera swaying), as a share of the picture's width. */
  readonly sway: number;
  /** The shift across and down, as shares of the picture's width: where things in `now` were in `last`. */
  readonly dx: number;
  readonly dy: number;
}

const NO_CHANGE: FrameChange = { changed: 0, sway: 0, dx: 0, dy: 0 };

/**
 * How a frame differs from the last one. The whole picture shifting (the camera swaying in the
 * wind, #397) and brightening or darkening (its exposure, #393) are taken out first: what's left
 * is something moving in view.
 */
export function frameChange(last: Thumb | null, now: Thumb): FrameChange {
  if (!last || last.width !== now.width || last.height !== now.height) return NO_CHANGE;
  const { dx, dy } = swayOf(last, now, brightnessStep(pairs(last, now, 0, 0)));
  const cells = pairs(last, now, dx, dy);
  const step = brightnessStep(cells);
  // Shifted by part of a cell (the shift found is only near the true one), a cell at an edge can
  // take any grey between the edge's two sides: only a change beyond that is something moving.
  let changed = 0;
  for (const [a, b, lx, ly] of cells) {
    // A cell clipped at white in one frame can't follow the step: brighter is no change.
    if (a >= CLIPPED && b / step >= a) continue;
    if (b >= CLIPPED && a * step >= b) continue;
    const allow = CELL_CHANGE + SWAY_EDGE * rangeAround(last, lx, ly);
    if (Math.abs(b / step - a) > allow) changed++;
  }
  return {
    changed: changed / cells.length,
    sway: Math.hypot(dx, dy) / now.width,
    dx: dx / now.width,
    dy: dy / now.width,
  };
}

/**
 * Whether a frame differs a lot from the last one: something is moving in view (#233). The
 * picture brightening or darkening all over (the camera's exposure, #393), or shifting all
 * over (the camera swaying, #397), isn't movement.
 */
export function frameMoved(last: Thumb | null, now: Thumb): boolean {
  return frameChange(last, now).changed >= MOVING_SHARE;
}

/**
 * The picture jumped when it shifted this much (a share of its width: half a thumbnail cell)
 * from one frame to the next (#397).
 */
export const JUMP = 0.5 / THUMB_CELLS;
/**
 * A camera swaying on its arm moves to and fro about where it hangs; a card slid across a plain
 * mat moves one way, and looks the same from one frame to the next. So the shifts are added up,
 * the sum fading by this share each frame, and a sum beyond SWAY_MOST is something moving (#397).
 */
const SWAY_FADE = 0.1;
/** The most the picture is taken to have swayed from where it hangs, a share of its width. */
const SWAY_MOST = 0.125;

/** What the desk does with a frame, from comparing it with those before (#233, #393, #397). */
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
  /**
   * How far the whole picture shifted from the last frame (the camera swaying), a share of its
   * width.
   */
  readonly sway: number;
}

/**
 * The desk's frames, one by one (#233, #393, #397). A frame damaged on its way from the camera
 * (a jiggled cable, a USB problem) shows a still card jumped sideways for one frame, then back:
 * A, B, A. So a frame that changes or jumps from a still picture is held back a frame: if the next
 * is as the one before it, it was damaged and is skipped; if not, something really moved, or the
 * camera is swaying. Only a change from a still picture is held back, so a card settling after
 * a hand leaves, or a camera swaying in the wind, is read without waiting. The whole picture
 * shifting to and fro (the camera swaying) is taken out, and isn't movement (#397).
 */
export class FrameWatch {
  #last: Thumb | null = null;
  #still = false;
  #held: Thumb | null = null;
  /** The picture's shift added up over the frames, fading (#397). */
  #drift = { x: 0, y: 0 };

  /** Something moving in view, or the picture shifting further than a camera sways. */
  #moving(change: FrameChange): boolean {
    if (change.changed >= MOVING_SHARE) {
      // Something moving in view: the shift found is no measure of the camera's.
      this.#drift = { x: 0, y: 0 };
      return true;
    }
    const x = this.#drift.x * (1 - SWAY_FADE) + change.dx;
    const y = this.#drift.y * (1 - SWAY_FADE) + change.dy;
    this.#drift = { x, y };
    return Math.hypot(x, y) > SWAY_MOST;
  }

  push(now: Thumb): FrameStep {
    if (this.#held) {
      this.#held = null;
      const back = frameChange(this.#last, now);
      if (back.changed < MOVING_SHARE && back.sway < JUMP) {
        // As it was before the held frame: that one was damaged.
        this.#last = now;
        this.#still = true;
        return { moving: false, skip: false, damaged: true, sway: back.sway };
      }
      // Something really moved, said now, a frame late; or the camera is swaying.
      const moving = this.#moving(back);
      this.#last = now;
      this.#still = false;
      return { moving, skip: false, damaged: false, sway: back.sway };
    }
    const change = frameChange(this.#last, now);
    const jumped = change.sway >= JUMP;
    if ((change.changed >= MOVING_SHARE || jumped) && this.#still) {
      this.#held = now;
      return { moving: false, skip: true, damaged: false, sway: change.sway };
    }
    const moving = this.#moving(change);
    this.#still = !!this.#last && !moving && !jumped;
    this.#last = now;
    return { moving, skip: false, damaged: false, sway: change.sway };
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

/** The camera is swaying when this many frames jumped (#397)... */
export const SWAY_FRAMES = 5;
/** ...in this many frames (about ten seconds). */
export const SWAY_WINDOW = 40;

/**
 * The camera swaying in the wind (#397), for the log, so windy conditions show in the problem
 * report: said once as each windy spell starts (several frames jumped in a few seconds), with
 * the most it swayed and the frames left out as blurred so far. A spell ends when a whole window
 * passes with no jump.
 */
export class SwayLog {
  #recent: number[] = [];
  #windy = false;

  /** The next frame's sway (a share of the picture's width): whether to log, and what. */
  push(sway: number): {
    readonly log: boolean;
    readonly swayed: number;
    readonly frames: number;
    readonly most: number;
  } {
    this.#recent.push(sway);
    if (this.#recent.length > SWAY_WINDOW) this.#recent.shift();
    const swayed = this.#recent.filter((s) => s >= JUMP).length;
    const was = this.#windy;
    if (swayed >= SWAY_FRAMES) this.#windy = true;
    else if (swayed === 0) this.#windy = false;
    return {
      log: this.#windy && !was,
      swayed,
      frames: this.#recent.length,
      most: Math.max(...this.#recent),
    };
  }
}
