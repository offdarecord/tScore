/**
 * One event on disk: a folder holding `event.sqlite`, `cards/` (card images), `exports/` and
 * `backups/` (ADR 0005). All reads and writes of event data go through this class.
 *
 * - Every change is one transaction: it's all saved, or none of it is. A confirmed card is
 *   committed before `recordCard` returns, so the app can play the OK sound after it.
 * - Scores are append-only versions; every change is in the audit log (ADR 0007).
 * - `resultsInput()` hands the results engine the current scores. The engine never sees the
 *   database.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  CARD_PROFILES,
  CLUB_MAX,
  MACHINE_MAX,
  NAME_MAX,
  classesFromSetup,
  scoringFromSetup,
  sectionScores,
  validateEventSetup,
  withNewClasses,
  type CardInput,
  type ClassInput,
  type EntryInput,
  type EntryStatus,
  type EventInput,
  type EventSetup,
  type NewClass,
  type PenaltyInput,
  type CompetitionStatus,
  CLASS_NOTE_MAX,
  LIVE_MESSAGE_MAX,
  liveMessageText,
  type ClassNoteEdit,
  type RideOffDecision,
  type ScanStats,
  type Shortening,
} from '@tscore/core';
import { backupTo, openDatabase, transaction } from './database.js';
import { SetupError, StoreError } from './errors.js';

export const EVENT_FILE = 'event.sqlite';
export const LOGO_MAX_BYTES = 1_000_000;
export const LOGO_MAX_SPONSORS = 8;

export type LogoRole = 'event' | 'club' | 'sponsor';

export interface LogoInfo {
  readonly id: string;
  readonly role: LogoRole;
  readonly position: number;
  readonly mime: 'image/png' | 'image/jpeg';
  readonly bytes: number;
}

/** The picture's type, if it can be a logo; otherwise the error the desk sees. */
function checkLogo(data: Uint8Array): LogoInfo['mime'] {
  const mime = imageType(data);
  if (!mime)
    throw new StoreError('STORE_LOGO_TYPE', 'A logo must be a PNG or JPEG picture.', {
      key: 'errors.STORE_LOGO_TYPE',
    });
  if (data.length > LOGO_MAX_BYTES) {
    throw new StoreError(
      'STORE_LOGO_SIZE',
      `That picture is ${(data.length / 1_000_000).toFixed(1)} MB. Logos can be up to 1 MB: save a smaller copy.`,
      { key: 'errors.STORE_LOGO_SIZE', values: { size: (data.length / 1_000_000).toFixed(1) } },
    );
  }
  return mime;
}

/** PNG or JPEG, from the first bytes (never from a file name). */
export function imageType(data: Uint8Array): LogoInfo['mime'] | null {
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (data.length > 8 && png.every((b, i) => data[i] === b)) return 'image/png';
  if (data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg';
  }
  return null;
}
export const EVENT_DIRS = ['cards', 'exports', 'backups'] as const;

/** Who and where changes come from, recorded on every row and audit event. */
export interface StoreContext {
  /** This laptop's id (a UUID kept in app settings), so a second station never clashes. */
  readonly stationId: string;
  /** The app version, recorded in the file. */
  readonly appVersion: string;
  /** Who is at the keyboard, if known. */
  readonly operator?: string;
  /** For tests. */
  readonly now?: () => Date;
  /** For tests. */
  readonly newId?: () => string;
}

/** Where a score came from: the scanner, the review queue, typed in, amended, or imported. */
export type ScoreSource = 'scan' | 'review' | 'manual' | 'amend' | 'import';

/**
 * The reason on every section of a card the scan desk couldn't read (#207): its photo and whose
 * card it is are kept, and a person enters the scores by hand.
 */
export const UNREAD_REASON = 'UNREAD';

/**
 * The reason on every section of a card discarded from the review queue to be scanned again
 * (#228). Its photo and score history are kept; the desk takes the next scan of that lap as a new
 * card, and until then the card is not in.
 */
export const DISCARDED_REASON = 'DISCARDED';

/**
 * The reason on a section the reader found no punch in, that a person chose to score as missed:
 * 5, as a missed section scores (MoMS 15.12.3; #291). tScore never scores a miss by itself
 * (decision 21): this is recorded only when the desk or the Review queue chose it.
 */
export const MISSED_REASON = 'MISSED';

/**
 * The reason on a section of lap 1 whose row has two punches, and on the same section of lap 2
 * whose row has none, on a card holding two laps (#513): lap 2's punch is probably on lap 1's
 * row. A person decides both from the photo.
 */
export const LAP2_ON_LAP1_REASON = 'LAP2_ON_LAP1';

/** How the scan desk found a scanned card's rider (#313). */
export type RiderSource = 'qr' | 'printed-number' | 'typed';

/**
 * How a scanned card's rider was found (#313): its label's QR code, a rider suggested from the
 * label's printed number and confirmed (#299), or typed by the desk.
 */
export interface RiderFound {
  readonly by: RiderSource;
  /** For printed-number: the rider number suggested. */
  readonly suggested?: number;
  /** For printed-number: the suggestion was taken as shown (false: the desk changed it). */
  readonly accepted?: boolean;
}

const RIDER_SOURCES: readonly RiderSource[] = ['qr', 'printed-number', 'typed'];

/** A card's rider source as kept in its audit detail. */
function riderDetail(r: RiderFound): Record<string, unknown> {
  return {
    rider: r.by,
    ...(r.by === 'printed-number' && r.suggested !== undefined && { suggested: r.suggested }),
    ...(r.by === 'printed-number' && r.accepted !== undefined && { accepted: r.accepted }),
  };
}
/** The reason kept with a score the desk confirmed from a probable reading (#315). */
export const PROBABLE_REASON = 'PROBABLE';
/**
 * A score read from a half-moon punched over the card's edge and confirmed at the desk (#317): a
 * probable reading of its own kind.
 */
export const EDGE_NOTCH_REASON = 'EDGE_NOTCH';
/** Reasons a score was confirmed from a probable reading (#315, #317). */
const PROBABLE_REASONS: readonly (string | null)[] = [PROBABLE_REASON, EDGE_NOTCH_REASON];

/** The sections of a card scored as missed (#291), from its reasons. */
function missedOf(reasons: readonly (string | null)[] | undefined): number[] {
  return (reasons ?? []).flatMap((r, i) => (r === MISSED_REASON ? [i + 1] : []));
}

export interface RecordCard {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  /** One per section, from section 1. `null`: not decided yet (waiting in review). */
  readonly scores: readonly (number | null)[];
  readonly source: ScoreSource;
  /** Per section, the reader's confidence from 0 to 1, when scanned. */
  readonly confidence?: readonly (number | null)[];
  /** Per section, why it's undecided when scanned (e.g. NO_PUNCH), for the review queue. */
  readonly reasons?: readonly (string | null)[];
  /** The card photo, relative to the event folder (e.g. `cards/12-1-2.jpg`). */
  readonly imagePath?: string;
  /** The card type it was read as (a card profile id, #150), when scanned. */
  readonly cardProfile?: string;
  /**
   * When the desk got the card (ISO 8601). Defaults to now; the desk changes it only for a card
   * handed in earlier. Lap times are worked out from it.
   */
  readonly receivedAt?: string;
  /** The scan desk saw a shadow on the card's paper (#271): counted in the desk's stats. */
  readonly shadow?: boolean;
  /** How the scan desk found the card's rider (#313), kept in the audit detail. */
  readonly rider?: RiderFound;
}

/** Replace a whole card's scores (an edit on Manual entry). Unchanged sections are left alone. */
export interface AmendCard {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly scores: readonly (number | null)[];
  readonly source: ScoreSource;
}

/** Why a card was taken out on Manual entry (an emergency remove). */
export const REMOVE_REASONS = ['wrong_rider', 'wrong_lap', 'twice', 'other'] as const;
export type RemoveReason = (typeof REMOVE_REASONS)[number];

/** A card taken out on Manual entry that is still out, so it can be put back. */
export interface RemovedCard {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  /** The scores it had when it was taken out. */
  readonly scores: readonly (number | null)[];
  /** ISO 8601. */
  readonly removedAt: string;
  readonly reason: RemoveReason;
  readonly note?: string;
  /** Penalties on that lap that went with it, put back with it. */
  readonly penalties: number;
}

/** A card as the desk lists it: current scores, when it came in and how it was entered. */
export interface CardSummary {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly scores: readonly (number | null)[];
  readonly receivedAt: string;
  /** How the card was first entered. */
  readonly source: ScoreSource;
  /** Any score changed since. */
  readonly edited: boolean;
  /** The card type it was read as, when scanned (#150). */
  readonly cardProfile?: string;
  /** A card the scan desk couldn't read (#207): in, but no score entered yet. */
  readonly unread?: true;
  /**
   * Every score is as the scan desk last saved it (#292): nothing changed since on another
   * screen, so the desk's Undo may take it back.
   */
  readonly asScanned?: true;
  /** For a lap the class no longer rides (the event was shortened, #164): kept, not counted. */
  readonly notCounted?: true;
  /** How the scan desk found its rider, as last scanned (#313); none for older cards. */
  readonly rider?: RiderFound;
}

/**
 * A class and day whose laps a new setup lowers (#164). Cards for the laps taken away are kept
 * but not counted.
 */
export interface LapChange {
  readonly className: string;
  readonly day: number;
  /** The laps now. */
  readonly fromLaps: number;
  /** The laps after the change; 0 when the class no longer rides that day. */
  readonly toLaps: number;
  /** A card is already in for this class on this day: the desk says why the laps change. */
  readonly cardsIn: boolean;
  /** Cards for the laps taken away, by rider and lap: kept, not counted. */
  readonly setAside: readonly { readonly number: number; readonly lap: number }[];
  /** Penalties given on the laps taken away, which still count until the desk moves them. */
  readonly penalties: readonly LapPenalty[];
}

/** A penalty given on one lap, as the desk is asked about it when that lap is cut. */
export interface LapPenalty {
  readonly id: string;
  readonly number: number;
  readonly lap: number;
  readonly points: number;
  readonly reason: PenaltyInput['reason'];
}

/** What stops counting on one day when a rider changes class (#501). */
export interface ClassChangeDay {
  readonly day: number;
  /** The new class's laps and sections that day; 0 when it doesn't ride that day. */
  readonly toLaps: number;
  readonly toSections: number;
  /** Laps with a card in that the new class doesn't ride. */
  readonly laps: readonly number[];
  /** Laps that still count, but whose card has scores past the new class's last section. */
  readonly cutLaps: readonly number[];
  /** Penalties on laps the new class doesn't ride: they still count until they are moved. */
  readonly penalties: readonly LapPenalty[];
}

/** Why the laps are being lowered after cards are in (#164). */
export interface ShortenDecision {
  /** The event was called early (true), or the setup was wrong (false). */
  readonly calledEarly: boolean;
  /** Optional, e.g. "weather"; printed in the note. */
  readonly reason?: string;
  /** Move penalties on the laps taken away to the last lap left that day. */
  readonly movePenalties?: boolean;
}

/** A change to a class's note on the results (#165). */
export interface ClassNoteChange {
  /** The desk's text ('' clears the note); null goes back to tScore's suggested text. */
  readonly text?: string | null;
  /** The suggested text the desk was looking at when they edited it. */
  readonly basis?: string;
  /** Show "(shortened from N)" in the class heading. */
  readonly marker?: boolean;
}

/** A scanned card with sections still to decide (the review queue). */
/**
 * The scan desk's automatic saving for this event (#314): off unless the desk switches it on,
 * then clear cards of a trusted card type save themselves after `delaySeconds`.
 */
export interface AutoSaving {
  readonly on: boolean;
  /** 0 to 10 seconds. */
  readonly delaySeconds: number;
}

/** Automatic saving as a new event starts: off, with a 3 second delay once switched on. */
export const AUTO_SAVING_OFF: AutoSaving = { on: false, delaySeconds: 3 };

/** The longest delay the desk can set before a clear card saves itself (#314). */
export const AUTO_SAVING_MAX_DELAY = 10;

export interface ReviewCard {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  /** The card photo, relative to the event folder. */
  readonly imagePath: string | null;
  /** The card type it was read as (#150); null when not known (the event's default). */
  readonly cardProfile: string | null;
  readonly receivedAt: string;
  readonly sections: readonly { readonly section: number; readonly reason: string | null }[];
  /** How the scan desk found its rider (#313); none for older cards. */
  readonly rider?: RiderFound;
}

/** A card that went through the Review queue and is settled, to look over again (#634). */
export interface ReviewedCard extends ReviewCard {
  /** When its sections in doubt were last given a score. */
  readonly decidedAt: string;
}

/** One of a rider's cards, for their score sheet. */
export interface RiderCard {
  readonly day: number;
  readonly lap: number;
  /** The card photo, relative to the event folder; null when the card was typed in. */
  readonly imagePath: string | null;
  /** First entered by hand (Manual entry or an import), not scanned. */
  readonly byHand: boolean;
  /**
   * Sections whose score differs from what the card's photo shows, so the rider's sheet can say
   * why. Only a scanned card has any: the desk correcting its own typing on a hand-entered card
   * isn't listed (David, 19 Dec 2026). The score history keeps every change either way.
   */
  readonly changes: readonly CardNote[];
}

/**
 * Why a section's score differs from its card's photo:
 * - `changed`: the camera read a score (`from`), and the desk or a ruling changed it;
 * - `no_punch`: nothing punched, scored (as missed, or as the desk decided);
 * - `multi_punch`: more than one punch, settled on one score;
 * - `other_lap`: a card holding two laps, with lap 2's punch on lap 1's row (#513).
 */
export interface CardNote {
  readonly section: number;
  readonly kind: 'changed' | 'no_punch' | 'multi_punch' | 'other_lap';
  /** The score the camera read; only for `changed`. */
  readonly from?: number;
  readonly to: number;
}

/** The note for a section, from how the camera read it and its score now; none if they agree. */
function cardNote(
  section: number,
  read: { readonly value: number | null; readonly reason: string | null },
  to: number,
): CardNote[] {
  const kind =
    read.reason === MISSED_REASON || read.reason === 'NO_PUNCH'
      ? 'no_punch'
      : read.reason === 'MULTI_PUNCH'
        ? 'multi_punch'
        : read.reason === LAP2_ON_LAP1_REASON
          ? 'other_lap'
          : null;
  if (kind) return [{ section, kind, to }];
  // Undecided for another reason (a faint punch, say): a person picked what the card shows.
  if (read.value === null || read.value === to) return [];
  return [{ section, kind: 'changed', from: read.value, to }];
}

/** A revision of the results marked final. */
export interface FinalState {
  readonly revision: number;
  readonly markedAt: string;
  /** Reopened to correct something: the next "mark final" makes the next revision. */
  readonly reopened: boolean;
  readonly reopenedAt?: string;
  readonly reopenReason?: string;
}

interface FinalRow {
  revision: number;
  marked_at: string;
  reopened_at: string | null;
  reopen_reason: string | null;
}

