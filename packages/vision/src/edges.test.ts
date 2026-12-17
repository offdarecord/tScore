import { describe, expect, it } from 'vitest';
import { roundNotch } from './edges.js';
import { readCard, REGIONAL_16, withEdges, type RowReading } from './reader.js';
import { EDGE_DAMAGED, PROBABLE } from './row-decision.js';
import { syntheticCard, type EdgeCut, type SyntheticCard } from './synthetic.js';

// Half-moon holes punched over the card's edge (#317). Invented cards only.

const P = REGIONAL_16;
/** The middle of a section's row, in column widths up from the grid's bottom. */
const mid = (section: number) => (P.rows - section + 0.5) * P.pitch;

/** Read a card with these edge cuts and punches (index 0 = section 1); its rows. */
function read(edgeCuts: EdgeCut[], punches: number[][] = [], extra: Partial<SyntheticCard> = {}) {
  const r = readCard(
    syntheticCard({
      punches: Array.from({ length: P.rows }, (_, i) => punches[i] ?? []),
      edgeCuts,
      angle: 3,
      ...extra,
    }),
  );
  if (!r.ok) throw new Error(r.reason);
  return r.card.rows;
}

/** The rows read as anything but an empty row. */
const marked = (rows: readonly RowReading[]) =>
  rows
    .filter((r) => r.flag !== 'NO_PUNCH' || r.value !== null)
    .map((r) => ({ section: r.section, value: r.value, flag: r.flag, edge: r.edge }));

describe('a half-moon punched over the card edge (#317)', () => {
  it.each([
    ['three-quarters off the card', 0.1],
    ['half off the card', 0.2],
    ['a quarter off the card', 0.3],
  ])('over the left edge, %s, is a probable 0', (_, depth) => {
    const rows = read([{ kind: 'half-moon', side: 'left', u: mid(2), depth }]);
    expect(marked(rows)).toEqual([{ section: 2, value: 0, flag: PROBABLE, edge: 'left' }]);
  });

  it('over the right edge is a probable 5', () => {
    const rows = read([{ kind: 'half-moon', side: 'right', u: mid(5), depth: 0.15 }]);
    expect(marked(rows)).toEqual([{ section: 5, value: 5, flag: PROBABLE, edge: 'right' }]);
  });

  it('reads the rest of the card as usual, and is never clear', () => {
    const punches = Array.from({ length: P.rows }, (_, i) => (i === 1 ? [] : [[1, 2, 3][i % 3]!]));
    const rows = read([{ kind: 'half-moon', side: 'left', u: mid(2), depth: 0.12 }], punches);
    expect(rows[1]).toMatchObject({ value: 0, flag: PROBABLE, edge: 'left' });
    expect(rows.filter((r) => r.section !== 2).every((r) => !r.flag)).toBe(true);
  });

  it('with another mark in the row goes to a person', () => {
    const rows = read([{ kind: 'half-moon', side: 'left', u: mid(2), depth: 0.2 }], [[], [2]]);
    expect(marked(rows)).toEqual([
      { section: 2, value: null, flag: 'MULTI_PUNCH', edge: undefined },
    ]);
  });

  it('on both edges of a row goes to a person', () => {
    const rows = read([
      { kind: 'half-moon', side: 'left', u: mid(3), depth: 0.2 },
      { kind: 'half-moon', side: 'right', u: mid(3), depth: 0.2 },
    ]);
    expect(marked(rows)).toEqual([
      { section: 3, value: null, flag: 'MULTI_PUNCH', edge: undefined },
    ]);
  });
});

