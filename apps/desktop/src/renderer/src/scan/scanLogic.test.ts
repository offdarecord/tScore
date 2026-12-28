import { cardProfile, checkCardProfile, type CardProfile } from '@tscore/core';
import {
  decideRow,
  lookOnMat,
  readCard,
  REGIONAL_16,
  syntheticCard,
  syntheticMat,
  withHand,
  type CardReading,
  type RgbaImage,
} from '@tscore/vision';
import { describe, expect, it } from 'vitest';
import type { CardRow, DeskRider } from '../../../shared/ipc';
import {
  DamagedFrames,
  DAMAGED_FRAMES,
  DAMAGED_WINDOW,
  FrameWatch,
  frameChange,
  frameMoved,
  JUMP,
  frameThumb,
  confirmed,
  fromLabel,
  riderFound,
  HOLD_FRAMES,
  identityProblem,
  matState,
  missedSections,
  canSendProbable,
  probableToReview,
  nextLap,
  lapFor,
  printAgreed,
  lapForKey,
  lapIsGuess,
  typedNumber,
  lapChoices,
  stepLap,
  stepLapBack,
  NO_ROW,
  notReadSays,
  readingKey,
  sameShape,
  scoredMissed,
  sectionList,
  SettleWatch,
  StatusHold,
  said,
  sayWords,
  SAY_NOTHING,
  type Said,
  CutOffRun,
  CUT_OFF_LOG_FRAMES,
  saysNotFound,
  STEADY_FRAMES,
  SteadyGate,
  SwayLog,
  SWAY_FRAMES,
  SWAY_WINDOW,
  MOST_FRAMES,
  UNREAD_FRAMES,
  UnreadWatch,
  verdict,
  lapsOnThisCard,
  lapChoiceText,
  LAP2_ON_LAP1,
  rowsInLapOrder,
  type Unread,
} from './scanLogic';

// Invented riders only.

const REGIONAL = cardProfile('regional-16') as CardProfile;
/** The same card, described as an assisted profile (an invented one, as a new state's would be). */
const ASSISTED = checkCardProfile({ ...REGIONAL, id: 'assisted-16', trust: 'assisted' });

const rider: DeskRider = {
  number: 12,
  riders: [{ givenName: 'Avery', familyName: 'Stone' }],
  competitionStatus: 'competitive',
  status: 'riding',
  classes: ['Trial 3'],
  rides: { 1: { sections: 10, laps: 3 } },
};

function reading(punches: number[][]): CardReading {
  const r = readCard(syntheticCard({ punches, width: 600, height: 860, columnWidth: 34 }));
  if (!r.ok) throw new Error(r.reason);
  return r.card;
}

const ten = (v: number) => Array.from({ length: 10 }, () => [v]);
const card = (lap: number): CardRow => ({
  number: 12,
  day: 1,
  lap,
  scores: [],
  receivedAt: '2027-02-06T10:00:00+11:00',
  source: 'scan',
  edited: false,
});

describe('the scan desk', () => {
  it('waits for the card to lie still three frames running', () => {
    const gate = new SteadyGate();
    const a = reading(ten(0));
    expect(gate.push(a)).toBeNull();
    expect(gate.push(a)).toBeNull();
    expect(readingKey(gate.push(a) as CardReading)).toBe(readingKey(a));
    expect(gate.push(null)).toBeNull();
  });

  it('waits for a person to confirm a clear card by default (#314)', () => {
    const v = verdict(
      reading(ten(1)),
      { number: 12, day: 1, lap: 1, from: 'label' },
      [rider],
      [],
      REGIONAL,
    );
    expect(v).toMatchObject({
      kind: 'review',
      confirm: true,
      scores: Array(10).fill(1),
      reasons: Array(10).fill(null),
    });
  });

  it('with automatic saving on, saves a clear card by itself, scores for the class’s sections only', () => {
    const v = verdict(
      reading(ten(1)),
      { number: 12, day: 1, lap: 1, from: 'label' },
      [rider],
      [],
      REGIONAL,
      true,
    );
    expect(v).toMatchObject({ kind: 'save', scores: Array(10).fill(1) });
  });

  it('with automatic saving on, still sends an unclear card to review (#314)', () => {
    const punches = ten(0);
    punches[3] = [1, 2];
    const v = verdict(
      reading(punches),
      { number: 12, day: 1, lap: 1, from: 'label' },
      [rider],
      [],
      REGIONAL,
      true,
    );
    expect(v).toMatchObject({ kind: 'review', confirm: false });
  });

  it('sends a card with an unclear row to review, with the reason', () => {
    const punches = ten(0);
    punches[3] = [1, 2];
    const v = verdict(
      reading(punches),
      { number: 12, day: 1, lap: 2, from: 'typed' },
      [rider],
      [],
      REGIONAL,
    );
    expect(v.kind).toBe('review');
    if (v.kind === 'review') {
      expect(v.scores[3]).toBeNull();
      expect(v.reasons[3]).toBe('MULTI_PUNCH');
    }
  });

  it('notices a punch past the class’s sections', () => {
    const punches = ten(0);
    punches[12] = [3];
    const v = verdict(
      reading(punches),
      { number: 12, day: 1, lap: 1, from: 'label' },
      [rider],
      [],
      REGIONAL,
    );
    expect(v).toMatchObject({ kind: 'review', extraRows: [13] });
  });

  it('refuses a card already in, an unknown rider, or a lap the class does not ride', () => {
    const r = reading(ten(0));
    expect(
      verdict(r, { number: 12, day: 1, lap: 1, from: 'label' }, [rider], [card(1)], REGIONAL),
    ).toMatchObject({
      kind: 'problem',
      said: { key: 'scan.alreadyIn', values: { number: 12, lap: 1 } },
    });
    expect(
      verdict(r, { number: 99, day: 1, lap: 1, from: 'typed' }, [rider], [], REGIONAL).kind,
    ).toBe('problem');
    expect(
      verdict(r, { number: 12, day: 1, lap: 4, from: 'typed' }, [rider], [], REGIONAL).kind,
    ).toBe('problem');
  });

  it('saves a clear card by itself only with automatic saving on, whatever its card type', () => {
    const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;
    const v = verdict(reading(ten(2)), id, [rider], [], ASSISTED);
    expect(v).toMatchObject({
      kind: 'review',
      confirm: true,
      scores: Array(10).fill(2),
      reasons: Array(10).fill(null),
      extraRows: [],
    });
    // With automatic saving on (#314), the desk decides, not the card type: both save by themselves.
    expect(verdict(reading(ten(2)), id, [rider], [], ASSISTED, true).kind).toBe('save');
    expect(verdict(reading(ten(2)), id, [rider], [], REGIONAL, true).kind).toBe('save');
  });

  it('keeps an assisted card’s unclear rows for the review queue, not for confirming', () => {
    const punches = ten(0);
    punches[3] = [1, 2];
    const v = verdict(
      reading(punches),
      { number: 12, day: 1, lap: 1, from: 'label' },
      [rider],
      [],
      ASSISTED,
    );
    expect(v).toMatchObject({ kind: 'review', confirm: false });
    if (v.kind === 'review') expect(v.reasons[3]).toBe('MULTI_PUNCH');
  });

  it('never auto-accepts any reading of any card type with automatic saving off', () => {
    const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;
    // Each card is drawn and read once (the slow part), then judged by every card type.
    for (const value of [0, 1, 2, 3, 5]) {
      const r = reading(ten(value));
      for (const profile of [ASSISTED, REGIONAL])
        expect(verdict(r, id, [rider], [], profile).kind).toBe('review');
    }
  }, 30_000);

  it('expects the next lap not in yet, and trusts only this event’s labels', () => {
    expect(nextLap(rider, 1, [card(1)])).toBe(2);
    expect(fromLabel({ event: 'WR1', number: 12, day: 1, lap: 2 }, 'WR1')).toMatchObject({
      lap: 2,
    });
    expect(fromLabel({ event: 'OTHER', number: 12, day: 1, lap: 2 }, 'WR1')).toBeNull();
  });
});