const toFinalState = (r: FinalRow): FinalState => ({
  revision: r.revision,
  markedAt: r.marked_at,
  reopened: r.reopened_at !== null,
  ...(r.reopened_at !== null && { reopenedAt: r.reopened_at }),
  ...(r.reopen_reason !== null && { reopenReason: r.reopen_reason }),
});

/** One card label: a rider's card for one lap of one day. */
export interface LabelKey {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
}

/** A penalty in force, with its id (to remove it). */
export interface PenaltyRecord extends PenaltyInput {
  readonly id: string;
  readonly number: number;
  readonly createdAt: string;
}

export interface CorrectScore {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  /** From 1. */
  readonly section: number;
  readonly value: number | null;
  readonly source: ScoreSource;
  /** Optional: the desk is never asked for one (requirement N3). */
  readonly reason?: string;
}

export interface ScoreVersion {
  readonly id: string;
  readonly value: number | null;
  readonly source: ScoreSource;
  readonly confidence: number | null;
  readonly reason: string | null;
  readonly stationId: string;
  readonly operator: string | null;
  readonly createdAt: string;
  readonly supersededBy: string | null;
}

export interface AuditEvent {
  readonly seq: number;
  readonly at: string;
  readonly stationId: string;
  readonly operator: string | null;
  readonly kind: string;
  readonly subject: string | null;
  readonly detail: unknown;
}

interface EntryRow {
  number: number;
  riders_json: string;
  club: string | null;
  machine: string | null;
  competition_status: CompetitionStatus;
  status: EntryStatus;
  dnf_days_json: string | null;
  classes_json: string;
  ride_off_json: string | null;
}

export class EventStore {
  readonly folder: string;
  readonly eventId: string;
  readonly #db: DatabaseSync;
  readonly #ctx: StoreContext;
  #setup: EventSetup;

  private constructor(folder: string, db: DatabaseSync, ctx: StoreContext) {
    this.folder = folder;
    this.#db = db;
    this.#ctx = ctx;
    const row = db.prepare('SELECT id, setup_json FROM event').get() as
      { id: string; setup_json: string } | undefined;
    if (!row)
      throw new StoreError('STORE_NO_EVENT', 'The event file has no event in it.', {
        key: 'errors.STORE_NO_EVENT',
      });
    this.eventId = row.id;
    this.#setup = JSON.parse(row.setup_json) as EventSetup;
  }

  /** Create a new event in an empty (or new) folder. */
  static create(folder: string, setup: unknown, ctx: StoreContext): EventStore {
    const valid = checkSetup(setup);
    if (existsSync(folder) && readdirSync(folder).length > 0) {
      throw new StoreError(
        'STORE_FOLDER_NOT_EMPTY',
        `The folder for a new event must be empty: ${folder}`,
        { key: 'errors.STORE_FOLDER_NOT_EMPTY', values: { folder } },
      );
    }
    makeFolders(folder);
    const db = openDatabase(join(folder, EVENT_FILE), {
      create: true,
      backupPathBeforeMigration: () => '',
    });
    const now = stamp(ctx);
    const id = valid.event.id ?? newId(ctx);
    const stored: EventSetup = { ...valid, event: { ...valid.event, id } };
    transaction(db, () => {
      db.prepare(
        'INSERT INTO event (id, setup_json, created_at, updated_at) VALUES (?, ?, ?, ?)',
      ).run(id, JSON.stringify(stored), now, now);
      setMeta(db, 'created_by_app', ctx.appVersion);
      setMeta(db, 'last_opened_by_app', ctx.appVersion);
      audit(db, ctx, 'event.create', id, { code: stored.event.code, name: stored.event.name });
    });
    return new EventStore(folder, db, ctx);
  }

  /** Open an existing event folder, migrating its file forward if it's from an older tScore. */
  static open(folder: string, ctx: StoreContext): EventStore {
    const file = join(folder, EVENT_FILE);
    if (!existsSync(file)) {
      throw new StoreError('STORE_NOT_AN_EVENT', `No tScore event in this folder: ${folder}`, {
        key: 'errors.STORE_NOT_AN_EVENT',
        values: { folder },
      });
    }
    makeFolders(folder);
    const db = openDatabase(file, {
      create: false,
      backupPathBeforeMigration: (v) =>
        join(folder, 'backups', `${fileStamp(ctx)}-before-upgrade-from-v${v}.sqlite`),
    });
    setMeta(db, 'last_opened_by_app', ctx.appVersion);
    return new EventStore(folder, db, ctx);
  }

  close(): void {
    this.#db.close();
  }

  // ---- Setup ----

  get setup(): EventSetup {
    return this.#setup;
  }

