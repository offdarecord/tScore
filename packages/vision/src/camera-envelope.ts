/**
 * The camera envelope the reader handles, as measured by the camera-variety bench (#276):
 * `npm run bench:camera` (12 cards of each design per setting). The Camera setup check (#277)
 * takes its pass marks from these. Re-measure and update them when the reader changes (the
 * bench's test checks that each limit still holds).
 *
 * Each limit is the hardest step of its sweep reached with every easier step handled: every card
 * found, at least 95% of rows read right, and no wrong scores. null: not even the sweep's
 * easiest step was handled.
 */
export interface CameraEnvelope {
  /** The reader these were measured with. */
  readonly measuredWith: string;
  /** The largest column ÷ paper read (as the camera shows them; mat ≈ 2, paper ≈ 200). */
  readonly columnPaper: number | null;
  /** The lightest mat at which holes still read, as mat ÷ paper (a plain matte grey mat). */
  readonly matPaper: number | null;
  /** The smallest card read, its long side in pixels. */
  readonly cardPx: number | null;
  /** The most focus blur read, in pixels (a Gaussian blur's sigma). */
  readonly blur: number | null;
  /** The sharpest hard shadow edge read (the shadow letting through half the light), in pixels. */
  readonly shadowEdge: number | null;
  /** The brightest glare hot-spot over the holes read, in grey levels added (of 255). */
  readonly glare: number | null;
}

export const CAMERA_ENVELOPE: CameraEnvelope = {
  measuredWith: 'tScore 0.9.2 reader, a threshold for each row (#285)',
  columnPaper: 0.8,
  matPaper: 0.39,
  cardPx: 260,
  blur: 1.5,
  shadowEdge: 1,
  glare: 120,
};