describe('a card read with another number of rows than its type (#186)', () => {
  // The reader reads a card only with its type's own row count (#210); a reading of another
  // count is made here by reading the 15-row card as a 15-row type.
  const fifteenRows = (sections: number) => {
    const r = readCard(
      syntheticCard(
        {
          punches: Array.from({ length: 15 }, (_, i) => (i < 10 ? [1] : [])),
          width: 600,
          height: 860,
          columnWidth: 34,
        },
        { ...REGIONAL_16, rows: 15 },
      ),
      { ...REGIONAL_16, rows: 15 },
    );
    if (!r.ok) throw new Error(r.reason);
    expect(r.card.rows).toHaveLength(15);
    const ride: DeskRider = { ...rider, rides: { 1: { sections, laps: 3 } } };
    return verdict(r.card, { number: 12, day: 1, lap: 1, from: 'label' }, [ride], [], REGIONAL);
  };

  it('is confirmed by a person, never saved by itself, even with a trusted profile', () => {
    const v = fifteenRows(10);
    expect(v).toMatchObject({ kind: 'review', confirm: true });
  });

  it('leaves the sections it has no row for to a person', () => {
    const v = fifteenRows(16);
    expect(v).toMatchObject({ kind: 'review', confirm: false });
    if (v.kind === 'review') {
      expect(v.scores).toHaveLength(16);
      expect(v.scores[15]).toBeNull();
      expect(v.reasons[15]).toBe(NO_ROW);
    }
  });
});

describe('a card there but not read (#203, #272)', () => {
  const SIZE = { width: 480, height: 640 } as const;
  /** The dark mat, with a plain white card on it (the reader can't place it) at `left`, `top`. */
  const plain = (left: number, top = 120, w = 90, h = 330): RgbaImage => {
    const frame = syntheticMat({ ...SIZE });
    const data = new Uint8ClampedArray(frame.data);
    for (let y = Math.max(0, top); y < Math.min(SIZE.height, top + h); y++) {
      for (let x = Math.max(0, left); x < Math.min(SIZE.width, left + w); x++) {
        data.set([238, 238, 238, 255], (y * SIZE.width + x) * 4);
      }
    }
    return { ...SIZE, data };
  };

  /**
   * The desk's frame loop for cards not read, over these frames: how many frames it keeps, and
   * what it says (the message keys, null to go on saying what it says).
   */
  const read = new WeakMap<RgbaImage, ReturnType<typeof readCard>>();
  function desk(frames: readonly RgbaImage[]) {
    const settle = new SettleWatch();
    const watch = new UnreadWatch();
    // As the desk does (#393, #397): a frame held back is left be.
    const frameWatch = new FrameWatch();
    let kept = 0;
    const said: (string | null)[] = [];
    for (const f of frames) {
      const step = frameWatch.push(frameThumb(f));
      if (step.skip) continue;
      const moving = step.moving;
      // The reader is slow: once for each picture.
      const r = read.get(f) ?? readCard(f);
      read.set(f, r);
      const view = r.ok ? null : lookOnMat(f);
      const state = matState(r.ok, view, settle.push(view?.card ?? null, moving));
      if (watch.push(state)) kept++;
      if (!r.ok) said.push(notReadSays(r.reason, { moving, view, there: state === 'there' }));
    }
    return { kept, said };
  }
  const still = (f: RgbaImage, n = 20) => Array.from({ length: n }, () => f);

  it('keeps a still card the reader can’t place, once, and says a card is there', () => {
    const { kept, said } = desk(still(plain(190)));
    expect(kept).toBe(1);
    expect(said[said.length - 1]).toBe('scan.cardThere');
    // A drawn card turned too far to read (TILTED).
    const drawn = syntheticCard({
      punches: ten(0),
      ...SIZE,
      columnWidth: 16,
      angle: 60,
      at: { x: 0.5, y: 0.5 },
    });
    expect(desk(still(drawn)).kept).toBe(1);
  }, 30_000);

  it('keeps nothing for an empty mat with the camera’s shadow or a mesh, and says to place a card', () => {
    for (const mat of [
      syntheticMat({ ...SIZE }),
      syntheticMat({ ...SIZE, mat: 140, shadow: { x: 0.5, y: 0.5, radius: 0.45, grey: 30 } }),
      syntheticMat({ ...SIZE, mat: 120, shadow: { x: 0.4, y: 0.6, radius: 0.7, grey: 20 } }),
      syntheticMat({ ...SIZE, mesh: { cell: 12, grey: 200, thread: 2 }, noise: 4 }),
      syntheticMat({ ...SIZE, mesh: { cell: 8, grey: 255, thread: 2 } }),
    ]) {
      const { kept, said } = desk(still(mat));
      expect(kept).toBe(0);
      expect(said).not.toContain('scan.cardThere');
    }
  }, 30_000);

  it('keeps nothing for a card moving on its way in or out of view', () => {
    // Slid in from the left a little each frame, then out to the right.
    const path = Array.from({ length: 16 }, (_, i) => plain(-90 + i * 36, 120 + (i % 3) * 4));
    const { kept, said } = desk(path);
    expect(kept).toBe(0);
    expect(said).not.toContain('scan.cardThere');
    expect(said).toContain('scan.settling');
  }, 30_000);

  it('keeps nothing while a hand is over a card, and asks for it to be taken away', () => {
    const card = plain(190);
    const hand = withHand(card, { from: 'right', at: 0.5, reach: 0.45 });
    const { kept, said } = desk(still(hand));
    expect(kept).toBe(0);
    expect(said[said.length - 1]).toBe('scan.handAway');
    // The hand taken away: the card lying there is kept, once; a hand back over it doesn't
    // keep it again.
    const after = desk([...still(hand, 5), ...still(card), ...still(hand, 5), ...still(card)]);
    expect(after.kept).toBe(1);
  }, 30_000);

  it('keeps one frame once a card has lain there unread for a while, until the mat is empty', () => {
    const watch = new UnreadWatch();
    const kept = () => Array.from({ length: 20 }, () => watch.push('there')).filter(Boolean);
    expect(kept()).toHaveLength(1);
    expect(watch.run).toBe(20);
    expect(watch.push('read')).toBe(false);
    expect(kept()).toHaveLength(0);
    watch.push('unsettled');
    expect(kept()).toHaveLength(0);
    watch.push('empty');
    expect(kept()).toHaveLength(1);
  });

  it('waits the full run before keeping one', () => {
    const watch = new UnreadWatch();
    for (let i = 1; i < UNREAD_FRAMES; i++) expect(watch.push('there')).toBe(false);
    expect(watch.push('there')).toBe(true);
  });

  it('a card-shaped area settles once still for the settle time, with nothing moving', () => {
    const shape = { centre: { x: 200, y: 300 }, length: 300, width: 80, angle: Math.PI / 2 };
    const settle = new SettleWatch();
    expect(settle.push(shape, true)).toBe(false);
    for (let i = 1; i < STEADY_FRAMES; i++) expect(settle.push(shape, false)).toBe(false);
    expect(settle.push(shape, false)).toBe(true);
    // Moved a little more than it may: settling again.
    const moved = { ...shape, centre: { x: 220, y: 300 } };
    expect(settle.push(moved, false)).toBe(false);
    expect(settle.push(null, false)).toBe(false);
    // Turned past the half turn is the same direction.
    expect(sameShape(shape, { ...shape, angle: Math.PI / 2 + 0.01 })).toBe(true);
    expect(sameShape({ ...shape, angle: 0.01 }, { ...shape, angle: Math.PI - 0.01 })).toBe(true);
    expect(sameShape(shape, { ...shape, length: 340 })).toBe(false);
  });

  it('what the desk says while a card isn’t read', () => {
    const view = (card: boolean, hand: boolean) => ({
      card: card ? { centre: { x: 0, y: 0 }, length: 300, width: 80, angle: 0 } : null,
      hand,
    });
    const say = (reason: Unread, moving: boolean, v: ReturnType<typeof view>, there = false) =>
      notReadSays(reason, { moving, view: v, there });
    expect(say('NO_CARD', false, view(false, false))).toBe('scan.place');
    expect(say('NO_CARD', true, view(false, false))).toBe('scan.place');
    expect(say('NO_CARD', true, view(true, false))).toBe('scan.settling');
    expect(say('NO_CARD', false, view(true, false))).toBeNull();
    expect(say('NO_CARD', false, view(true, false), true)).toBe('scan.cardThere');
    expect(say('NO_CARD', false, view(true, true))).toBe('scan.handAway');
    expect(say('NO_CARD', false, view(false, true))).toBe('scan.handAway');
    expect(say('NO_CARD', true, view(true, true))).toBe('scan.settling');
    expect(say('CARD_CUT_OFF', false, view(false, false))).toBe('scan.cutOff');
    expect(say('UNSURE', true, view(false, false))).toBe('scan.settling');
  });
});

