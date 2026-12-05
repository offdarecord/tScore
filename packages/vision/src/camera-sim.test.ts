import { describe, expect, it } from 'vitest';
import { CAMERA_SETTINGS, SCENE } from './camera-bench.js';
import { simulateCamera, type CameraSetting, type CameraStep } from './camera-sim.js';
import type { RgbaImage } from './image.js';

// The camera simulator (#276) on small made-up pictures.

/** A picture `w` × `h` with each pixel's grey from a function. */
function picture(w: number, h: number, grey: (x: number, y: number) => number): RgbaImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const g = grey(x, y);
      data.set([g, g, g, 255], (y * w + x) * 4);
    }
  }
  return { width: w, height: h, data };
}

const through = (img: RgbaImage, ...steps: CameraStep[]) =>
  simulateCamera(img, { name: 'test', family: 'test', steps });
const red = (img: RgbaImage, x: number, y: number) => img.data[(y * img.width + x) * 4] ?? 0;
const meanDiff = (a: RgbaImage, b: RgbaImage) => {
  let s = 0;
  for (let i = 0; i < a.data.length; i++) s += Math.abs((a.data[i] ?? 0) - (b.data[i] ?? 0));
  return s / a.data.length;
};
/** The mean red over columns x0 to x1 (exclusive) of the middle row. */
const mean = (img: RgbaImage, x0: number, x1: number) => {
  let s = 0;
  for (let x = x0; x < x1; x++) s += red(img, x, Math.floor(img.height / 2));
  return s / (x1 - x0);
};
const setting = (name: string) => CAMERA_SETTINGS.find((s) => s.name === name) as CameraSetting;

/** A grey picture of the scene: mat on the left, the column in the middle, paper on the right. */
const scene = picture(96, 32, (x) => (x < 32 ? SCENE.mat : x < 64 ? SCENE.column : SCENE.paper));

