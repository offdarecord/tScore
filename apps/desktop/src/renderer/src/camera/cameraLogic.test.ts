import { describe, expect, it } from 'vitest';
import {
  cameraKey,
  cameraSizes,
  fullFrame,
  loadRotation,
  looksCropped,
  pictureShape,
  readScale,
  realPicture,
  ROTATION_KEY,
  saveRotation,
  settleSize,
  sizeWords,
  turnedSize,
  waitForPicture,
  widescreen,
  type Size,
} from './cameraLogic';

function memory(): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

describe('camera rotation (#237)', () => {
  it('turns the picture size a quarter turn either way, and not for none or upside down', () => {
    const s = { width: 3264, height: 2448 };
    expect(turnedSize(s, 0)).toEqual(s);
    expect(turnedSize(s, 180)).toEqual(s);
    expect(turnedSize(s, 90)).toEqual({ width: 2448, height: 3264 });
    expect(turnedSize(s, 270)).toEqual({ width: 2448, height: 3264 });
  });

  it('scales by the longer side, never up', () => {
    expect(readScale({ width: 2560, height: 1920 }, 1280)).toBe(0.5);
    expect(readScale({ width: 1920, height: 2560 }, 1280)).toBe(0.5);
    expect(readScale({ width: 640, height: 480 }, 1280)).toBe(1);
    expect(readScale({ width: 0, height: 0 }, 1280)).toBe(1);
  });

  it('remembers each camera by its name, or its id when it has none', () => {
    const store = memory();
    expect(loadRotation(store, 'Desk camera')).toBe(0);
    saveRotation(store, 'Desk camera', 90);
    saveRotation(store, 'abc123', 270);
    expect(loadRotation(store, 'Desk camera')).toBe(90);
    expect(loadRotation(store, 'abc123')).toBe(270);
    expect(cameraKey({ deviceId: 'abc123', label: 'Desk camera' })).toBe('Desk camera');
    expect(cameraKey({ deviceId: 'abc123', label: '' })).toBe('abc123');
  });

  it('ignores a damaged or odd remembered value', () => {
    const store = memory();
    store.setItem(ROTATION_KEY, '{not json');
    expect(loadRotation(store, 'x')).toBe(0);
    store.setItem(ROTATION_KEY, JSON.stringify({ x: 45 }));
    expect(loadRotation(store, 'x')).toBe(0);
    store.setItem(ROTATION_KEY, '[1,2]');
    expect(loadRotation(store, 'x')).toBe(0);
  });
});

describe('the camera’s whole frame (#237)', () => {
  it('asks for the largest frame in the camera’s own shape', () => {
    expect(fullFrame({ width: { max: 3264 }, height: { max: 2448 } })).toEqual({
      width: 3264,
      height: 2448,
    });
    expect(fullFrame({ width: { max: 8192 }, height: { max: 6144 } })).toEqual({
      width: 4096,
      height: 3072,
    });
    expect(fullFrame({})).toBeNull();
    expect(fullFrame(undefined)).toBeNull();
  });

  it('spots a picture cut to a different shape from the whole frame', () => {
    const whole = { width: 2448, height: 3264 };
    expect(looksCropped({ width: 1920, height: 1080 }, whole)).toBe(true);
    expect(looksCropped({ width: 2448, height: 3264 }, whole)).toBe(false);
    expect(looksCropped({ width: 1224, height: 1632 }, whole)).toBe(false);
    expect(looksCropped({ width: 1920, height: 1080 }, null)).toBe(false);
  });

  it('tells a turned picture from one of another shape (#298)', () => {
    // A 3840 × 3120 camera, and a 4:3 one, sending widescreen: another shape, not a turn.
    expect(pictureShape({ width: 2560, height: 1440 }, { width: 3840, height: 3120 })).toBe(
      'wrongShape',
    );
    expect(pictureShape({ width: 2560, height: 1440 }, { width: 2592, height: 1944 })).toBe(
      'wrongShape',
    );
    // The whole frame turned a quarter: being rotated.
    expect(pictureShape({ width: 3120, height: 3840 }, { width: 3840, height: 3120 })).toBe(
      'turned',
    );
    expect(pictureShape({ width: 1944, height: 2592 }, { width: 2592, height: 1944 })).toBe(
      'turned',
    );
    // The same shape, smaller; no real picture; nothing asked.
    expect(pictureShape({ width: 1296, height: 972 }, { width: 2592, height: 1944 })).toBe('ok');
    expect(pictureShape({ width: 2, height: 2 }, { width: 2592, height: 1944 })).toBe('ok');
    expect(pictureShape({ width: 2560, height: 1440 }, null)).toBe('ok');
  });

  it('knows a widescreen picture either way up', () => {
    expect(widescreen({ width: 2560, height: 1440 })).toBe(true);
    expect(widescreen({ width: 1080, height: 1920 })).toBe(true);
    expect(widescreen({ width: 2592, height: 1944 })).toBe(false);
  });
});

