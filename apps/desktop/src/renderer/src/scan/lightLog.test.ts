import { describe, expect, it } from 'vitest';
import {
  DeskPace,
  FLICKER_STEP,
  LIGHT_LOG_GAP_MS,
  LIGHT_LOG_MS,
  LightLog,
  lightRanges,
  lightSettings,
  meanLevel,
} from './lightLog';

const auto = { exposureMode: 'continuous', exposureTime: 156 };

describe("the camera's light, logged", () => {
  it('takes only the light settings from what a camera can do (#595)', () => {
    const exposureTime = { min: 1, max: 10_000, step: 1 };
    expect(lightRanges({ exposureTime, zoom: { min: 1, max: 3 }, deviceId: 'abc' })).toEqual({
      exposureTime,
    });
  });

  it('logs at the first frame, then every two minutes, with the levels since the last line', () => {
    const log = new LightLog();
    const first = log.push(150, false, 0, auto);
    expect(first).toMatchObject({ why: 'start', frames: 1, settings: auto, seconds: 0 });
    let last = null;
    // Four frames a second, a steady 150 with one flicker to 170 and back.
    for (let t = 250; t <= LIGHT_LOG_MS; t += 250) {
      const level = t === 10_000 ? 170 : 150;
      const r = log.push(level, false, t, auto);
      if (r) last = r;
      else expect(t).toBeLessThan(LIGHT_LOG_MS);
    }
    expect(last).toMatchObject({
      why: 'every',
      frames: LIGHT_LOG_MS / 250,
      level: { min: 150, max: 170 },
      flickers: 2,
      biggestStep: 20,
      seconds: LIGHT_LOG_MS / 1000,
    });
    expect(last?.level?.mean).toBeCloseTo(150, 0);
  });

  it("doesn't count a hand or a card moving as flicker, nor a small change", () => {
    const log = new LightLog();
    log.push(150, false, 0, auto);
    log.push(100, true, 250, auto);
    log.push(150, true, 500, auto);
    log.push(150 + FLICKER_STEP - 1, false, 750, auto);
    const r = log.push(150, false, LIGHT_LOG_MS, auto);
    expect(r?.flickers).toBe(0);
    expect(r?.biggestStep).toBe(FLICKER_STEP - 1);
  });

  it('logs sooner when the settings change, but not more often than the gap', () => {
    const log = new LightLog();
    log.push(150, false, 0, auto);
    const shorter = { ...auto, exposureTime: 78 };
    expect(log.push(150, false, LIGHT_LOG_GAP_MS - 1, shorter)).toBeNull();
    expect(log.push(150, false, LIGHT_LOG_GAP_MS, shorter)).toMatchObject({
      why: 'changed',
      settings: shorter,
    });
    // Same settings again: nothing until the two minutes.
    expect(log.push(150, false, LIGHT_LOG_GAP_MS * 2, shorter)).toBeNull();
  });

  it('keeps only the known settings, as numbers and short words', () => {
    expect(
      lightSettings({
        exposureMode: 'manual',
        exposureTime: 39.0625001,
        brightness: 12,
        whiteBalanceMode: 'not a mode, a sentence',
        deviceId: 'abc',
        zoom: 2,
        frameRate: Number.POSITIVE_INFINITY,
      }),
    ).toEqual({ exposureMode: 'manual', exposureTime: 39.063, brightness: 12 });
  });

  it("measures a picture's level as the mean of its cells", () => {
    expect(meanLevel(new Float32Array([100, 200]))).toBe(150);
    expect(meanLevel([])).toBe(0);
  });
});

describe("the scan desk's pace, logged with the light (#413)", () => {
  it('says the frames, slow frames, cards and save times since it was last taken', () => {
    const pace = new DeskPace();
    for (const ms of [20, 30, 400, 30]) pace.frame(ms, ms / 10);
    pace.saved(80);
    pace.saved(120);
    pace.lifted(500);
    pace.lifted(700);
    pace.swapped();
    expect(pace.take()).toEqual({
      frames: 4,
      loopMs: { mean: 120, max: 400 },
      screenMs: { mean: 12, max: 40 },
      slowFrames: 1,
      cards: 2,
      saveMs: { mean: 100, max: 120 },
      liftMs: { mean: 600, max: 700 },
      swaps: 1,
    });
    expect(pace.take()).toEqual({
      frames: 0,
      loopMs: null,
      screenMs: null,
      slowFrames: 0,
      cards: 0,
      saveMs: null,
      liftMs: null,
      swaps: 0,
    });
  });
});
