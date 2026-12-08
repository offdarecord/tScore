import { describe, expect, it } from 'vitest';
import { BENCH_CARDS, benchFrames } from './camera-bench.js';
import { LIGHT_DRIFTS, lightDriftRun } from './light-drift.js';

// The light-drift bench (#326): drawn cards only.

const frames = benchFrames(BENCH_CARDS[0]!, 24);
const brightening = LIGHT_DRIFTS[0]!;

describe('the light drifting through a run of cards (#326)', () => {
  it('reads every card with the desk adjusting the camera, stepping one way only', () => {
    const r = lightDriftRun(brightening, frames, true);
    expect(r.found).toBe(r.cards);
    expect(r.wrong).toBe(0);
    expect(r.steps.length).toBeGreaterThan(0);
    expect(r.reversals).toBe(0);
    // Turned down as the light brightened.
    expect(r.steps.every((s, i) => s < (i ? r.steps[i - 1]! : 0))).toBe(true);
  }, 60_000);

  it('loses cards without it, and never reads one wrong', () => {
    const r = lightDriftRun(brightening, frames, false);
    expect(r.found).toBeLessThan(r.cards);
    expect(r.wrong).toBe(0);
    expect(r.steps).toEqual([]);
  }, 60_000);
});
