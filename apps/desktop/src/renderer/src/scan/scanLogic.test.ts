import { cardProfile, checkCardProfile, type CardProfile } from '@tscore/core';
import {
  readCard,
  REGIONAL_16,
  syntheticCard,
  type CardReading,
  type RgbaImage,
} from '@tscore/vision';
import { describe, expect, it } from 'vitest';
import type { CardRow, DeskRider } from '../../../shared/ipc';
import {
  frameMoved,
  frameThumb,
  fromLabel,
  HOLD_FRAMES,
  identityProblem,
  nextLap,
  NO_ROW,
  readingKey,
  somethingOnMat,
  StatusHold,
  SteadyGate,
  UNREAD_FRAMES,
  UnreadWatch,
  verdict,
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

  it('saves a clear card straight away, scores for the class’s sections only', () => {
    const v = verdict(
      reading(ten(1)),
      { number: 12, day: 1, lap: 1, from: 'label' },
      [rider],
      [],
      REGIONAL,
    );
    expect(v).toMatchObject({ kind: 'save', scores: Array(10).fill(1) });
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
      message: expect.stringContaining('already saved'),
    });
    expect(
      verdict(r, { number: 99, day: 1, lap: 1, from: 'typed' }, [rider], [], REGIONAL).kind,
    ).toBe('problem');
    expect(
      verdict(r, { number: 12, day: 1, lap: 4, from: 'typed' }, [rider], [], REGIONAL).kind,
    ).toBe('problem');
  });

  it('never saves an assisted profile’s card by itself: a person confirms every one', () => {
    const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;
    const v = verdict(reading(ten(2)), id, [rider], [], ASSISTED);
    expect(v).toMatchObject({
      kind: 'review',
      confirm: true,
      scores: Array(10).fill(2),
      reasons: Array(10).fill(null),
      extraRows: [],
    });
    // The same reading on the trusted regional card is saved straight away.
    expect(verdict(reading(ten(2)), id, [rider], [], REGIONAL).kind).toBe('save');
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

  it('never auto-accepts any reading of an assisted card', () => {
    const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;
    for (const value of [0, 1, 2, 3, 5]) {
      const r = reading(ten(value));
      expect(verdict(r, id, [rider], [], ASSISTED).kind).toBe('review');
    }
  });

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

describe('a card there but not read (#203)', () => {
  const mat = (card: boolean): RgbaImage => {
    const width = 320;
    const height = 180;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const light = card && x >= 130 && x < 175 && y >= 30 && y < 155;
        const g = light ? 240 : 26;
        data.set([g, g, g, 255], (y * width + x) * 4);
      }
    }
    return { width, height, data };
  };

  it('tells an empty mat from one with a card on it', () => {
    expect(somethingOnMat(mat(false))).toBe(false);
    expect(somethingOnMat(mat(true))).toBe(true);
    const drawn = syntheticCard({ punches: ten(0), width: 600, height: 860, columnWidth: 34 });
    expect(somethingOnMat(drawn)).toBe(true);
  });

  it('keeps one frame once a card has lain there unread for a while, until the mat is empty', () => {
    const watch = new UnreadWatch();
    const kept = () => Array.from({ length: 20 }, () => watch.push(true, false)).filter(Boolean);
    expect(kept()).toHaveLength(1);
    expect(watch.run).toBe(20);
    expect(watch.push(true, true)).toBe(false);
    expect(kept()).toHaveLength(0);
    watch.push(false, false);
    expect(kept()).toHaveLength(1);
  });

  it('waits the full run before keeping one', () => {
    const watch = new UnreadWatch();
    for (let i = 1; i < UNREAD_FRAMES; i++) expect(watch.push(true, false)).toBe(false);
    expect(watch.push(true, false)).toBe(true);
  });
});

describe('a card the desk couldn’t read, in the review queue (#207)', () => {
  const id = { number: 12, day: 1, lap: 1, from: 'label' } as const;

  it('is replaced by a reading of the same card, never refused as already in', () => {
    const unread: CardRow = { ...card(1), scores: Array(10).fill(null), unread: true };
    expect(identityProblem(id, [rider], [unread])).toBeNull();
    expect(verdict(reading(ten(1)), id, [rider], [unread], REGIONAL).kind).toBe('save');
    expect(identityProblem(id, [rider], [card(1)])).toContain('already saved');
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

describe('StatusHold (#233)', () => {
  it('keeps the message shown until a new one has held for a few frames', () => {
    const hold = new StatusHold();
    expect(hold.say('Place a card on the mat.')).toBe('Place a card on the mat.');
    for (let i = 1; i < HOLD_FRAMES; i++) {
      expect(hold.hold('Hold it still')).toBe('Place a card on the mat.');
    }
    expect(hold.hold('Hold it still')).toBe('Hold it still');
  });

  it('starts over when the frames keep changing their minds', () => {
    const hold = new StatusHold();
    hold.say('Place');
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++)
      seen.add(hold.hold(['Cut off', 'Tilted', 'Place'][i % 3] as string));
    expect([...seen]).toEqual(['Place']);
  });

  it('says what happens at once', () => {
    const hold = new StatusHold();
    hold.say('Reading…');
    expect(hold.say('Lift the card off.')).toBe('Lift the card off.');
    expect(hold.hold('Lift the card off.')).toBe('Lift the card off.');
  });

  it('shows the first message straight away', () => {
    expect(new StatusHold().hold('Place')).toBe('Place');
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
});
