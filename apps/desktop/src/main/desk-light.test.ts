import { describe, expect, it } from 'vitest';
import { cardPictureLine, deskLightLine } from './desk-light';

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
          liftMs: { mean: 600, max: 800, note: 'a name' },
          swaps: 1,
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
        liftMs: { mean: 600, max: 800 },
        swaps: 1,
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

  it('says at the start what the camera lets tScore change, and nothing else about it', () => {
    const can = {
      brightness: { min: -64, max: 64, step: 1, note: 'a name' },
      exposureTime: { min: 1, max: 10_000 },
      exposureMode: ['manual', 'continuous', 'a name, with spaces', 7],
      contrast: { min: 'low', max: 'high' },
      zoom: { min: 1, max: 3 },
      deviceId: 'abc',
    };
    expect(deskLightLine({ why: 'start', can })?.can).toEqual({
      brightness: { min: -64, max: 64, step: 1 },
      exposureTime: { min: 1, max: 10_000 },
      exposureMode: ['manual', 'continuous'],
    });
    // A camera that says it has none: an empty list, not a missing one.
    expect(deskLightLine({ why: 'start', can: {} })?.can).toEqual({});
    expect(deskLightLine({ why: 'every', can })).not.toHaveProperty('can');
  });
});

describe("a scanned card's tries and light, for the log (#595)", () => {
  it('keeps the numbers', () => {
    expect(cardPictureLine({ labelTries: 4, paper: { level: 189, flat: 0.45 } })).toEqual({
      labelTries: 4,
      paper: { level: 189, flat: 0.45 },
    });
  });

  it('keeps the rows its frames differed on, as whole numbers', () => {
    const framesDiffer = { outvoted: [4, 'a name', 2.5], between: [2] };
    expect(cardPictureLine({ framesDiffer } as never)).toEqual({ outvoted: [4], between: [2] });
    expect(cardPictureLine({ framesDiffer: { outvoted: [], between: [] } })).toEqual({});
  });

  it('leaves out what is missing or not a number', () => {
    expect(cardPictureLine({})).toEqual({});
    const odd = { labelTries: 'a name', paper: { level: 189, flat: 'a name' } };
    expect(cardPictureLine(odd as never)).toEqual({});
  });
});