describe('a card the desk couldn’t read, in the review queue (#207)', () => {
  const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;

  it('is replaced by a reading of the same card, never refused as already in', () => {
    const unread: CardRow = { ...card(1), scores: Array(10).fill(null), unread: true };
    expect(identityProblem(id, [rider], [unread])).toBeNull();
    expect(verdict(reading(ten(1)), id, [rider], [unread], REGIONAL)).toMatchObject({
      kind: 'review',
      confirm: true,
    });
    expect(identityProblem(id, [rider], [card(1)])?.key).toBe('scan.alreadyIn');
  });

  it('refuses a rider not listed or a lap not ridden', () => {
    expect(identityProblem({ ...id, number: 99 }, [rider], [])).not.toBeNull();
    expect(identityProblem({ ...id, lap: 4 }, [rider], [])).not.toBeNull();
  });
});

describe('combining a still card’s frames row by row (#209)', () => {
  const still = reading(ten(3));
  /** The same frame with one row read another way. */
  const withRow = (card: CardReading, i: number, row: Partial<CardReading['rows'][number]>) => ({
    ...card,
    rows: card.rows.map((r, j) => (j === i ? { ...r, ...row } : r)),
  });
  const flicker = withRow(still, 4, { value: null, flag: 'LOW_CONF', margin: 0.05 });

  it('saves a card whose edge punch flickers to LOW_CONF, with that row’s score', () => {
    const gate = new SteadyGate();
    expect(gate.push(still)).toBeNull();
    expect(gate.push(flicker)).toBeNull();
    const got = gate.push(still);
    expect(got).not.toBeNull();
    expect(got?.rows[4]).toMatchObject({ value: 3 });
    expect(got?.rows[4]?.flag).toBeUndefined();
    expect(gate.differ).toEqual({ outvoted: [5], between: [] });
  });

  it('waits one more frame (within a second) when the row reads clearly only once so far', () => {
    const gate = new SteadyGate();
    expect(gate.push(flicker)).toBeNull();
    expect(gate.push(still)).toBeNull();
    expect(gate.push(flicker)).toBeNull();
    const got = gate.push(still);
    expect(got?.rows[4]).toMatchObject({ value: 3 });
  });

  it('flags a row read clearly in only one of four frames for a person', () => {
    const gate = new SteadyGate();
    for (const f of [flicker, flicker, still]) expect(gate.push(f)).toBeNull();
    const got = gate.push(flicker);
    expect(got?.rows[4]).toMatchObject({ value: null, flag: 'LOW_CONF' });
  });

  it('never picks a score when one frame reads a confident row differently', () => {
    const gate = new SteadyGate();
    gate.push(still);
    gate.push(withRow(still, 2, { value: 5 }));
    const got = gate.push(still);
    expect(got?.rows[2]).toMatchObject({ value: null, flag: 'LOW_CONF' });
    expect(
      verdict(
        got as CardReading,
        { number: 12, day: 1, lap: 1, from: 'label' },
        [rider],
        [],
        REGIONAL,
      ).kind,
    ).toBe('review');
  });

  describe('a hole between two scores, clear in some frames and not in others', () => {
    // The cells of a hole between 0 and 1, as the camera read it: once just clear, once not.
    const cells = (darkness: number[], threshold: number) =>
      decideRow(3, darkness, REGIONAL_16, {
        source: 'row',
        value: threshold,
      });
    const clear = cells([0.828, 0.156, 0, 0, 0], 0.492);
    const between = cells([0.785, 0.341, 0, 0, 0], 0.55);

    it('reads each way on its own', () => {
      expect(clear).toMatchObject({ value: 0 });
      expect(clear.flag).toBeUndefined();
      expect(between).toMatchObject({ value: null, flag: 'LOW_CONF' });
    });

    it.each([
      ['first', [between, clear, clear]],
      ['in the middle', [clear, between, clear]],
      ['last', [clear, clear, between]],
    ])('goes to a person when the unclear frame comes %s', (_when, rows) => {
      const gate = new SteadyGate();
      const got = rows.map((r) => gate.push(withRow(still, 2, r))).at(-1);
      expect(got?.rows[2]).toMatchObject({ value: null, flag: 'LOW_CONF' });
      // The rest of the card is read as it was.
      expect(got?.rows[4]).toMatchObject({ value: 3 });
      expect(gate.differ).toEqual({ outvoted: [], between: [3] });
    });
  });

  it('keeps a row every frame flags (two holes) for review', () => {
    const punches = ten(0);
    punches[3] = [1, 2];
    const multi = reading(punches);
    const gate = new SteadyGate();
    gate.push(multi);
    gate.push(multi);
    expect(gate.push(multi)?.rows[3]).toMatchObject({ value: null, flag: 'MULTI_PUNCH' });
  });

  it('never saves a card that is moving', () => {
    const gate = new SteadyGate();
    for (let i = 0; i < 8; i++) {
      const r = readCard(
        syntheticCard({
          punches: ten(1),
          width: 600,
          height: 860,
          columnWidth: 34,
          at: { x: 0.3 + i * 0.04, y: 0.5 },
        }),
      );
      if (!r.ok) throw new Error(r.reason);
      expect(gate.push(r.card)).toBeNull();
    }
  });
});

