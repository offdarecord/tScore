import { qrMatrix, qrPayload } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { parseLabel, readLabel } from './label.js';
import { readCard } from './reader.js';
import { syntheticCard } from './synthetic.js';

describe('the rider label', () => {
  it('parses the QR text of new labels', () => {
    const id = { event: 'WR1', number: 17, day: 1, lap: 3 };
    expect(parseLabel('T2/WR1/17/1/3')).toEqual(id);
    expect(parseLabel(qrPayload('WR1', 17, 1, 3))).toEqual(id);
    expect(parseLabel('T2/WR1/17/1/1-2')).toEqual({ ...id, lap: 1, lastLap: 2 });
    for (const no of ['T2/WR1/17/1', 'T2/WR1/17/1/2-1', 'T2/wr1/17/1/3', 'T3/WR1/17/1/3']) {
      expect(parseLabel(no)).toBeNull();
    }
  });

  it('still reads a label printed up to 0.9.17', () => {
    const frame = syntheticCard({
      punches: [],
      label: qrMatrix('TS1;E=WR1;R=42;D=1;L=2'),
      columnWidth: 44,
      width: 900,
      height: 1200,
    });
    const card = readCard(frame);
    expect(readLabel(frame, card.ok ? card.card.pose : undefined)).toEqual({
      event: 'WR1',
      number: 42,
      day: 1,
      lap: 2,
    });
  });

  it('parses the QR text of labels printed up to 0.9.17, and nothing else', () => {
    expect(parseLabel('TS1;E=WR1;R=17;D=1;L=3')).toEqual({
      event: 'WR1',
      number: 17,
      day: 1,
      lap: 3,
    });
    expect(parseLabel('https://example.com')).toBeNull();
    // A card holding two laps (#513): its first and last lap.
    expect(parseLabel('TS1;E=WR1;R=17;D=1;L=1-2')).toEqual({
      event: 'WR1',
      number: 17,
      day: 1,
      lap: 1,
      lastLap: 2,
    });
    expect(parseLabel('TS1;E=WR1;R=17;D=1;L=2-1')).toBeNull();
    expect(parseLabel('TS1;E=WR1;R=17;D=1;L=2-2')).toBeNull();
    expect(parseLabel('TS1;E=wr1;R=17;D=1;L=3')).toBeNull();
  });

  it.each([0, -10, 15])('reads the label above the grid on a card at %i°', (angle) => {
    const frame = syntheticCard({
      punches: [],
      label: qrMatrix(qrPayload('WR1', 42, 1, 2)),
      angle,
      columnWidth: 44,
      width: 900,
      height: 1200,
    });
    const card = readCard(frame);
    expect(card.ok).toBe(true);
    expect(readLabel(frame, card.ok ? card.card.pose : undefined)).toEqual({
      event: 'WR1',
      number: 42,
      day: 1,
      lap: 2,
    });
  });

  it('says so when there is no label', () => {
    const frame = syntheticCard({ punches: [] });
    const card = readCard(frame);
    expect(readLabel(frame, card.ok ? card.card.pose : undefined)).toBeNull();
  });
});
