import { describe, expect, it } from 'vitest';
import { loadSetup, loadSetups, resultOf, saveSetup, SETUP_KEY, usbId } from './setupStore';
import {
  adviceFor,
  hasControls,
  sizeOf,
  toConstraints,
  tune,
  tuningPlan,
  type Capabilities,
} from './tuning';

/** A document camera's capabilities, as Chrome reports them for a UVC camera. */
const CAPS: Capabilities = {
  width: { min: 1, max: 3264 },
  height: { min: 1, max: 2448 },
  contrast: { min: 0, max: 100, step: 1 },
  sharpness: { min: 0, max: 7, step: 1 },
  brightness: { min: -64, max: 64, step: 1 },
  exposureMode: ['manual', 'continuous'],
  exposureTime: { min: 1, max: 5000, step: 1 },
  whiteBalanceMode: ['manual', 'continuous'],
  colorTemperature: { min: 2800, max: 6500, step: 10 },
  focusMode: ['manual', 'continuous'],
  focusDistance: { min: 0, max: 1023, step: 1 },
};

describe('the tuning plan', () => {
  it('tries every control the camera reports, across its range', () => {
    const plan = tuningPlan(CAPS, [
      { width: 3264, height: 2448 },
      { width: 2592, height: 1944 },
    ]);
    expect(plan.map((p) => p.control)).toEqual([
      'size',
      'focus',
      'exposure',
      'brightness',
      'contrast',
      'sharpness',
      'whiteBalance',
    ]);
    const contrast = plan.find((p) => p.control === 'contrast');
    expect(contrast?.options).toEqual([0, 25, 50, 75, 100].map((contrast) => ({ contrast })));
    // On the camera's own steps.
    expect(plan.find((p) => p.control === 'sharpness')?.options).toEqual(
      [0, 2, 4, 5, 7].map((sharpness) => ({ sharpness })),
    );
    expect(plan.find((p) => p.control === 'exposure')?.options[0]).toEqual({
      exposureMode: 'continuous',
    });
    expect(plan.find((p) => p.control === 'exposure')?.options[1]).toEqual({
      exposureMode: 'manual',
      exposureTime: 1,
    });
    expect(hasControls(plan)).toBe(true);
  });

  it('has nothing to tune on a camera with no controls (the size aside)', () => {
    const plan = tuningPlan({ width: { max: 1920 }, height: { max: 1080 } }, [
      { width: 1920, height: 1080 },
      { width: 1280, height: 720 },
    ]);
    expect(plan.map((p) => p.control)).toEqual(['size']);
    expect(hasControls(plan)).toBe(false);
    expect(tuningPlan({})).toEqual([]);
  });

  it('uses exposure compensation when there is no manual exposure', () => {
    const plan = tuningPlan({ exposureCompensation: { min: -2, max: 2, step: 0.5 } });
    expect(plan[0]?.options).toEqual([-2, -1, 0, 1, 2].map((c) => ({ exposureCompensation: c })));
  });

  it('asks for each control in its own set, so one refused stops none of the others', () => {
    expect(
      toConstraints({
        width: 2592,
        height: 1944,
        contrast: 75,
        exposureMode: 'manual',
        exposureTime: 200,
      }),
    ).toEqual({
      width: { ideal: 2592 },
      height: { ideal: 1944 },
      advanced: [{ contrast: 75 }, { exposureMode: 'manual', exposureTime: 200 }],
    });
    expect(toConstraints({})).toEqual({});
    expect(sizeOf({ width: 1920, height: 1080, contrast: 3 })).toEqual({
      width: 1920,
      height: 1080,
    });
  });
});

