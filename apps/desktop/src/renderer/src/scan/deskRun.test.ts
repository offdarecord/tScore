import { cardProfile, qrMatrix, qrPayload, type CardProfile } from '@tscore/core';
import {
  checkFrame,
  cornersFromPose,
  REGIONAL_16,
  syntheticCard,
  type RgbaImage,
  type SyntheticCard,
} from '@tscore/vision';
import { describe, expect, it } from 'vitest';
import type { CardRow, DeskRider } from '../../../shared/ipc';
import { DESK_READ_SIDE } from '../camera/cameraLogic';
import { deskReader, readAsAccepted, type DeskReader } from './deskCardTypes';
import { LiftWatch } from './liftWatch';
import {
  frameThumb,
  FrameWatch,
  fromLabel,
  LIFT_FRAMES,
  SteadyGate,
  STEADY_FRAMES,
  verdict,
} from './scanLogic';

// The simulated desk run (#289): a fake camera plays 100 drawn cards back to back through the
// scan desk's decisions, frame by frame, as its reading loop makes them (ScanDesk.tsx: read the
// frame, wait for lift-off, combine steady frames, check the frame, find the rider from the
// label, then save, refuse or ask a person). The run has quick swaps, a rider's card for each of
// two laps, the same card put down again, cards pulled away half-read, and empty frames between
// cards. Every card must be saved exactly once, with its scores, and only the cards with a missed
// section go to a person. Invented riders and drawn cards only.
//
// In CI each distinct picture is read once and its reading reused for the frames that repeat it
// (a card lying still), which keeps the run to about 300 reads; DESK_RUN_EVERY_FRAME=1 reads
// every frame, each with its own camera noise. With DESK_RUN_OUT set, the report is written
// there as desk-run.md and desk-run.json.

/** The test's environment (the renderer's types have no Node, so it's named here). */
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } })
  .process.env;
const OUT = env['DESK_RUN_OUT'];
const EVERY_FRAME = env['DESK_RUN_EVERY_FRAME'] === '1';

/** Write the report's files to `dir`, with Node's file system loaded only then. */
async function writeReport(dir: string, files: Record<string, string>): Promise<void> {
  const fs = (await import(/* @vite-ignore */ `node:${'fs'}`)) as {
    mkdirSync: (path: string, options: { recursive: true }) => void;
    writeFileSync: (path: string, text: string) => void;
  };
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(`${dir}/${name}`, text);
}
/** How often the desk reads a frame (ScanDesk's EVERY_MS). */
const EVERY_MS = 250;
const EVENT = 'DESKRUN';
const DAY = 1;
const LAPS = 2;
const PROFILE = cardProfile('regional-16') as CardProfile;
const ROWS = REGIONAL_16.rows;
/** The desk's reading frame: DESK_READ_SIDE wide, 4 : 3. */
const FRAME = { width: DESK_READ_SIDE, height: (DESK_READ_SIDE * 3) / 4 } as const;
/** Column width at the desk's frame size: the bench's 32 px at 1024 wide. */
const COLUMN = Math.round((32 * DESK_READ_SIDE) / 1024);
const MAT = 4;
/** Frames the scorer waits on a card the desk does nothing with before lifting it (3 s). */
const PATIENCE = 12;
/** Frames a person takes to look at a reading sent to them and press Enter (2 s). */
const LOOK = 8;
/**
 * The slowest median read time per frame allowed in CI, in milliseconds, at the desk's frame
 * size. Generous for slow runners: a median past it is a real slowdown.
 */
const MEDIAN_READ_MS = 200;

const VALUES = [0, 1, 2, 3, 5] as const;

/** One card the run puts down: whose, which lap, its true scores (null: section missed). */
interface RunCard {
  readonly number: number;
  readonly lap: number;
  readonly truth: readonly (number | null)[];
  /** The card drawn on a strip, and where the strip lies when the card is still. */
  readonly strip: RgbaImage;
  readonly x: number;
}

/** A small repeatable random number generator. */
function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

/** The empty mat. */
function emptyMat(): RgbaImage {
  const data = new Uint8ClampedArray(FRAME.width * FRAME.height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = data[i + 2] = MAT;
    data[i + 3] = 255;
  }
  return { ...FRAME, data };
}

/** A strip of the frame a card is drawn on (drawing the whole frame each time is slow). */
const STRIP = 440;