describe('leaving blurred frames out of the reading (#397)', () => {
  const still = reading(ten(3));
  /** The frame as sharp as this (the reader's measure, #275). */
  const sharp = (card: CardReading, sharpness: number): CardReading => ({
    ...card,
    measured: { ...(card.measured as NonNullable<CardReading['measured']>), sharpness },
  });
  const crisp = sharp(still, 0.8);
  // Taken mid-sway: smeared, so a row reads as another score.
  const smeared = sharp(
    { ...still, rows: still.rows.map((r, i) => (i === 6 ? { ...r, value: 5 } : r)) },
    0.3,
  );

  it('skips a blurred frame among sharp ones, and reads the card from the sharp frames', () => {
    const gate = new SteadyGate();
    expect(gate.push(crisp)).toBeNull();
    expect(gate.push(smeared)).toBeNull();
    expect(gate.push(crisp)).toBeNull();
    const got = gate.push(crisp);
    expect(got?.rows.slice(0, 10).every((r) => r.value === 3 && !r.flag)).toBe(true);
    expect(gate.blurred).toBe(1);
  });

  it('without the skip, the smeared frame would have sent the card to a person', () => {
    const gate = new SteadyGate();
    gate.push(sharp(still, 0.3));
    gate.push(smeared);
    expect(gate.push(sharp(still, 0.3))?.rows[6]).toMatchObject({ value: null, flag: 'LOW_CONF' });
    expect(gate.blurred).toBe(0);
  });

  it('judges sharpness against the recent frames, not a fixed level', () => {
    const gate = new SteadyGate();
    const soft = sharp(still, 0.35);
    for (let i = 0; i < 2; i++) expect(gate.push(soft)).toBeNull();
    expect(gate.push(soft)).not.toBeNull();
    expect(gate.blurred).toBe(0);
  });

  it('waits no longer than MOST_FRAMES for a sharp frame, then reads what there is', () => {
    const gate = new SteadyGate();
    gate.push(crisp);
    const blurred = sharp(still, 0.3);
    const got: (CardReading | null)[] = [];
    for (let i = 0; i < MOST_FRAMES + 2; i++) got.push(gate.push(blurred));
    expect(gate.blurred).toBe(MOST_FRAMES);
    // The sharp frame and two blurred ones read, once MOST_FRAMES were left out.
    expect(got.slice(0, MOST_FRAMES + 1)).toEqual(Array(MOST_FRAMES + 1).fill(null));
    expect(got[MOST_FRAMES + 1]).not.toBeNull();
  });
});

describe('the camera swaying, logged (#397)', () => {
  it('logs once as a windy spell starts, with the most it swayed, until a calm window', () => {
    const log = new SwayLog();
    const said: number[] = [];
    const push = (sway: number, i: number) => {
      const r = log.push(sway);
      if (r.log) said.push(i);
      return r;
    };
    // Calm, then a gust every other frame.
    for (let i = 0; i < 10; i++) push(0, i);
    let r = push(0, 10);
    for (let i = 11; i < 30; i++) r = push(i % 2 ? 0.06 : 0.01, i);
    expect(said).toEqual([19]);
    expect(r.most).toBeCloseTo(0.06);
    expect(r.swayed).toBeGreaterThanOrEqual(SWAY_FRAMES);
    // A whole calm window ends the spell; the next gusts are logged again.
    for (let i = 30; i < 30 + SWAY_WINDOW; i++) push(0, i);
    for (let i = 0; i < SWAY_FRAMES; i++) push(0.05, 100 + i);
    expect(said).toEqual([19, 100 + SWAY_FRAMES - 1]);
  });
});

describe('StatusHold (#233)', () => {
  const place = said('scan.place');
  const still = said('scan.settling');
  it('keeps the message shown until a new one has held for a few frames', () => {
    const hold = new StatusHold();
    expect(hold.say(place)).toBe(place);
    for (let i = 1; i < HOLD_FRAMES; i++) expect(hold.hold(still)).toBe(place);
    expect(hold.hold(still)).toBe(still);
  });

  it('starts over when the frames keep changing their minds', () => {
    const hold = new StatusHold();
    hold.say(place);
    const seen = new Set<string>();
    const frames = [said('scan.cutOff'), said('scan.tilted'), place];
    for (let i = 0; i < 20; i++) seen.add(hold.hold(frames[i % 3] as Said).key);
    expect([...seen]).toEqual(['scan.place']);
  });

  it('says what happens at once', () => {
    const hold = new StatusHold();
    hold.say(said('scan.reading'));
    const lift = said('scan.lift');
    expect(hold.say(lift)).toBe(lift);
    expect(hold.hold(said('scan.lift'))).toBe(lift);
  });

  it('shows the first message straight away', () => {
    expect(new StatusHold().hold(place)).toBe(place);
  });

  it('counts the same key with other values as a new message', () => {
    const hold = new StatusHold();
    hold.say(said('scan.alreadyIn', { number: 1, lap: 1 }));
    let shown = hold.hold(said('scan.alreadyIn', { number: 2, lap: 1 }));
    for (let i = 1; i < HOLD_FRAMES; i++)
      shown = hold.hold(said('scan.alreadyIn', { number: 2, lap: 1 }));
    expect(shown.values).toEqual({ number: 2, lap: 1 });
  });
});

describe('the desk says a message key, put into words when shown (#310)', () => {
  const t = (key: string, values: Record<string, string | number>) =>
    `${key} ${JSON.stringify(values)}`;

  it('passes the values, and a list of sections in words', () => {
    expect(sayWords(said('scan.alreadyIn', { number: 7, lap: 2 }), t)).toBe(
      'scan.alreadyIn {"number":7,"lap":2}',
    );
    expect(sayWords(said('scan.missedAsk', { count: 2, sections: [3, 5] }), t)).toBe(
      'scan.missedAsk {"count":2,"sections":"3 and 5"}',
    );
  });

  it('says nothing for nothing', () => {
    expect(sayWords(SAY_NOTHING, t)).toBe('');
  });
});

describe('frameMoved (#233)', () => {
  const frame = (fill: (x: number, y: number) => number): RgbaImage => {
    const width = 320;
    const height = 240;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const g = fill(x, y);
        data[i] = data[i + 1] = data[i + 2] = g;
        data[i + 3] = 255;
      }
    }
    return { width, height, data };
  };
  const card = (left: number) => (x: number, y: number) =>
    x >= left && x < left + 60 && y >= 40 && y < 200 ? 220 : 20;

  it('a still frame, with a little noise, is not moving', () => {
    const a = frameThumb(frame(card(100)));
    const b = frameThumb(frame((x, y) => card(100)(x, y) + ((x * 7 + y * 3) % 9) - 4));
    expect(frameMoved(a, b)).toBe(false);
    expect(frameMoved(null, b)).toBe(false);
  });

  it('a card slid across the mat, or a hand coming in, is moving', () => {
    expect(frameMoved(frameThumb(frame(card(100))), frameThumb(frame(card(160))))).toBe(true);
    const hand = (x: number, y: number) => (x < 120 ? 150 : card(100)(x, y));
    expect(frameMoved(frameThumb(frame(card(100))), frameThumb(frame(hand)))).toBe(true);
  });

  // The camera's exposure stepping (#393): the whole picture brighter or darker, the paper
  // clipped at white when brighter.
  const lit = (gain: number) => (x: number, y: number) => Math.min(255, card(100)(x, y) * gain);

  it.each([1.3, 1.15, 0.85, 0.7])('the whole picture brightening by %s is not moving', (gain) => {
    expect(frameMoved(frameThumb(frame(card(100))), frameThumb(frame(lit(gain))))).toBe(false);
  });

  it('a hand coming in as the picture darkens is still moving', () => {
    const hand = (x: number, y: number) => (x < 120 ? 150 : lit(0.8)(x, y));
    expect(frameMoved(frameThumb(frame(card(100))), frameThumb(frame(hand)))).toBe(true);
    // A card slid as the picture brightens.
    const slid = (x: number, y: number) => Math.min(255, card(160)(x, y) * 1.2);
    expect(frameMoved(frameThumb(frame(card(100))), frameThumb(frame(slid)))).toBe(true);
  });
});

