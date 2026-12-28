/**
 * Waiting for a card just dealt with to be lifted off. Reading a whole picture is slowest just
 * when a card is leaving or a hand is in view, so while it waits the desk only asks whether paper
 * still lies where the card did.
 *
 * A card put down before the last was seen to go would look like the same one. So when something
 * has moved and the paper is lying still again, the desk is asked to read its label: another
 * card's QR code means the first one has gone.
 *
 * Pure: the scan desk passes the frames. How a card is read isn't touched.
 */
import {
  lookOnMat,
  paperChanged,
  paperLeft,
  paperPattern,
  paperSpot,
  type PaperSpot,
  type RgbaImage,
} from '@tscore/vision';
import type { Identity } from './scanLogic';

type Outline = Parameters<typeof paperSpot>[1];

/** With less of the card's paper than this left where it lay, it isn't lying there. */
export const PAPER_GONE = 0.6;
/**
 * With this much of its pattern changed, it may be another card. On real cards, the same one lying
 * still changes by under 0.06, nudged 3 pixels by up to 0.18, and the next card by over 0.25.
 */
export const PAPER_CHANGED = 0.15;
/** Frames whose label is looked for after a movement, before taking it for the same card. */
export const SWAP_LOOKS = 4;

/**
 * What a frame shows: the card still there; there, and its label should be read (it may be
 * another card); gone; or not known, as the desk can't tell where on the mat the card lay.
 */
export type LiftView = 'there' | 'look' | 'gone' | 'unknown';

export class LiftWatch {
  #spot: PaperSpot | null = null;
  /** The card's own QR code: a card known another way is never swapped for its own late label. */
  #label: Identity | null = null;
  #stirred = false;
  #looks = 0;
  /** How the spot looked when its label was last known, and in the last frame. */
  #known: readonly boolean[] = [];
  #now: readonly boolean[] = [];

  /** A card dealt with: where it lies in this frame, and who it's for. */
  taken(frame: RgbaImage, outline: Outline | null, id: Identity): void {
    this.#spot = outline && paperSpot(frame, outline);
    this.#label = id.from === 'label' ? id : null;
    this.#stirred = false;
    this.#looks = 0;
    this.#known = this.#spot?.paper ?? [];
  }

  /** Something moved in view while the desk was busy with a person's answer. */
  stir(): void {
    this.#stirred = true;
    this.#looks = 0;
  }

  see(frame: RgbaImage, moving: boolean): LiftView {
    if (!this.#spot) return 'unknown';
    if (moving) this.stir();
    this.#now = paperPattern(frame, this.#spot);
    if (!this.#stirred && paperChanged(this.#now, this.#known) >= PAPER_CHANGED) this.stir();
    if (paperLeft(this.#now, this.#spot) < PAPER_GONE) {
      // Slid along the mat rather than lifted: still the same card, until its label says not.
      if (!lookOnMat(frame).card) return 'gone';
    }
    if (moving || !this.#stirred || !this.#label) return 'there';
    return 'look';
  }

  /** The card lying there now is the one dealt with, as far as can be told. */
  #settle(): void {
    this.#stirred = false;
    this.#known = this.#now;
  }

  /** The label read after a `look` (null: none): whether it's another card's. */
  swapped(id: Identity | null): boolean {
    const was = this.#label;
    if (!was) return false;
    if (!id) {
      if (++this.#looks >= SWAP_LOOKS) this.#settle();
      return false;
    }
    this.#settle();
    return id.number !== was.number || id.day !== was.day || id.lap !== was.lap;
  }
}
