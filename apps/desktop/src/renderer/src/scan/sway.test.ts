import { readCard, syntheticCard, type CardReading } from '@tscore/vision';
import { BENCH_CARDS, BENCH_FRAME, benchFrames, simulateCamera } from '@tscore/vision/bench';
import { describe, expect, it } from 'vitest';
import { FrameWatch, frameThumb, SteadyGate } from './scanLogic';

// The camera bench's case for wind (#397): drawn VIC 16 and TAS 15 cards (invented scores)
// under a camera swaying on its arm, gusts and lulls in turn, each frame shifted and smeared by
// the sway, put through the desk's own frame watch and steady gate. The desk must read every
// card in the lulls, never auto-accept a wrong score, and not take the sway for a hand.

/** A gust: the camera swings to and fro this far (pixels), once every so many frames. */
interface Gust {
  readonly name: string;
  readonly reach: number;
  readonly frames: number;
}
const GUSTS: readonly Gust[] = [
  { name: 'a breeze', reach: 20, frames: 8 },
  { name: 'a strong wind', reach: 60, frames: 5 },
];
/** Frames in each gust, then in each lull. */
const GUST_FRAMES = 12;
const LULL_FRAMES = 8;
/** Gusts and lulls tried before a card counts as not read. */
const SPELLS = 3;
/**
 * The share of the camera's movement between frames that smears into one frame: an exposure of
 * about 1/15 s, a frame every 250 ms.
 */
const SMEAR = 0.25;

/** The camera's place (pixels from where it hangs) at frame `i`: swinging in a gust, still in a lull. */
function sway(gust: Gust, i: number): { x: number; y: number } {
  const spell = i % (GUST_FRAMES + LULL_FRAMES);
  if (spell >= GUST_FRAMES) return { x: 0, y: 0 };
  // Dying away at the gust's end, so the lull starts where the camera hangs.
  const fade = Math.min(1, (GUST_FRAMES - spell) / 3);
  const a = (2 * Math.PI * spell) / gust.frames;
  return { x: gust.reach * fade * Math.sin(a), y: (gust.reach / 3) * fade * Math.sin(a + 1) };
}

interface Run {
  readonly read: CardReading | null;
  /** The frame it was read at, and whether in a lull. */
  readonly at: number;
  readonly lull: boolean;
  readonly moving: number;
}

/** One card under one wind, through the desk until it reads the card or gives up. */
function run(
  card: (typeof BENCH_CARDS)[number],
  seed: number,
  gust: Gust,
): Run & { truth: readonly (number | null)[] } {
  const drawn = benchFrames(card, seed)[seed - 1];
  if (!drawn) throw new Error('no card drawn');
  const watch = new FrameWatch();
  const gate = new SteadyGate();
  let moving = 0;
  let before = sway(gust, 0);
  for (let i = 0; i < SPELLS * (GUST_FRAMES + LULL_FRAMES); i++) {
    const now = sway(gust, i);
    const scene = syntheticCard(
      {
        ...drawn.drawn,
        at: {
          x: drawn.at.x + now.x / BENCH_FRAME.width,
          y: drawn.at.y + now.y / BENCH_FRAME.height,
        },
      },
      card.profile,
    );
    const moved = Math.hypot(now.x - before.x, now.y - before.y);
    const angle = (Math.atan2(now.y - before.y, now.x - before.x) * 180) / Math.PI;
    before = now;
    const frame =
      moved * SMEAR >= 1
        ? simulateCamera(
            scene,
            { name: 'sway', steps: [{ kind: 'motion', length: moved * SMEAR, angle }] },
            seed,
          )
        : scene;
    const step = watch.push(frameThumb(frame));
    if (step.moving) moving++;
    if (step.skip) continue;
    const r = readCard(frame, card.profile);
    const read = gate.push(r.ok ? r.card : null);
    if (read) {
      const lull = i % (GUST_FRAMES + LULL_FRAMES) >= GUST_FRAMES;
      return { read, at: i, lull, moving, truth: drawn.truth };
    }
  }
  return { read: null, at: -1, lull: false, moving, truth: drawn.truth };
}

/** Rows given a score that isn't theirs, with no flag: a wrong auto-accept. */
function wrongRows(read: CardReading, truth: readonly (number | null)[]): number[] {
  return read.rows.flatMap((row, i) =>
    row.value !== null && !row.flag && row.value !== (truth[i] ?? null) ? [i + 1] : [],
  );
}

describe('the desk reading cards while the camera sways in the wind (#397)', () => {
  for (const gust of GUSTS) {
    BENCH_CARDS.forEach((card, k) => {
      it(`reads a ${card.name} card in ${gust.name}, with no wrong score`, () => {
        const r = run(card, k + 1, gust);
        expect(r.read).not.toBeNull();
        if (!r.read) return;
        expect(wrongRows(r.read, r.truth)).toEqual([]);
        // A strong wind sways the card too far to read between frames: read in a lull.
        if (gust.reach > 40) expect(r.lull, `read at frame ${r.at}`).toBe(true);
        // The sway isn't taken for a hand.
        expect(r.moving).toBe(0);
      }, 60_000);
    });
  }
});
