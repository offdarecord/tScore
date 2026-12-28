import { describe, expect, it } from 'vitest';
import { safeName } from './file-name';

describe('safeName', () => {
  it('drops characters Windows and macOS refuse in a name', () => {
    expect(safeName('A/B: "C" <D>?*|')).toBe('AB C D');
  });
  it('drops trailing dots and spaces, and squeezes spaces', () => {
    expect(safeName('  Sam   Example.. ')).toBe('Sam Example');
  });
  it('keeps a reserved device name from being the name', () => {
    expect(safeName('CON')).toBe('_CON');
    expect(safeName('lpt1.pdf')).toBe('_lpt1.pdf');
  });
  it('uses the fallback when nothing is left', () => {
    expect(safeName('???', 'x')).toBe('x');
  });
  it('keeps names to 100 characters', () => {
    expect(safeName('a'.repeat(300))).toHaveLength(100);
  });
});
