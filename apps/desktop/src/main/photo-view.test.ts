import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { keepPhotoView, photoViewFor, photoViewOf } from './photo-view';

const VIEW = {
  width: 640,
  height: 480,
  corners: [
    { x: 100, y: 20 },
    { x: 200, y: 20 },
    { x: 200, y: 440 },
    { x: 100, y: 440 },
  ],
  card: { width_mm: 43, height_mm: 145 },
  rows: [
    { top: 30, bottom: 36.6 },
    { top: 36.6, bottom: 43.2 },
  ],
};

describe('photoViewOf (#227)', () => {
  it('keeps a sensible view', () => {
    expect(photoViewOf(VIEW)).toEqual(VIEW);
  });

  it('drops anything else', () => {
    expect(photoViewOf(null)).toBeNull();
    expect(photoViewOf('view')).toBeNull();
    expect(photoViewOf({ ...VIEW, corners: VIEW.corners.slice(0, 3) })).toBeNull();
    expect(photoViewOf({ ...VIEW, width: 0 })).toBeNull();
    expect(photoViewOf({ ...VIEW, card: { width_mm: Number.NaN, height_mm: 1 } })).toBeNull();
    expect(photoViewOf({ ...VIEW, rows: [{ top: 'a', bottom: 1 }] })).toBeNull();
    expect(photoViewOf({ ...VIEW, rows: Array.from({ length: 61 }, () => VIEW.rows[0]) })).toBe(
      null,
    );
  });

  it('only copies the fields it knows', () => {
    expect(photoViewOf({ ...VIEW, extra: 1 })).not.toHaveProperty('extra');
  });
});

describe('the view beside the photo', () => {
  it('keeps how each row read (#285), or drops it if it is not sensible', () => {
    const reading = [
      { cells: [0.02, 0.91, 0.03, 0.01, 0.04], threshold: 0.47, from: 'row', margin: 0.8 },
      { cells: [0.02, 0.01, 0.03, 0.01, 0.04], threshold: 0.5, from: 'card', margin: 1 },
    ];
    expect(photoViewOf({ ...VIEW, reading })).toEqual({ ...VIEW, reading });
    for (const bad of [
      [{ ...reading[0], cells: [2] }],
      [{ ...reading[0], from: 'guess' }],
      [{ ...reading[0], threshold: -1 }],
      'rows',
    ]) {
      expect(photoViewOf({ ...VIEW, reading: bad })).toEqual(VIEW);
    }
  });

  it('is kept beside the photo and read back', () => {
    const folder = mkdtempSync(join(tmpdir(), 'tscore-view-'));
    mkdirSync(join(folder, 'cards'));
    const photo = 'cards/7-1-2-20270206T101500.jpg';
    expect(photoViewFor(folder, photo)).toBeNull();
    keepPhotoView(folder, photo, VIEW);
    expect(photoViewFor(folder, photo)).toEqual(VIEW);
    expect(photoViewFor(folder, null)).toBeNull();
    expect(photoViewFor(folder, '../elsewhere.jpg')).toBeNull();
  });

  it('is null when the file beside the photo is spoilt', () => {
    const folder = mkdtempSync(join(tmpdir(), 'tscore-view-'));
    mkdirSync(join(folder, 'cards'));
    writeFileSync(join(folder, 'cards', 'a.json'), '{not json');
    expect(photoViewFor(folder, 'cards/a.jpg')).toBeNull();
  });
});