/** The strip put on the empty mat with its left edge at `x`, `y` down, cut off at the frame. */
function placed(strip: RgbaImage, x: number, y: number): RgbaImage {
  const frame = emptyMat();
  for (let sy = 0; sy < strip.height; sy++) {
    const fy = sy + y;
    if (fy < 0 || fy >= FRAME.height) continue;
    for (let sx = 0; sx < strip.width; sx++) {
      const fx = sx + x;
      if (fx < 0 || fx >= FRAME.width) continue;
      const i = (sy * strip.width + sx) * 4;
      const o = (fy * FRAME.width + fx) * 4;
      frame.data[o] = strip.data[i] ?? 0;
      frame.data[o + 1] = strip.data[i + 1] ?? 0;
      frame.data[o + 2] = strip.data[i + 2] ?? 0;
    }
  }
  return frame;
}

/** A card for a rider and lap, drawn with its printed label (#299): still, sliding in and off. */
function drawCard(number: number, lap: number, seed: number, missed: boolean): RunCard {
  const next = random(seed * 7919 + number);
  const truth: (number | null)[] = Array.from(
    { length: ROWS },
    () => VALUES[Math.floor(next() * VALUES.length)] ?? 0,
  );
  if (missed) truth[(seed * 5) % ROWS] = null;
  const drawn: SyntheticCard = {
    punches: truth.map((t) => (t === null ? [] : [t])),
    width: STRIP,
    height: FRAME.height,
    columnWidth: COLUMN,
    angle: (next() - 0.5) * 10,
    at: { x: 0.5, y: 0.5 },
    mat: MAT,
    columnInk: 30,
    paper: 232,
    noise: 2,
    seed,
    label: qrMatrix(qrPayload(EVENT, number, DAY, lap)),
    // A little further in than the label bench's -1.85: there, the QR's edge on the card's edge,
    // some poses read about a degree off refuse the card as LABEL_OFF_CARD (#289's follow-up).
    labelPlace: { v: -1.75, top: 2.1, size: 1.33 },
    printed: { number, u: 1.62, v: -0.35, height: 0.44 },
  };
  const strip = syntheticCard(drawn, REGIONAL_16);
  const x = Math.round((FRAME.width - STRIP) / 2 + (next() - 0.5) * 3 * COLUMN);
  return { number, lap, truth, strip, x };
}

/** A card's frames: still, sliding in, and lifted half out of the picture. */
interface Scenes {
  readonly still: RgbaImage;
  readonly moving: RgbaImage;
  readonly leaving: RgbaImage;
}

/** The last few cards' frames (each frame is 5 MB: not kept for every card). */
const scenesKept = new Map<RunCard, Scenes>();
function scenes(card: RunCard): Scenes {
  const kept = scenesKept.get(card);
  if (kept) return kept;
  const made: Scenes = {
    still: placed(card.strip, card.x, 0),
    // Sliding in: a hand's width off where it comes to rest.
    moving: placed(card.strip, card.x - 4 * COLUMN, COLUMN),
    // Lifted off: its black column out of the picture, some of its paper still in.
    leaving: placed(card.strip, card.x + FRAME.width / 2 + 3 * COLUMN, 0),
  };
  scenesKept.set(card, made);
  for (const old of scenesKept.keys()) {
    if (scenesKept.size <= 3) break;
    scenesKept.delete(old);
  }
  return made;
}

/** What the camera sends: the scene with its own noise each frame (a few grey levels). */
function seen(scene: RgbaImage, frame: number): RgbaImage {
  if (!EVERY_FRAME) return scene;
  const data = new Uint8ClampedArray(scene.data.length);
  const next = random(frame + 1);
  for (let i = 0; i < data.length; i += 4) {
    const n = (i & 63) === 0 ? Math.round((next() - 0.5) * 6) : 0;
    data[i] = (scene.data[i] ?? 0) + n;
    data[i + 1] = (scene.data[i + 1] ?? 0) + n;
    data[i + 2] = (scene.data[i + 2] ?? 0) + n;
    data[i + 3] = 255;
  }
  return { width: scene.width, height: scene.height, data };
}

/** What one card put down came to. */
type Outcome = 'saved' | 'review' | 'refused' | 'nothing';

/**
 * The scan desk's reading loop, without the screen: the same decisions in the same order, with
 * automatic saving on and no delay, every card found by its black column and its label read.
 */
