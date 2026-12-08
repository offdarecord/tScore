import { describe, expect, it } from 'vitest';
import { EMPTY_MATS, emptyMatFrame, emptyMatRun } from './empty-mats.js';
import { readCard } from './reader.js';
import { syntheticCard } from './synthetic.js';

// An empty mat is never "card cut off" (#328). Drawn mats and cards only.

describe('an empty light mat (#328)', () => {
  it('reads as no card in every frame, with shadows and a dark strip at the edge', () => {
    for (const r of emptyMatRun(4)) expect(r.said, r.mat).toEqual({ NO_CARD: 4 });
  }, 120_000);

  it('a dark strip at the edge of a grey-blue mat with the head shadow is no card', () => {
    const mat = EMPTY_MATS.find((m) => m.name.startsWith('grey-blue mat, a dark strip'))!;
    expect(readCard(emptyMatFrame(mat, 0))).toEqual({ ok: false, reason: 'NO_CARD' });
  });

  it('a card off the edge of the view is still cut off, on a dark or a mid-grey mat', () => {
    for (const mat of [28, 60]) {
      const r = readCard(
        syntheticCard({
          punches: [],
          width: 960,
          height: 720,
          columnWidth: 28,
          mat,
          at: { x: 0.5, y: 0.97 },
          angle: 90,
        }),
      );
      expect(r, `mat ${mat}`).toEqual({ ok: false, reason: 'CARD_CUT_OFF' });
    }
  });
});