describe('a damaged card edge is never read as a score (#317)', () => {
  it('a notch across two rows sends both to a person', () => {
    const rows = read([{ kind: 'half-moon', side: 'left', u: (mid(2) + mid(3)) / 2, depth: 0.2 }]);
    expect(marked(rows).map((r) => [r.section, r.value, r.flag])).toEqual([
      [2, null, EDGE_DAMAGED],
      [3, null, EDGE_DAMAGED],
    ]);
  });

  it('a straight tear sends its rows to a person', () => {
    const rows = read([{ kind: 'tear', side: 'left', from: mid(4), to: mid(2), depth: 0.15 }]);
    expect(marked(rows).map((r) => [r.section, r.value, r.flag])).toEqual([
      [2, null, EDGE_DAMAGED],
      [3, null, EDGE_DAMAGED],
      [4, null, EDGE_DAMAGED],
    ]);
  });

  it('a chewed edge sends its row to a person, even with a clear mark in it', () => {
    const rows = read(
      [{ kind: 'chewed', side: 'right', from: mid(6) - 0.25, to: mid(6) + 0.25, depth: 0.2 }],
      [[], [], [], [], [], [2]],
    );
    expect(marked(rows).map((r) => [r.section, r.value, r.flag])).toEqual([
      [6, null, EDGE_DAMAGED],
    ]);
  });

  it('a crease at the edge is no mark', () => {
    const rows = read([{ kind: 'crease', side: 'left', u: mid(7), length: 0.5 }]);
    expect(rows[6]).toMatchObject({ value: null, flag: 'NO_PUNCH' });
    expect(marked(rows)).toEqual([]);
  });

  it('leaves a clean card alone', () => {
    const punches = Array.from({ length: P.rows }, (_, i) => [[0, 1, 2, 3, 5][i % 5]!]);
    const rows = read([], punches);
    expect(rows.every((r) => !r.flag)).toBe(true);
  });
});

describe('roundNotch', () => {
  it('takes a bite a hole wide and round', () => {
    // A circle of radius 0.2, half on the card, sampled every 0.03.
    const run = Array.from({ length: 13 }, (_, i) => Math.sqrt(0.04 - ((i - 6) * 0.03) ** 2));
    expect(roundNotch(run, 0.2)).toBe(true);
  });

  it('refuses a flat-bottomed bite much longer than a hole', () => {
    expect(roundNotch(Array(30).fill(0.15), 0.2)).toBe(false);
  });

  it('refuses a bite too shallow to be a mark', () => {
    expect(roundNotch([0.06, 0.07, 0.07, 0.06], 0.2)).toBe(false);
  });
});

describe('withEdges', () => {
  const row = (darkness: number[], over: Partial<RowReading> = {}): RowReading => ({
    section: 1,
    darkness,
    punched: darkness.map((d) => d >= 0.55),
    value: null,
    inverse: false,
    flag: 'NO_PUNCH',
    margin: 0.5,
    ...over,
  });

  const clearRow = (darkness: number[], value: number): RowReading => ({
    section: 1,
    darkness,
    punched: darkness.map((d) => d >= 0.55),
    value,
    inverse: false,
    margin: 0.5,
  });

  it('takes a part-marked edge cell and a half-moon as a probable score', () => {
    const [r] = withEdges(
      [row([0.4, 0, 0, 0, 0], { flag: 'LOW_CONF' })],
      [{ left: 'notch', right: null }],
      P,
    );
    expect(r).toMatchObject({ value: 0, flag: PROBABLE, edge: 'left' });
  });

  it('keeps a row read clearly from the very cell beside the half-moon', () => {
    const clear = clearRow([0.9, 0, 0, 0, 0], 0);
    const [r] = withEdges([clear], [{ left: 'notch', right: null }], P);
    expect(r).toBe(clear);
  });

  it('keeps a row read clearly from the cell beside damage, and refuses any other', () => {
    const five = clearRow([0, 0, 0, 0, 0.9], 5);
    const two = clearRow([0, 0, 0.9, 0, 0], 2);
    const edges = [{ left: null, right: 'damaged' as const }];
    expect(withEdges([five], edges, P)[0]).toBe(five);
    expect(withEdges([two], edges, P)[0]).toMatchObject({ value: null, flag: EDGE_DAMAGED });
  });

  it('never takes an edge for a mark on a pen-marked card, only for a doubt', () => {
    const pen = { ...P, penMarks: true };
    for (const left of ['notch', 'damaged'] as const) {
      const edges = [{ left, right: null }];
      const two = clearRow([0, 0, 1, 0, 0], 2);
      expect(withEdges([two], edges, pen)[0]).toMatchObject({ value: 2, flag: 'PROBABLE' });
      const none = row([0, 0, 0, 0, 0], { flag: 'LOW_CONF' });
      expect(withEdges([none], edges, pen)[0]).toBe(none);
    }
  });
});
