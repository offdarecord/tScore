import { describe, expect, it } from 'vitest';
import { started, wrongSwitches } from './check-packaged.mjs';

const app = (switches) =>
  Buffer.concat([
    Buffer.from('program dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX'),
    Buffer.from([1, switches.length]),
    Buffer.from(switches),
  ]);

describe('the packaged app', () => {
  it("has Electron's switches set", () => {
    expect(wrongSwitches(app('000011011'))).toEqual([]);
    expect(wrongSwitches(app('100001011'))).toEqual([
      'runAsNode',
      'enableEmbeddedAsarIntegrityValidation',
    ]);
    expect(wrongSwitches(Buffer.from('program'))).toEqual(['none found']);
  });

  it('has started once its screen has loaded and nothing went wrong', () => {
    expect(started('tScore starting')).toBe(false);
    expect(started('tScore starting\nwindow loaded: desk')).toBe(true);
    expect(started('window loaded: desk\ncall refused: not from a tScore window')).toContain(
      'call refused',
    );
  });
});