describe('the camera simulator', () => {
  it('leaves a picture as it is with no steps', () => {
    expect(through(scene).data).toEqual(scene.data);
  });

  it('is repeatable: the same seed gives the same picture, another seed another', () => {
    const noisy: CameraSetting = { name: 'n', family: 'n', steps: [{ kind: 'noise', grey: 10 }] };
    expect(simulateCamera(scene, noisy, 3).data).toEqual(simulateCamera(scene, noisy, 3).data);
    expect(simulateCamera(scene, noisy, 3).data).not.toEqual(simulateCamera(scene, noisy, 4).data);
  });

  it('shows the scene as the two measured cameras did', () => {
    // First document camera: mat ≈ 2, column ÷ paper ≈ 0.26.
    const first = simulateCamera(scene, setting('first document camera (column ÷ paper 0.26)'));
    expect(red(first, 16, 16)).toBeLessThanOrEqual(8);
    expect(red(first, 48, 16) / red(first, 80, 16)).toBeCloseTo(0.26, 1);
    // KB-700: mat ≈ 2, column ≈ 115, paper ≈ 189 (column ÷ paper ≈ 0.61); its texture is on
    // the column, not the paper.
    const kb = simulateCamera(scene, setting('Gawervan KB-700 (column ÷ paper 0.61, honeycomb)'));
    expect(mean(kb, 4, 28)).toBeLessThanOrEqual(6);
    expect(Math.abs(mean(kb, 36, 60) - 115)).toBeLessThan(10);
    expect(Math.abs(mean(kb, 68, 92) - 189)).toBeLessThan(6);
    const column = [...Array(24).keys()].map((x) => red(kb, 36 + x, 16));
    expect(Math.max(...column) - Math.min(...column)).toBeGreaterThan(15);
  });

  it('lifts blacks to the column ÷ paper asked for', () => {
    for (const ratio of [0.3, 0.5, 0.8]) {
      const img = simulateCamera(
        scene,
        setting(`lifted blacks, column ÷ paper ${ratio.toFixed(2)}`),
      );
      expect(red(img, 48, 16) / red(img, 80, 16)).toBeCloseTo(ratio, 1);
    }
  });

  it('lifts dark areas and dims bright ones with local tone mapping, with halos at the edge', () => {
    const half = picture(64, 32, (x) => (x < 32 ? SCENE.mat : SCENE.paper));
    const img = through(half, { kind: 'local-tone', radius: 6, strength: 0.5 });
    expect(red(img, 2, 16)).toBeGreaterThan(SCENE.mat + 40);
    expect(red(img, 62, 16)).toBeLessThan(SCENE.paper - 40);
    // Beside the edge, the dark side stays darker and the bright side brighter.
    expect(red(img, 30, 16)).toBeLessThan(red(img, 2, 16));
    expect(red(img, 34, 16)).toBeGreaterThan(red(img, 62, 16));
  });

  it('sharpens with halos either side of an edge', () => {
    const img = through(scene, { kind: 'sharpen', radius: 1.5, amount: 1.5 });
    expect(red(img, 63, 16)).toBeLessThan(SCENE.column);
    expect(red(img, 64, 16)).toBeGreaterThan(SCENE.paper);
  });

  it('puts a texture on dark areas only', () => {
    const img = through(scene, { kind: 'honeycomb', period: 3, depth: 30, below: 150 });
    const column = [...Array(30).keys()].map((x) => red(img, 33 + x, 10));
    expect(Math.max(...column) - Math.min(...column)).toBeGreaterThan(20);
    expect(red(img, 80, 10)).toBe(SCENE.paper);
  });

  it('compresses as JPEG: a little change at quality 90, more at 50', () => {
    const card = picture(64, 64, (x, y) => (((x >> 3) + (y >> 2)) % 3 === 0 ? 30 : 230));
    const q90 = meanDiff(card, through(card, { kind: 'jpeg', quality: 90 }));
    const q50 = meanDiff(card, through(card, { kind: 'jpeg', quality: 50 }));
    expect(q90).toBeGreaterThan(0);
    expect(q90).toBeLessThan(q50);
    expect(q50).toBeLessThan(20);
  });

  it('blurs an edge over about the width asked for, and smears it when moving', () => {
    const soft = through(scene, { kind: 'blur', sigma: 3 });
    expect(red(soft, 63, 16)).toBeGreaterThan(SCENE.column + 30);
    expect(red(soft, 48, 16)).toBe(SCENE.column);
    const moved = through(scene, { kind: 'motion', length: 10, angle: 0 });
    expect(red(moved, 62, 16)).toBeGreaterThan(SCENE.column + 30);
  });

  it('shades the picture: softly across it, or hard beyond an edge', () => {
    const flat = picture(100, 50, () => 200);
    const soft = through(flat, { kind: 'shadow', soft: true, depth: 0.5, angle: 0 });
    expect(red(soft, 0, 25)).toBe(200);
    expect(red(soft, 99, 25)).toBeLessThan(110);
    expect(red(soft, 50, 25)).toBeGreaterThan(red(soft, 75, 25));
    const hard = through(flat, { kind: 'shadow', soft: false, depth: 0.5, angle: 0, edge: 2 });
    expect([red(hard, 45, 25), red(hard, 55, 25)]).toEqual([200, 100]);
  });

  it('adds a glare spot', () => {
    const flat = picture(100, 100, () => 150);
    const img = through(flat, { kind: 'glare', at: { x: 0.5, y: 0.5 }, radius: 10, add: 100 });
    expect(red(img, 50, 50)).toBe(250);
    expect(red(img, 5, 5)).toBe(150);
  });

  it('makes the picture smaller, each pixel the average of those it covers', () => {
    const img = through(scene, { kind: 'scale', factor: 0.25 });
    expect([img.width, img.height]).toEqual([24, 8]);
    expect(red(img, 12, 4)).toBe(SCENE.column);
  });

  it('turns and tilts the picture, filling the corners with the mat', () => {
    const card = picture(100, 100, (x, y) =>
      Math.abs(x - 50) < 5 && Math.abs(y - 50) < 40 ? 230 : 4,
    );
    const turned = through(card, { kind: 'rotate', degrees: 90 });
    expect(red(turned, 80, 50)).toBe(230); // the upright bar now lies across
    expect(red(turned, 50, 80)).toBe(4);
    const tilted = through(card, { kind: 'tilt', share: 0.2 });
    expect(red(tilted, 50, 50)).toBe(230);
    expect(red(tilted, 0, 0)).toBe(4);
  });

  it('changes colours by the white balance', () => {
    const img = through(scene, { kind: 'colour', gains: [1.1, 1, 0.5] });
    const i = (16 * 96 + 80) * 4;
    expect([img.data[i], img.data[i + 1], img.data[i + 2]]).toEqual([
      Math.round(SCENE.paper * 1.1),
      SCENE.paper,
      SCENE.paper / 2,
    ]);
  });
});