describe('frames damaged on their way from the camera (#393)', () => {
  const frame = (fill: (x: number, y: number) => number): RgbaImage => {
    const width = 320;
    const height = 240;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const g = fill(x, y) + ((x * 7 + y * 3) % 5) - 2;
        data[i] = data[i + 1] = data[i + 2] = g;
        data[i + 3] = 255;
      }
    }
    return { width, height, data };
  };
  const card = (left: number) => (x: number, y: number) =>
    x >= left && x < left + 60 && y >= 40 && y < 200 ? 220 : 20;
  const still = frameThumb(frame(card(100)));
  // As seen in testing: the still card jumped sideways a few pixels for one frame, with a dark
  // line from partway down to the bottom.
  const damaged = frameThumb(frame((x, y) => (x === 130 && y > 90 ? 0 : card(106)(x, y))));
  const hand = frameThumb(frame((x, y) => (x < 120 ? 150 : card(100)(x, y))));
  const handIn = frameThumb(frame((x, y) => (x < 200 ? 150 : card(100)(x, y))));

  it('the damaged frame jumps the picture', () => {
    // A jump alone could be the camera swaying (#397), so it isn't movement by itself: FrameWatch
    // tells damage from sway by the next frame.
    expect(frameChange(still, damaged).sway).toBeGreaterThanOrEqual(JUMP);
  });

  it('skips one damaged frame between two still ones, and says nothing is moving', () => {
    const watch = new FrameWatch();
    const steps = [still, still, still, damaged, still, still].map((f) => watch.push(f));
    expect(steps.map((s) => s.moving)).not.toContain(true);
    expect(steps.map((s) => s.skip)).toEqual([false, false, false, true, false, false]);
    expect(steps.map((s) => s.damaged)).toEqual([false, false, false, false, true, false]);
  });

  it('keeps skipping damaged frames that come every few frames', () => {
    const watch = new FrameWatch();
    const run = [still, still, damaged, still, still, damaged, still, damaged, still];
    const steps = run.map((f) => watch.push(f));
    expect(steps.map((s) => s.moving)).not.toContain(true);
    expect(steps.filter((s) => s.damaged)).toHaveLength(3);
  });

  it('a hand coming in is still movement, a frame later', () => {
    const watch = new FrameWatch();
    const steps = [still, still, hand, handIn, handIn].map((f) => watch.push(f));
    expect(steps.map((s) => s.skip)).toEqual([false, false, true, false, false]);
    expect(steps.map((s) => s.moving)).toEqual([false, false, false, true, false]);
    expect(steps.map((s) => s.damaged)).not.toContain(true);
  });

  it('a change that stays is movement, not damage', () => {
    const watch = new FrameWatch();
    const steps = [still, still, hand, hand, hand].map((f) => watch.push(f));
    expect(steps.map((s) => s.moving)).toEqual([false, false, false, true, false]);
    expect(steps.map((s) => s.damaged)).not.toContain(true);
  });

  it('reads a card settling after a hand at once: only a change from a still picture waits', () => {
    const watch = new FrameWatch();
    const steps = [still, still, hand, handIn, hand, still, still].map((f) => watch.push(f));
    // The hand's first frame waits; the card coming to rest after the hand doesn't.
    expect(steps.map((s) => s.skip)).toEqual([false, false, true, false, false, false, false]);
    expect(steps.map((s) => s.moving)).toEqual([false, false, false, true, true, true, false]);
  });

  it('a brightness step is neither movement nor damage', () => {
    const brighter = frameThumb(frame((x, y) => Math.min(255, card(100)(x, y) * 1.25)));
    const watch = new FrameWatch();
    const steps = [still, still, brighter, brighter].map((f) => watch.push(f));
    expect(steps.map((s) => s.moving || s.skip || s.damaged)).not.toContain(true);
  });

  it('counts damaged frames for the log, at the first, the 10th, the 100th', () => {
    const count = new DamagedFrames();
    const logged: number[] = [];
    // One damaged frame in every 50: never enough to say the picture is breaking up.
    for (let i = 1; i <= 50 * 100; i++) {
      const r = count.push(i % 50 === 0);
      expect(r.warn).toBe(false);
      if (r.log) logged.push(r.total);
      expect(r.frames).toBe(i);
    }
    expect(logged).toEqual([1, 10, 100]);
  });

  it('says the picture is breaking up when damaged frames keep coming, until they stop', () => {
    const count = new DamagedFrames();
    const warn: boolean[] = [];
    const log: boolean[] = [];
    for (let i = 0; i < 4 * DAMAGED_FRAMES; i++) {
      const r = count.push(i % 4 === 0);
      warn.push(r.warn);
      log.push(r.log);
    }
    // Raised at the fifth damaged frame, and logged then.
    const raised = warn.indexOf(true);
    expect(raised).toBe(4 * (DAMAGED_FRAMES - 1));
    expect(log[raised]).toBe(true);
    // Still said while any damaged frame is recent; cleared once a whole window is clean.
    let r = count.push(false);
    for (let i = 1; i < DAMAGED_WINDOW - 4; i++) r = count.push(false);
    expect(r.warn).toBe(true);
    for (let i = 0; i < 4; i++) r = count.push(false);
    expect(r.warn).toBe(false);
  });
});

describe('a camera swaying in the wind (#397)', () => {
  // The scene below the camera, larger than its view: a card on the mat, with the table's edge
  // showing beyond the mat at the bottom. The camera sees a window of it, moved as it sways.
  const SCENE = { width: 760, height: 560 } as const;
  const VIEW = { width: 640, height: 480 } as const;
  const scene = syntheticCard({
    punches: ten(2),
    width: SCENE.width,
    height: SCENE.height,
    columnWidth: 22,
    at: { x: 0.5, y: 0.5 },
    noise: 2,
    background: (_x, y) => (y > SCENE.height - 90 ? [120, 100, 80] : [20, 20, 20]),
  });
  /** The camera's view, shifted (dx, dy) pixels from where it hangs. */
  const view = (dx: number, dy: number, scene_: RgbaImage = scene): RgbaImage => {
    const left = Math.round((SCENE.width - VIEW.width) / 2 + dx);
    const top = Math.round((SCENE.height - VIEW.height) / 2 + dy);
    const data = new Uint8ClampedArray(VIEW.width * VIEW.height * 4);
    for (let y = 0; y < VIEW.height; y++) {
      const from = ((top + y) * SCENE.width + left) * 4;
      data.set(scene_.data.subarray(from, from + VIEW.width * 4), y * VIEW.width * 4);
    }
    return { ...VIEW, data };
  };
  const rest = frameThumb(view(0, 0));
  // Up to about a tenth of the view's width, across, down and both, by parts of a thumbnail cell.
  const shifts = [-64, -45, -27, -13, -5, 5, 13, 27, 45, 64].flatMap((dx) =>
    [-37, -11, 0, 19, 40].map((dy) => [dx, dy] as const),
  );

  it('a still card with the whole picture shifted, up to a tenth of its width, is not moving', () => {
    for (const [dx, dy] of shifts) {
      const change = frameChange(rest, frameThumb(view(dx, dy)));
      expect(change.changed, `shifted ${dx}, ${dy}`).toBeLessThan(0.03);
      expect(frameMoved(rest, frameThumb(view(dx, dy)))).toBe(false);
      // The sway is measured, for the log.
      expect(change.sway).toBeCloseTo(Math.hypot(dx, dy) / VIEW.width, 1);
    }
  });

  it('a hand coming in while the camera sways is still moving', () => {
    for (const [dx, dy] of [[0, 0] as const, ...shifts]) {
      for (const from of ['left', 'right', 'bottom'] as const) {
        const hand = withHand(view(dx, dy), {
          from,
          at: from === 'bottom' ? 0.2 : 0.5,
          reach: 0.4,
        });
        expect(frameMoved(rest, frameThumb(hand)), `${from} at ${dx}, ${dy}`).toBe(true);
      }
    }
  });

  it('the desk sees no movement and no damage while the camera sways to and fro', () => {
    const watch = new FrameWatch();
    // Gusts: the camera swings about where it hangs, a little more each time, then settles.
    const path = [0, 0, 0, 20, 45, 25, -10, -40, -55, -30, 5, 40, 60, 35, 0, -20, -8, 0, 0, 0];
    const steps = path.map((x, i) => watch.push(frameThumb(view(x, Math.round(x / 3) + (i % 2)))));
    expect(steps.map((s) => s.moving)).not.toContain(true);
    expect(steps.map((s) => s.damaged)).not.toContain(true);
    // Only the first jump from a still picture waits a frame.
    expect(steps.filter((s) => s.skip)).toHaveLength(1);
    expect(Math.max(...steps.map((s) => s.sway))).toBeGreaterThan(0.05);
  });

  it('a card slid one way across a plain mat is moving, though each frame looks like sway', () => {
    const watch = new FrameWatch();
    const slid = [0, 0, 0, 30, 60, 90, 120, 150].map((x) => {
      const s = syntheticCard({
        punches: ten(2),
        width: VIEW.width,
        height: VIEW.height,
        columnWidth: 22,
        at: { x: 0.4 + x / VIEW.width, y: 0.5 },
        noise: 2,
      });
      return watch.push(frameThumb(s)).moving;
    });
    expect(slid).toContain(true);
  });
});

