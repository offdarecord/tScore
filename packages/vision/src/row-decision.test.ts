import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { decodeRow, sumRow } from './row-decision.js';

const VALUES = [0, 1, 2, 3, 5] as const;
const row = (s: string) => [...s].map((c) => c === 'x');

describe('decodeRow (regional card, values 0 1 2 3 5)', () => {
  it.each([
    ['x....', 0],
    ['.x...', 1],
    ['..x..', 2],
    ['...x.', 3],
    ['....x', 5],
  ])('one hole %s reads %d', (cells, expected) => {
    expect(decodeRow(VALUES, row(cells))).toEqual({
      kind: 'value',
      value: expected,
      inverse: false,
    });
  });

  it.each([
    ['.xxxx', 0],
    ['xx.xx', 2],
    ['xxxx.', 5],
  ])('four holes %s is an inverse correction reading %d', (cells, expected) => {
    expect(decodeRow(VALUES, row(cells))).toEqual({
      kind: 'value',
      value: expected,
      inverse: true,
    });
  });

  it('no holes is NO_PUNCH', () => {
    expect(decodeRow(VALUES, row('.....'))).toEqual({ kind: 'flag', flag: 'NO_PUNCH' });
  });

  it.each(['xx...', 'x.x.x', 'xxxxx'])('%s is MULTI_PUNCH', (cells) => {
    expect(decodeRow(VALUES, row(cells))).toEqual({ kind: 'flag', flag: 'MULTI_PUNCH' });
  });

  it('rejects mismatched lengths', () => {
    expect(() => decodeRow(VALUES, row('x...'))).toThrow(RangeError);
  });
});

describe('sumRow (gate trial, gates 1 2 3 5, ADR 0018)', () => {
  it.each([
    ['x....', 0],
    ['.x...', 1],
    ['.xx..', 3],
    ['.x.xx', 9],
    ['.xxxx', 11],
    ['...x.', 3],
  ])('%s scores %d: every punched gate counts, with no correction', (cells, expected) => {
    expect(sumRow(VALUES, row(cells))).toEqual({ kind: 'value', value: expected, inverse: false });
  });

  it('nothing punched is NO_PUNCH, for a person', () => {
    expect(sumRow(VALUES, row('.....'))).toEqual({ kind: 'flag', flag: 'NO_PUNCH' });
  });

  it.each(['xx...', 'x...x', 'xxxxx'])('%s, the 0 cell with a gate, is MULTI_PUNCH', (cells) => {
    expect(sumRow(VALUES, row(cells))).toEqual({ kind: 'flag', flag: 'MULTI_PUNCH' });
  });

  it('the score is always the sum of the punched gates', async () => {
    await fc.assert(
      fc.property(fc.array(fc.boolean(), { minLength: 4, maxLength: 4 }), (gates) => {
        const punched = [false, ...gates];
        const d = sumRow(VALUES, punched);
        const sum = VALUES.reduce<number>((n, v, i) => n + (punched[i] ? v : 0), 0);
        expect(d).toEqual(
          gates.some(Boolean)
            ? { kind: 'value', value: sum, inverse: false }
            : { kind: 'flag', flag: 'NO_PUNCH' },
        );
      }),
    );
  });
});
