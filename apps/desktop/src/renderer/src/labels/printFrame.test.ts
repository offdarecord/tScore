import { describe, expect, it } from 'vitest';
import { PRINT_REST, printFrame, QUALITIES } from './printFrame';

describe('the print quality animation', () => {
  it('prints a patchy label on Draft, picks Best from the list, then prints a solid one', () => {
    const seen: string[] = [];
    const add = (what: string) => {
      if (seen.at(-1) !== what) seen.push(what);
    };
    for (let at = 0; at < 1; at += 0.005) {
      const f = printFrame(at);
      if (f.list > 0.9) add(`list on ${QUALITIES[f.row]}`);
      else if (f.scan !== null) add(`scan ${f.quality}`);
      else if (f.verdict > 0.9) add(`result ${f.quality}`);
    }
    expect(seen).toEqual([
      'scan draft',
      'result draft',
      'list on draft',
      'list on normal',
      'list on best',
      'scan best',
      'result best',
    ]);
  });

  it('never shows a label while the list is open, and rests on the solid label', () => {
    for (let at = 0; at < 1; at += 0.005) {
      const f = printFrame(at);
      if (f.list > 0) expect(f.verdict).toBe(0);
    }
    expect(printFrame(PRINT_REST)).toMatchObject({
      quality: 'best',
      out: 1,
      shown: 1,
      scan: null,
      verdict: 1,
      list: 0,
      pointer: { shown: 0 },
    });
  });
});
