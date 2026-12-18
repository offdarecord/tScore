import { cardProfile, type CardProfile } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { drawnBlankReference } from './blank-reference.js';
import { readBlankLayout } from './layout.js';
import { readCard, readerProfile } from './reader.js';
import { PROBABLE } from './row-decision.js';
import { syntheticCard, type SyntheticCard } from './synthetic.js';

// A pale grey section column on coloured paper, as on the yellow Canberra card, which 0.9.9
// refused at the Scan desk and measured 65 mm wide in card setup. Its layout, punched: tScore reads
// punched cards only (ADR 0019). Drawn cards only.

const canberra: CardProfile = {
  ...(cardProfile('cbr-v1') as CardProfile),
  id: 'pale-column-10',
  marking_style: 'punch',
};
const reader = readerProfile(canberra);
const unit = canberra.grid.on_card!.unit_mm;
const edges = { left: 2.02, right: 2.58, below: 1.05, above: 5.19 };

/** A mat whose weave shows: dark threads with light specks, as the camera's sharpening shows it. */
const woven = (x: number, y: number): [number, number, number] => {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  const g = 120 * (s - Math.floor(s)) ** 2;
  return [g, g, g];
};

const yellow = (card: Partial<SyntheticCard> = {}, columnWidth = 72) =>
  syntheticCard(
    {
      punches: [],
      width: 1040,
      height: 1280,
      columnWidth,
      header: 0,
      printedRings: false,
      paper: 250,
      paperColour: [0.95, 0.88, 0.2],
      columnShare: 0.82,
      noise: 3,
      mat: 4,
      edges,
      ...card,
    },
    reader,
  );

describe('a pale section column on coloured paper', () => {
  it('is found at the Scan desk, at each size a card is seen', () => {
    const reference = drawnBlankReference(reader, { rings: false });
    for (const columnWidth of [56, 64, 72, 80]) {
      const r = readCard(yellow({}, columnWidth), reader, reference);
      expect(r.ok, `column ${columnWidth} px wide`).toBe(true);
    }
  });

  it('never gives a score that saves without a person', () => {
    const scores = [0, 1, 2, 3, 5, 0, 1, 2, 3, 5];
    const frame = yellow({ punches: scores.map((s) => [s]) });
    const r = readCard(frame, reader, drawnBlankReference(reader, { rings: false }));
    if (!r.ok) throw new Error(r.reason);
    expect(r.card.rows.every((row) => row.flag !== undefined)).toBe(true);
    const probable = r.card.rows.filter((row) => row.flag === PROBABLE);
    expect(probable.length).toBeGreaterThan(0);
    for (const row of probable) expect(row.value).toBe(scores[row.section - 1]);
  });

  it('is set up at its own width on a mat whose weave shows', () => {
    const r = readBlankLayout(yellow({ background: woven, shade: 0.3 }));
    if (!r.ok) throw new Error(r.problem);
    expect(r.layout.rows).toBe(10);
    const width = (edges.left + edges.right) * unit;
    expect(Math.abs(r.layout.card.width_mm - width)).toBeLessThan(3);
  });
});