/** A pretend camera's video: what it sends now, and whether it sends frames at all. */
function fakeVideo(size: { width: number; height: number }, sends = true) {
  const v = {
    videoWidth: size.width,
    videoHeight: size.height,
    readyState: sends ? 4 : 1,
    requestVideoFrameCallback(cb: (now: number, meta: { width: number; height: number }) => void) {
      const h = setTimeout(() => {
        if (sends) cb(0, { width: v.videoWidth, height: v.videoHeight });
      }, 5);
      return h as unknown as number;
    },
    cancelVideoFrameCallback(h: number) {
      clearTimeout(h);
    },
  };
  return v;
}

/**
 * A pretend camera whose track sends `works(size)`'s picture for each size asked: a tiny frame
 * when that size fails.
 */
function fakeCamera(works: (size: Size | null) => boolean) {
  const asked: (Size | null)[] = [];
  const tryOne = (size: Size | null) => {
    asked.push(size);
    const shows = works(size) ? (size ?? { width: 640, height: 480 }) : { width: 2, height: 2 };
    return waitForPicture(fakeVideo(shows), { wait: 60 });
  };
  return { asked, tryOne };
}

describe('stepping down when the largest size gives no picture (#273)', () => {
  const whole = { width: 3840, height: 3120 };

  it('tries the whole frame, then 2592 × 1944, then 1920 × 1080, then no size', () => {
    expect(cameraSizes(whole)).toEqual([
      whole,
      { width: 2592, height: 1944 },
      { width: 1920, height: 1080 },
      null,
    ]);
    // A camera standing tall is asked for the smaller sizes tall too.
    expect(cameraSizes({ width: 2448, height: 3264 })).toEqual([
      { width: 2448, height: 3264 },
      { width: 1944, height: 2592 },
      { width: 1080, height: 1920 },
      null,
    ]);
    // Only sizes smaller than the camera's own.
    expect(cameraSizes({ width: 1920, height: 1080 })).toEqual([
      { width: 1920, height: 1080 },
      null,
    ]);
    // A camera that doesn't say its sizes is asked for none.
    expect(cameraSizes(null)).toEqual([null]);
  });

  it('counts a picture only at a real size', () => {
    expect(realPicture({ width: 2, height: 2 })).toBe(false);
    expect(realPicture({ width: 640, height: 240 })).toBe(false);
    expect(realPicture({ width: 320, height: 320 })).toBe(true);
    expect(realPicture(null)).toBe(false);
  });

  it('waits for real frames, as soon as they come', async () => {
    const started = Date.now();
    expect(await waitForPicture(fakeVideo({ width: 3840, height: 3120 }), { wait: 2000 })).toBe(
      true,
    );
    // A camera that works isn't kept waiting for the whole check.
    expect(Date.now() - started).toBeLessThan(1000);
    expect(await waitForPicture(fakeVideo({ width: 2, height: 2 }), { wait: 60 })).toBe(false);
    // Frames that can't be counted: a real-sized picture loaded counts, an empty one doesn't.
    const uncounted = { videoWidth: 1920, videoHeight: 1080, readyState: 4 };
    expect(await waitForPicture(uncounted, { wait: 20 })).toBe(true);
    expect(await waitForPicture({ ...uncounted, readyState: 0 }, { wait: 20 })).toBe(false);
  });

  it('settles on 2592 × 1944 when the largest sends 2 × 2', async () => {
    const camera = fakeCamera((s) => !!s && s.width <= 2592);
    const settled = await settleSize(cameraSizes(whole), camera.tryOne);
    expect(settled).toEqual({
      picture: true,
      size: { width: 2592, height: 1944 },
      failed: [whole],
    });
    expect(camera.asked).toEqual([whole, { width: 2592, height: 1944 }]);
    expect(settled.failed.map(sizeWords)).toEqual(['3840x3120']);
  });

  it('keeps the largest when it works, trying nothing else', async () => {
    const camera = fakeCamera(() => true);
    const settled = await settleSize(cameraSizes(whole), camera.tryOne);
    expect(settled).toEqual({ picture: true, size: whole, failed: [] });
    expect(camera.asked).toEqual([whole]);
  });

  it('says so when no size gives a picture', async () => {
    const camera = fakeCamera(() => false);
    const settled = await settleSize(cameraSizes(whole), camera.tryOne);
    expect(settled.picture).toBe(false);
    expect(settled.failed.map(sizeWords)).toEqual([
      '3840x3120',
      '2592x1944',
      '1920x1080',
      'default',
    ]);
  });

  it('counts a size that fails to open as no picture, and stops when the camera is changed', async () => {
    let calls = 0;
    const settled = await settleSize(cameraSizes(whole), (size) => {
      calls += 1;
      return size === null ? Promise.resolve(true) : Promise.reject(new Error('busy'));
    });
    expect(settled.size).toBeNull();
    expect(settled.picture).toBe(true);
    expect(calls).toBe(4);
    let stopped = false;
    const early = await settleSize(
      cameraSizes(whole),
      () => {
        stopped = true;
        return Promise.resolve(false);
      },
      () => stopped,
    );
    expect(early.picture).toBe(false);
    expect(early.failed).toEqual([]);
  });

  it('gives no rotation warning for a tiny or empty frame', () => {
    expect(looksCropped({ width: 2, height: 2 }, whole)).toBe(false);
    expect(looksCropped({ width: 0, height: 0 }, whole)).toBe(false);
    expect(looksCropped({ width: 1920, height: 1080 }, whole)).toBe(true);
  });
});
