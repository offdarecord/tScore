import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  describeTypedScoreProblem,
  readTypedScores,
  singleDigitScores,
  typeGateScores,
} from './typed-scores.js';

const USUAL = [0, 1, 2, 3, 5];

function problemOf(r: ReturnType<typeof readTypedScores>) {
  if (!r.problem) throw new Error('expected a problem');
  return r.problem;
}

describe('reading typed scores', () => {
  it('reads one digit per section, ignoring spaces and commas', () => {
    const r = readTypedScores('01 02,5 3001', 10, USUAL);
    expect(r.scores).toEqual([0, 1, 0, 2, 5, 3, 0, 0, 1]);
    expect(r.tokens).toHaveLength(9);
    expect(r.problem).toEqual({ kind: 'too_few', missing: 1 });
    expect(r.complete).toBe(false);
    expect(r.total).toBe(12);
  });

  it('is complete with exactly one allowed score per section', () => {
    const r = readTypedScores('0102530010', 10, USUAL);
    expect(r.complete).toBe(true);
    expect(r.problem).toBeNull();
    expect(r.total).toBe(12);
  });

  it('names the first section that has something other than a score', () => {
    const r = readTypedScores('0104', 10, USUAL);
    expect(r.scores).toEqual([0, 1, 0, null]);
    expect(r.problem).toEqual({ kind: 'not_a_score', section: 4, text: '4' });
    expect(describeTypedScoreProblem(problemOf(r), USUAL)).toBe(
      "4 isn't a score (section 4). Use 0, 1, 2, 3 or 5.",
    );
  });

  it('says when too many scores are typed for the class', () => {
    const r = readTypedScores('00000', 4, USUAL);
    expect(r.problem).toEqual({ kind: 'too_many', sections: 4 });
    expect(describeTypedScoreProblem(problemOf(r), USUAL, 'Juniors')).toBe(
      'Too many scores: Juniors rides 4 sections.',
    );
  });

  it('counts what is still to type', () => {
    expect(describeTypedScoreProblem({ kind: 'too_few', missing: 1 }, USUAL)).toBe(
      '1 section still to type.',
    );
    expect(readTypedScores('', 6, USUAL).problem).toEqual({ kind: 'too_few', missing: 6 });
  });

  it('needs separators when a score has more than one digit (gate trials)', () => {
    const gate = [0, 5, 10, 20];
    expect(singleDigitScores(USUAL)).toBe(true);
    expect(singleDigitScores(gate)).toBe(false);
    const r = readTypedScores('10 0, 20 5', 4, gate);
    expect(r.scores).toEqual([10, 0, 20, 5]);
    expect(r.complete).toBe(true);
    expect(r.total).toBe(35);
  });

  it('refuses letters and other characters as scores', () => {
    const r = readTypedScores('0a1', 3, USUAL);
    expect(r.scores).toEqual([0, null, 1]);
    expect(r.problem).toEqual({ kind: 'not_a_score', section: 2, text: 'a' });
  });
});

describe('gate trials (ADR 0018)', () => {
  const card = [0, 1, 2, 3, 5];

  it('reads each section as 0 to 11, separated by ., a space or a comma', () => {
    const r = readTypedScores('6.0.11.3', 4, card, 'sum_of_gates');
    expect(r.scores).toEqual([6, 0, 11, 3]);
    expect(r.complete).toBe(true);
    expect(r.total).toBe(20);
    expect(readTypedScores('6 0,11 3', 4, card, 'sum_of_gates').scores).toEqual([6, 0, 11, 3]);
  });

  it('refuses a number the gates cannot add up to', () => {
    const r = readTypedScores('6.12.4', 3, card, 'sum_of_gates');
    expect(r.problem).toEqual({ kind: 'not_a_score', section: 2, text: '12' });
    expect(
      describeTypedScoreProblem(problemOf(r), card, undefined, undefined, 'sum_of_gates'),
    ).toBe("12 isn't a score (section 2). Use a number from 0 to 11.");
  });

  it('puts in the . as the desk types, like an IP address box', () => {
    const typing = (keys: string, sections = 4) => {
      let text = '';
      for (const k of keys) text = typeGateScores(text + k, sections);
      return text;
    };
    expect(typing('6')).toBe('6.');
    expect(typing('60113')).toBe('6.0.11.3');
    // After a 1: 0 or 1 makes 10 or 11; . keeps the 1; another digit starts the next section.
    expect(typing('1')).toBe('1');
    expect(typing('10')).toBe('10.');
    expect(typing('1.1.')).toBe('1.1.');
    expect(typing('15')).toBe('1.5.');
    // A . straight after one tScore put in adds nothing, so typing every . gives the same.
    expect(typing('6.0.11.3')).toBe('6.0.11.3');
    // No . after the class's last section.
    expect(typing('6011', 3)).toBe('6.0.11');
    // Anything else typed is kept, to be shown as wrong.
    expect(typing('6x')).toBe('6.x');
  });

  it('whatever is typed, the formatted text reads as the same sections', async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 11 }), { minLength: 1, maxLength: 30 }),
        (s) => {
          let text = '';
          for (const k of s.join('.')) text = typeGateScores(text + k, s.length);
          expect(readTypedScores(text, s.length, card, 'sum_of_gates').scores).toEqual(s);
        },
      ),
    );
  });
});
