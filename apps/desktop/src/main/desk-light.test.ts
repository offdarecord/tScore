import { describe, expect, it } from 'vitest';
import { deskLightLine } from './desk-light';

describe("the scan desk's camera light line, for the log", () => {
  it('keeps the known settings and the levels', () => {
    expect(
      deskLightLine({
        camera: 'Doc cam',
        why: 'changed',
        adjusting: true,
        settings: { exposureMode: 'continuous', exposureTime: 156.25, brightness: 0, zoom: 3 },
        frames: 120,
        level: { min: 140.2, mean: 150, max: 171.5 },
        flickers: 7,
        biggestStep: 21.3,
        seconds: 30,
        pace: {
          frames: 120,
          loopMs: { mean: 40, max: 300 },
          screenMs: { mean: 5, max: 20 },
          slowFrames: 1,
          cards: 3,
          saveMs: null,
          rest: { restedMs: 90_000, woke: 2, missed: 0, stopped: false, note: 'a name' },
        },
      }),
    ).toEqual({
      camera: 'Doc cam',
      why: 'changed',
      adjusting: true,
      settings: { exposureMode: 'continuous', exposureTime: 156.25, brightness: 0 },
      frames: 120,
      level: { min: 140.2, mean: 150, max: 171.5 },
      flickers: 7,
      biggestStep: 21.3,
      seconds: 30,
      pace: {
        frames: 120,
        loopMs: { mean: 40, max: 300 },
        screenMs: { mean: 5, max: 20 },
        slowFrames: 1,
        cards: 3,
        saveMs: null,
        rest: { restedMs: 90_000, woke: 2, missed: 0, stopped: false },
      },
    });
  });

  it('drops anything else: long or odd words, non-numbers, an unknown reason', () => {
    expect(deskLightLine({ why: 'because' })).toBeNull();
    expect(deskLightLine(null)).toBeNull();
    const line = deskLightLine({
      why: 'start',
      camera: 'x'.repeat(500),
      settings: { exposureMode: 'a name, with spaces', exposureTime: Number.NaN, frameRate: '30' },
      level: { min: 1, mean: 'two', max: 3 },
    });
    expect(line?.camera).toHaveLength(120);
    expect(line?.settings).toEqual({});
    expect(line?.level).toBeNull();
    expect(line?.adjusting).toBe(false);
  });
});
