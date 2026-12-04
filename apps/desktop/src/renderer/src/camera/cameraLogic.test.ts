import { describe, expect, it } from 'vitest';
import {
  cameraKey,
  fullFrame,
  loadRotation,
  looksCropped,
  readScale,
  ROTATION_KEY,
  saveRotation,
  turnedSize,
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
});