describe('scoring missed sections as 5 (#291)', () => {
  const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;
  const read = (punches: number[][]) => verdict(reading(punches), id, [rider], [], REGIONAL);

  it('offers it when every unread row is empty, naming those sections', () => {
    const punches = ten(1);
    punches[5] = [];
    punches[6] = [];
    const v = read(punches);
    expect(missedSections(v)).toEqual([6, 7]);
    expect(sectionList([6, 7])).toBe('6 and 7');
    if (v.kind !== 'review') throw new Error(v.kind);
    // Never filled in by itself: the reading still waits for the desk (decision 21).
    expect(v.scores[5]).toBeNull();
    expect(scoredMissed(v, [6, 7], 5)).toEqual({
      scores: [1, 1, 1, 1, 1, 5, 5, 1, 1, 1],
      reasons: [null, null, null, null, null, 'MISSED', 'MISSED', null, null, null],
    });
    // A gate trial's missed section is 0 (ADR 0018).
    expect(scoredMissed(v, [6, 7], 0).scores).toEqual([1, 1, 1, 1, 1, 0, 0, 1, 1, 1]);
  });

  it("doesn't offer it when a row is unsure, alone or with empty rows", () => {
    const unsure = ten(1);
    unsure[3] = [1, 2];
    expect(missedSections(read(unsure))).toEqual([]);
    const mixed = ten(1);
    mixed[3] = [1, 2];
    mixed[6] = [];
    expect(missedSections(read(mixed))).toEqual([]);
  });

  it("counts only the sections the class rides, not the card's other rows", () => {
    // Rows 11 to 16 are empty on every card of a 10-section class: not missed sections.
    expect(read(ten(0))).toMatchObject({ kind: 'review', confirm: true });
    expect(missedSections(read(ten(0)))).toEqual([]);
    const punches = ten(0);
    punches[9] = [];
    expect(missedSections(read(punches))).toEqual([10]);
  });

  it("doesn't offer it with a punch past the class's sections, or on a clear card", () => {
    const punches = ten(0);
    punches[2] = [];
    punches[12] = [3];
    expect(missedSections(read(punches))).toEqual([]);
    expect(missedSections(read(ten(2)))).toEqual([]);
  });
});

describe('the Manual entry hint follows the message shown (#328)', () => {
  it('never flickers while frames flip between no card and card cut off', () => {
    const hold = new StatusHold();
    hold.say(said('scan.place'));
    const shown: boolean[] = [];
    for (let i = 0; i < 40; i++) {
      const message = hold.hold(said(i % 2 ? 'scan.cutOff' : 'scan.place'));
      shown.push(saysNotFound(message));
    }
    expect(shown.every((s) => !s)).toBe(true);
  });

  it('shows once "cut off" has held, with the message', () => {
    const hold = new StatusHold();
    hold.say(said('scan.place'));
    let message = said('scan.place');
    for (let i = 0; i < HOLD_FRAMES; i++) message = hold.hold(said('scan.cutOff'));
    expect(message.key).toBe('scan.cutOff');
    expect(saysNotFound(message)).toBe(true);
    expect(saysNotFound(said('scan.place'))).toBe(false);
  });
});

describe('CutOffRun (#328)', () => {
  it('says once, after a long run of "cut off" with nothing on the mat', () => {
    const run = new CutOffRun();
    const said = Array.from({ length: CUT_OFF_LOG_FRAMES * 2 }, () =>
      run.push('CARD_CUT_OFF', false),
    );
    expect(said.filter(Boolean)).toHaveLength(1);
    expect(said.indexOf(true)).toBe(CUT_OFF_LOG_FRAMES - 1);
  });

  it('never for a card there, and starts again once a card is read', () => {
    const run = new CutOffRun();
    for (let i = 0; i < CUT_OFF_LOG_FRAMES * 2; i++)
      expect(run.push('CARD_CUT_OFF', true)).toBe(false);
    for (let i = 0; i < CUT_OFF_LOG_FRAMES; i++) run.push('CARD_CUT_OFF', false);
    run.push(null, true);
    const again = Array.from({ length: CUT_OFF_LOG_FRAMES }, () => run.push('CARD_CUT_OFF', false));
    expect(again.filter(Boolean)).toHaveLength(1);
  });
});

describe('a rider suggested from the printed number (#299)', () => {
  it('is kept with the card as suggested, and as changed when the desk chose another', () => {
    expect(riderFound({ number: 26, day: 1, lap: 1, from: 'printed', suggested: 26 })).toEqual({
      by: 'printed-number',
      suggested: 26,
      accepted: true,
    });
    expect(riderFound({ number: 62, day: 1, lap: 1, from: 'printed', suggested: 26 })).toEqual({
      by: 'printed-number',
      suggested: 26,
      accepted: false,
    });
    expect(riderFound({ number: 7, day: 1, lap: 1, from: 'label' })).toEqual({ by: 'qr' });
    expect(riderFound({ number: 7, day: 1, lap: 1, from: 'typed' })).toEqual({ by: 'typed' });
  });

  it('never saves a clear reading by itself: it waits for Enter', () => {
    const v = confirmed({ kind: 'save', scores: [0, 1], confidence: [1, 1], inverse: [] });
    expect(v).toEqual({
      kind: 'review',
      scores: [0, 1],
      confidence: [1, 1],
      reasons: [null, null],
      extraRows: [],
      confirm: true,
      probable: [],
    });
    const problem = { kind: 'problem', said: said('scan.dns', { number: 1 }) } as const;
    expect(confirmed(problem)).toBe(problem);
  });
});

describe('the lap of a card whose QR code didn’t read (#408)', () => {
  it('is the lap printed on the label, when the rider rides it', () => {
    expect(lapFor(rider, 1, [card(1), card(2)], 2)).toEqual({ lap: 2, lapFrom: 'printed' });
    expect(lapFor(rider, 1, [], 3)).toEqual({ lap: 3, lapFrom: 'printed' });
  });

  it('is the next lap not in yet when the printed lap didn’t read or isn’t one they ride', () => {
    expect(lapFor(rider, 1, [card(1)], null)).toEqual({ lap: 2, lapFrom: 'next' });
    expect(lapFor(rider, 1, [card(1)], 4)).toEqual({ lap: 2, lapFrom: 'next' });
    expect(lapFor(rider, 1, [card(1)], 0)).toEqual({ lap: 2, lapFrom: 'next' });
  });

  it('flags a printed lap that’s already in, instead of saving the card as another lap', () => {
    const id = { number: 12, day: 1, from: 'printed', suggested: 12 } as const;
    const lap = lapFor(rider, 1, [card(1), card(2)], 2);
    expect(identityProblem({ ...id, ...lap }, [rider], [card(1), card(2)])).toEqual(
      said('scan.alreadyIn', { number: 12, lap: 2 }),
    );
  });

  it('offers the laps the rider rides that day, and L steps round them', () => {
    expect(lapChoices(rider, 1)).toEqual([1, 2, 3]);
    expect(lapChoices(rider, 2)).toEqual([]);
    expect(lapChoices(undefined, 1)).toEqual([]);
    expect([1, 2, 3].map((l) => stepLap(l, 3))).toEqual([2, 3, 1]);
    expect(stepLap(1, 1)).toBe(1);
    expect([1, 2, 3].map((l) => stepLapBack(l, 3))).toEqual([3, 1, 2]);
    expect(stepLapBack(1, 1)).toBe(1);
  });
});

