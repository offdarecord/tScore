import { ease } from '../usePlayed';

/** How long the "turn brightness down" animation takes, once round, in milliseconds. */
export const CAMERA_MS = 10_000;

/** The frame it rests on: the buttons close up, and the card clear. */
export const CAMERA_REST = 0.9;

/** When the small sun is pressed. */
const PRESSES = [0.52, 0.6, 0.68] as const;

/** How washed out the card starts, from 0 (clear) to 1 (white). */
const TOO_BRIGHT = 0.86;

/** What the picture shows at one moment. Everything from 0 to 1 is how far something has got. */
export interface CameraFrame {
  /** From the whole camera (0) to the buttons on its head (1). */
  readonly zoom: number;
  /** The blue ring round the head, pointing at where to look. */
  readonly ring: number;
  /** The camera's picture of the card: showing at all, and how washed out it is. */
  readonly picture: number;
  readonly wash: number;
  /** The hand: showing, how far it has come to the small sun and gone again, and pressing it. */
  readonly hand: {
    readonly shown: number;
    readonly arrive: number;
    readonly leave: number;
    readonly press: number;
  };
  /** The cross ("Too bright to read") or the tick, and which. */
  readonly verdict: number;
  readonly clear: boolean;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/**
 * The animation at `at` (0 to 1 through the loop): the whole camera, then its buttons close up,
 * with a card too bright to read; the hand presses the small sun three times, and the card comes
 * up clear.
 */
export function cameraFrame(at: number): CameraFrame {
  const pressed = PRESSES.reduce((sum, p) => sum + ease((at - p) / 0.04), 0) / PRESSES.length;
  const clear = at > 0.76;
  const leave = ease((at - 0.73) / 0.05);
  return {
    zoom: ease((at - 0.19) / 0.1) * (1 - clamp((at - 0.96) / 0.04)),
    ring: clamp((at - 0.05) / 0.03),
    picture: clamp((at - 0.27) / 0.04) * (1 - clamp((at - 0.95) / 0.03)),
    wash: TOO_BRIGHT * (1 - pressed),
    hand: {
      shown: clamp((at - 0.41) / 0.03) * (1 - leave),
      arrive: ease((at - 0.42) / 0.07),
      leave,
      press: Math.max(0, ...PRESSES.map((p) => 1 - Math.abs(at - p) / 0.022)),
    },
    verdict: clear
      ? clamp((at - 0.77) / 0.02) * (1 - clamp((at - 0.95) / 0.02))
      : clamp((at - 0.3) / 0.02) * (1 - clamp((at - 0.42) / 0.03)),
    clear,
  };
}
