import { describe, expect, it } from 'vitest';
import { readCard, REGIONAL_16, type CardReading } from './reader.js';
import { emptyMat } from './mat.js';
import { syntheticCard, syntheticLitMat, type SyntheticCard } from './synthetic.js';

// Synthetic cards only (invented scores, drawn in code). The VIC card's black column is glossy:
// under the document camera's light a band of it shows grey, so no one threshold finds the whole
// column, and a hole punched beside it can join it in the shrunk picture. Real card photos are
// checked on the scorer's laptop, never committed.

const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 2, 0, 2];
const values = (c: CardReading) => c.rows.map((r) => r.value);

/** A band of glare across the column, from row `from` to row `to`, lifting it to `share` of paper. */
function glare(from: number, to: number, share: number) {
  const p = REGIONAL_16.pitch;
  return { columnGlare: { from: from * p, to: to * p, share, fade: 0.6 * p } };
}

function read(card: SyntheticCard): CardReading {
  const r = readCard(syntheticCard(card));
  if (!r.ok) throw new Error(`no card: ${r.reason}`);
  return r.card;
}

describe('the glossy VIC card under the camera light', () => {
  it.each([
    ['a band across the middle', glare(5, 10, 0.4)],
    ['a band near the top', glare(11, 15, 0.38)],
    ['a long band, tilted card', { ...glare(3, 13, 0.35), angle: -6 }],
  ])('reads every row through glare on the column: %s', (_name, extra) => {
    const card = read({ punches: scores.map((s) => [s]), ...extra });
    expect(values(card)).toEqual(scores);
    expect(card.rows.every((r) => !r.flag)).toBe(true);
  });

  it('reads it with the 1s and 2s punched hard against the column, through glare', () => {
    // 1 is left of the column and 2 right of it: each hole moved half a hole towards it.
    const holeOffsets = scores.map((s) =>
      s === 1 ? { du: 0, dv: 0.12 } : s === 2 ? { du: 0, dv: -0.12 } : undefined,
    );
    const card = read({ punches: scores.map((s) => [s]), holeOffsets, ...glare(4, 9, 0.4) });
    expect(values(card)).toEqual(scores);
  });

  it('never scores a missed section through glare: it is flagged', () => {
    const missed = scores.map((s, i) => (i === 7 ? [] : [s]));
    const card = read({ punches: missed, ...glare(5, 10, 0.4) });
    expect(card.rows[7]?.value).toBeNull();
    expect(card.rows[7]?.flag).toBeTruthy();
    expect(values(card).filter((v, i) => i !== 7)).toEqual(scores.filter((_, i) => i !== 7));
  });

  it('never reads a glared 15-row card as the 16-row type', () => {
    const fifteen = { ...REGIONAL_16, rows: 15 };
    const truth = scores.slice(0, 15);
    for (const band of [glare(5, 10, 0.4), glare(10, 14, 0.38)]) {
      const r = readCard(syntheticCard({ punches: truth.map((s) => [s]), ...band }, fifteen));
      expect(r.ok).toBe(false);
    }
  }, 60_000);

  it.each([
    ['across the middle', glare(5, 10, 0.6)],
    ['over the top rows and the header', glare(10, 17, 0.7)],
    ['over the bottom rows', glare(0, 7, 0.6)],
    ['near the top, tilted card', { ...glare(11, 15, 0.7), angle: 4 }],
  ])('follows the column where strong glare hides a stretch of it (#445): %s', (_name, extra) => {
    const card = read({ punches: scores.map((s) => [s]), ...extra });
    expect(values(card)).toEqual(scores);
    expect(card.rows.every((r) => !r.flag)).toBe(true);
  });

  it('never reads another row count as the 16-row type through strong glare (#445)', () => {
    for (const rows of [14, 15, 17]) {
      const punches = Array.from({ length: rows }, (_, i) => [scores[i % 16] ?? 0]);
      for (const band of [glare(5, 10, 0.6), glare(10, rows + 1, 0.7), glare(0, 7, 0.6)]) {
        const r = readCard(syntheticCard({ punches, ...band }, { ...REGIONAL_16, rows }));
        expect(r.ok).toBe(false);
      }
    }
  }, 60_000);

  it('still says there is no card on the empty mat, never that one is cut off', () => {
    const mat = syntheticLitMat({ noise: 6, seed: 2 });
    expect(emptyMat(mat).onMat).toBe(true);
    const r = readCard(mat);
    expect(r).toMatchObject({ ok: false });
    expect(r.ok ? null : r.reason).not.toBe('CARD_CUT_OFF');
  });
});