describe('a lap or a rider the desk still has to give', () => {
  const typed = { number: 12, day: 1, lap: 1, from: 'typed', lapFrom: 'next' } as const;

  it('is a guess only when the lap is the next one due and the rider rides more than one', () => {
    expect(lapIsGuess(typed, rider)).toBe(true);
    expect(lapIsGuess({ ...typed, from: 'printed', suggested: 12 }, rider)).toBe(true);
    expect(lapIsGuess({ ...typed, lapFrom: 'chosen' }, rider)).toBe(false);
    expect(lapIsGuess({ ...typed, lapFrom: 'printed' }, rider)).toBe(false);
    expect(lapIsGuess({ number: 12, day: 1, lap: 1, from: 'label' }, rider)).toBe(false);
    const oneLap = { ...rider, rides: { 1: { sections: 10, laps: 1 } } };
    expect(lapIsGuess(typed, oneLap)).toBe(false);
    // Two laps on one card, and a class riding two: one card, so nothing to choose.
    const twoLaps = { ...rider, rides: { 1: { sections: 8, laps: 2 } } };
    expect(lapIsGuess(typed, twoLaps, 2)).toBe(false);
  });

  it('takes a number key for a lap the rider rides, and no other key', () => {
    expect(['1', '2', '3'].map((k) => lapForKey(k, rider, 1))).toEqual([1, 2, 3]);
    expect(['0', '4', '5', 'l', 'Enter', '12'].map((k) => lapForKey(k, rider, 1))).toEqual(
      Array.from({ length: 6 }, () => null),
    );
    expect(lapForKey('1', undefined, 1)).toBeNull();
    // Two laps on one card: either lap chooses the card they're on.
    const four = { ...rider, rides: { 1: { sections: 8, laps: 4 } } };
    expect(['1', '2', '3', '4'].map((k) => lapForKey(k, four, 1, 2))).toEqual([1, 1, 3, 3]);
  });

  it('never takes the start of a longer number for a rider', () => {
    const riders = [2, 26, 7].map((number) => ({ number }));
    expect(typedNumber('2', riders)).toBe('');
    expect(typedNumber('26', riders)).toBe('26');
    expect(typedNumber(' 7 ', riders)).toBe('7');
    expect(typedNumber('8', riders)).toBe('');
    expect(typedNumber('', riders)).toBe('');
  });
});

describe('probable readings (#315)', () => {
  const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;
  const ten = (v: number) => Array.from({ length: 10 }, () => [v]);
  /** A clear card with these sections read only as probable. */
  function withProbable(sections: number[], also: (r: CardReading) => CardReading = (r) => r) {
    const base = reading(ten(1));
    return also({
      ...base,
      rows: base.rows.map((r) =>
        sections.includes(r.section) ? { ...r, flag: 'PROBABLE' as const } : r,
      ),
    });
  }

  it('fills in the likely score for a person to confirm, with its reason', () => {
    const v = verdict(withProbable([1, 6]), id, [rider], [], REGIONAL);
    expect(v).toMatchObject({ kind: 'review', confirm: true, probable: [1, 6] });
    if (v.kind !== 'review') throw new Error(v.kind);
    expect(v.scores).toEqual(Array(10).fill(1));
    expect(v.reasons[0]).toBe('PROBABLE');
    expect(v.reasons[5]).toBe('PROBABLE');
    expect(v.reasons[1]).toBeNull();
    expect(missedSections(v)).toEqual([]);
  });

  it('keeps a score read from a half-moon over the card edge with its own reason (#317)', () => {
    const v = verdict(
      withProbable([2], (r) => ({
        ...r,
        rows: r.rows.map((x) => (x.section === 2 ? { ...x, value: 0, edge: 'left' as const } : x)),
      })),
      id,
      [rider],
      [],
      REGIONAL,
    );
    expect(v).toMatchObject({ kind: 'review', confirm: true, probable: [2] });
    if (v.kind !== 'review') throw new Error(v.kind);
    expect(v.scores[1]).toBe(0);
    expect(v.reasons[1]).toBe('EDGE_NOTCH');
  });

  it('never saves a card with a probable row by itself, even on a trusted card type', () => {
    expect(verdict(withProbable([3]), id, [rider], [], REGIONAL).kind).toBe('review');
  });

  it('with another row unclear, shows the probable rows but sends them to review undecided', () => {
    const v = verdict(
      withProbable([1], (r) => ({
        ...r,
        rows: r.rows.map((x) =>
          x.section === 4 ? { ...x, value: null, flag: 'MULTI_PUNCH' as const } : x,
        ),
      })),
      id,
      [rider],
      [],
      REGIONAL,
    );
    expect(v).toMatchObject({ kind: 'review', confirm: false, probable: [1] });
    if (v.kind !== 'review') throw new Error(v.kind);
    // Never kept as a score: nobody has confirmed it.
    expect(v.scores[0]).toBeNull();
    expect(v.reasons[0]).toBe('LOW_CONF');
  });

  it('can send a probable reading to the Review queue undecided, the clear sections kept (R)', () => {
    const v = verdict(withProbable([1, 6]), id, [rider], [], REGIONAL);
    expect(canSendProbable(v)).toBe(true);
    if (!canSendProbable(v)) throw new Error(v.kind);
    const sent = probableToReview(v);
    expect(sent.confirm).toBe(false);
    expect(sent.scores).toEqual([null, 1, 1, 1, 1, null, 1, 1, 1, 1]);
    expect(sent.reasons[0]).toBe('LOW_CONF');
    expect(sent.reasons[5]).toBe('LOW_CONF');
    expect(sent.reasons[1]).toBeNull();
    // Nothing for the desk to score as missed: the Review queue decides them.
    expect(missedSections(sent)).toEqual([]);
  });

  it('only offers R for a card whose one doubt is a probable section', () => {
    expect(canSendProbable(verdict(reading(ten(1)), id, [rider], [], REGIONAL))).toBe(false);
    const unclear = verdict(
      withProbable([1], (r) => ({
        ...r,
        rows: r.rows.map((x) =>
          x.section === 4 ? { ...x, value: null, flag: 'MULTI_PUNCH' as const } : x,
        ),
      })),
      id,
      [rider],
      [],
      REGIONAL,
    );
    expect(canSendProbable(unclear)).toBe(false);
  });

  it('stays probable across steady frames that agree, and reads clearly when most frames do', () => {
    const probable = withProbable([2]);
    const clear = reading(ten(1));
    const gate = new SteadyGate();
    let got: CardReading | null = null;
    for (let i = 0; i < 12 && !got; i++) got = gate.push(probable);
    expect(got?.rows[1]).toMatchObject({ value: 1, flag: 'PROBABLE' });
    const mixed = new SteadyGate();
    got = null;
    for (const f of [probable, clear, clear, clear, clear, clear, clear, clear]) {
      got = mixed.push(f) ?? got;
      if (got) break;
    }
    expect(got?.rows[1]?.flag).toBeUndefined();
  });
});

