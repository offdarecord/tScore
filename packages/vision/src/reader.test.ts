import { describe, expect, it } from 'vitest';
import { readCard, REGIONAL_16, type CardReading } from './reader.js';
import { leanFor, syntheticCard, type SyntheticCard } from './synthetic.js';

// Synthetic cards only (invented scores). Real card photos are checked locally, never committed.

const VALUES = REGIONAL_16.values;

/** A card with one score per section, from a list of values. */
function scored(scores: readonly number[], extra: Partial<SyntheticCard> = {}): SyntheticCard {
  return { punches: scores.map((s) => [s]), ...extra };
}

function read(card: SyntheticCard): CardReading {
  const r = readCard(syntheticCard(card));
  if (!r.ok) throw new Error(`no card: ${r.reason}`);
  return r.card;
}

const values = (c: CardReading) => c.rows.map((r) => r.value);

describe('reading a regional card', () => {
  const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 0, 0, 2];

  it('reads every row of a square-on card', () => {
    const card = read(scored(scores));
    expect(values(card)).toEqual(scores);
    expect(card.rows.every((r) => !r.flag && !r.inverse)).toBe(true);
  });

  it.each([
    { angle: -12, columnWidth: 40 },
    { angle: 8, columnWidth: 52, at: { x: 0.45, y: 0.5 } },
    { angle: 25, columnWidth: 36, width: 900, height: 900 },
    { angle: 3, columnWidth: 70, width: 1000, height: 1400 },
  ])('reads it wherever it lies: %o', (placed) => {
    expect(values(read(scored(scores, placed)))).toEqual(scores);
  });

  it('reads it from a camera that is not square to the card (#194)', () => {
    for (const change of [0.9, 1.1]) {
      const card = read(scored(scores, { lean: leanFor(change, 16), angle: 4, noise: 6, seed: 5 }));
      expect(values(card)).toEqual(scores);
    }
  });

  it('copes with uneven light, dull paper and camera noise', () => {
    const card = read(scored(scores, { shade: 0.5, paper: 200, noise: 18, seed: 7, angle: -6 }));
    expect(values(card)).toEqual(scores);
  });

  it('reads an inverse correction (every value but one punched) and tags it', () => {
    const punches = scores.map((s) => [s]);
    punches[4] = VALUES.filter((v) => v !== 3);
    const row = read({ punches }).rows[4]!;
    expect(row).toMatchObject({ value: 3, inverse: true });
    expect(row.flag).toBeUndefined();
  });

  it('flags rows a person must decide, and never guesses', () => {
    const punches: number[][] = scores.map((s) => [s]);
    punches[0] = []; // missed by the observer
    punches[1] = [1, 2]; // part-way correction
    punches[2] = [...VALUES]; // every value
    const card = read({ punches, torn: [[], [], [], [0]] });
    expect(card.rows.slice(0, 3).map((r) => [r.value, r.flag])).toEqual([
      [null, 'NO_PUNCH'],
      [null, 'MULTI_PUNCH'],
      [null, 'MULTI_PUNCH'],
    ]);
    // Row 4 has a clean 3 and a torn, partly open 0: unclear, so a person looks at it.
    expect(card.rows[3]!.value === 3 && !card.rows[3]!.flag).toBe(false);
  });

  it('reads a 15-row card with large numbers and a short header, photographed at an angle (#194)', () => {
    // Two-digit section numbers right across the column, a header row 0.7 of a row high, a
    // Total box below, and the top row 7% or 15% shorter than the bottom one in the picture (or
    // 12% taller).
    const card = { ...REGIONAL_16, rows: 15 };
    const fifteen = scores.slice(0, 15);
    for (const change of [0.93, 0.85, 1.12]) {
      for (const placed of [{}, { angle: -7, columnWidth: 56, width: 1000, height: 1300 }]) {
        const r = readCard(
          syntheticCard(
            scored(fifteen, {
              digitWidth: 1,
              narrowSingles: true,
              header: 0.7,
              footerLine: 1.5,
              lean: leanFor(change, 15),
              ...placed,
            }),
            card,
          ),
          card,
        );
        if (!r.ok) throw new Error(`no card: ${r.reason}`);
        expect(values(r.card)).toEqual(fifteen);
        expect(r.card.rows.every((row) => !row.flag)).toBe(true);
        expect(Math.sign(r.card.pose.lean ?? 0)).toBe(change < 1 ? 1 : -1);
      }
    }
  }, 60_000);

  it('reads a card whose section numbers fill most of the column (#178)', () => {
    const card = { ...REGIONAL_16, rows: 15 };
    const fifteen = scores.slice(0, 15);
    for (const placed of [{}, { angle: 9, columnWidth: 60, width: 1000, height: 1300 }]) {
      const r = readCard(
        syntheticCard(scored(fifteen, { digitWidth: 0.8, ...placed }), card),
        card,
      );
      if (!r.ok) throw new Error(`no card: ${r.reason}`);
      expect(values(r.card)).toEqual(fifteen);
      expect(r.card.rows.every((row) => !row.flag)).toBe(true);
    }
  }, 60_000);

  it('reads the row count from the card: a 15-row card with the 16-row profile (#186)', () => {
    const fifteen = { ...REGIONAL_16, rows: 15 };
    const truth = scores.slice(0, 15);
    for (const placed of [{}, { digitWidth: 0.8 }, { angle: -7, columnWidth: 50, noise: 8 }]) {
      const frame = syntheticCard(scored(truth, placed), fifteen);
      const r = readCard(frame);
      if (!r.ok) throw new Error(`no card: ${r.reason}`);
      expect(values(r.card)).toEqual(truth);
      // Only the profile's own count, when asked.
      expect(readCard(frame, REGIONAL_16, undefined, { rowsFromCard: false }).ok).toBe(false);
    }
  }, 60_000);

  it('never reads a wrong score from cards with fewer rows (the ground rule)', () => {
    let wrong = 0;
    let read = 0;
    for (let seed = 1; seed <= 16; seed++) {
      let s = seed * 4517;
      const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
      const rows = [13, 14, 15][seed % 3] ?? 15;
      const truth = Array.from({ length: rows }, () => VALUES[Math.floor(next() * VALUES.length)]!);
      const r = readCard(
        syntheticCard(
          scored(truth, {
            angle: (next() - 0.5) * 30,
            columnWidth: 34 + next() * 30,
            noise: next() * 15,
            seed,
            width: 900,
            height: 1400,
          }),
          { ...REGIONAL_16, rows },
        ),
      );
      if (!r.ok) continue;
      read++;
      expect(r.card.rows).toHaveLength(rows);
      r.card.rows.forEach((row, i) => {
        if (row.value !== null && row.value !== truth[i]) wrong++;
      });
    }
    expect(wrong).toBe(0);
    expect(read).toBeGreaterThanOrEqual(14);
  }, 120_000);

  it('says why when there is no card, or it is cut off', () => {
    const blank = syntheticCard({ punches: [], at: { x: 5, y: 5 } });
    expect(readCard(blank)).toEqual({ ok: false, reason: 'NO_CARD' });
    const cut = syntheticCard({ punches: [], at: { x: 0.5, y: 0.05 } });
    expect(readCard(cut)).toMatchObject({ ok: false });
  });

  it('never auto-accepts a wrong score across many random cards (the ground rule)', () => {
    let wrong = 0;
    let flagged = 0;
    let rows = 0;
    let refused = 0;
    for (let seed = 1; seed <= 30; seed++) {
      let s = seed * 9301;
      const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
      const truth = Array.from({ length: 16 }, () => VALUES[Math.floor(next() * VALUES.length)]!);
      const result = readCard(
        syntheticCard(
          scored(truth, {
            angle: (next() - 0.5) * 40,
            columnWidth: 34 + next() * 40,
            shade: next() * 0.5,
            noise: next() * 20,
            paper: 190 + next() * 60,
            seed,
            width: 900,
            height: 1300,
          }),
        ),
      );
      // Refusing a frame is safe: the desk just holds the card a moment longer.
      if (!result.ok) {
        refused++;
        continue;
      }
      result.card.rows.forEach((r, i) => {
        rows++;
        if (r.value === null) flagged++;
        else if (r.value !== truth[i]) wrong++;
      });
    }
    expect(wrong).toBe(0);
    expect(refused).toBeLessThanOrEqual(2);
    expect(flagged / rows).toBeLessThan(0.05);
  }, 120_000);
});
