import { describe, expect, it } from 'vitest';
import { readCard, REGIONAL_16, type CardReading } from './reader.js';
import { syntheticCard, type HoleShape, type SyntheticCard } from './synthetic.js';

// Clubs' clickers aren't all round: stars are common. A hole of any shape reads the same, on cards
// drawn in code, with and without glare over the middle of the section column.

const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 2, 0, 2];
const p = REGIONAL_16.pitch;
const GLARE = { columnGlare: { from: 5 * p, to: 10 * p, share: 0.4, fade: 0.6 * p } };
const SHAPES: HoleShape[] = ['round', 'star', 'square', 'triangle'];
const LIGHTS: [string, Partial<SyntheticCard>][] = [
  ['even light', {}],
  ['glare', GLARE],
];
const CASES = SHAPES.flatMap((shape) =>
  LIGHTS.map(([light, extra]) => [shape, light, extra] as const),
);

function read(card: SyntheticCard): CardReading {
  const r = readCard(syntheticCard({ holeRadius: 0.28, ...card }));
  if (!r.ok) throw new Error(`no card: ${r.reason}`);
  return r.card;
}

describe('punches of other shapes', () => {
  it.each(CASES)('reads every %s hole, in %s', (holeShape, _light, extra) => {
    const card = read({ punches: scores.map((s) => [s]), holeShape, ...extra });
    expect(card.rows.map((r) => r.value)).toEqual(scores);
    expect(card.rows.every((r) => !r.flag)).toBe(true);
  });

  it.each(CASES)('never reads an off-centre %s hole wrong, in %s', (holeShape, _light, extra) => {
    for (const [du, dv] of [
      [0.08, 0],
      [-0.08, 0.06],
      [0, -0.1],
    ] as const) {
      const card = read({
        punches: scores.map((s) => [s]),
        holeShape,
        holeOffset: { du, dv },
        ...extra,
      });
      const wrong = card.rows.filter((r, k) => r.value !== null && r.value !== scores[k]);
      expect(wrong).toEqual([]);
    }
  });

  it.each(CASES)('flags a missed section among %s holes, in %s', (holeShape, _light, extra) => {
    const punches = scores.map((s, k) => (k === 1 || k === 8 ? [] : [s]));
    const card = read({ punches, holeShape, ...extra });
    for (const k of [1, 8]) expect(card.rows[k]?.value).toBeNull();
  });

  it.each(CASES)(
    'never misreads a correction made with %s holes, in %s',
    (holeShape, _light, extra) => {
      const allBut = REGIONAL_16.values.filter((v) => v !== 2);
      const card = read({
        punches: scores.map((s, k) => (k === 2 ? allBut : [s])),
        holeShape,
        ...extra,
      });
      const row = card.rows[2];
      expect(row?.value === null || (row?.value === 2 && row.inverse)).toBe(true);
    },
  );
});