class Desk {
  readonly cards: CardRow[] = [];
  /** Each read's time, in milliseconds. */
  readonly readMs: number[] = [];
  /** Each frame's read time (a picture read once counts its time for every frame of it). */
  readonly frameMs: number[] = [];
  frames = 0;
  #read = new WeakMap<RgbaImage, { r: ReturnType<typeof readAsAccepted>; ms: number }>();
  #gate = new SteadyGate();
  #waitingForLift = false;
  #liftRun = 0;
  #lift = new LiftWatch();
  #watch = new FrameWatch();
  /** Cards that took the last one's place before the desk saw it go. */
  swaps = 0;
  /** A reading waiting for a person, and frames since it was shown. */
  #review: { row: CardRow; frames: number } | null = null;
  /** What the card on the mat has come to, so far. */
  outcome: Outcome = 'nothing';

  constructor(
    readonly riders: readonly DeskRider[],
    readonly types: readonly DeskReader[],
  ) {}

  /** The desk is waiting for the card to be lifted off. */
  get waiting(): boolean {
    return this.#waitingForLift;
  }

  /** The card has gone: ready for the next. */
  #next(): void {
    this.#waitingForLift = false;
    this.#liftRun = 0;
    this.#gate.reset();
  }

  frame(frame: RgbaImage): void {
    this.frames++;
    // Waiting for the card to go: whether its paper still lies there, not a reading.
    const moving = this.#watch.push(frameThumb(frame)).moving;
    if (this.#review && moving) this.#lift.stir();
    const lying = this.#waitingForLift && !this.#review ? this.#lift.see(frame, moving) : 'unknown';
    if (lying === 'there' || lying === 'gone') {
      this.#liftRun = lying === 'gone' ? this.#liftRun + 1 : 0;
      if (this.#liftRun >= LIFT_FRAMES) this.#next();
      return;
    }
    let read = this.#read.get(frame);
    if (!read) {
      const started = performance.now();
      const r = readAsAccepted(frame, this.types);
      read = { r, ms: performance.now() - started };
      this.readMs.push(read.ms);
      if (!EVERY_FRAME) this.#read.set(frame, read);
    }
    this.frameMs.push(read.ms);
    const r = read.r;
    // A reading waits for a person: Enter after a look sends it to review.
    if (this.#review) {
      if (++this.#review.frames >= LOOK) {
        this.cards.push(this.#review.row);
        this.#review = null;
      }
      return;
    }
    if (this.#waitingForLift) {
      const seen = r.ok && checkFrame(frame, r.reading.card, r.reading.type.profile);
      if (this.#lift.swapped(seen && seen.ok ? fromLabel(seen.label, EVENT) : null)) {
        this.swaps++;
        this.#next();
      }
      return;
    }
    if (!r.ok) {
      this.#gate.push(null);
      return;
    }
    const steady = this.#gate.push(r.reading.card);
    if (!steady) return;
    const type = r.reading.type;
    const framed = checkFrame(frame, steady, type.profile);
    if (!framed.ok) {
      this.#gate.reset();
      return;
    }
    const id = fromLabel(framed.label, EVENT);
    if (!id) return;
    const c = cornersFromPose(steady.pose, type.profile);
    if (!c) throw new Error('no outline');
    this.#lift.taken(frame, [c.topLeft, c.topRight, c.bottomRight, c.bottomLeft], id);
    const v = verdict(steady, id, this.riders, this.cards, type.profile, true);
    this.#waitingForLift = true;
    this.#liftRun = 0;
    if (v.kind === 'problem') {
      this.outcome = 'refused';
      return;
    }
    const row: CardRow = {
      number: id.number,
      day: id.day,
      lap: id.lap,
      scores: v.scores,
      receivedAt: new Date(0).toISOString(),
      source: v.kind === 'save' ? 'scan' : 'review',
      edited: false,
    };
    if (v.kind === 'save') {
      this.cards.push(row);
      this.outcome = 'saved';
    } else {
      this.#review = { row, frames: 0 };
      this.outcome = 'review';
    }
  }
}

/** How a card is put down and taken away. */
interface Put {
  readonly card: RunCard;
  /** Empty frames after it is lifted, before the next card comes (0: a swap too quick). */
  readonly gap: number;
  /** Pulled away after this many still frames, read or not (a card pulled half-read). */
  readonly pullAfter?: number;
  /** Why it's in the run, for the report. */
  readonly kind: 'card' | 'quick swap' | 'again' | 'half-read' | 'too-quick swap';
}

/** The run: what is put down, in order, and what each card should come to. */
function plan(): { puts: Put[]; cards: RunCard[]; missed: Set<RunCard> } {
  const cards: RunCard[] = [];
  const missed = new Set<RunCard>();
  // 60 riders' first laps, then 40 of them again for their second: 100 cards.
  for (let k = 0; k < 100; k++) {
    const number = (k % 60) + 1;
    const lap = k < 60 ? 1 : 2;
    const card = drawCard(number, lap, k + 1, k === 23 || k === 77);
    if (k === 23 || k === 77) missed.add(card);
    cards.push(card);
  }
  const puts: Put[] = [];
  cards.forEach((card, k) => {
    // Four cards pulled away after one or two still frames, before they settle; put back next.
    if (k % 25 === 10) puts.push({ card, gap: 2, pullAfter: 1 + (k % 2), kind: 'half-read' });
    // A card already saved put down again: refused, never saved twice.
    if (k % 30 === 15) {
      const again = cards[k - 10] as RunCard;
      puts.push({ card: again, gap: 2, kind: 'again' });
    }
    // Most swaps are quick (lift-off is seen as soon as it can be); some leave the mat empty a
    // while; three are too quick for the desk to see lift-off.
    const gap = k % 33 === 32 ? 0 : k % 7 === 0 ? 8 : k % 3 === 0 ? 4 : 2;
    puts.push({
      card,
      gap,
      kind: gap === 0 ? 'too-quick swap' : gap === 2 ? 'quick swap' : 'card',
    });
  });
  return { puts, cards, missed };
}

describe('the simulated desk run (#289)', () => {
  it('saves each of 100 cards exactly once, sends only the doubtful ones to a person', async () => {
    const riders: DeskRider[] = Array.from({ length: 60 }, (_, i) => ({
      number: i + 1,
      riders: [{ givenName: 'Test', familyName: `Rider ${i + 1}` }],
      competitionStatus: 'competitive',
      status: 'riding',
      classes: ['Trial 3'],
      rides: { [DAY]: { sections: ROWS, laps: LAPS } },
    }));
    const type = deskReader(PROFILE, true, null);
    if (!type) throw new Error('no desk reader for the regional card');
    const desk = new Desk(riders, [type]);
    const { puts, cards, missed } = plan();
    const empty = emptyMat();
    let frame = 0;
    const show = (scene: RgbaImage) => desk.frame(seen(scene, frame++));
    const refused: number[] = [];
    /** Cards put back: the empty frames the card before left the mat for. */
    const stalls: number[] = [];
    let lastGap = LIFT_FRAMES;
    const why: string[] = [];
    let lastKind = '';
    const startedAt = performance.now();
    /** The card lies still until the desk has dealt with it (a person too), or `limit` frames. */
    const lieStill = (card: RunCard, limit: number) => {
      for (let i = 0; i < limit && desk.outcome === 'nothing'; i++) show(scenes(card).still);
      while (desk.outcome === 'review' && !desk.cards.some((c) => isFor(c, card))) {
        show(scenes(card).still);
      }
      // The scorer sees it taken and reaches for it: one more frame.
      if (desk.outcome !== 'nothing') show(scenes(card).still);
    };
    /** Lifted off: one frame sliding away, then the mat for `gap` frames. */
    const liftOff = (card: RunCard, gap: number) => {
      show(scenes(card).leaving);
      for (let i = 0; i < gap; i++) show(empty);
    };
    for (const put of puts) {
      desk.outcome = 'nothing';
      /** What the card came to (read afresh: the desk changes it as frames go by). */
      const outcome = (): Outcome => desk.outcome;
      show(scenes(put.card).moving);
      if (put.pullAfter !== undefined) {
        for (let i = 0; i < put.pullAfter; i++) show(scenes(put.card).still);
      } else {
        lieStill(put.card, PATIENCE);
      }
      // Not taken, and not a pull: put down before lift-off was seen. Lifted and put back.
      if (outcome() === 'nothing' && put.pullAfter === undefined) {
        stalls.push(lastGap);
        why.push(
          `${lastKind}→${put.kind} waiting=${desk.waiting} rider ${put.card.number}/${put.card.lap}`,
        );
        liftOff(put.card, LIFT_FRAMES);
        show(scenes(put.card).moving);
        lieStill(put.card, PATIENCE);
      }
      if (outcome() === 'refused') refused.push(put.card.number);
      liftOff(put.card, put.gap);
      lastGap = put.gap;
      lastKind = `${put.kind}:${outcome()}`;
    }
    const wallMs = performance.now() - startedAt;

    // Every card saved exactly once, with its true scores; the doubtful ones by a person.
    for (const card of cards) {
      const saved = desk.cards.filter((c) => isFor(c, card));
      expect(saved, `rider ${card.number} lap ${card.lap}`).toHaveLength(1);
      const row = saved[0] as CardRow;
      expect(row.source, `rider ${card.number} lap ${card.lap}`).toBe(
        missed.has(card) ? 'review' : 'scan',
      );
      if (!missed.has(card)) expect(row.scores).toEqual(card.truth);
    }
    expect(desk.cards).toHaveLength(cards.length);
    // A card already in, put down again, is refused.
    expect(refused).toHaveLength(puts.filter((p) => p.kind === 'again').length);
    // No card has to be put back: one put down before the desk saw the last one lifted off is
    // known by its own QR code.
    expect(stalls, why.join('; ')).toEqual([]);
    expect(desk.swaps).toBeGreaterThanOrEqual(
      puts.filter((p) => p.kind === 'too-quick swap').length,
    );

    const sorted = [...desk.readMs].sort((a, b) => a - b);
    const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
    const median = at(0.5) ?? 0;
    // The desk's time: a frame every 250 ms, or every read's own time rounded up to the next
    // tick when a read takes longer (the desk skips a tick while it's busy).
    const deskMs = desk.frames * EVERY_MS;
    const busyMs = desk.frameMs.reduce((t, ms) => t + Math.ceil(ms / EVERY_MS) * EVERY_MS, 0);
    const perMinute = (ms: number) => Math.round((cards.length / (ms / 60_000)) * 10) / 10;
    const report = {
      cards: cards.length,
      putDown: puts.length,
      frames: desk.frames,
      reads: desk.readMs.length,
      steadyFrames: STEADY_FRAMES,
      liftFrames: LIFT_FRAMES,
      frameSize: `${FRAME.width} × ${FRAME.height}`,
      sentToReview: desk.cards.filter((c) => c.source === 'review').length,
      refusedAlreadyIn: refused.length,
      putBack: stalls.length,
      readMs: {
        median: Math.round(median * 10) / 10,
        p95: Math.round((at(0.95) ?? 0) * 10) / 10,
        slowest: Math.round((sorted[sorted.length - 1] ?? 0) * 10) / 10,
      },
      cardsPerMinute: perMinute(deskMs),
      cardsPerMinuteAtTheseReadTimes: perMinute(busyMs),
      wallSeconds: Math.round(wallMs / 100) / 10,
    };
    const words = [
      '## Simulated desk run (#289)',
      '',
      `${report.cards} drawn VIC 16 cards (${report.putDown} put down, with quick swaps, a card already in ` +
        `put down again, cards pulled half-read and empty frames between), ${report.frames} frames ` +
        `of ${report.frameSize}.`,
      '',
      `- Cards per minute, a frame every ${EVERY_MS} ms: **${report.cardsPerMinute}**`,
      `- Cards per minute at this machine's read times: **${report.cardsPerMinuteAtTheseReadTimes}**`,
      `- Read time per frame: median ${report.readMs.median} ms, 95th percentile ${report.readMs.p95} ms, slowest ${report.readMs.slowest} ms`,
      `- Sent to a person: ${report.sentToReview} (the cards with a missed section); refused as already in: ${report.refusedAlreadyIn}`,
      `- Cards swapped before the desk saw the last one go, and read all the same: ${desk.swaps}`,
      `- Cards put back (put down before the desk saw the last one lifted off): ${report.putBack}`,
    ].join('\n');
    console.log(words);
    if (OUT) {
      await writeReport(OUT, {
        'desk-run.md': words + '\n',
        'desk-run.json': JSON.stringify(report, null, 2) + '\n',
      });
    }
    expect(median, 'median read time per frame').toBeLessThanOrEqual(MEDIAN_READ_MS);
  }, 600_000);
});

/** Whether a saved card is this run card's. */
function isFor(row: CardRow, card: RunCard): boolean {
  return row.number === card.number && row.day === DAY && row.lap === card.lap;
}
