import { describe, expect, it } from 'vitest';
import { cameraWords, findSaved, rememberCamera, savedCamera } from './savedCamera';

// The desk's camera found again after its deviceId changed (#324). Invented cameras only.

function memory() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

const DOC = { deviceId: 'id-1', label: 'Document Camera (04fc:2680)' };
const OTHER = { deviceId: 'id-9', label: 'Laptop camera (5986:2113)' };

describe('the desk’s camera, remembered (#324)', () => {
  it('is found by its deviceId', () => {
    const store = memory();
    rememberCamera(store, DOC);
    expect(findSaved(savedCamera(store), [OTHER, DOC])).toEqual({
      kind: 'found',
      deviceId: 'id-1',
      moved: false,
    });
  });

  it('is matched by its USB id and name when its deviceId changed', () => {
    const store = memory();
    rememberCamera(store, DOC);
    const back = { ...DOC, deviceId: 'id-2' };
    expect(findSaved(savedCamera(store), [OTHER, back])).toEqual({
      kind: 'found',
      deviceId: 'id-2',
      moved: true,
    });
  });

  it('isn’t guessed between two cameras with the same USB id and name', () => {
    const store = memory();
    rememberCamera(store, DOC);
    const r = findSaved(savedCamera(store), [
      { ...DOC, deviceId: 'id-2' },
      { ...DOC, deviceId: 'id-3' },
    ]);
    expect(r).toMatchObject({ kind: 'ambiguous', count: 2 });
  });

  it('is gone when no such camera is listed', () => {
    const store = memory();
    rememberCamera(store, DOC);
    expect(findSaved(savedCamera(store), [OTHER])).toMatchObject({ kind: 'gone' });
    expect(findSaved(savedCamera(store), [])).toMatchObject({ kind: 'gone' });
  });

  it('a camera remembered by an older version, by its deviceId only, isn’t matched by name', () => {
    const store = memory();
    store.setItem('tscore.scan.camera', 'id-1');
    expect(savedCamera(store)).toEqual({ deviceId: 'id-1', label: '', usb: null });
    expect(findSaved(savedCamera(store), [{ ...DOC, deviceId: 'id-2' }])).toMatchObject({
      kind: 'gone',
    });
  });

  it('nothing remembered, and the camera named for a message', () => {
    expect(findSaved(savedCamera(memory()), [DOC])).toEqual({ kind: 'none' });
    expect(cameraWords({ deviceId: 'x', label: DOC.label, usb: '04fc:2680' })).toBe(
      'Document Camera, 04fc:2680',
    );
  });
});
