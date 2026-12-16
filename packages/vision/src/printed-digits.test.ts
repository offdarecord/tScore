import { describe, expect, it } from 'vitest';
import { setUpCard, setUpTurned, turnCorners, type CardSetup } from './card-setup.js';
import { scoreTemplates } from './printed-digits.js';
import { REGIONAL_16, type ReaderProfile } from './reader.js';
import { standInDigitPictures, syntheticCard, type SyntheticCard } from './synthetic.js';

// Scores printed in tScore's own stand-in digits, never a real font (#445).

const pictures = standInDigitPictures();
const digits = scoreTemplates([pictures]);

const card = (values: number[], over: Partial<SyntheticCard> = {}, rows = 12) => {
  const profile: ReaderProfile = { ...REGIONAL_16, rows, values };
  return syntheticCard(
    { punches: [], scoreDigits: pictures, columnWidth: 60, width: 1000, height: 1400, ...over },
    profile,
  );
};
const scores = (s: CardSetup | null) => s?.columns.map((c) => c.score);
/** A card with no black column. */
const NO_STRIP = { columnShare: 1 } as const;
const UPSIDE_DOWN = { angle: 180, at: { x: 0.5, y: 0.45 } } as const;

describe('reading the scores printed on a blank card', () => {
  it('reads them in whatever order they are printed', () => {
    const { setup, turned } = setUpCard(card([5, 3, 2, 1, 0]), digits);
    expect(scores(setup)).toEqual([5, 3, 2, 1, 0]);
    expect(setup?.guessed).toEqual([]);
    expect(turned).toBe(false);
  }, 60_000);

  it('reads other scores on a card with no black column', () => {
    const { setup } = setUpCard(card([0, 1, 4, 7, 9], { ...NO_STRIP, noise: 4 }), digits);
    expect(scores(setup)).toEqual([0, 1, 4, 7, 9]);
    expect(setup?.guessed).toEqual([]);
  }, 60_000);

  it('turns a card photographed upside down', () => {
    for (const strip of [{}, NO_STRIP]) {
      const frame = card([0, 1, 3, 4, 7], { ...strip, ...UPSIDE_DOWN });
      const r = setUpCard(frame, digits);
      expect(r.turned).toBe(true);
      expect(scores(r.setup)).toEqual([0, 1, 3, 4, 7]);
      expect(r.setup?.rows).toBe(12);
      // Its corners are the turned picture's, so the top of the card is at the top.
      const c = r.setup?.corners;
      expect(c && c.topLeft.y < c.bottomLeft.y && c.topLeft.x < c.topRight.x).toBe(true);
    }
  }, 60_000);

  it('reads them again when the person turns the card', () => {
    const frame = card([0, 1, 3, 4, 7], NO_STRIP);
    const { setup } = setUpCard(frame, digits);
    if (!setup) throw new Error('no setup');
    expect(scores(setUpTurned(frame, turnCorners(setup.corners, 4), digits))).toEqual([
      0, 1, 3, 4, 7,
    ]);
  }, 60_000);

  it('says which scores are only guesses', () => {
    // A slash where the 3 would be: something is printed there, but not a number.
    const { width, height } = pictures[3] ?? { width: 0, height: 0 };
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    for (let y = Math.round(height * 0.2); y < height * 0.8; y++) {
      const x = Math.round(width * (0.75 - (0.5 * y) / height));
      data.fill(0, (y * width + x - 5) * 4, (y * width + x + 5) * 4);
    }
    const blotted = pictures.map((p, i) => (i === 3 ? { width, height, data } : p));
    const { setup } = setUpCard(card([5, 4, 2, 3, 0], { scoreDigits: blotted }), digits);
    const read = scores(setup);
    expect(setup?.guessed).toEqual([3]);
    expect(read?.filter((_, i) => i !== 3)).toEqual([5, 4, 2, 0]);
    expect(new Set(read).size).toBe(5);
  }, 60_000);

  it('never takes one digit of a longer number for the whole of it', () => {
    const { setup } = setUpCard(card([0, 1, 3, 5, 20], NO_STRIP), digits);
    const at = scores(setup)?.findIndex((x) => x === 2) ?? -1;
    expect(at < 0 || setup?.guessed.includes(at)).toBe(true);
    expect(setup?.guessed).toEqual([4]);
  }, 60_000);

  it('suggests scores as before when none of them can be read', () => {
    // The usual drawn card prints one shape for every score.
    const plain = syntheticCard({ punches: [] });
    expect(setUpCard(plain, digits).setup).toEqual(setUpCard(plain).setup);
    const noStrip = card([0, 1, 2, 3, 5], NO_STRIP);
    expect(setUpCard(noStrip).setup?.guessed).toEqual([0, 1, 2, 3, 4]);
  }, 60_000);
});