describe('two laps on one card (#513)', () => {
  // Two 8-section laps on the 16-row regional card: lap 2's section 1 is row 9. Trial 1 rides 3
  // laps, so its second card holds lap 3 alone.
  const twoLaps: DeskRider = { ...rider, rides: { 1: { sections: 8, laps: 3 } } };
  const TWO = { perCard: 2 };
  const id = (lap: number) => ({ number: 12, day: 1, lap, from: 'label' as const });
  const onCard = (lap: number) => lapsOnThisCard(id(lap), [twoLaps], TWO, 16);
  const lap1 = [[0], [1], [2], [3], [5], [0], [1], [2]];
  const lap2 = [[1], [1], [0], [0], [3], [2], [1], [0]];
  const judge = (punches: number[][], autoSaving = false, cards: CardRow[] = []) =>
    verdict(reading(punches), id(1), [twoLaps], cards, REGIONAL, autoSaving, onCard(1));

  it('finds the laps on each card and the rows each is on', () => {
    expect(onCard(1)).toEqual([
      { lap: 1, rows: [0, 1, 2, 3, 4, 5, 6, 7] },
      { lap: 2, rows: [8, 9, 10, 11, 12, 13, 14, 15] },
    ]);
    expect(onCard(3)).toEqual([{ lap: 3, rows: [0, 1, 2, 3, 4, 5, 6, 7] }]);
    // One lap a card: as before.
    expect(lapsOnThisCard(id(2), [twoLaps], { perCard: 1 }, 16)).toEqual([
      { lap: 2, rows: [0, 1, 2, 3, 4, 5, 6, 7] },
    ]);
    // Lap 2 on the card's second half (the event's choice): row 9 of 16 is its middle anyway,
    // but six sections a lap start lap 2 on row 9, not row 7.
    const six: DeskRider = { ...rider, rides: { 1: { sections: 6, laps: 2 } } };
    const half = lapsOnThisCard(id(1), [six], { perCard: 2, lap2Start: 'half_card' }, 16);
    expect(half[1]?.rows).toEqual([8, 9, 10, 11, 12, 13]);
    const next = lapsOnThisCard(id(1), [six], { perCard: 2, lap2Start: 'next_row' }, 16);
    expect(next[1]?.rows).toEqual([6, 7, 8, 9, 10, 11]);
  });

  it('saves a clear card as both laps, never one alone', () => {
    const v = judge([...lap1, ...lap2], true);
    expect(v).toMatchObject({
      kind: 'save',
      laps: 2,
      scores: [0, 1, 2, 3, 5, 0, 1, 2, 1, 1, 0, 0, 3, 2, 1, 0],
    });
  });

  it("flags lap 2's punch on lap 1's row, for a person, and never offers it as missed", () => {
    const punches = [...lap1, ...lap2];
    punches[2] = [2, 0]; // lap 1's 2 and lap 2's 0, both on row 3
    punches[10] = []; // nothing on row 11, lap 2's section 3
    const v = judge(punches, true);
    expect(v.kind).toBe('review');
    if (v.kind !== 'review') return;
    expect(v.wrongRow).toEqual([3]);
    expect(v.secondLap).toBe(2);
    expect(v.reasons[2]).toBe(LAP2_ON_LAP1);
    expect(v.reasons[10]).toBe(LAP2_ON_LAP1);
    expect(v.scores[2]).toBeNull();
    expect(v.scores[10]).toBeNull();
    expect(v.confirm).toBe(false);
    expect(missedSections(v)).toEqual([]);
  });

  it('reads lap 1 alone for a person to save when lap 2 has no punches', () => {
    const v = judge([...lap1, ...lap1.map(() => [])], true);
    expect(v).toMatchObject({
      kind: 'review',
      laps: 1,
      lap2Empty: true,
      secondLap: 2,
      confirm: true,
      scores: [0, 1, 2, 3, 5, 0, 1, 2],
    });
    if (v.kind === 'review') expect(missedSections(v)).toEqual([]);
  });

  it('still asks about a missing section of lap 2 when the rest of lap 2 is punched', () => {
    const punches = [...lap1, ...lap2];
    punches[14] = [];
    const v = judge(punches);
    if (v.kind !== 'review') throw new Error(v.kind);
    expect(v.reasons[14]).toBe('NO_PUNCH');
    expect(missedSections(v)).toEqual([15]);
  });

  it('reads the last card of a class riding an odd number of laps as one lap', () => {
    const v = verdict(reading(lap1), id(3), [twoLaps], [], REGIONAL, true, onCard(3));
    expect(v).toMatchObject({ kind: 'save', scores: [0, 1, 2, 3, 5, 0, 1, 2] });
    expect(v.kind === 'save' && v.laps).toBeFalsy();
    // Lap 3's card with punches past its 8 sections: a person looks.
    const extra = verdict(reading([...lap1, [1]]), id(3), [twoLaps], [], REGIONAL, true, onCard(3));
    expect(extra).toMatchObject({ kind: 'review', extraRows: [9] });
  });

  it('says a card is in when either of its laps is', () => {
    expect(identityProblem(id(1), [twoLaps], [card(2)], onCard(1))).toEqual(
      said('scan.alreadyIn', { number: 12, lap: 2 }),
    );
    expect(identityProblem(id(1), [twoLaps], [card(2)])).toBeNull();
  });

  it('takes any lap on a card as the card, from its label or the desk', () => {
    expect(fromLabel({ event: 'DEMO1', number: 12, day: 1, lap: 2 }, 'DEMO1', 2)?.lap).toBe(1);
    expect(fromLabel({ event: 'DEMO1', number: 12, day: 1, lap: 2 }, 'DEMO1')?.lap).toBe(2);
    expect(nextLap(twoLaps, 1, [], 2)).toBe(1);
    expect(nextLap(twoLaps, 1, [card(1), card(2)], 2)).toBe(3);
    expect(lapFor(twoLaps, 1, [], 2, 2)).toEqual({ lap: 1, lapFrom: 'printed' });
    expect(lapChoices(twoLaps, 1, 2)).toEqual([1, 3]);
    expect(lapChoiceText(1, 3, 2)).toBe('1–2');
    expect(lapChoiceText(3, 3, 2)).toBe('3');
    expect(stepLap(1, 3, 2)).toBe(3);
    expect(stepLap(3, 3, 2)).toBe(1);
    expect(stepLapBack(1, 3, 2)).toBe(3);
  });

  it('numbers the rows through both laps, the rows no lap uses after them', () => {
    const six: DeskRider = { ...rider, rides: { 1: { sections: 6, laps: 2 } } };
    const laps = lapsOnThisCard(id(1), [six], { perCard: 2, lap2Start: 'half_card' }, 16);
    const punches = Array.from({ length: 16 }, (_, i) => [i % 2 === 0 ? 0 : 1]);
    const ordered = rowsInLapOrder(reading(punches), laps);
    expect(ordered.rows.map((r) => r.section)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    // Rows 7 and 8, between the laps, come last.
    expect(ordered.rows.slice(12).map((r) => r.value)).toEqual([0, 1, 0, 1]);
  });
});

describe('what two looks at a label’s print agree on', () => {
  const print = (number: number | null, lap: number | null = null) => ({ number, lap, others: [] });

  it('is nothing until the same number reads twice running', () => {
    expect(printAgreed(null, print(26, 2))).toBeNull();
    expect(printAgreed(print(6, 2), print(26, 2))).toBeNull();
    expect(printAgreed(print(null), print(26, 2))).toBeNull();
    expect(printAgreed(print(null), print(null))).toBeNull();
    expect(printAgreed(print(26, 2), null)).toBeNull();
    expect(printAgreed(print(26, 2), print(26, 2))).toEqual({ number: 26, lap: 2 });
  });

  it('leaves the lap to the desk when the two differ', () => {
    expect(printAgreed(print(26, 2), print(26, 3))).toEqual({ number: 26, lap: null });
    expect(printAgreed(print(26, null), print(26, 3))).toEqual({ number: 26, lap: null });
  });
});