  /**
   * Replace the event setup (validated first). The event id can't change. Changes after riders
   * and cards exist are allowed (and logged), except ones that would strand them: removing a
   * class that has riders, or a section that already has scores.
   *
   * Lowering a class's laps (or taking away a day) after cards are in is allowed (#164): cards
   * for the laps taken away are kept but not counted, and count again if the laps are set back.
   * When a class and day already has a card, `decision` says whether the event was called early
   * or the setup was wrong; see {@link setupChanges} to ask the desk first.
   */
  updateSetup(setup: unknown, decision?: ShortenDecision): void {
    this.#assertOpen();
    const valid = checkSetup(setup);
    this.#checkSetupChange(valid);
    const changes = this.#lapChanges(valid);
    const asked = changes.filter((c) => c.cardsIn && c.toLaps > 0);
    if (asked.length > 0 && !decision) {
      throw new StoreError(
        'STORE_SHORTEN_UNCONFIRMED',
        'Cards are already in for laps this change takes away. Say whether the event was called early or the setup was wrong.',
        { key: 'errors.STORE_SHORTEN_UNCONFIRMED' },
      );
    }
    const stored: EventSetup = { ...valid, event: { ...valid.event, id: this.eventId } };
    const now = stamp(this.#ctx);
    const reason = decision?.reason?.trim() || null;
    this.#tx(() => {
      this.#db
        .prepare('UPDATE event SET setup_json = ?, updated_at = ?')
        .run(JSON.stringify(stored), now);
      this.#audit('setup.update', this.eventId, { before: this.#setup, after: stored });

      const before = this.shortenings();
      const lapsIn = (className: string, day: number) =>
        classesFromSetup(stored)
          .find((c) => c.name === className)
          ?.days.find((d) => d.day === day)?.laps ?? 0;
      // Lowered after cards were in: record it (keeping the laps first planned).
      for (const c of asked) {
        const was = before.find((r) => r.className === c.className && r.day === c.day);
        this.#db
          .prepare(
            `INSERT INTO class_shortening (class_name, day, from_laps, to_laps, called_early, reason, at)
             VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT (class_name, day) DO UPDATE SET to_laps = excluded.to_laps,
               called_early = excluded.called_early, reason = excluded.reason, at = excluded.at`,
          )
          .run(
            c.className,
            c.day,
            was?.fromLaps ?? c.fromLaps,
            c.toLaps,
            decision?.calledEarly ? 1 : 0,
            reason,
            now,
          );
      }
      // Raised again: back to the laps planned (or more) undoes it; part way, follows the laps.
      const restored: Shortening[] = [];
      for (const r of before) {
        if (asked.some((c) => c.className === r.className && c.day === r.day)) continue;
        const laps = lapsIn(r.className, r.day);
        if (laps === 0 || laps >= r.fromLaps) {
          this.#db
            .prepare('DELETE FROM class_shortening WHERE class_name = ? AND day = ?')
            .run(r.className, r.day);
          restored.push(r);
        } else if (laps !== r.toLaps) {
          this.#db
            .prepare('UPDATE class_shortening SET to_laps = ? WHERE class_name = ? AND day = ?')
            .run(laps, r.className, r.day);
        }
      }
      // A class no longer shortened loses its marker and note with it.
      const still = new Set(this.shortenings().map((r) => r.className));
      for (const name of new Set(restored.map((r) => r.className))) {
        if (!still.has(name)) {
          this.#db.prepare('DELETE FROM class_note WHERE class_name = ?').run(name);
        }
      }
      if (decision?.movePenalties) {
        for (const c of changes.filter((x) => x.toLaps > 0))
          for (const p of c.penalties) this.#movePenalty(p.id, c.toLaps);
      }
      if (changes.length > 0) {
        this.#audit('laps.shorten', this.eventId, {
          ...(asked.length > 0 && { calledEarly: decision?.calledEarly === true }),
          ...(reason !== null && { reason }),
          changes,
        });
      }
      if (restored.length > 0) {
        this.#audit('laps.restore', this.eventId, {
          restored: restored.map((r) => ({
            className: r.className,
            day: r.day,
            laps: lapsIn(r.className, r.day),
            plannedLaps: r.fromLaps,
          })),
        });
      }
    });
    this.#setup = stored;
  }

  /**
   * What a new setup would do to laps that already have cards (#164): each class and day whose
   * laps it lowers, whether a card is in for it yet, and the cards it would set aside. Nothing is
   * saved.
   */
  setupChanges(setup: unknown): LapChange[] {
    return this.#lapChanges(checkSetup(setup));
  }

  #lapChanges(next: EventSetup): LapChange[] {
    const after = new Map(classesFromSetup(next).map((c) => [c.name, c]));
    const entries = this.entries();
    const cards = this.cards();
    const penalties = this.penaltyList();
    const out: LapChange[] = [];
    for (const cls of classesFromSetup(this.#setup)) {
      const numbers = new Set(
        entries.filter((e) => e.classes.includes(cls.name)).map((e) => e.number),
      );
      // A rider's first class decides the laps they ride, so each penalty is listed once.
      const first = new Set(entries.filter((e) => e.classes[0] === cls.name).map((e) => e.number));
      for (const d of cls.days) {
        const toLaps = after.get(cls.name)?.days.find((x) => x.day === d.day)?.laps ?? 0;
        if (toLaps >= d.laps) continue;
        const theirs = cards.filter((c) => numbers.has(c.number) && c.day === d.day);
        out.push({
          className: cls.name,
          day: d.day,
          fromLaps: d.laps,
          toLaps,
          cardsIn: theirs.length > 0,
          setAside: theirs
            .filter((c) => c.lap > toLaps)
            .map((c) => ({ number: c.number, lap: c.lap }))
            .sort((a, b) => a.number - b.number || a.lap - b.lap),
          penalties: penalties.flatMap(({ id, number, day, lap, points, reason }) =>
            first.has(number) && day === d.day && lap !== undefined && lap > toLaps
              ? [{ id, number, lap, points, reason }]
              : [],
          ),
        });
      }
    }
    return out;
  }

  /** Classes and days shortened after their first card was in (#164). */
  shortenings(): Shortening[] {
    const rows = this.#db
      .prepare('SELECT * FROM class_shortening ORDER BY class_name, day')
      .all() as {
      class_name: string;
      day: number;
      from_laps: number;
      to_laps: number;
      called_early: number;
      reason: string | null;
      at: string;
    }[];
    return rows.map((r) => ({
      className: r.class_name,
      day: r.day,
      fromLaps: r.from_laps,
      toLaps: r.to_laps,
      calledEarly: r.called_early === 1,
      ...(r.reason !== null && { reason: r.reason }),
      at: r.at,
    }));
  }

  /**
   * Switch a shortened class between "called early" (the results say so) and "setup mistake"
   * (the results read as if the new laps had always been set). Marking it a setup mistake also
   * removes the desk's edits to its note. Logged either way.
   */
  setCalledEarly(className: string, calledEarly: boolean): void {
    this.#assertOpen();
    const mine = this.shortenings().filter((r) => r.className === className);
    if (mine.length === 0) return;
    const note = this.classNoteEdits()[className];
    this.#tx(() => {
      this.#db
        .prepare('UPDATE class_shortening SET called_early = ? WHERE class_name = ?')
        .run(calledEarly ? 1 : 0, className);
      if (!calledEarly) {
        this.#db.prepare('DELETE FROM class_note WHERE class_name = ?').run(className);
      }
      this.#audit('laps.called_early', className, {
        calledEarly,
        ...(!calledEarly && note && { noteRemoved: note }),
      });
    });
  }

  /** The desk's edits to each class's note (#165), by class name. */
  classNoteEdits(): Record<string, ClassNoteEdit> {
    const rows = this.#db.prepare('SELECT * FROM class_note').all() as {
      class_name: string;
      text: string | null;
      basis: string | null;
      marker: number;
    }[];
    return Object.fromEntries(
      rows.map((r) => [
        r.class_name,
        {
          ...(r.text !== null && { text: r.text }),
          ...(r.basis !== null && { basis: r.basis }),
          ...(r.marker === 0 && { marker: false }),
        },
      ]),
    );
  }

  /** Edit, clear or restore a class's note, or show or hide its heading marker (#165). Logged. */
  setClassNote(className: string, change: ClassNoteChange): void {
    this.#assertOpen();
    if (!this.#classes().has(className)) {
      throw new StoreError('STORE_NO_CLASS', `There's no class called "${className}".`, {
        key: 'errors.STORE_NO_CLASS',
        values: { name: className },
      });
    }
    const text =
      typeof change.text === 'string' ? change.text.replace(/\r\n?/g, '\n').trim() : change.text;
    if (typeof text === 'string' && text.length > CLASS_NOTE_MAX) {
      throw new StoreError(
        'STORE_NOTE_TOO_LONG',
        `A note on the results can be up to ${CLASS_NOTE_MAX} characters.`,
        { key: 'errors.STORE_NOTE_TOO_LONG', values: { max: CLASS_NOTE_MAX } },
      );
    }
    const was = this.classNoteEdits()[className] ?? {};
    const next = {
      text: text === undefined ? (was.text ?? null) : text,
      basis: text === undefined ? (was.basis ?? null) : text === null ? null : (change.basis ?? ''),
      marker: change.marker ?? was.marker !== false,
    };
    this.#tx(() => {
      this.#db
        .prepare(
          `INSERT INTO class_note (class_name, text, basis, marker, updated_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (class_name) DO UPDATE SET text = excluded.text, basis = excluded.basis,
             marker = excluded.marker, updated_at = excluded.updated_at`,
        )
        .run(className, next.text, next.basis, next.marker ? 1 : 0, stamp(this.#ctx));
      this.#audit('class.note', className, {
        from: { text: was.text ?? null, marker: was.marker !== false },
        to: { text: next.text, marker: next.marker },
      });
    });
  }

  /** The desk's ride-off decisions (#437): recorded ride-offs and places left shared. */
  rideOffs(): RideOffDecision[] {
    const rows = this.#db
      .prepare('SELECT * FROM ride_off ORDER BY class_name, numbers_json')
      .all() as {
      class_name: string;
      numbers_json: string;
      order_json: string | null;
      reason: string;
      at: string;
    }[];
    return rows.map((r) => ({
      className: r.class_name,
      numbers: JSON.parse(r.numbers_json) as number[],
      order: r.order_json === null ? null : (JSON.parse(r.order_json) as number[]),
      reason: r.reason,
      at: r.at,
    }));
  }

  /**
   * Record a ride-off for riders level on a podium place after every count-back (#437): its
   * finishing order, winner first, or `null` to leave the place shared. Recording it again
   * replaces it. The reason is required and kept, with the change, in the audit log.
   */
  recordRideOff(change: {
    className: string;
    numbers: readonly number[];
    order: readonly number[] | null;
    reason: string;
  }): void {
    this.#assertOpen();
    const { className } = change;
    if (!this.#classes().has(className)) {
      throw new StoreError('STORE_NO_CLASS', `There's no class called "${className}".`, {
        key: 'errors.STORE_NO_CLASS',
        values: { name: className },
      });
    }
    const numbers = [...new Set(change.numbers)].sort((a, b) => a - b);
    const riders = new Map(this.entries().map((e) => [e.number, e]));
    const order = change.order === null ? null : [...change.order];
    const valid =
      numbers.length >= 2 &&
      numbers.length === change.numbers.length &&
      numbers.every((n) => riders.get(n)?.classes.includes(className) === true) &&
      (order === null ||
        (order.length === numbers.length &&
          [...new Set(order)].sort((a, b) => a - b).join() === numbers.join()));
    if (!valid) {
      throw new StoreError(
        'STORE_RIDE_OFF_BAD',
        "That ride-off doesn't match riders who are level in this class.",
        { key: 'errors.STORE_RIDE_OFF_BAD' },
      );
    }
    const why = tidyText(change.reason);
    if (!why || why.length > 300) {
      throw new StoreError('STORE_RIDE_OFF_REASON', 'Say how the ride-off was decided.', {
        key:
          order === null ? 'errors.STORE_RIDE_OFF_REASON_SHARED' : 'errors.STORE_RIDE_OFF_REASON',
      });
    }
    const key = JSON.stringify(numbers);
    this.#tx(() => {
      this.#db
        .prepare(
          `INSERT INTO ride_off (class_name, numbers_json, order_json, reason, at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (class_name, numbers_json) DO UPDATE SET order_json = excluded.order_json,
             reason = excluded.reason, at = excluded.at`,
        )
        .run(className, key, order === null ? null : JSON.stringify(order), why, stamp(this.#ctx));
      this.#audit(order === null ? 'results.ride_off_shared' : 'results.ride_off', className, {
        numbers,
        order,
        reason: why,
      });
    });
  }

  /** Undo a ride-off decision: the riders are level again and the place needs deciding. */
  clearRideOff(className: string, numbers: readonly number[]): void {
    this.#assertOpen();
    const key = JSON.stringify([...numbers].sort((a, b) => a - b));
    const was = this.rideOffs().find(
      (d) => d.className === className && JSON.stringify(d.numbers) === key,
    );
    if (!was) return;
    this.#tx(() => {
      this.#db
        .prepare('DELETE FROM ride_off WHERE class_name = ? AND numbers_json = ?')
        .run(className, key);
      this.#audit('results.ride_off_undo', className, {
        numbers: was.numbers,
        order: was.order,
        reason: was.reason,
      });
    });
  }

  // ---- Riders ----

  entries(): EntryInput[] {
    const rows = this.#db
      .prepare('SELECT * FROM entry ORDER BY number')
      .all() as unknown as EntryRow[];
    const penalties = this.#penaltiesByNumber();
    return rows.map((r) => toEntry(r, penalties.get(r.number)));
  }

  entry(number: number): EntryInput {
    const row = this.#db.prepare('SELECT * FROM entry WHERE number = ?').get(number) as
      EntryRow | undefined;
    if (!row)
      throw new StoreError('STORE_NO_RIDER', `There's no rider number ${number}.`, {
        key: 'errors.STORE_NO_RIDER',
        values: { number },
      });
    return toEntry(row, this.#penaltiesByNumber().get(number));
  }

  /** Add a rider. Penalties on the input are ignored: use `addPenalty`. */
  addEntry(entry: EntryInput): void {
    this.#assertOpen();
    this.#checkClasses(entry.number, entry.classes);
    this.#tx(() => this.#insertEntry(entry));
  }

  /**
   * Add riders from an entry list, with the classes it brings (#378) and the class names the
   * desk matched as aliases, all in one transaction: every rider and class is added, or none.
   */
  importEntries(
    entries: readonly EntryInput[],
    aliases: readonly { readonly className: string; readonly alias: string }[] = [],
    source = 'entry list',
    newClasses: readonly NewClass[] = [],
  ): void {
    this.#assertOpen();
    let setup = withNewClasses(this.#setup, newClasses);
    const added = setup.classes
      .filter((c) => !this.#setup.classes.some((x) => x.name === c.name))
      .map((c) => c.name);
    if (aliases.length > 0) {
      setup = {
        ...setup,
        classes: setup.classes.map((c) => {
          const add = aliases
            .filter((a) => a.className === c.name)
            .map((a) => a.alias)
            .filter((a) => !(c.aliases ?? []).some((x) => x.toLowerCase() === a.toLowerCase()));
          return add.length ? { ...c, aliases: [...(c.aliases ?? []), ...add] } : c;
        }),
      };
    }
    if (setup !== this.#setup) checkSetup(setup);
    const before = this.#setup;
    this.#setup = setup; // so the riders' classes are checked against the new classes
    try {
      for (const e of entries) this.#checkClasses(e.number, e.classes);
      this.#tx(() => {
        if (setup !== before) {
          this.#db
            .prepare('UPDATE event SET setup_json = ?, updated_at = ?')
            .run(JSON.stringify(setup), stamp(this.#ctx));
          if (added.length > 0) this.#audit('setup.classes', this.eventId, { added });
          if (aliases.length > 0) this.#audit('setup.aliases', this.eventId, { added: aliases });
        }
        for (const e of entries) this.#insertEntry(e);
        this.#audit('entry.import', this.eventId, { source, riders: entries.length });
      });
    } catch (err) {
      this.#setup = before;
      throw err;
    }
  }

  #insertEntry(entry: EntryInput): void {
    const now = stamp(this.#ctx);
    {
      try {
        this.#db
          .prepare(
            `INSERT INTO entry (id, number, riders_json, club, machine, competition_status, status,
               dnf_days_json, classes_json, ride_off_json, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            newId(this.#ctx),
            entry.number,
            JSON.stringify(entry.riders),
            entry.club ?? null,
            entry.machine ?? null,
            entry.competitionStatus,
            entry.status,
            entry.status === 'dnf' && entry.dnfDays ? JSON.stringify(entry.dnfDays) : null,
            JSON.stringify(entry.classes),
            entry.rideOff ? JSON.stringify(entry.rideOff) : null,
            now,
            now,
          );
      } catch (err) {
        if (String(err).includes('UNIQUE')) {
          throw new StoreError(
            'STORE_DUPLICATE_RIDER',
            `Rider number ${entry.number} is already entered.`,
            { key: 'errors.STORE_DUPLICATE_RIDER', values: { number: entry.number } },
          );
        }
        throw err;
      }
      const detail = Object.fromEntries(Object.entries(entry).filter(([k]) => k !== 'penalties'));
      this.#audit('entry.add', `rider ${entry.number}`, detail);
    }
  }

  /** Move a rider to another class (or classes), e.g. from Trial 4 Plus to Trial 4 on the day. */
  changeClasses(
    number: number,
    classes: readonly string[],
    opts: { readonly movePenalties?: boolean } = {},
  ): void {
    this.#assertOpen();
    this.#checkClasses(number, classes);
    const stops = this.classChange(number, classes);
    this.#tx(() => {
      this.#setEntry(
        number,
        'entry.classes',
        'classes_json',
        JSON.stringify(classes),
        (e) => e.classes,
      );
      if (opts.movePenalties) {
        for (const d of stops.filter((x) => x.toLaps > 0))
          for (const p of d.penalties) this.#movePenalty(p.id, d.toLaps);
      }
    });
  }

  /**
   * What a change of class would stop counting (#501): a rider rides the laps and sections of
   * their first class. Days that lose nothing are left out. Nothing is saved.
   */
  classChange(number: number, classes: readonly string[]): ClassChangeDay[] {
    const all = this.#classes();
    const from = all.get(this.entry(number).classes[0] ?? '');
    const to = all.get(classes[0] ?? '');
    const cards = this.cards().filter((c) => c.number === number);
    const penalties = this.penaltyList().filter((p) => p.number === number);
    const out: ClassChangeDay[] = [];
    for (const was of from?.days ?? []) {
      const now = to?.days.find((d) => d.day === was.day);
      const toLaps = now?.laps ?? 0;
      const toSections = now?.sections ?? 0;
      const counted = cards.filter((c) => c.day === was.day && c.lap <= was.laps);
      const day: ClassChangeDay = {
        day: was.day,
        toLaps,
        toSections,
        laps: counted.filter((c) => c.lap > toLaps).map((c) => c.lap),
        cutLaps: counted
          .filter(
            (c) =>
              c.lap <= toLaps &&
              c.scores.slice(toSections, was.sections).some((s) => typeof s === 'number'),
          )
          .map((c) => c.lap),
        penalties: penalties.flatMap(({ id, day: d, lap, points, reason }) =>
          d === was.day && lap !== undefined && lap > toLaps
            ? [{ id, number, lap, points, reason }]
            : [],
        ),
      };
      if (day.laps.length + day.cutLaps.length + day.penalties.length > 0) out.push(day);
    }
    return out;
  }

  /** Mark a rider DNF or DNS, or back to riding. */
  /**
   * Set a rider's riding status. For DNF, `dnfDays` are the days they didn't finish (#416): on a
   * multi-day event a rider who retires on day 1 can still ride day 2, and their day 2 counts.
   * Left out, a DNF is every day of the event. Ignored for any other status.
   */
  setStatus(number: number, status: EntryStatus, dnfDays?: readonly number[]): void {
    this.#assertOpen();
    let days: number[] | null = null;
    if (status === 'dnf') {
      const eventDays = this.#setup.days.map((d) => d.day);
      days = [...new Set(dnfDays ?? eventDays)].sort((a, b) => a - b);
      if (days.length === 0 || days.some((d) => !eventDays.includes(d))) {
        throw new StoreError(
          'STORE_BAD_DNF_DAYS',
          `Choose the day or days rider ${number} didn't finish.`,
          { key: 'errors.STORE_BAD_DNF_DAYS', values: { number } },
        );
      }
    }
    const before = this.entry(number);
    this.#tx(() => {
      this.#db
        .prepare('UPDATE entry SET status = ?, dnf_days_json = ?, updated_at = ? WHERE number = ?')
        .run(status, days ? JSON.stringify(days) : null, stamp(this.#ctx), number);
      this.#audit('entry.status', `rider ${number}`, {
        from: before.status,
        to: status,
        ...(before.dnfDays && { fromDays: before.dnfDays }),
        ...(days && { days }),
      });
    });
  }

  setCompetitionStatus(number: number, competitionStatus: CompetitionStatus): void {
    this.#assertOpen();
    this.#updateEntry(
      number,
      'entry.competition_status',
      'competition_status',
      competitionStatus,
      (e) => e.competitionStatus,
    );
  }

  /**
   * Correct the names on an entry (a rider who mistyped their own name, or a sidecar passenger
   * change): one name per rider already on the entry, in the same order. Licence numbers stay.
   * The rider number never changes, so cards already scanned still belong to this entry.
   */
  renameRiders(
    number: number,
    names: readonly { readonly givenName: string; readonly familyName: string }[],
  ): void {
    this.#assertOpen();
    const current = this.entry(number).riders;
    if (names.length !== current.length) {
      throw new StoreError(
        'STORE_BAD_NAME',
        current.length === 2 ? 'Give the driver and the passenger a name.' : 'Give one name.',
        { key: current.length === 2 ? 'errors.STORE_BAD_NAME_PAIR' : 'errors.STORE_BAD_NAME_ONE' },
      );
    }
    const riders = current.map((p, i) => {
      const givenName = tidyText(names[i]?.givenName ?? '');
      const familyName = tidyText(names[i]?.familyName ?? '');
      if (!givenName && !familyName) {
        throw new StoreError('STORE_BAD_NAME', 'A rider needs a first name or a surname.', {
          key: 'errors.STORE_BAD_NAME',
        });
      }
      if (givenName.length > NAME_MAX || familyName.length > NAME_MAX) {
        throw new StoreError('STORE_BAD_NAME', `Names can be up to ${NAME_MAX} characters.`, {
          key: 'errors.STORE_BAD_NAME_2',
          values: { NAME_MAX },
        });
      }
      return { ...p, givenName, familyName };
    });
    this.#updateEntry(number, 'entry.names', 'riders_json', JSON.stringify(riders), (e) =>
      e.riders.map((p) => ({ givenName: p.givenName, familyName: p.familyName })),
    );
  }

  /** Change or clear the rider's club. */
  setClub(number: number, club: string | null): void {
    this.#assertOpen();
    const value = tidyText(club ?? '');
    if (value.length > CLUB_MAX) {
      throw new StoreError('STORE_BAD_CLUB', `A club can be up to ${CLUB_MAX} characters.`, {
        key: 'errors.STORE_BAD_CLUB',
        values: { CLUB_MAX },
      });
    }
    this.#updateEntry(number, 'entry.club', 'club', value || null, (e) => e.club ?? null);
  }

  /** Change or clear the rider's machine, e.g. after a bike change on the day. */
  setMachine(number: number, machine: string | null): void {
    const value = tidyText(machine ?? '');
    if (value.length > MACHINE_MAX) {
      throw new StoreError(
        'STORE_BAD_MACHINE',
        `A machine can be up to ${MACHINE_MAX} characters.`,
        { key: 'errors.STORE_BAD_MACHINE', values: { MACHINE_MAX } },
      );
    }
    this.#updateEntry(number, 'entry.machine', 'machine', value || null, (e) => e.machine ?? null);
  }

  // ---- Cards and scores ----

  /**
   * Save a confirmed card: every section's score, in one transaction. Throws if the rider,
   * day or lap doesn't fit the event, a score isn't allowed, or the card is already in (use
   * `correctScore` to change one).
   */
  recordCard(card: RecordCard): string {
    this.#assertOpen();
    // A card discarded from the review queue (#228) is replaced by the new one.
    if (this.isDiscardedCard(card.number, card.day, card.lap)) {
      this.#replaceCard(card, 'card.rescan');
      return this.#cardId(card.number, card.day, card.lap);
    }
    this.#checkCard(card);
    const now = stamp(this.#ctx);
    const receivedAt = card.receivedAt === undefined ? now : checkTime(card.receivedAt);
    const cardId = newId(this.#ctx);
    this.#tx(() => {
      try {
        this.#db
          .prepare(
            `INSERT INTO card (id, number, day, lap, image_path, station_id, operator, created_at,
               received_at, card_profile) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            cardId,
            card.number,
            card.day,
            card.lap,
            card.imagePath ?? null,
            this.#ctx.stationId,
            this.#ctx.operator ?? null,
            now,
            receivedAt,
            card.cardProfile ?? null,
          );
      } catch (err) {
        if (String(err).includes('UNIQUE')) {
          throw new StoreError(
            'STORE_DUPLICATE_CARD',
            `The card for rider ${card.number}, day ${card.day} lap ${card.lap} is already in.`,
            {
              key: 'errors.STORE_DUPLICATE_CARD',
              values: { number: card.number, day: card.day, lap: card.lap },
            },
          );
        }
        throw err;
      }
      const insert = this.#db.prepare(
        `INSERT INTO score_version (id, card_id, section, value, source, confidence, reason,
           station_id, operator, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      card.scores.forEach((value, i) =>
        insert.run(
          newId(this.#ctx),
          cardId,
          i + 1,
          value,
          card.source,
          card.confidence?.[i] ?? null,
          card.reasons?.[i] ?? null,
          this.#ctx.stationId,
          this.#ctx.operator ?? null,
          now,
        ),
      );
      this.#audit('card.record', `rider ${card.number} day ${card.day} lap ${card.lap}`, {
        scores: card.scores,
        source: card.source,
        ...(receivedAt !== now && { receivedAt }),
        ...(card.cardProfile !== undefined && { cardProfile: card.cardProfile }),
        ...(card.shadow === true && { shadow: true }),
        ...(missedOf(card.reasons).length > 0 && { missed: missedOf(card.reasons) }),
        ...(card.rider && riderDetail(card.rider)),
      });
    });
    return cardId;
  }

  /**
   * Scanned cards waiting for a person: any section still undecided (null). Oldest first, with
   * the photo and, for each undecided section, why the reader couldn't decide. A section the
   * class no longer rides is never asked for (#497).
   */
  reviewCards(): ReviewCard[] {
    const rows = this.#db
      .prepare(
        `SELECT c.number, c.day, c.lap, c.image_path, c.card_profile,
                coalesce(c.received_at, c.created_at) AS received_at, s.section, s.reason
           FROM card c JOIN score_version s ON s.card_id = c.id
          WHERE s.superseded_by IS NULL AND s.value IS NULL
            AND s.reason IS NOT '${DISCARDED_REASON}'
          ORDER BY c.rowid, s.section`,
      )
      .all() as {
      number: number;
      day: number;
      lap: number;
      image_path: string | null;
      card_profile: string | null;
      received_at: string;
      section: number;
      reason: string | null;
    }[];
    const out = new Map<
      string,
      ReviewCard & { sections: { section: number; reason: string | null }[] }
    >();
    const ridden = this.#sectionsRidden();
    const counted = this.#lapCounts();
    for (const r of rows) {
      // A lap or day that doesn't count needs no decision; it's asked for again if it's put back.
      if (r.section > ridden(r.number, r.day) || !counted(r.number, r.day, r.lap)) continue;
      const key = `${r.number}/${r.day}/${r.lap}`;
      let c = out.get(key);
      if (!c) {
        c = {
          number: r.number,
          day: r.day,
          lap: r.lap,
          imagePath: r.image_path,
          cardProfile: r.card_profile,
          receivedAt: r.received_at,
          sections: [],
        };
        out.set(key, c);
      }
      c.sections.push({ section: r.section, reason: r.reason });
    }
    const found = this.#lastScans();
    return [...out.values()].map((c) => {
      const rider = found.get(`rider ${c.number} day ${c.day} lap ${c.lap}`)?.rider;
      return rider ? { ...c, rider } : c;
    });
  }

  /**
   * Cards that went through the Review queue and are settled now, in the order they came in (#634):
   * `sections` are the ones the reader left to a person, with why. A card discarded since isn't
   * one, nor one scanned again and read clearly, or typed in afresh after a discard.
   */
  reviewedCards(): ReviewedCard[] {
    const rows = this.#db
      .prepare(
        `SELECT c.id, c.number, c.day, c.lap, c.image_path, c.card_profile,
                coalesce(c.received_at, c.created_at) AS received_at,
                s.section, s.value, s.source, s.reason, s.created_at, s.superseded_by
           FROM card c JOIN score_version s ON s.card_id = c.id
          WHERE c.id IN (SELECT card_id FROM score_version WHERE value IS NULL)
          ORDER BY c.rowid, s.section, s.rowid`,
      )
      .all() as {
      id: string;
      number: number;
      day: number;
      lap: number;
      image_path: string | null;
      card_profile: string | null;
      received_at: string;
      section: number;
      value: number | null;
      source: ScoreSource;
      reason: string | null;
      created_at: string;
      superseded_by: string | null;
    }[];
    type Row = (typeof rows)[number];
    const cards = new Map<string, Map<number, Row[]>>();
    for (const r of rows) {
      const sections = cards.get(r.id) ?? new Map<number, Row[]>();
      cards.set(r.id, sections);
      sections.set(r.section, [...(sections.get(r.section) ?? []), r]);
    }
    const ridden = this.#sectionsRidden();
    const counted = this.#lapCounts();
    const found = this.#lastScans();
    const out: ReviewedCard[] = [];
    for (const sections of cards.values()) {
      const card = [...sections.values()][0]?.[0];
      if (!card || !counted(card.number, card.day, card.lap)) continue;
      const asked: { section: number; reason: string | null }[] = [];
      let decidedAt = '';
      let settled = true;
      for (const [section, versions] of sections) {
        if (section > ridden(card.number, card.day)) continue;
        const now = versions.at(-1);
        if (!now || now.value === null) {
          settled = false;
          break;
        }
        // The latest reading: an undone discard leaves it in force, a card typed afresh doesn't.
        const at = versions.findLastIndex((v) => v.source === 'scan');
        const read = versions[at];
        const afresh = versions.some(
          (v, i) => i > at && v.source !== 'review' && versions[i - 1]?.reason === DISCARDED_REASON,
        );
        if (!read || read.value !== null || afresh) continue;
        asked.push({ section, reason: read.reason });
        if (now.created_at > decidedAt) decidedAt = now.created_at;
      }
      if (!settled || asked.length === 0) continue;
      const rider = found.get(`rider ${card.number} day ${card.day} lap ${card.lap}`)?.rider;
      out.push({
        number: card.number,
        day: card.day,
        lap: card.lap,
        imagePath: card.image_path,
        cardProfile: card.card_profile,
        receivedAt: card.received_at,
        sections: asked,
        decidedAt,
        ...(rider && { rider }),
      });
    }
    return out;
  }

  /** Change one section's score. The old score is kept as history, never overwritten. */
  correctScore(change: CorrectScore): void {
    this.#assertOpen();
    const card = this.#liveCardId(change.number, change.day, change.lap);
    this.#checkScore(change.value, change, change.section);
    const current = this.#db
      .prepare(
        'SELECT id, value FROM score_version WHERE card_id = ? AND section = ? AND superseded_by IS NULL',
      )
      .get(card, change.section) as { id: string; value: number | null } | undefined;
    if (!current) {
      throw new StoreError('STORE_NO_SECTION', `Section ${change.section} isn't on this card.`, {
        key: 'errors.STORE_NO_SECTION',
        values: { section: change.section },
      });
    }
    if (current.value === change.value) return;
    this.#tx(() => {
      this.#supersede(card, change.section, current.id, change.value, change.source, change.reason);
      this.#audit(
        'score.correct',
        `rider ${change.number} day ${change.day} lap ${change.lap} section ${change.section}`,
        {
          from: current.value,
          to: change.value,
          source: change.source,
          ...(change.reason !== undefined && { reason: change.reason }),
        },
      );
    });
  }

  /**
   * Replace a card's scores in one go (editing a card on Manual entry), in one transaction.
   * Only sections whose score changes get a new version; the old ones are kept. A section added to
   * the class since the card came in gets its first (#497). Returns how many sections changed.
   */
  amendCard(change: AmendCard): number {
    this.#assertOpen();
    const card = this.#liveCardId(change.number, change.day, change.lap);
    const sections = this.#sectionsFor(change.number, change.day, change.lap);
    if (change.scores.length !== sections) {
      throw new StoreError(
        'STORE_WRONG_SECTION_COUNT',
        `Rider ${change.number}, day ${change.day} lap ${change.lap}: ${change.scores.length} scores, but the class rides ${sections} sections.`,
        {
          key: 'errors.STORE_WRONG_SECTION_COUNT_2',
          values: {
            number: change.number,
            day: change.day,
            lap: change.lap,
            change: change.scores.length,
            sections,
          },
        },
      );
    }
    change.scores.forEach((v, i) => this.#checkScore(v, change, i + 1));
    const current = this.#db
      .prepare(
        'SELECT id, section, value FROM score_version WHERE card_id = ? AND superseded_by IS NULL',
      )
      .all(card) as { id: string; section: number; value: number | null }[];
    const bySection = new Map(current.map((r) => [r.section, r]));
    const changes = change.scores
      .map((value, i) => ({ section: i + 1, value, was: bySection.get(i + 1) }))
      .filter((c) => c.was?.value !== c.value);
    if (changes.length === 0) return 0;
    this.#tx(() => {
      for (const c of changes) {
        this.#supersede(card, c.section, c.was?.id ?? null, c.value, change.source);
      }
      this.#audit('card.amend', `rider ${change.number} day ${change.day} lap ${change.lap}`, {
        changes: changes.map((c) => ({
          section: c.section,
          from: c.was?.value ?? null,
          to: c.value,
        })),
        source: change.source,
      });
    });
    return changes.length;
  }

  /** The scan desk's automatic saving for this event (#314); off for a new event. */
  autoSaving(): AutoSaving {
    const row = this.#db.prepare("SELECT value FROM meta WHERE key = 'scan.auto_saving'").get() as
      { value: string } | undefined;
    if (!row) return AUTO_SAVING_OFF;
    try {
      const v = JSON.parse(row.value) as Partial<AutoSaving>;
      const delay = Number(v.delaySeconds);
      return {
        on: v.on === true,
        delaySeconds:
          Number.isInteger(delay) && delay >= 0 && delay <= AUTO_SAVING_MAX_DELAY
            ? delay
            : AUTO_SAVING_OFF.delaySeconds,
      };
    } catch {
      return AUTO_SAVING_OFF;
    }
  }

  /**
   * Switch the scan desk's automatic saving on or off, or change its delay (#314). Kept with the
   * event, and every change is in the audit log as `scan.auto_saving`.
   */
  setAutoSaving(v: AutoSaving): AutoSaving {
    // Not held back by final results: how the desk saves doesn't change any score.
    if (
      typeof v?.on !== 'boolean' ||
      !Number.isInteger(v.delaySeconds) ||
      v.delaySeconds < 0 ||
      v.delaySeconds > AUTO_SAVING_MAX_DELAY
    ) {
      throw new StoreError(
        'STORE_BAD_AUTO_SAVING',
        `Automatic saving needs on or off, and a delay of 0 to ${AUTO_SAVING_MAX_DELAY} seconds.`,
        { key: 'errors.STORE_BAD_AUTO_SAVING', values: { max: AUTO_SAVING_MAX_DELAY } },
      );
    }
    const next: AutoSaving = { on: v.on, delaySeconds: v.delaySeconds };
    const was = this.autoSaving();
    if (was.on === next.on && was.delaySeconds === next.delaySeconds) return was;
    this.#tx(() => {
      setMeta(this.#db, 'scan.auto_saving', JSON.stringify(next));
      this.#audit('scan.auto_saving', null, { ...next, was });
    });
    return next;
  }

  /**
   * What Save results… saves for this event (#551), as the desk last chose: item names, or null
   * before any choice (the screen then ticks everything).
   */
  saveResultsChoice(): string[] | null {
    const row = this.#db
      .prepare("SELECT value FROM meta WHERE key = 'results.save_items'")
      .get() as { value: string } | undefined;
    if (!row) return null;
    try {
      const v = JSON.parse(row.value) as unknown;
      return Array.isArray(v) ? v.filter((i): i is string => typeof i === 'string') : null;
    } catch {
      return null;
    }
  }

  /**
   * Keep what Save results… saves for this event, and note the save in the audit log
   * (`results.saved`): what was chosen, how many files, and whether it was stopped. File names
   * hold riders' names, so only counts are kept.
   */
  noteResultsSaved(saved: {
    readonly items: readonly string[];
    readonly files: number;
    readonly stopped: boolean;
  }): void {
    const items = saved.items.filter((i) => typeof i === 'string' && i.length <= 40).slice(0, 20);
    this.#tx(() => {
      setMeta(this.#db, 'results.save_items', JSON.stringify(items));
      this.#audit('results.saved', null, { items, files: saved.files, stopped: saved.stopped });
    });
  }

  /** The desk's message on the live big screen (#567), or null when there is none. */
  liveMessage(): string | null {
    const row = this.#db.prepare("SELECT value FROM meta WHERE key = 'live.message'").get() as
      { value: string } | undefined;
    return row?.value || null;
  }

  /**
   * Show a message on the live big screen, or clear it with null (#567). Kept with the event, so
   * it's still up after a restart, and every change is in the audit log as `live.message`.
   */
  setLiveMessage(typed: string | null): string | null {
    // Not held back by final results: the message is no part of them ("Presentation at 3:30").
    const next = liveMessageText(typed);
    if (next !== null && next.length > LIVE_MESSAGE_MAX) {
      throw new StoreError(
        'STORE_LIVE_MESSAGE_TOO_LONG',
        `A message on the big screen can be up to ${LIVE_MESSAGE_MAX} characters.`,
        { key: 'errors.STORE_LIVE_MESSAGE_TOO_LONG', values: { max: LIVE_MESSAGE_MAX } },
      );
    }
    const was = this.liveMessage();
    if (was === next) return was;
    this.#tx(() => {
      setMeta(this.#db, 'live.message', next ?? '');
      this.#audit('live.message', null, { from: was, to: next });
    });
    return next;
  }

  /** How the scan desk is doing for this event (#230): counts from the score versions. */
  scanStats(): ScanStats {
    const rows = this.#db
      .prepare(
        `SELECT card_id, section, value, source, reason, superseded_by
           FROM score_version ORDER BY rowid`,
      )
      .all() as {
      card_id: string;
      section: number;
      value: number | null;
      source: ScoreSource;
      reason: string | null;
      superseded_by: string | null;
    }[];
    interface Section {
      first: (typeof rows)[number];
      current: (typeof rows)[number];
    }
    const cards = new Map<string, Map<number, Section>>();
    for (const r of rows) {
      let card = cards.get(r.card_id);
      if (!card) cards.set(r.card_id, (card = new Map()));
      const s = card.get(r.section);
      if (!s) card.set(r.section, { first: r, current: r });
      else if (r.superseded_by === null) s.current = r;
    }
    let scanned = 0;
    let unaided = 0;
    let notRead = 0;
    let manual = 0;
    let sectionsRead = 0;
    let sectionsChanged = 0;
    let probable = 0;
    let probableChanged = 0;
    const reasons: Record<string, number> = {};
    for (const card of cards.values()) {
      const sections = [...card.values()];
      // The card's first entry: its lowest section's first version, as cardLog has it.
      const source = sections.reduce((a, b) => (b.first.section < a.first.section ? b : a)).first
        .source;
      if (source === 'manual') manual++;
      if (source !== 'scan') continue;
      scanned++;
      const firsts = sections.map((s) => s.first);
      if (firsts.every((f) => f.value === null && f.reason === UNREAD_REASON)) {
        notRead++;
        continue;
      }
      // A section scored as missed at the desk (#291) wasn't read: the reader found no punch. One
      // confirmed from a probable reading (#315) wasn't read clearly: counted on its own.
      const read = (f: (typeof rows)[number]) =>
        f.value !== null && f.reason !== MISSED_REASON && !PROBABLE_REASONS.includes(f.reason);
      if (firsts.every(read)) unaided++;
      for (const { first, current } of sections) {
        if (first.value !== null && PROBABLE_REASONS.includes(first.reason)) {
          probable++;
          if (current.value !== first.value) probableChanged++;
        } else if (!read(first)) {
          const why = first.reason === MISSED_REASON ? 'NO_PUNCH' : (first.reason ?? 'OTHER');
          reasons[why] = (reasons[why] ?? 0) + 1;
        } else {
          sectionsRead++;
          if (current.value !== first.value) sectionsChanged++;
        }
      }
    }
    // Cards the desk saw a shadow on (#271), and how it found their riders (#313): as each card
    // was last scanned, from the audit log.
    const lastScans = [...this.#lastScans().values()].filter((s) => s.source === 'scan');
    const shadowed = lastScans.filter((s) => s.shadow).length;
    const by = (source: RiderSource) => lastScans.filter((s) => s.rider?.by === source);
    const riderFound = {
      qr: by('qr').length,
      printedNumber: by('printed-number').length,
      printedChanged: by('printed-number').filter((s) => s.rider?.accepted === false).length,
      typed: by('typed').length,
      notRecorded: lastScans.filter((s) => !s.rider).length,
    };
    return {
      cards: cards.size,
      scanned,
      unaided,
      notRead,
      manual,
      reasons,
      sectionsRead,
      sectionsChanged,
      shadowed,
      riderFound,
      probable,
      probableChanged,
    };
  }

  /**
   * Each card's last record or rescan in the audit log, by its subject ("rider 7 day 1 lap 2"):
   * how it was entered, whether the desk saw a shadow (#271), and how it found the rider (#313).
   */
  #lastScans(): Map<
    string,
    { readonly source: string | null; readonly shadow: boolean; readonly rider?: RiderFound }
  > {
    const rows = this.#db
      .prepare(
        `SELECT subject, json_extract(detail_json, '$.source') AS source,
                json_extract(detail_json, '$.shadow') AS shadow,
                json_extract(detail_json, '$.rider') AS rider,
                json_extract(detail_json, '$.suggested') AS suggested,
                json_extract(detail_json, '$.accepted') AS accepted
           FROM audit_event WHERE kind IN ('card.record', 'card.rescan') ORDER BY seq`,
      )
      .all() as {
      subject: string | null;
      source: string | null;
      shadow: number | null;
      rider: string | null;
      suggested: number | null;
      accepted: number | null;
    }[];
    const out = new Map<
      string,
      { readonly source: string | null; readonly shadow: boolean; readonly rider?: RiderFound }
    >();
    for (const r of rows) {
      if (r.subject === null) continue;
      const by = RIDER_SOURCES.find((s) => s === r.rider);
      out.set(r.subject, {
        source: r.source,
        shadow: r.shadow === 1,
        ...(by && {
          rider: {
            by,
            ...(r.suggested !== null && { suggested: r.suggested }),
            ...(r.accepted !== null && { accepted: r.accepted === 1 }),
          },
        }),
      });
    }
    return out;
  }

  /** Every card with its current scores, newest first, as the desk lists them. */
  cardLog(): CardSummary[] {
    const rows = this.#db
      .prepare(
        // Every version of every section; how each card was first entered is its oldest
        // version's source, found below. (Not a subquery per row: the only index on
        // score_version is for current versions, so each one scanned the whole table, and
        // a 2,000-card event took a minute, #289.)
        `SELECT c.id, c.number, c.day, c.lap, coalesce(c.received_at, c.created_at) AS received_at,
                c.card_profile, s.rowid AS version, s.section, s.value, s.source, s.reason,
                s.superseded_by
           FROM card c JOIN score_version s ON s.card_id = c.id
          ORDER BY c.rowid DESC, s.section, s.rowid`,
      )
      .all() as {
      id: string;
      number: number;
      day: number;
      lap: number;
      received_at: string;
      card_profile: string | null;
      version: number;
      section: number;
      value: number | null;
      source: ScoreSource;
      reason: string | null;
      superseded_by: string | null;
    }[];
    const ridden = this.#sectionsRidden();
    // Rows arrive grouped by card (newest card first); Map keeps that order.
    const byCard = new Map<
      string,
      {
        first: (typeof rows)[number];
        /** The card's oldest version: how it was first entered. */
        oldest: (typeof rows)[number];
        scores: (number | null)[];
        edited: boolean;
        unread: boolean;
        discarded: boolean;
        asScanned: boolean;
      }
    >();
    for (const r of rows) {
      let c = byCard.get(r.id);
      if (!c) {
        c = {
          first: r,
          oldest: r,
          scores: [],
          edited: false,
          unread: true,
          discarded: true,
          asScanned: true,
        };
        byCard.set(r.id, c);
      }
      if (r.version < c.oldest.version) c.oldest = r;
      if (r.superseded_by === null) {
        // Not a section the class no longer rides (#497).
        if (r.section > ridden(r.number, r.day)) continue;
        c.scores[r.section - 1] = r.value;
        if (r.value !== null || r.reason !== UNREAD_REASON) c.unread = false;
        if (r.value !== null || r.reason !== DISCARDED_REASON) c.discarded = false;
        if (r.source !== 'scan') c.asScanned = false;
      } else c.edited = true;
    }
    const counted = this.#lapCounts();
    // A section added since the card came in has no score yet (#504).
    for (const { first, scores } of byCard.values()) {
      const sections = ridden(first.number, first.day);
      if (!counted(first.number, first.day, first.lap) || sections === Infinity) continue;
      for (let i = 0; i < sections; i++) scores[i] ??= null;
    }
    // A card discarded to be scanned again (#228) isn't in.
    const kept = [...byCard.values()].filter((c) => !c.discarded);
    const found = this.#lastScans();
    const riderOf = (c: (typeof rows)[number]) =>
      found.get(`rider ${c.number} day ${c.day} lap ${c.lap}`)?.rider;
    return kept.map(({ first, oldest, scores, edited, unread, asScanned }) => {
      const rider = oldest.source === 'scan' ? riderOf(first) : undefined;
      return {
        ...(rider && { rider }),
        ...(!counted(first.number, first.day, first.lap) && { notCounted: true as const }),
        number: first.number,
        day: first.day,
        lap: first.lap,
        scores,
        receivedAt: first.received_at,
        source: oldest.source,
        edited,
        ...(first.card_profile !== null && { cardProfile: first.card_profile }),
        ...(unread && { unread: true as const }),
        ...(asScanned && { asScanned: true as const }),
      };
    });
  }

  /** Whether a card is in as one the scan desk couldn't read, with no score entered yet (#207). */
  isUnreadCard(number: number, day: number, lap: number): boolean {
    return this.#allSections(number, day, lap, UNREAD_REASON);
  }

  /** Whether a card was discarded from the review queue to be scanned again (#228). */
  isDiscardedCard(number: number, day: number, lap: number): boolean {
    return this.#allSections(number, day, lap, DISCARDED_REASON);
  }

  /** Whether a card is in and every section it still has is undecided for this reason. */
  #allSections(number: number, day: number, lap: number, reason: string): boolean {
    const current = this.#db
      .prepare(
        `SELECT s.section, s.value, s.reason FROM card c
           JOIN score_version s ON s.card_id = c.id AND s.superseded_by IS NULL
          WHERE c.number = ? AND c.day = ? AND c.lap = ?`,
      )
      .all(number, day, lap) as { section: number; value: number | null; reason: string | null }[];
    const ridden = this.#sectionsRidden()(number, day);
    const rows = current.filter((r) => r.section <= ridden);
    return rows.length > 0 && rows.every((r) => r.value === null && r.reason === reason);
  }

  /**
   * Discard a card still in the review queue, so it can be scanned again (#228). What was read is
   * kept as history (every section gets a new, discarded version) and the audit log records it,
   * with the photo, which stays on disk. The card is then not in, and the next scan or typed card
   * for that lap replaces it. Throws unless the card has a section still to decide.
   */
  discardCard(number: number, day: number, lap: number): void {
    this.#assertOpen();
    const cardId = this.#liveCardId(number, day, lap);
    const current = this.#db
      .prepare(
        `SELECT id, section, value, reason FROM score_version
          WHERE card_id = ? AND superseded_by IS NULL ORDER BY section`,
      )
      .all(cardId) as { id: string; section: number; value: number | null; reason: string }[];
    const ridden = this.#sectionsRidden()(number, day);
    if (!current.some((c) => c.value === null && c.section <= ridden)) {
      throw new StoreError(
        'STORE_NOT_IN_REVIEW',
        `The card for rider ${number}, day ${day} lap ${lap} isn't waiting in the Review queue, so it can't be discarded. Change it on Manual entry.`,
        { key: 'errors.STORE_NOT_IN_REVIEW', values: { number, day, lap } },
      );
    }
    const photo = this.#db.prepare('SELECT image_path FROM card WHERE id = ?').get(cardId) as {
      image_path: string | null;
    };
    this.#tx(() => {
      for (const c of current) {
        this.#supersede(cardId, c.section, c.id, null, 'review', DISCARDED_REASON);
      }
      this.#audit('card.discard', `rider ${number} day ${day} lap ${lap}`, {
        scores: current.map((c) => c.value),
        reasons: current.map((c) => c.reason),
        imagePath: photo.image_path,
      });
    });
  }

  /**
   * Undo a card the scan desk saved (#292): as discardCard, but for a card still exactly as the
   * desk saved it (every score from the scan, decided or not). Every section gets a new, discarded
   * version, so the history keeps the save and the undo, and the audit log records `card.undo`.
   * The card is then not in: the desk can scan it again, or it can be typed. Throws if it has been
   * changed since on another screen.
   */
  undoScan(number: number, day: number, lap: number): void {
    this.#undoSave(number, day, lap, 'scan', () => {
      throw new StoreError(
        'STORE_NOT_AS_SCANNED',
        `The card for rider ${number}, day ${day} lap ${lap} was changed after the scan desk saved it, so it can't be undone. Change it on Manual entry.`,
        { key: 'errors.STORE_NOT_AS_SCANNED', values: { number, day, lap } },
      );
    });
  }

  /**
   * Undo a card just typed in on Manual entry (saved against the wrong rider, say): as `undoScan`,
   * but for a card still exactly as it was typed. Unlike `removeCard` it asks for no reason, and
   * penalties on that lap stay: they were never part of the save.
   */
  undoTyped(number: number, day: number, lap: number): void {
    this.#undoSave(number, day, lap, 'manual', () => {
      throw new StoreError(
        'STORE_NOT_AS_TYPED',
        `The card for rider ${number}, day ${day} lap ${lap} was changed after it was typed in, so it can't be undone. Edit it on Manual entry.`,
        { key: 'errors.STORE_NOT_AS_TYPED', values: { number, day, lap } },
      );
    });
  }

  /** Take back a card whose every score is still as `source` saved it; `changed` throws if not. */
  #undoSave(
    number: number,
    day: number,
    lap: number,
    source: 'scan' | 'manual',
    changed: () => never,
  ): void {
    this.#assertOpen();
    const cardId = this.#liveCardId(number, day, lap);
    const current = this.#db
      .prepare(
        `SELECT id, section, value, source, reason FROM score_version
          WHERE card_id = ? AND superseded_by IS NULL ORDER BY section`,
      )
      .all(cardId) as {
      id: string;
      section: number;
      value: number | null;
      source: ScoreSource;
      reason: string | null;
    }[];
    if (current.length === 0 || !current.every((c) => c.source === source)) changed();
    const photo = this.#db.prepare('SELECT image_path FROM card WHERE id = ?').get(cardId) as {
      image_path: string | null;
    };
    this.#tx(() => {
      for (const c of current) {
        this.#supersede(cardId, c.section, c.id, null, source, DISCARDED_REASON);
      }
      this.#audit('card.undo', `rider ${number} day ${day} lap ${lap}`, {
        source,
        scores: current.map((c) => c.value),
        reasons: current.map((c) => c.reason),
        imagePath: photo.image_path,
      });
    });
  }

  /**
   * Take out a card entered against the wrong rider, lap or day, or twice (an emergency remove on
   * Manual entry). Nothing is deleted: every section gets a new, discarded version, so the lap is
   * not in, and the history keeps what it had. Penalties on that lap go with it (the desk is told
   * first). The audit log records `card.remove` with the reason. `restoreCard` puts it back.
   */
  removeCard(
    number: number,
    day: number,
    lap: number,
    reason: RemoveReason,
    note?: string,
  ): { readonly penalties: number } {
    this.#assertOpen();
    if (!REMOVE_REASONS.includes(reason) || (reason === 'other' && !note?.trim())) {
      throw new StoreError('STORE_NEED_REMOVE_REASON', 'Say why the card is coming out.', {
        key: 'errors.STORE_NEED_REMOVE_REASON',
      });
    }
    const cardId = this.#liveCardId(number, day, lap);
    const current = this.#db
      .prepare(
        `SELECT id, section, value, source, reason FROM score_version
          WHERE card_id = ? AND superseded_by IS NULL ORDER BY section`,
      )
      .all(cardId) as {
      id: string;
      section: number;
      value: number | null;
      source: ScoreSource;
      reason: string | null;
    }[];
    const photo = this.#db.prepare('SELECT image_path FROM card WHERE id = ?').get(cardId) as {
      image_path: string | null;
    };
    const penalties = this.penaltyList().filter(
      (p) => p.number === number && p.lap === lap && (p.day ?? 1) === day,
    );
    return this.#tx(() => {
      for (const c of current) {
        this.#supersede(cardId, c.section, c.id, null, 'manual', DISCARDED_REASON);
      }
      const at = stamp(this.#ctx);
      const gone = this.#db.prepare('UPDATE penalty SET removed_at = ? WHERE id = ?');
      for (const p of penalties) gone.run(at, p.id);
      this.#audit('card.remove', `rider ${number} day ${day} lap ${lap}`, {
        number,
        day,
        lap,
        reason,
        ...(note?.trim() && { note: note.trim() }),
        scores: current.map((c) => c.value),
        sources: current.map((c) => c.source),
        reasons: current.map((c) => c.reason),
        imagePath: photo.image_path,
        penalties: penalties.map((p) => p.id),
      });
      return { penalties: penalties.length };
    });
  }

  /**
   * Put back a card taken out with `removeCard`: every section gets back the score it had, as a
   * new version, and the penalties that went with it are given again. The audit log records
   * `card.restore`. Throws unless the lap is still out (not scanned or typed again since).
   */
  restoreCard(number: number, day: number, lap: number): void {
    this.#assertOpen();
    const out = this.#removal(number, day, lap);
    if (!out) {
      throw new StoreError(
        'STORE_NOT_REMOVED',
        `The card for rider ${number}, day ${day} lap ${lap} isn't out, so it can't be put back. Change it on Manual entry.`,
        { key: 'errors.STORE_NOT_REMOVED', values: { number, day, lap } },
      );
    }
    const cardId = this.#cardId(number, day, lap);
    const rows = this.#db
      .prepare(
        `SELECT s.id, s.section, b.value, b.source, b.reason
           FROM score_version s JOIN score_version b ON b.superseded_by = s.id
          WHERE s.card_id = ? AND s.superseded_by IS NULL ORDER BY s.section`,
      )
      .all(cardId) as {
      id: string;
      section: number;
      value: number | null;
      source: ScoreSource;
      reason: string | null;
    }[];
    this.#tx(() => {
      for (const r of rows) {
        this.#supersede(cardId, r.section, r.id, r.value, r.source, r.reason ?? undefined);
      }
      const again: string[] = [];
      for (const from of out.penaltyIds) {
        const id = newId(this.#ctx);
        const r = this.#db
          .prepare(
            `INSERT INTO penalty (id, number, points, reason, note, day, lap, classes_json,
               station_id, operator, created_at)
             SELECT ?, number, points, reason, note, day, lap, classes_json, ?, ?, created_at
               FROM penalty WHERE id = ?`,
          )
          .run(id, this.#ctx.stationId, this.#ctx.operator ?? null, from);
        if (r.changes > 0) again.push(id);
      }
      this.#audit('card.restore', `rider ${number} day ${day} lap ${lap}`, {
        scores: rows.map((r) => r.value),
        penalties: again,
      });
    });
  }

  /** Cards taken out on Manual entry and still out, newest first. */
  removedCards(): RemovedCard[] {
    const subjects = this.#db
      .prepare(
        `SELECT DISTINCT subject FROM audit_event WHERE kind = 'card.remove' ORDER BY seq DESC`,
      )
      .all() as { subject: string }[];
    const out: RemovedCard[] = [];
    for (const { subject } of subjects) {
      const m = /^rider (\d+) day (\d+) lap (\d+)$/.exec(subject);
      if (!m) continue;
      const r = this.#removal(Number(m[1]), Number(m[2]), Number(m[3]));
      if (r) out.push(r.card);
    }
    return out.sort((a, b) => (a.removedAt < b.removedAt ? 1 : -1));
  }

  /**
   * The last `card.remove` of a card, while the card is still out from it: discarded, with
   * nothing scanned, typed or put back since.
   */
  #removal(
    number: number,
    day: number,
    lap: number,
  ): { card: RemovedCard; penaltyIds: string[] } | null {
    if (!this.isDiscardedCard(number, day, lap)) return null;
    // Only a remove, or Undo of a typed card, leaves a card discarded from Manual entry.
    const sources = this.#db
      .prepare(
        `SELECT DISTINCT s.source FROM card c
           JOIN score_version s ON s.card_id = c.id AND s.superseded_by IS NULL
          WHERE c.number = ? AND c.day = ? AND c.lap = ?`,
      )
      .all(number, day, lap) as { source: ScoreSource }[];
    if (sources.length !== 1 || sources[0]?.source !== 'manual') return null;
    const last = this.#db
      .prepare(
        `SELECT kind, at, detail_json FROM audit_event
          WHERE subject = ? AND kind IN ('card.remove', 'card.undo') ORDER BY seq DESC LIMIT 1`,
      )
      .get(`rider ${number} day ${day} lap ${lap}`) as
      { kind: string; at: string; detail_json: string } | undefined;
    // Removed, typed again, then undone: the card it took back isn't the one removed.
    if (last?.kind !== 'card.remove') return null;
    const d = JSON.parse(last.detail_json) as {
      reason: RemoveReason;
      note?: string;
      scores: (number | null)[];
      penalties?: string[];
    };
    const penaltyIds = d.penalties ?? [];
    return {
      card: {
        number,
        day,
        lap,
        scores: d.scores,
        removedAt: last.at,
        reason: d.reason,
        ...(d.note !== undefined && { note: d.note }),
        penalties: penaltyIds.length,
      },
      penaltyIds,
    };
  }

  /**
   * Undo the Review queue's choice for a card: the sections it decided (saved, or scored as
   * missed) go back to undecided, as they were read, and the card is back in the queue. Each gets
   * a new version, so the history keeps the choice and the undo, and the audit log records
   * `review.undo`. Throws unless each section is still as the Review queue decided it. Changes
   * made there since, looking over the card again (#634), don't count as changed elsewhere.
   */
  undoDecision(number: number, day: number, lap: number, sections: readonly number[]): void {
    this.#assertOpen();
    const cardId = this.#liveCardId(number, day, lap);
    const rows = this.#beforeReview(cardId)
      .filter((r) => sections.includes(r.section) && r.value !== null)
      .map((r) => {
        // Back past the queue's own scores to the version that asked for one.
        const asked = this.scoreHistory(number, day, lap, r.section).findLast(
          (v) => v.source !== 'review' || v.value === null,
        );
        return { ...r, asked };
      });
    if (
      sections.length === 0 ||
      rows.length !== new Set(sections).size ||
      !rows.every((r) => r.asked?.value === null)
    ) {
      this.#notAsReviewed(number, day, lap);
    }
    this.#tx(() => {
      for (const r of rows) {
        this.#supersede(cardId, r.section, r.id, null, 'review', r.asked?.reason ?? undefined);
      }
      this.#audit('review.undo', `rider ${number} day ${day} lap ${lap}`, {
        action: 'decided',
        sections: rows.map((r) => ({ section: r.section, from: r.value })),
      });
    });
  }

  /**
   * Undo a score changed while looking over a reviewed card again (#634): each section goes back
   * to the score it had before, as a new version, and the audit log records `review.undo`. Throws
   * unless each section is still as it was changed.
   */
  undoReviewChange(number: number, day: number, lap: number, sections: readonly number[]): void {
    this.#assertOpen();
    const cardId = this.#liveCardId(number, day, lap);
    const rows = this.#beforeReview(cardId).filter((r) => sections.includes(r.section));
    if (
      sections.length === 0 ||
      rows.length !== new Set(sections).size ||
      !rows.every((r) => r.value !== null && r.before.value !== null)
    ) {
      this.#notAsReviewed(number, day, lap);
    }
    this.#tx(() => {
      for (const r of rows) {
        const { value, reason } = r.before;
        this.#supersede(cardId, r.section, r.id, value, 'review', reason ?? undefined);
      }
      this.#audit('review.undo', `rider ${number} day ${day} lap ${lap}`, {
        action: 'changed',
        sections: rows.map((r) => ({ section: r.section, from: r.value, to: r.before.value })),
      });
    });
  }

  /**
   * Undo a card discarded from the Review queue (#228): it's back in the queue as it was
   * before, every section a new version (the discard stays in its history), and the audit log
   * records `review.undo`. Throws unless the card is still discarded and not scanned or typed
   * again since.
   */
  undoDiscard(number: number, day: number, lap: number): void {
    this.#assertOpen();
    const cardId = this.#cardId(number, day, lap);
    const rows = this.#beforeReview(cardId);
    if (
      !this.isDiscardedCard(number, day, lap) ||
      rows.length === 0 ||
      !rows.every((r) => r.reason === DISCARDED_REASON)
    ) {
      this.#notAsReviewed(number, day, lap);
    }
    this.#tx(() => {
      for (const r of rows) {
        this.#supersede(
          cardId,
          r.section,
          r.id,
          r.before.value,
          'review',
          r.before.reason ?? undefined,
        );
      }
      this.#audit('review.undo', `rider ${number} day ${day} lap ${lap}`, {
        action: 'discarded',
        scores: rows.map((r) => r.before.value),
      });
    });
  }

  /**
   * A card's current versions that the Review queue made, each with the version it replaced.
   * Any other current version (from the scan desk, Manual entry, a correction) isn't listed.
   */
  #beforeReview(cardId: string) {
    return this.#db
      .prepare(
        `SELECT s.id, s.section, s.value, s.reason, b.value AS before_value,
                b.reason AS before_reason
           FROM score_version s JOIN score_version b ON b.superseded_by = s.id
          WHERE s.card_id = ? AND s.superseded_by IS NULL AND s.source = 'review'
          ORDER BY s.section`,
      )
      .all(cardId)
      .map((row) => {
        const r = row as {
          id: string;
          section: number;
          value: number | null;
          reason: string | null;
          before_value: number | null;
          before_reason: string | null;
        };
        return {
          id: r.id,
          section: r.section,
          value: r.value,
          reason: r.reason,
          before: { value: r.before_value, reason: r.before_reason },
        };
      });
  }

  #notAsReviewed(number: number, day: number, lap: number): never {
    throw new StoreError(
      'STORE_NOT_AS_REVIEWED',
      `The card for rider ${number}, day ${day} lap ${lap} was changed after the Review queue saved it, so it can't be undone. Change it on Manual entry.`,
      { key: 'errors.STORE_NOT_AS_REVIEWED', values: { number, day, lap } },
    );
  }

  /**
   * A card the scan desk couldn't read, scanned again and read this time (#207): the reading
   * replaces it, every section a new version (the old ones are kept), with the new photo and card
   * type. Throws unless the card is in as unread with no score entered yet.
   */
  rescanCard(card: RecordCard): void {
    this.#assertOpen();
    if (
      !this.isUnreadCard(card.number, card.day, card.lap) &&
      !this.isDiscardedCard(card.number, card.day, card.lap)
    ) {
      throw new StoreError(
        'STORE_DUPLICATE_CARD',
        `The card for rider ${card.number}, day ${card.day} lap ${card.lap} is already in.`,
        {
          key: 'errors.STORE_DUPLICATE_CARD',
          values: { number: card.number, day: card.day, lap: card.lap },
        },
      );
    }
    this.#replaceCard(card, 'card.rescan');
  }

  /** Throw unless the card has one allowed score for each section its class rides. */
  #checkCard(card: RecordCard): void {
    const sections = this.#sectionsFor(card.number, card.day, card.lap);
    if (card.scores.length !== sections) {
      throw new StoreError(
        'STORE_WRONG_SECTION_COUNT',
        `Rider ${card.number}, day ${card.day} lap ${card.lap}: ${card.scores.length} scores, but the class rides ${sections} sections.`,
        {
          key: 'errors.STORE_WRONG_SECTION_COUNT',
          values: {
            number: card.number,
            day: card.day,
            lap: card.lap,
            card: card.scores.length,
            sections,
          },
        },
      );
    }
    card.scores.forEach((v, i) => this.#checkScore(v, card, i + 1));
  }

  /**
   * Replace every section of a card in one go, with the new photo and card type. The class may
   * ride more or fewer sections than when the card first came in (#497): a section added since
   * gets its first version, and one taken away is left undecided, should it come back.
   */
  #replaceCard(card: RecordCard, kind: string): void {
    const cardId = this.#cardId(card.number, card.day, card.lap);
    this.#checkCard(card);
    const current = this.#db
      .prepare('SELECT id, section FROM score_version WHERE card_id = ? AND superseded_by IS NULL')
      .all(cardId) as { id: string; section: number }[];
    const was = new Map(current.map((c) => [c.section, c.id]));
    const all = new Set([...was.keys(), ...card.scores.map((_, i) => i + 1)]);
    const now = stamp(this.#ctx);
    this.#tx(() => {
      for (const section of all) {
        const i = section - 1;
        const id = newId(this.#ctx);
        const old = was.get(section);
        if (old !== undefined)
          this.#db.prepare('UPDATE score_version SET superseded_by = ? WHERE id = ?').run(id, old);
        this.#db
          .prepare(
            `INSERT INTO score_version (id, card_id, section, value, source, confidence, reason,
               station_id, operator, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            id,
            cardId,
            section,
            card.scores[i] ?? null,
            card.source,
            card.confidence?.[i] ?? null,
            card.reasons?.[i] ?? null,
            this.#ctx.stationId,
            this.#ctx.operator ?? null,
            now,
          );
      }
      this.#db
        .prepare(
          'UPDATE card SET image_path = coalesce(?, image_path), card_profile = ? WHERE id = ?',
        )
        .run(card.imagePath ?? null, card.cardProfile ?? null, cardId);
      this.#audit(kind, `rider ${card.number} day ${card.day} lap ${card.lap}`, {
        scores: card.scores,
        source: card.source,
        ...(card.cardProfile !== undefined && { cardProfile: card.cardProfile }),
        ...(card.shadow === true && { shadow: true }),
        ...(missedOf(card.reasons).length > 0 && { missed: missedOf(card.reasons) }),
        ...(card.rider && riderDetail(card.rider)),
      });
    });
  }

  /** Every card type a saved card was read as (#550), by id; typed-in cards name none. */
  cardTypesUsed(): string[] {
    this.#assertOpen();
    return (
      this.#db
        .prepare('SELECT DISTINCT card_profile FROM card WHERE card_profile IS NOT NULL ORDER BY 1')
        .all() as { card_profile: string }[]
    ).map((r) => r.card_profile);
  }

  /** The current version of every card. */
  cards(): CardInput[] {
    const rows = this.#db
      .prepare(
        `SELECT c.number, c.day, c.lap, s.section, s.value, s.reason
           FROM card c JOIN score_version s ON s.card_id = c.id AND s.superseded_by IS NULL
          ORDER BY c.number, c.day, c.lap, s.section`,
      )
      .all() as {
      number: number;
      day: number;
      lap: number;
      section: number;
      value: number | null;
      reason: string | null;
    }[];
    const out: CardInput[] = [];
    let last: { number: number; day: number; lap: number; scores: (number | null)[] } | undefined;
    for (const r of rows) {
      // A card discarded to be scanned again (#228) isn't in.
      if (r.reason === DISCARDED_REASON) continue;
      if (!last || last.number !== r.number || last.day !== r.day || last.lap !== r.lap) {
        last = { number: r.number, day: r.day, lap: r.lap, scores: [] };
        out.push(last);
      }
      last.scores[r.section - 1] = r.value;
    }
    return out;
  }

  /**
   * One rider's cards, day and lap order: each card's photo, whether it was typed in, and
   * which scores differ from what the camera read on the card (for the rider's score sheet). A
   * card discarded to be scanned again isn't in.
   */
  riderCards(number: number): RiderCard[] {
    const rows = this.#db
      .prepare(
        `SELECT c.day, c.lap, c.image_path, s.section, s.value, s.source, s.reason,
                s.superseded_by
           FROM card c JOIN score_version s ON s.card_id = c.id
          WHERE c.number = ?
          ORDER BY c.day, c.lap, s.section, s.rowid`,
      )
      .all(number) as {
      day: number;
      lap: number;
      image_path: string | null;
      section: number;
      value: number | null;
      source: ScoreSource;
      reason: string | null;
      superseded_by: string | null;
    }[];
    type Kept = { value: number | null; reason: string | null };
    const cards = new Map<
      string,
      {
        card: { day: number; lap: number; imagePath: string | null; byHand: boolean };
        /** How the camera read each section: its latest reading, as scanned again if it was. */
        read: Map<number, Kept>;
        /** Sections whose latest version so far is a discard. */
        discarded: Set<number>;
        current: Map<number, Kept>;
      }
    >();
    for (const r of rows) {
      const key = `${r.day}:${r.lap}`;
      let c = cards.get(key);
      if (!c) {
        // Rows come oldest first within a section, so the first row says how it came in.
        const byHand = r.source === 'manual' || r.source === 'import';
        c = {
          card: { day: r.day, lap: r.lap, imagePath: r.image_path, byHand },
          read: new Map(),
          discarded: new Set(),
          current: new Map(),
        };
        cards.set(key, c);
      }
      // A card the camera couldn't read was typed from its photo, so nothing differs from it. A
      // card discarded to be scanned again keeps its reading only if the discard is undone.
      const after = c.discarded.has(r.section);
      c.discarded.delete(r.section);
      if (r.reason === DISCARDED_REASON) c.discarded.add(r.section);
      else if (r.reason === UNREAD_REASON) c.read.delete(r.section);
      else if (r.source === 'scan') c.read.set(r.section, { value: r.value, reason: r.reason });
      else if (after && r.source !== 'review') c.read.delete(r.section);
      if (r.superseded_by === null) c.current.set(r.section, { value: r.value, reason: r.reason });
    }
    const ridden = this.#sectionsRidden();
    return [...cards.values()]
      .filter((c) => ![...c.current.values()].every((v) => v.reason === DISCARDED_REASON))
      .map(({ card, read, current }) => ({
        ...card,
        changes: card.byHand
          ? []
          : [...read].flatMap(([section, was]) => {
              const now = current.get(section)?.value;
              return now !== null && now !== undefined && section <= ridden(number, card.day)
                ? cardNote(section, was, now)
                : [];
            }),
      }));
  }

  /** Every version of one section's score, oldest first. */
  scoreHistory(number: number, day: number, lap: number, section: number): ScoreVersion[] {
    const card = this.#cardId(number, day, lap);
    const rows = this.#db
      .prepare(
        `SELECT id, value, source, confidence, reason, station_id, operator, created_at, superseded_by
           FROM score_version WHERE card_id = ? AND section = ? ORDER BY rowid`,
      )
      .all(card, section) as {
      id: string;
      value: number | null;
      source: ScoreSource;
      confidence: number | null;
      reason: string | null;
      station_id: string;
      operator: string | null;
      created_at: string;
      superseded_by: string | null;
    }[];
    return rows.map((r) => ({
      id: r.id,
      value: r.value,
      source: r.source,
      confidence: r.confidence,
      reason: r.reason,
      stationId: r.station_id,
      operator: r.operator,
      createdAt: r.created_at,
      supersededBy: r.superseded_by,
    }));
  }

  // ---- Penalties ----

  addPenalty(number: number, penalty: PenaltyInput): string {
    this.#assertOpen();
    this.entry(number);
    const id = newId(this.#ctx);
    this.#tx(() => {
      this.#db
        .prepare(
          `INSERT INTO penalty (id, number, points, reason, note, day, lap, classes_json,
             station_id, operator, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          id,
          number,
          penalty.points,
          penalty.reason,
          penalty.note ?? null,
          penalty.day ?? null,
          penalty.lap ?? null,
          penalty.classes ? JSON.stringify(penalty.classes) : null,
          this.#ctx.stationId,
          this.#ctx.operator ?? null,
          stamp(this.#ctx),
        );
      this.#audit('penalty.add', `rider ${number}`, { id, ...penalty });
    });
    return id;
  }

  /** Penalties in force, oldest first. */
  penaltyList(): PenaltyRecord[] {
    const rows = this.#db
      .prepare('SELECT * FROM penalty WHERE removed_at IS NULL ORDER BY created_at, rowid')
      .all() as {
      id: string;
      number: number;
      points: number;
      reason: PenaltyInput['reason'];
      note: string | null;
      day: number | null;
      lap: number | null;
      classes_json: string | null;
      created_at: string;
    }[];
    return rows.map((r) => ({
      id: r.id,
      number: r.number,
      createdAt: r.created_at,
      points: r.points,
      reason: r.reason,
      ...(r.note !== null && { note: r.note }),
      ...(r.day !== null && { day: r.day }),
      ...(r.lap !== null && { lap: r.lap }),
      ...(r.classes_json !== null && { classes: JSON.parse(r.classes_json) as string[] }),
    }));
  }

  /**
   * Move a penalty to another lap of its day: the old one is kept as removed, and a copy, given at
   * the same time, takes its place. The audit log records `penalty.move`.
   */
  #movePenalty(id: string, lap: number): void {
    const was = this.#db.prepare('SELECT number, day, lap FROM penalty WHERE id = ?').get(id) as {
      number: number;
      day: number | null;
      lap: number;
    };
    const next = newId(this.#ctx);
    this.#db
      .prepare(
        `INSERT INTO penalty (id, number, points, reason, note, day, lap, classes_json,
           station_id, operator, created_at)
         SELECT ?, number, points, reason, note, day, ?, classes_json, ?, ?, created_at
           FROM penalty WHERE id = ?`,
      )
      .run(next, lap, this.#ctx.stationId, this.#ctx.operator ?? null, id);
    this.#db.prepare('UPDATE penalty SET removed_at = ? WHERE id = ?').run(stamp(this.#ctx), id);
    this.#audit('penalty.move', `rider ${was.number}`, {
      from: id,
      id: next,
      day: was.day,
      fromLap: was.lap,
      toLap: lap,
    });
  }

  removePenalty(id: string): void {
    this.#assertOpen();
    this.#tx(() => {
      const r = this.#db
        .prepare('UPDATE penalty SET removed_at = ? WHERE id = ? AND removed_at IS NULL')
        .run(stamp(this.#ctx), id);
      if (r.changes === 0)
        throw new StoreError('STORE_NO_PENALTY', 'That penalty is not in force.', {
          key: 'errors.STORE_NO_PENALTY',
        });
      this.#audit('penalty.remove', id, {});
    });
  }

  // ---- Card labels ----

  /** Record that these labels were saved for printing (`what` says which: all, a rider, …). */
  recordLabelsPrinted(labels: readonly LabelKey[], what: string): void {
    if (labels.length === 0) return;
    this.#tx(() => {
      const at = stamp(this.#ctx);
      const insert = this.#db.prepare(
        'INSERT INTO label_print (number, day, lap, printed_at, station_id) VALUES (?, ?, ?, ?, ?)',
      );
      for (const l of labels) insert.run(l.number, l.day, l.lap, at, this.#ctx.stationId);
      const riders = new Set(labels.map((l) => l.number)).size;
      this.#audit('labels.print', this.eventId, { what, labels: labels.length, riders });
    });
  }

  /** Every label printed at least once. */
  printedLabels(): LabelKey[] {
    return this.#db
      .prepare('SELECT DISTINCT number, day, lap FROM label_print ORDER BY number, day, lap')
      .all() as unknown as LabelKey[];
  }

  // ---- Logos ----

  /** The event and club logos (at most one each) and sponsor logos in order, without pictures. */
  logos(): LogoInfo[] {
    return this.#db
      .prepare(
        'SELECT id, role, position, mime, length(data) AS bytes FROM logo ORDER BY role, position',
      )
      .all() as unknown as LogoInfo[];
  }

  /** A logo's picture. */
  logoData(id: string): Uint8Array | null {
    const row = this.#db.prepare('SELECT data FROM logo WHERE id = ?').get(id) as
      { data: Uint8Array } | undefined;
    return row ? row.data : null;
  }

  /**
   * Set the event or club logo (replacing any) or add a sponsor logo. Only PNG or JPEG, checked from
   * the picture itself, up to LOGO_MAX_BYTES; at most LOGO_MAX_SPONSORS sponsors.
   */
  addLogo(role: LogoRole, data: Uint8Array): LogoInfo {
    const mime = checkLogo(data);
    return this.#tx(() => {
      if (role === 'event' || role === 'club') {
        this.#db.prepare('DELETE FROM logo WHERE role = ?').run(role);
      } else if (this.logos().filter((l) => l.role === 'sponsor').length >= LOGO_MAX_SPONSORS) {
        throw new StoreError(
          'STORE_LOGO_COUNT',
          `There can be up to ${LOGO_MAX_SPONSORS} sponsor logos. Remove one first.`,
          { key: 'errors.STORE_LOGO_COUNT', values: { LOGO_MAX_SPONSORS } },
        );
      }
      const { next } = this.#db
        .prepare('SELECT COALESCE(MAX(position), 0) + 1 AS next FROM logo WHERE role = ?')
        .get(role) as { next: number };
      const id = newId(this.#ctx);
      this.#db
        .prepare(
          'INSERT INTO logo (id, role, position, mime, data, added_at) VALUES (?, ?, ?, ?, ?, ?)',
        )
        .run(id, role, next, mime, data, stamp(this.#ctx));
      this.#audit('logo.add', id, { role, mime, bytes: data.length });
      return { id, role, position: next, mime, bytes: data.length };
    });
  }

  /** Put a new picture in a logo's place, keeping its role and position (#308). */
  replaceLogo(id: string, data: Uint8Array): LogoInfo | null {
    const mime = checkLogo(data);
    return this.#tx(() => {
      const row = this.#db.prepare('SELECT role, position FROM logo WHERE id = ?').get(id) as
        { role: LogoRole; position: number } | undefined;
      if (!row) return null;
      this.#db
        .prepare('UPDATE logo SET mime = ?, data = ?, added_at = ? WHERE id = ?')
        .run(mime, data, stamp(this.#ctx), id);
      this.#audit('logo.replace', id, { role: row.role, mime, bytes: data.length });
      return { id, role: row.role, position: row.position, mime, bytes: data.length };
    });
  }

  /** Move a sponsor logo to place `to` (0 = first) among the sponsors (#308). */
  moveLogo(id: string, to: number): void {
    this.#tx(() => {
      const ids = (
        this.#db.prepare("SELECT id FROM logo WHERE role = 'sponsor' ORDER BY position").all() as {
          id: string;
        }[]
      ).map((r) => r.id);
      const from = ids.indexOf(id);
      const place = Math.max(0, Math.min(ids.length - 1, Math.trunc(to)));
      if (from < 0 || !Number.isFinite(to) || from === place) return;
      ids.splice(from, 1);
      ids.splice(place, 0, id);
      const set = this.#db.prepare('UPDATE logo SET position = ? WHERE id = ?');
      ids.forEach((each, i) => set.run(i + 1, each));
      this.#audit('logo.move', id, { from: from + 1, to: place + 1 });
    });
  }

  removeLogo(id: string): void {
    this.#tx(() => {
      const row = this.#db.prepare('SELECT role FROM logo WHERE id = ?').get(id) as
        { role: LogoRole } | undefined;
      if (!row) return;
      this.#db.prepare('DELETE FROM logo WHERE id = ?').run(id);
      this.#audit('logo.remove', id, { role: row.role });
    });
  }

  // ---- Results marked final ----

  /** The latest revision marked final, if any, and whether it has been reopened. */
  finalState(): FinalState | null {
    const row = this.#db
      .prepare('SELECT * FROM results_final ORDER BY revision DESC LIMIT 1')
      .get() as FinalRow | undefined;
    return row ? toFinalState(row) : null;
  }

  /** Every revision marked final, oldest first. */
  finalHistory(): FinalState[] {
    const rows = this.#db
      .prepare('SELECT * FROM results_final ORDER BY revision')
      .all() as unknown as FinalRow[];
    return rows.map(toFinalState);
  }

  /** The results exactly as declared in a revision. */
  finalResults(revision: number): unknown {
    const row = this.#db
      .prepare('SELECT results_json FROM results_final WHERE revision = ?')
      .get(revision) as { results_json: string } | undefined;
    if (!row)
      throw new StoreError('STORE_NO_REVISION', `There's no revision ${revision}.`, {
        key: 'errors.STORE_NO_REVISION',
        values: { revision },
      });
    return JSON.parse(row.results_json) as unknown;
  }

  /** The revision the next "mark final" will be. */
  nextRevision(): number {
    return (this.finalState()?.revision ?? 0) + 1;
  }

  /**
   * Mark the results final as revision `nextRevision()`, keeping them exactly as given. Until
   * they're reopened, nothing that affects results can change.
   */
  markFinal(revision: number, results: unknown): void {
    this.#assertOpen();
    if (revision !== this.nextRevision()) {
      throw new StoreError('STORE_REVISION_CHANGED', 'The results changed. Try again.', {
        key: 'errors.STORE_REVISION_CHANGED',
      });
    }
    this.#tx(() => {
      this.#db
        .prepare(
          `INSERT INTO results_final (revision, marked_at, station_id, operator, results_json)
             VALUES (?, ?, ?, ?, ?)`,
        )
        .run(
          revision,
          stamp(this.#ctx),
          this.#ctx.stationId,
          this.#ctx.operator ?? null,
          JSON.stringify(results),
        );
      this.#audit('results.final', this.eventId, { revision });
    });
  }

  /** Reopen final results to correct something. The reason is kept with the revision. */
  reopenResults(reason: string): void {
    const state = this.finalState();
    if (!state || state.reopened) {
      throw new StoreError('STORE_NOT_FINAL', "The results aren't final.", {
        key: 'errors.STORE_NOT_FINAL',
      });
    }
    const why = tidyText(reason);
    if (!why || why.length > 300) {
      throw new StoreError('STORE_NEED_REASON', 'Say why the results are being reopened.', {
        key: 'errors.STORE_NEED_REASON',
      });
    }
    this.#tx(() => {
      this.#db
        .prepare('UPDATE results_final SET reopened_at = ?, reopen_reason = ? WHERE revision = ?')
        .run(stamp(this.#ctx), why, state.revision);
      this.#audit('results.reopen', this.eventId, { revision: state.revision, reason: why });
    });
  }

  // ---- Audit, results, backups ----

  auditLog(): AuditEvent[] {
    const rows = this.#db.prepare('SELECT * FROM audit_event ORDER BY seq').all() as {
      seq: number;
      at: string;
      station_id: string;
      operator: string | null;
      kind: string;
      subject: string | null;
      detail_json: string;
    }[];
    return rows.map((r) => ({
      seq: r.seq,
      at: r.at,
      stationId: r.station_id,
      operator: r.operator,
      kind: r.kind,
      subject: r.subject,
      detail: JSON.parse(r.detail_json) as unknown,
    }));
  }

  /** Everything the results engine needs, from the current scores. */
  resultsInput(): EventInput {
    const s = this.#setup;
    return {
      id: this.eventId,
      code: s.event.code,
      name: s.event.name,
      ...(s.event.club !== undefined && { club: s.event.club }),
      ...(s.event.venue !== undefined && { venue: s.event.venue }),
      ...(s.event.permit !== undefined && { permit: s.event.permit }),
      days: s.days.map((d) => {
        if (!d.date) {
          throw new StoreError('STORE_NO_DATE', `Set the date for day ${d.day} in Event setup.`, {
            key: 'errors.STORE_NO_DATE',
            values: { day: d.day },
          });
        }
        return { day: d.day, date: d.date };
      }),
      scoring: scoringFromSetup(s),
      classes: classesFromSetup(s),
      entries: this.entries(),
      cards: this.cards(),
    };
  }

  /** Goes up with every change to the event (each one is audited), so backups know when to run. */
  changeMark(): number {
    const row = this.#db.prepare('SELECT MAX(seq) AS seq FROM audit_event').get() as {
      seq: number | null;
    };
    return row.seq ?? 0;
  }

  /** Record that this event was restored from a backup file (the file name only). */
  noteRestored(from: string): void {
    this.#tx(() => this.#audit('event.restore', this.eventId, { from }));
  }

  /** Save a consistent copy of the event file at `path`, which must not exist yet. */
  copyTo(path: string): void {
    backupTo(this.#db, path);
  }

  /** Record that a copy was saved to move this event to another laptop (file name only). */
  noteMovedOut(file: string): void {
    this.#tx(() => this.#audit('event.move_out', this.eventId, { file }));
  }

  /** Record that the card photos were shrunk to small copies (Manage events). */
  noteScansRemoved(images: number, bytesFreed: number, unreadFiles = 0): void {
    this.#tx(() =>
      this.#audit('event.scans_removed', this.eventId, {
        images,
        bytesFreed,
        ...(unreadFiles > 0 && { unreadFiles }),
      }),
    );
  }

  /** Record that this event came from another laptop's copy (file name only). */
  noteMovedIn(from: string): void {
    this.#tx(() => this.#audit('event.move_in', this.eventId, { from }));
  }

  /**
   * Save a consistent copy of the event file in `backups/` and return its path. Keeps the
   * newest `keep` automatic backups; named ones (label other than "auto") are never pruned.
   */
  backup(label = 'auto', keep = 20): string {
    const dir = join(this.folder, 'backups');
    const path = join(dir, `${fileStamp(this.#ctx)}-${label}.sqlite`);
    backupTo(this.#db, path);
    if (label === 'auto') {
      const autos = readdirSync(dir)
        .filter((f) => f.endsWith('-auto.sqlite'))
        .sort();
      for (const old of autos.slice(0, Math.max(0, autos.length - keep))) rmSync(join(dir, old));
    }
    return path;
  }

  // ---- Internals ----

  /** Refuse changes that would alter results marked final. */
  #assertOpen(): void {
    const state = this.finalState();
    if (state && !state.reopened) {
      throw new StoreError(
        'STORE_RESULTS_FINAL',
        `Results are final (revision ${state.revision}). Reopen them on the Results screen to change anything that affects them.`,
        { key: 'errors.STORE_RESULTS_FINAL', values: { revision: state.revision } },
      );
    }
  }

  #tx<T>(fn: () => T): T {
    return transaction(this.#db, fn);
  }

  /**
   * Run several saves as one (#513): every lap on a card holding two laps is saved, or none is,
   * even if tScore is stopped part way.
   */
  together<T>(fn: () => T): T {
    this.#assertOpen();
    return this.#tx(fn);
  }

  #audit(kind: string, subject: string | null, detail: unknown): void {
    audit(this.#db, this.#ctx, kind, subject, detail);
  }

  /** Retire a score version and add its replacement. Call inside a transaction. */
  #supersede(
    cardId: string,
    section: number,
    /** The current version; null for a section the card hasn't had until now (#497). */
    currentId: string | null,
    value: number | null,
    source: ScoreSource,
    reason?: string,
  ): void {
    const id = newId(this.#ctx);
    // Retire the current version, then add the new one (the link is checked at commit).
    if (currentId !== null)
      this.#db
        .prepare('UPDATE score_version SET superseded_by = ? WHERE id = ?')
        .run(id, currentId);
    this.#db
      .prepare(
        `INSERT INTO score_version (id, card_id, section, value, source, confidence, reason,
           station_id, operator, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
      )
      .run(
        id,
        cardId,
        section,
        value,
        source,
        reason ?? null,
        this.#ctx.stationId,
        this.#ctx.operator ?? null,
        stamp(this.#ctx),
      );
  }

  #updateEntry(
    number: number,
    kind: string,
    column: 'classes_json' | 'competition_status' | 'riders_json' | 'club' | 'machine',
    value: string | null,
    read: (e: EntryInput) => unknown,
  ): void {
    this.#tx(() => this.#setEntry(number, kind, column, value, read));
  }

  /** `#updateEntry`, for a change that saves more than the entry. Call inside a transaction. */
  #setEntry(
    number: number,
    kind: string,
    column: 'classes_json' | 'competition_status' | 'riders_json' | 'club' | 'machine',
    value: string | null,
    read: (e: EntryInput) => unknown,
  ): void {
    const before = read(this.entry(number));
    this.#db
      .prepare(`UPDATE entry SET ${column} = ?, updated_at = ? WHERE number = ?`)
      .run(value, stamp(this.#ctx), number);
    this.#audit(kind, `rider ${number}`, { from: before, to: read(this.entry(number)) });
  }

  #checkSetupChange(next: EventSetup): void {
    const classes = new Map(classesFromSetup(next).map((c) => [c.name, c]));
    const entries = this.entries();
    for (const e of entries) {
      for (const c of e.classes) {
        if (!classes.has(c)) {
          throw new StoreError(
            'STORE_CLASS_IN_USE',
            `Class "${c}" has riders (rider ${e.number}), so it can't be removed or renamed. Move its riders to another class first.`,
            { key: 'errors.STORE_CLASS_IN_USE', values: { name: c, number: e.number } },
          );
        }
      }
    }
    const byNumber = new Map(entries.map((e) => [e.number, e]));
    const ridden = this.#sectionsRidden();
    const cards = this.cards();
    // The same holes mean different scores in a gate trial (#502).
    const gates = (s: EventSetup) =>
      `${s.scoring?.direction ?? 'low_wins'} ${s.scoring?.section_rule ?? ''}`;
    if (cards.length > 0 && gates(next) !== gates(this.#setup)) {
      throw new StoreError(
        'STORE_TRIAL_TYPE_LOCKED',
        "Cards are already in, so the type of trial can't be changed.",
        { key: 'errors.STORE_TRIAL_TYPE_LOCKED' },
      );
    }
    for (const card of cards) {
      const cls = classes.get(byNumber.get(card.number)?.classes[0] ?? '');
      const d = cls?.days.find((x) => x.day === card.day);
      // A lap or day taken away: the card is kept, not counted (#164).
      if (!d || card.lap > d.laps) continue;
      // No fewer sections than now: scores past the last one were there already (#497).
      if (d.sections >= ridden(card.number, card.day)) continue;
      const scoredTo = card.scores.reduce<number>((n, s, i) => (s === null ? n : i + 1), 0);
      if (scoredTo > d.sections) {
        throw new StoreError(
          'STORE_CARD_IN_USE',
          `Rider ${card.number}'s card for day ${card.day} lap ${card.lap} has scores up to section ${scoredTo}, so this class needs at least ${scoredTo} sections.`,
          {
            key: 'errors.STORE_CARD_IN_USE_2',
            values: { number: card.number, day: card.day, lap: card.lap, scoredTo },
          },
        );
      }
    }
  }

  #classes(): Map<string, ClassInput> {
    return new Map(classesFromSetup(this.#setup).map((c) => [c.name, c]));
  }

  #checkClasses(number: number, classes: readonly string[]): void {
    if (classes.length < 1 || classes.length > 2) {
      throw new StoreError('STORE_CLASS_COUNT', `Rider ${number} must be in one or two classes.`, {
        key: 'errors.STORE_CLASS_COUNT',
        values: { number },
      });
    }
    const known = this.#classes();
    for (const c of classes) {
      if (!known.has(c))
        throw new StoreError('STORE_NO_CLASS', `There's no class called "${c}".`, {
          key: 'errors.STORE_NO_CLASS',
          values: { name: c },
        });
    }
  }

  /**
   * How many sections each rider's class rides on a day, as the event is set up now. A card that
   * came in before the number changed can hold more: those are kept, but not read (#497). No
   * limit when the class doesn't ride that day: there's nothing to compare the card with.
   */
  #sectionsRidden(): (number: number, day: number) => number {
    const rides = this.#rides();
    return (number, day) => rides(number, day)?.sections ?? Infinity;
  }

  /** Whether a rider's lap counts, as the event is set up now: their class rides it (#164). */
  #lapCounts(): (number: number, day: number, lap: number) => boolean {
    const rides = this.#rides();
    return (number, day, lap) => lap <= (rides(number, day)?.laps ?? 0);
  }

  /** The laps and sections each rider's class rides on a day, as the event is set up now. */
  #rides(): (
    number: number,
    day: number,
  ) => { readonly laps: number; readonly sections: number } | undefined {
    const classes = this.#classes();
    const firstClass = new Map(this.entries().map((e) => [e.number, e.classes[0] ?? '']));
    return (number, day) =>
      classes.get(firstClass.get(number) ?? '')?.days.find((d) => d.day === day);
  }

  /** Sections on the rider's card for that day and lap (their first class decides). */
  #sectionsFor(number: number, day: number, lap: number): number {
    const entry = this.entry(number);
    const cls = this.#classes().get(entry.classes[0] ?? '');
    const d = cls?.days.find((x) => x.day === day);
    if (!d) {
      throw new StoreError('STORE_NO_DAY', `Rider ${number}'s class doesn't ride on day ${day}.`, {
        key: 'errors.STORE_NO_DAY',
        values: { number, day },
      });
    }
    const cancelled = this.shortenings().find(
      (r) => r.className === cls?.name && r.day === day && lap > r.toLaps && lap <= r.fromLaps,
    );
    if (lap > d.laps && cancelled) {
      throw new StoreError(
        'STORE_LAP_CANCELLED',
        `Lap ${lap} was cancelled for ${cancelled.className} on day ${day}. This card won't count, so it wasn't saved.`,
        { key: 'errors.STORE_LAP_CANCELLED', values: { lap, name: cancelled.className, day } },
      );
    }
    if (lap < 1 || lap > d.laps) {
      throw new StoreError(
        'STORE_NO_LAP',
        `Rider ${number}'s class rides ${d.laps} laps on day ${day}; there's no lap ${lap}.`,
        { key: 'errors.STORE_NO_LAP', values: { number, laps: d.laps, day, lap } },
      );
    }
    return d.sections;
  }

  #checkScore(
    value: number | null,
    where: { number: number; day: number; lap: number },
    section: number,
  ): void {
    if (value === null) return;
    // A gate trial's section is any sum of its gates (ADR 0018).
    const scoring = scoringFromSetup(this.#setup);
    const allowed = sectionScores(scoring.scoreValues, scoring.sectionRule);
    if (!allowed.includes(value)) {
      throw new StoreError(
        'STORE_BAD_SCORE',
        `Rider ${where.number}, day ${where.day} lap ${where.lap} section ${section}: ${value} isn't a score (allowed: ${allowed.join(', ')}).`,
        {
          key: 'errors.STORE_BAD_SCORE',
          values: {
            number: where.number,
            day: where.day,
            lap: where.lap,
            section,
            value,
            allowed: allowed.join(', '),
          },
        },
      );
    }
  }

  /** A card that's in: not one discarded to be scanned again (#228). */
  #liveCardId(number: number, day: number, lap: number): string {
    const id = this.#cardId(number, day, lap);
    if (this.isDiscardedCard(number, day, lap)) {
      throw new StoreError(
        'STORE_NO_CARD',
        `There's no card yet for rider ${number}, day ${day} lap ${lap}.`,
        { key: 'errors.STORE_NO_CARD', values: { number, day, lap } },
      );
    }
    return id;
  }

  #cardId(number: number, day: number, lap: number): string {
    const row = this.#db
      .prepare('SELECT id FROM card WHERE number = ? AND day = ? AND lap = ?')
      .get(number, day, lap) as { id: string } | undefined;
    if (!row) {
      throw new StoreError(
        'STORE_NO_CARD',
        `There's no card yet for rider ${number}, day ${day} lap ${lap}.`,
        { key: 'errors.STORE_NO_CARD', values: { number, day, lap } },
      );
    }
    return row.id;
  }

  #penaltiesByNumber(): Map<number, PenaltyInput[]> {
    const rows = this.#db
      .prepare('SELECT * FROM penalty WHERE removed_at IS NULL ORDER BY created_at, rowid')
      .all() as {
      number: number;
      points: number;
      reason: string;
      note: string | null;
      day: number | null;
      lap: number | null;
      classes_json: string | null;
    }[];
    const out = new Map<number, PenaltyInput[]>();
    for (const r of rows) {
      const p = {
        points: r.points,
        reason: r.reason,
        ...(r.note !== null && { note: r.note }),
        ...(r.day !== null && { day: r.day }),
        ...(r.lap !== null && { lap: r.lap }),
        ...(r.classes_json !== null && { classes: JSON.parse(r.classes_json) as string[] }),
      } as PenaltyInput;
      out.set(r.number, [...(out.get(r.number) ?? []), p]);
    }
    return out;
  }
}

