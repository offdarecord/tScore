import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  SCORE_VALUES,
  countedScores,
  gateTieBreaks,
  isScoreValue,
  missedSectionScore,
  penaltyEffect,
  sectionScores,
} from './scores.js';

describe('isScoreValue', () => {
  it('accepts every default score value', () => {
    for (const v of SCORE_VALUES) expect(isScoreValue(v)).toBe(true);
  });

  it.each([4, -1, 6, 1.5, '0', null, undefined])('rejects %s', (v) => {
    expect(isScoreValue(v)).toBe(false);
  });
});

describe('gate trials (ADR 0018)', () => {
  const card = [0, 1, 2, 3, 5];

  it('a gate section scores anything from 0 to 11 on a 0/1/2/3/5 card', () => {
    expect(sectionScores(card, 'sum_of_gates')).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(sectionScores(card)).toEqual(card);
    expect(sectionScores(card, 'one_value')).toEqual(card);
  });

  it('every sum of different gates is a section score, and nothing else is', async () => {
    await fc.assert(
      fc.property(fc.subarray([1, 2, 3, 5]), (gates) => {
        const sum = gates.reduce((a, b) => a + b, 0);
        expect(sectionScores(card, 'sum_of_gates')).toContain(sum);
      }),
    );
    expect(sectionScores(card, 'sum_of_gates')).not.toContain(12);
  });

  it('ties are split by most 11s, working down, then a ride-off', () => {
    expect(gateTieBreaks(card)).toEqual([
      'total',
      'most_11',
      'most_10',
      'most_9',
      'most_8',
      'most_7',
      'most_6',
      'most_5',
      'most_4',
      'most_3',
      'most_2',
      'most_1',
      'ride_off',
    ]);
  });

  it('a penalty adds to the total in a normal trial and takes off in a gate trial', () => {
    expect(penaltyEffect(3)).toBe(3);
    expect(penaltyEffect(3, 'one_value')).toBe(3);
    expect(penaltyEffect(3, 'sum_of_gates')).toBe(-3);
  });

  it('a section with nothing marked may be scored 5 in a normal trial and 0 in a gate trial', () => {
    expect(missedSectionScore()).toBe(5);
    expect(missedSectionScore('sum_of_gates')).toBe(0);
  });

  it('results count the card values, or for gates the scores the tie-breaks count', () => {
    const normal = { score_values: card, tie_breaks: ['total', 'most_0', 'fewest_5'] };
    expect(countedScores(normal)).toEqual(card);
    expect(
      countedScores({
        score_values: sectionScores(card, 'sum_of_gates'),
        tie_breaks: gateTieBreaks(card),
        section_rule: 'sum_of_gates',
      }),
    ).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });
});
