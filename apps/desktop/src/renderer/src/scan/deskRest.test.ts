import { syntheticCard, syntheticLitMat, type RgbaImage } from '@tscore/vision';
import { describe, expect, it } from 'vitest';
import {
  DeskRest,
  REST_AFTER_FRAMES,
  REST_AFTER_MS,
  REST_CHECK_MS,
  REST_MISSES,
  type RestView,
} from './deskRest';
import { frameThumb, type Thumb } from './scanLogic';

// The scan desk resting: a card put down while it rests must wake it, whatever the light does.
// Drawn pictures only.

const EVERY_MS = 250;
const SIZE = { width: 128, height: 96 };

/** A glance at an empty mat this bright, its light this strong, with a little camera noise. */
function mat(seed: number, light = 1, level = 30): Thumb {
  const data = new Uint8ClampedArray(SIZE.width * SIZE.height * 4);
  let s = seed + 1;
  for (let i = 0; i < data.length; i += 4) {
    s = (s * 1103515245 + 12345) % 2147483648;
    data.fill(level * light + (s / 2147483648 - 0.5) * 8, i, i + 3);
    data[i + 3] = 255;
  }
  return frameThumb({ ...SIZE, data });
}

/** The same with something `paper` bright on it: `w` by `h` thumbnail cells, at `x`, `y`. */
function withThing(
  under: Thumb,
  paper: number,
  [x, y, w, h]: readonly [number, number, number, number],
): Thumb {
  const grey = Float32Array.from(under.grey);
  for (let cy = y; cy < y + h; cy++) {
    for (let cx = x; cx < x + w; cx++) grey[cy * under.width + cx] = paper;
  }
  return { ...under, grey };
}

/** A desk whose clock runs: `tick` gives it a glance, and says what a whole picture would show. */
function desk() {
  const rest = new DeskRest();
  let now = 1_000;
  let reads = 0;
  return {
    rest,
    get reads() {
      return reads;
    },
    tick(glance: Thumb | null, view: RestView, lifting = false, moving = false): boolean {
      now += EVERY_MS;
      const read = rest.next(glance, lifting, now);
      if (read) {
        reads++;
        rest.saw(view, moving, glance, now);
      }
      return read;
    },
  };
}

/** Ticks until it rests. */
function resting(view: 'empty' | 'lift' = 'empty', glance: (n: number) => Thumb = mat) {
  const d = desk();
  for (let n = 0; n < 40; n++) {
    if (!d.tick(glance(n), view, view === 'lift')) return d;
  }
  throw new Error('never rested');
}

describe('the scan desk resting', () => {
  it('rests only after a few quiet seconds, then reads far fewer pictures', () => {
    const d = desk();
    const quiet = Math.max(REST_AFTER_FRAMES, REST_AFTER_MS / EVERY_MS);
    for (let n = 0; n < quiet; n++) expect(d.tick(mat(n), 'empty')).toBe(true);
    const before = d.reads;
    const minute = 60_000 / EVERY_MS;
    for (let n = 0; n < minute; n++) d.tick(mat(n), 'empty');
    expect(d.reads - before).toBeLessThanOrEqual(60_000 / REST_CHECK_MS + 1);
    const log = d.rest.take();
    expect(log.restedMs).toBeGreaterThan(55_000);
    expect(log).toMatchObject({ woke: 0, missed: 0, stopped: false });
  });

  it.each([
    ['a white card', 235, [12, 5, 7, 14]],
    ['a small card', 200, [14, 8, 4, 8]],
    ['a card in poor light', 90, [12, 5, 7, 14]],
    ['a card just coming in at the edge', 200, [0, 6, 1, 5]],
    ['a hand', 120, [26, 10, 6, 8]],
  ] as const)('reads at once when it sees %s', (_what, paper, at) => {
    const d = resting();
    expect(d.tick(withThing(mat(99), paper, at), 'card')).toBe(true);
    // And goes on reading every picture while it's there.
    for (let n = 0; n < 20; n++) {
      expect(d.tick(withThing(mat(n), paper, at), 'card')).toBe(true);
    }
    expect(d.rest.take()).toMatchObject({ woke: 1, missed: 0 });
  });

  it('wakes for a card while the light brightens or dims', () => {
    for (const light of [0.6, 0.8, 1.25, 1.7]) {
      const d = resting();
      const glance = withThing(mat(7, light), Math.min(255, 180 * light), [12, 5, 7, 14]);
      expect(d.tick(glance, 'card')).toBe(true);
    }
  });

  it('sleeps on while only the light changes', () => {
    const d = resting();
    for (let n = 0; n < 120; n++) d.tick(mat(n, 1 + n / 200), 'empty');
    expect(d.rest.take().woke).toBe(0);
  });

  it('notices something sliding in a little at a time', () => {
    const d = resting();
    let woke = false;
    for (let n = 1; n <= 10 && !woke; n++) {
      woke = d.tick(withThing(mat(n), 30 + n * 12, [12, 5, 7, 14]), 'card');
    }
    expect(woke).toBe(true);
  });

  it('rests on a card taken, and wakes when it is lifted off', () => {
    const card = [12, 5, 7, 14] as const;
    const d = resting('lift', (n) => withThing(mat(n), 235, card));
    expect(d.tick(mat(3), 'other', true)).toBe(true);
    // Every picture is read until the desk has seen it gone.
    for (let n = 0; n < 4; n++) expect(d.tick(mat(n), 'other', true)).toBe(true);
  });

  it('wakes when the desk no longer waits for the card to be lifted off', () => {
    const glance = (n: number) => withThing(mat(n), 235, [12, 5, 7, 14]);
    const d = resting('lift', glance);
    expect(d.tick(glance(1), 'card', false)).toBe(true);
  });

  it('finds a card no glance noticed at the next check, and stops resting after a few', () => {
    const d = desk();
    for (let miss = 1; miss <= REST_MISSES; miss++) {
      while (d.tick(mat(1), 'empty'));
      let waited = 0;
      while (!d.tick(mat(1), 'card')) waited += EVERY_MS;
      expect(waited).toBeLessThanOrEqual(REST_CHECK_MS);
      expect(d.rest.take()).toMatchObject({ missed: 1, stopped: miss === REST_MISSES });
    }
    for (let n = 0; n < 100; n++) expect(d.tick(mat(n), 'empty')).toBe(true);
  });

  it('never rests while something moves, a card lies there, or it is switched off', () => {
    const moving = desk();
    const there = desk();
    const off = desk();
    for (let n = 0; n < 60; n++) {
      expect(moving.tick(mat(n), 'empty', false, true)).toBe(true);
      expect(there.tick(mat(n), 'card')).toBe(true);
      expect(off.tick(null, 'empty')).toBe(true);
    }
  });

  it('switched off while resting, reads the very next picture', () => {
    const d = resting();
    for (let n = 0; n < 20; n++) expect(d.tick(null, 'empty')).toBe(true);
  });

  it('wakes for drawn cards on a lit mat, light and dark paper', () => {
    const size = { width: 640, height: 480 };
    const glance = (f: RgbaImage) => frameThumb(f);
    const empty = glance(syntheticLitMat(size));
    for (const paper of [105, 180, 250]) {
      const d = resting('empty', () => empty);
      const card = syntheticCard({ ...size, columnWidth: 18, paper, punches: [[0], [1], [2]] });
      expect(d.tick(glance(card), 'card')).toBe(true);
    }
  });
});