/** Typed text as stored: spaces trimmed and runs of spaces made one. */
function tidyText(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function toEntry(r: EntryRow, penalties: PenaltyInput[] | undefined): EntryInput {
  return {
    number: r.number,
    riders: JSON.parse(r.riders_json) as EntryInput['riders'],
    ...(r.club !== null && { club: r.club }),
    ...(r.machine !== null && { machine: r.machine }),
    competitionStatus: r.competition_status,
    status: r.status,
    ...(r.status === 'dnf' &&
      r.dnf_days_json !== null && { dnfDays: JSON.parse(r.dnf_days_json) as number[] }),
    classes: JSON.parse(r.classes_json) as string[],
    ...(penalties && { penalties }),
    ...(r.ride_off_json !== null && {
      rideOff: JSON.parse(r.ride_off_json) as Record<string, number>,
    }),
  };
}

function checkSetup(setup: unknown): EventSetup {
  // An event may accept card types taught or imported on another laptop (#150): the event file
  // stays valid wherever it's opened, and the desk is told when one isn't on this laptop.
  const r = validateEventSetup(setup, CARD_PROFILES);
  if (!r.ok) throw new SetupError(r.issues);
  return r.value;
}

/** A valid ISO 8601 time, normalised to UTC. */
function checkTime(value: string): string {
  const t = Date.parse(value);
  if (typeof value !== 'string' || Number.isNaN(t)) {
    throw new StoreError('STORE_BAD_TIME', `"${String(value)}" isn't a time.`, {
      key: 'errors.STORE_BAD_TIME',
      values: { value: String(value) },
    });
  }
  return new Date(t).toISOString();
}

function makeFolders(folder: string): void {
  mkdirSync(folder, { recursive: true });
  for (const d of EVENT_DIRS) mkdirSync(join(folder, d), { recursive: true });
}

function setMeta(db: DatabaseSync, key: string, value: string): void {
  db.prepare(
    'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

function audit(
  db: DatabaseSync,
  ctx: StoreContext,
  kind: string,
  subject: string | null,
  detail: unknown,
): void {
  db.prepare(
    'INSERT INTO audit_event (id, at, station_id, operator, kind, subject, detail_json) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(
    newId(ctx),
    stamp(ctx),
    ctx.stationId,
    ctx.operator ?? null,
    kind,
    subject,
    JSON.stringify(detail),
  );
}

function newId(ctx: StoreContext): string {
  return ctx.newId?.() ?? randomUUID();
}

function stamp(ctx: StoreContext): string {
  return (ctx.now?.() ?? new Date()).toISOString();
}

/** A timestamp safe in file names, sorting in time order: 20261123T104512123Z. */
function fileStamp(ctx: StoreContext): string {
  return stamp(ctx).replace(/[-:.]/g, '');
}