describe('tuning', () => {
  /**
   * A pretend camera: its column shows grey at low contrast, darker as contrast rises, but
   * clipped white (bad) at the top; sharpest at sharpness 2. Lower scores are better.
   */
  const look = (s: Record<string, number | string>) => {
    const contrast = Number(s['contrast'] ?? 50);
    const sharpness = Number(s['sharpness'] ?? 4);
    return Promise.resolve({
      clipped: contrast >= 100,
      column: 0.7 - contrast / 200,
      sharp: 1 - Math.abs(sharpness - 2) / 10,
    });
  };
  type Seen = Awaited<ReturnType<typeof look>>;
  const better = (a: Seen, b: Seen) =>
    Number(a.clipped) - Number(b.clipped) ||
    (Math.abs(a.column - b.column) > 0.02 ? a.column - b.column : b.sharp - a.sharp);

  it('keeps the darkest column without clipping, then the sharpest card', async () => {
    const plan = tuningPlan(CAPS).filter((p) => ['contrast', 'sharpness'].includes(p.control));
    const tried: string[] = [];
    const r = await tune(plan, {}, look, better, {
      trying: (control, option) => tried.push(`${control} ${JSON.stringify(option)}`),
    });
    expect(r.settings).toEqual({ contrast: 75, sharpness: 2 });
    expect(r.seen?.clipped).toBe(false);
    expect(r.seen?.column).toBeCloseTo(0.325);
    expect(r.tried).toBe(11);
    expect(tried[0]).toBe('contrast {"contrast":0}');
  });

  it('keeps the camera as it was when nothing is better, and skips a size giving no picture', async () => {
    const plan = tuningPlan({}, [
      { width: 3264, height: 2448 },
      { width: 1920, height: 1080 },
    ]);
    const r = await tune(
      plan,
      { width: 1920, height: 1080 },
      (s) => Promise.resolve(s['width'] === 3264 ? null : { column: 0.2 }),
      (a, b) => a.column - b.column,
    );
    expect(r.settings).toEqual({ width: 1920, height: 1080 });
  });

  it('stops when asked', async () => {
    let n = 0;
    const r = await tune(tuningPlan(CAPS), {}, look, better, { stopped: () => ++n > 2 });
    expect(r.tried).toBeLessThan(4);
  });

  it('says which Windows camera settings to change when it can’t tune', () => {
    expect(adviceFor([{ kind: 'columnGrey' }])).toEqual(['raiseContrast', 'lowerBrightness']);
    expect(adviceFor([{ kind: 'clipped' }, { kind: 'blurred' }])).toEqual([
      'lowerBrightness',
      'focus',
    ]);
    expect(adviceFor([{ kind: 'shadow' }])).toEqual([]);
  });
});

describe('the saved check, per camera', () => {
  const memory = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    };
  };

  it('finds the USB id in a camera’s name', () => {
    expect(usbId('USB Document Camera (2bcf:38C4)')).toBe('2bcf:38c4');
    expect(usbId('Integrated Webcam')).toBeNull();
  });

  it('passes a camera only when all three steps passed', () => {
    expect(resultOf({ mat: true, card: true, test: true })).toBe('passed');
    expect(resultOf({ mat: true, card: false })).toBe('failed');
    expect(resultOf({ mat: true })).toBe('unfinished');
  });

  it('keeps each camera’s result and settings, and ignores anything unreadable', () => {
    const store = memory();
    expect(loadSetup(store, 'A')).toBeNull();
    const record = {
      name: 'Camera A (1111:2222)',
      usb: '1111:2222',
      result: 'passed' as const,
      steps: { mat: true, card: true, test: true },
      at: '2026-12-05T10:00:00.000Z',
      settings: { contrast: 75 },
    };
    saveSetup(store, 'A', record);
    saveSetup(store, 'B', { ...record, name: 'B', result: 'failed' });
    expect(loadSetup(store, 'A')).toEqual(record);
    expect(Object.keys(loadSetups(store))).toEqual(['A', 'B']);
    store.setItem(SETUP_KEY, JSON.stringify({ A: record, C: { name: 3 } }));
    expect(Object.keys(loadSetups(store))).toEqual(['A']);
    store.setItem(SETUP_KEY, 'not json');
    expect(loadSetups(store)).toEqual({});
  });
});
