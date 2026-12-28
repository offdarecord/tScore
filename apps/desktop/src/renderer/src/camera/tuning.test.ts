import { describe, expect, it } from 'vitest';
import { compareForTuning, type CardStep } from '@tscore/vision';
import {
  appliedSettings,
  deleteSetup,
  dismissSetup,
  failedStep,
  failedWhy,
  isDismissed,
  loadSetup,
  loadSetups,
  notNowCameras,
  resultOf,
  saveNotNow,
  saveSetup,
  SETUP_KEY,
  usbId,
  type CameraSetupRecord,
} from './setupStore';
import {
  adviceFor,
  autoSettings,
  compareTuned,
  exposureFixed,
  preferSettings,
  lightAtEnd,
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
  it('tries every control the camera reports, across its range, leaving autofocus on', () => {
    const plan = tuningPlan(CAPS, [
      { width: 3264, height: 2448 },
      { width: 2592, height: 1944 },
    ]);
    // A camera that focuses itself isn't given a fixed focus (#296).
    expect(plan.map((p) => p.control)).toEqual([
      'size',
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

  it('tunes the focus only of a camera without autofocus: coarsely, then finely (#296)', () => {
    const { focusMode: _modes, ...rest } = CAPS;
    void _modes;
    const plan = tuningPlan({ ...rest, focusMode: ['manual'] });
    const focus = plan.find((p) => p.control === 'focus');
    expect(focus?.slow).toBe(true);
    expect(focus?.options).toEqual(
      [0, 256, 512, 767, 1023].map((d) => ({ focusMode: 'manual', focusDistance: d })),
    );
    expect(focus?.refine?.({ focusMode: 'manual', focusDistance: 256 })).toEqual(
      [192, 128, 320, 384].map((d) => ({ focusMode: 'manual', focusDistance: d })),
    );
    expect(focus?.refine?.({ focusMode: 'manual', focusDistance: 0 })).toEqual(
      [64, 128].map((d) => ({ focusMode: 'manual', focusDistance: d })),
    );
    expect(focus?.refine?.({ focusMode: 'continuous' })).toEqual([]);
  });

  it('knows a camera’s own automatic settings, for a reset (#296)', () => {
    expect(autoSettings(CAPS)).toEqual({
      focusMode: 'continuous',
      exposureMode: 'continuous',
      whiteBalanceMode: 'continuous',
    });
    expect(autoSettings({ focusMode: ['manual'], exposureMode: ['continuous'] })).toEqual({
      exposureMode: 'continuous',
    });
    expect(autoSettings({})).toEqual({});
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

  it('says how far it has got: only up, and all the way to the end', async () => {
    // Focus tuned too, whose finer settings aren't known beforehand.
    const plan = tuningPlan({ ...CAPS, focusMode: ['manual'] });
    expect(plan.some((p) => p.refine)).toBe(true);
    const shares: number[] = [];
    await tune(plan, { contrast: 50 }, look, better, {
      progress: (done, total) => shares.push(done / total),
    });
    expect(shares[0]).toBeGreaterThan(0);
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
    expect(shares.at(-1)).toBe(1);
    // No big jumps: each setting tried moves it a little.
    const jumps = shares.slice(1).map((s, i) => s - (shares[i] ?? 0));
    expect(Math.max(...jumps)).toBeLessThan(0.2);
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

  it('searches finely around the best focus distance, settling longer for it (#296)', async () => {
    const plan = tuningPlan({
      focusMode: ['manual'],
      focusDistance: { min: 0, max: 1000, step: 1 },
    });
    // Sharpest at 300: between the coarse steps 250 and 500.
    const changes: (boolean | undefined)[] = [];
    const r = await tune(
      plan,
      { focusMode: 'manual', focusDistance: 1000 },
      (s, changed) => {
        changes.push(changed?.slow);
        return Promise.resolve({ blur: Math.abs(Number(s['focusDistance']) - 300) });
      },
      (a, b) => a.blur - b.blur,
    );
    expect(r.settings).toEqual({ focusMode: 'manual', focusDistance: 313 });
    expect(changes[0]).toBeUndefined();
    expect(changes.slice(1).every((s) => s === true)).toBe(true);
  });

  it('doesn’t try the settings it has again, whatever their order', async () => {
    const plan = tuningPlan(CAPS).filter((p) => p.control === 'contrast');
    let looks = 0;
    await tune(
      plan,
      { contrast: 50, focusMode: 'continuous' },
      () => Promise.resolve(++looks),
      () => 0,
    );
    expect(looks).toBe(5);
  });

  it('keeps what was there when an option is no better, only as good', async () => {
    const plan = tuningPlan(CAPS).filter((p) => p.control === 'contrast');
    const r = await tune(
      plan,
      { contrast: 50 },
      () => Promise.resolve({ column: 0.3 }),
      (a, b) => a.column - b.column,
    );
    expect(r.settings).toEqual({ contrast: 50 });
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

  const failed: CameraSetupRecord = {
    name: 'Camera A (1111:2222)',
    usb: '1111:2222',
    result: 'failed',
    steps: { mat: true, card: false },
    at: '2026-12-07T10:00:00.000Z',
    settings: { focusMode: 'manual', focusDistance: 256 },
    problems: ['blurred'],
  };

  it('applies a check’s settings only once its blank card step passed with them (#296, #323)', () => {
    // The blank card step failed: the camera keeps its own settings.
    expect(appliedSettings(failed)).toEqual({});
    expect(appliedSettings({ ...failed, result: 'unfinished', steps: { mat: true } })).toEqual({});
    expect(appliedSettings(null)).toEqual({});
    // It passed: its settings are applied, whatever the empty mat and test card steps did.
    const tuned = { ...failed, problems: [] };
    expect(
      appliedSettings({ ...tuned, result: 'passed', steps: { mat: true, card: true, test: true } }),
    ).toEqual(failed.settings);
    expect(
      appliedSettings({ ...tuned, result: 'failed', steps: { mat: false, card: true } }),
    ).toEqual(failed.settings);
    expect(
      appliedSettings({
        ...tuned,
        result: 'failed',
        steps: { mat: true, card: true, test: false },
      }),
    ).toEqual(failed.settings);
    expect(
      appliedSettings({ ...tuned, result: 'unfinished', steps: { mat: true, card: true } }),
    ).toEqual(failed.settings);
  });

  it('says which step didn’t pass, and why (#296)', () => {
    expect(failedWhy(failed)).toBe('blurred');
    expect(failedWhy({ ...failed, problems: ['noColumn'] })).toBe('columnGrey');
    expect(failedWhy({ ...failed, problems: [] })).toBe('card');
    expect(failedWhy({ ...failed, steps: { mat: false } })).toBe('mat');
    expect(failedWhy({ ...failed, steps: { mat: true, card: true, test: false } })).toBe('test');
    expect(failedWhy({ ...failed, result: 'passed' })).toBeNull();
  });

  it('forgets one camera’s check on a reset (#296)', () => {
    const store = memory();
    saveSetup(store, 'A', failed);
    saveSetup(store, 'B', { ...failed, name: 'B' });
    deleteSetup(store, 'A');
    expect(Object.keys(loadSetups(store))).toEqual(['B']);
  });

  it('hides a dismissed result until the camera is checked again, per camera (#297)', () => {
    const store = memory();
    saveSetup(store, 'A', failed);
    saveSetup(store, 'B', { ...failed, name: 'B' });
    dismissSetup(store, 'A');
    expect(isDismissed(loadSetup(store, 'A') ?? failed)).toBe(true);
    expect(isDismissed(loadSetup(store, 'B') ?? failed)).toBe(false);
    // A new check, passed or failed, has a new time: shown again.
    saveSetup(store, 'A', { ...failed, at: '2026-12-08T09:00:00.000Z' });
    expect(isDismissed(loadSetup(store, 'A') ?? failed)).toBe(false);
    dismissSetup(store, 'C');
    expect(loadSetup(store, 'C')).toBeNull();
  });

  it('remembers "Not now" for a camera on this laptop (#297)', () => {
    const store = memory();
    expect(notNowCameras(store)).toEqual([]);
    saveNotNow(store, 'A');
    saveNotNow(store, 'A');
    saveNotNow(store, 'B');
    expect(notNowCameras(store)).toEqual(['A', 'B']);
  });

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

describe('tuning prefers what follows the light, and the larger picture (#325)', () => {
  const caps = {
    exposureMode: ['manual', 'continuous'],
    exposureTime: { min: 1, max: 1250, step: 1 },
    brightness: { min: -64, max: 64, step: 1 },
    whiteBalanceMode: ['manual', 'continuous'],
    colorTemperature: { min: 2800, max: 6500, step: 10 },
  };
  const prefer = preferSettings(caps);
  /** Every picture as good as every other. */
  const same = () => Promise.resolve({ score: 1 });
  const tie = () => 0;

  it('keeps automatic exposure and white balance when manual ones are no better', async () => {
    const plan = tuningPlan(caps).filter((p) => ['exposure', 'whiteBalance'].includes(p.control));
    // Started from what an earlier run left on the camera: manual, at the ends of the ranges.
    const start = {
      exposureMode: 'manual',
      exposureTime: 1250,
      whiteBalanceMode: 'manual',
      colorTemperature: 2800,
    };
    const r = await tune(plan, start, same, tie, { prefer });
    expect(r.settings).toEqual({ exposureMode: 'continuous', whiteBalanceMode: 'continuous' });
    expect(exposureFixed(r.settings)).toBe(false);
  });

  it('keeps a manual exposure only when clearly better, and says so', async () => {
    const plan = tuningPlan(caps).filter((p) => p.control === 'exposure');
    const r = await tune(
      plan,
      { exposureMode: 'continuous' },
      (s) => Promise.resolve({ score: s['exposureTime'] === 313 ? 0 : 1 }),
      (a, b) => a.score - b.score,
      { prefer },
    );
    expect(r.settings).toEqual({ exposureMode: 'manual', exposureTime: 313 });
    expect(exposureFixed(r.settings)).toBe(true);
  });

  it('keeps a value off the end of its range when it reads as well', async () => {
    const plan = tuningPlan(caps).filter((p) => p.control === 'brightness');
    const r = await tune(plan, { brightness: -64 }, same, tie, { prefer });
    expect(r.settings['brightness']).not.toBe(-64);
    expect(r.settings['brightness']).not.toBe(64);
  });

  it('keeps the largest picture when the card reads as well', async () => {
    const plan = tuningPlan({}, [
      { width: 3264, height: 2448 },
      { width: 2592, height: 1944 },
      { width: 1920, height: 1440 },
    ]);
    const r = await tune(plan, { width: 2592, height: 1944 }, same, tie, { prefer });
    expect(r.settings).toEqual({ width: 3264, height: 2448 });
  });

  it('a clearly better picture still wins over a preference', async () => {
    const plan = tuningPlan({}, [
      { width: 3264, height: 2448 },
      { width: 2592, height: 1944 },
    ]);
    const r = await tune(
      plan,
      { width: 3264, height: 2448 },
      (s) => Promise.resolve({ score: s['width'] === 2592 ? 0 : 1 }),
      (a, b) => a.score - b.score,
      { prefer },
    );
    expect(r.settings).toEqual({ width: 2592, height: 1944 });
  });
});

describe('tuning prefers a short exposure, to freeze a swaying camera (#397)', () => {
  const caps = {
    exposureMode: ['manual', 'continuous'],
    exposureTime: { min: 1, max: 1250, step: 1 },
  };
  const plan = tuningPlan(caps).filter((p) => p.control === 'exposure');
  /** The blank card as a pretend camera shows it: the column darker the longer the exposure. */
  const blank = (column: number, clipped = false): CardStep => ({
    ok: !clipped && column <= 0.65,
    measures: {
      mat: 10,
      paper: 200,
      matShare: 0.05,
      columnShare: column,
      card: null,
      sharpness: 0.6,
    },
    card: null,
    clipped: clipped ? 0.1 : 0,
    column: {
      value: column,
      mark: 0.65,
      most: true,
      state: column > 0.65 ? 'fail' : column > 0.85 * 0.65 ? 'near' : 'good',
    },
    problems: [
      ...(clipped ? [{ kind: 'clipped' as const, share: 0.1 }] : []),
      ...(column > 0.65 ? [{ kind: 'columnGrey' as const, share: column, mark: 0.65 }] : []),
    ],
    notes: [],
  });
  const camera = (s: Record<string, number | string>) => {
    if (s['exposureMode'] !== 'manual') return Promise.resolve(blank(0.6));
    const t = Number(s['exposureTime']);
    // Too short: the paper dark, the column grey against it. Too long: the paper clipped.
    if (t < 100) return Promise.resolve(blank(0.9));
    if (t > 1000) return Promise.resolve(blank(0.1, true));
    return Promise.resolve(blank(0.4 - t / 4000));
  };

  it('keeps the shorter of two fixed exposures that both read the card clearly', async () => {
    const r = await tune(plan, { exposureMode: 'continuous' }, camera, compareTuned, {
      prefer: preferSettings(caps),
    });
    // 313, 626 and 938 all show a clearly dark column: the shortest is kept.
    expect(r.settings).toEqual({ exposureMode: 'manual', exposureTime: 313 });
    // Judged by the column alone, the longest that doesn't clip would have been kept.
    const darkest = await tune(
      plan,
      { exposureMode: 'continuous' },
      camera,
      (a, b) => compareForTuning(a, b),
      { prefer: preferSettings(caps) },
    );
    expect(darkest.settings).toEqual({ exposureMode: 'manual', exposureTime: 938 });
  });

  it('still keeps a longer exposure when the shorter one doesn’t read the card clearly', async () => {
    // 313 shows the column only near its pass mark; 626 clearly dark; the rest grey.
    const near = (s: Record<string, number | string>) => {
      const t = Number(s['exposureTime'] ?? 0);
      return Promise.resolve(t === 313 ? blank(0.6) : t === 626 ? blank(0.3) : blank(0.9));
    };
    const r = await tune(plan, { exposureMode: 'continuous' }, near, compareTuned, {
      prefer: preferSettings(caps),
    });
    expect(r.settings).toEqual({ exposureMode: 'manual', exposureTime: 626 });
  });

  it('prefers the shorter fixed exposure when two are as good, after automatic exposure', () => {
    const prefer = preferSettings(caps);
    const fixed = (t: number) => ({ exposureMode: 'manual', exposureTime: t });
    expect(prefer(fixed(313), fixed(625))).toBeLessThan(0);
    expect(prefer(fixed(625), fixed(313))).toBeGreaterThan(0);
    expect(prefer({ exposureMode: 'continuous' }, fixed(313))).toBeLessThan(0);
  });
});

describe('the failed step, named (#325)', () => {
  const failed: CameraSetupRecord = {
    name: 'Example document camera (1234:abcd)',
    usb: '1234:abcd',
    result: 'failed',
    steps: { mat: false },
    at: '2026-12-08T10:00:00.000Z',
    settings: {},
    matProblems: ['notFilling'],
  };

  it('says what was wrong with the mat', () => {
    expect(failedWhy(failed)).toBe('matNotFilling');
    expect(failedWhy({ ...failed, matProblems: ['shadow'] })).toBe('matShadow');
    expect(failedWhy({ ...failed, matProblems: [] })).toBe('mat');
  });

  it('names the step each reason belongs to', () => {
    expect(failedStep('matShiny')).toBe('mat');
    expect(failedStep('blurred')).toBe('card');
    expect(failedStep('test')).toBe('test');
  });
});

describe('lightAtEnd (#326)', () => {
  const caps = {
    brightness: { min: -64, max: 64, step: 1 },
    exposureCompensation: { min: -2, max: 2, step: 0.5 },
  };

  it('says the brightness kept at the bottom of its range needs the camera’s − button', () => {
    expect(lightAtEnd({ brightness: -64, contrast: 50 }, caps)).toBe('bright');
  });

  it('says the top needs its + button, for exposure compensation too', () => {
    expect(lightAtEnd({ exposureCompensation: 2 }, caps)).toBe('dark');
  });

  it('says nothing inside the range, or for a control the camera has no range for', () => {
    expect(lightAtEnd({ brightness: -63 }, caps)).toBeNull();
    expect(lightAtEnd({ brightness: -64 }, {})).toBeNull();
    expect(lightAtEnd({}, caps)).toBeNull();
  });
});
