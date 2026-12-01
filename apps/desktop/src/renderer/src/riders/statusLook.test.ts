import { describe, expect, it } from 'vitest';
import { contrast, DIMMED, isOut, lightDark, STATUS_COLOURS, TEXT } from './statusLook';

describe('DNF and DNS row colours (#162)', () => {
  for (const status of ['dnf', 'dns'] as const) {
    for (const scheme of ['light', 'dark'] as const) {
      const c = STATUS_COLOURS[status][scheme];
      it(`${status} in ${scheme} meets WCAG AA`, () => {
        expect(contrast(TEXT[scheme], c.tint)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(DIMMED[scheme], c.tint)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c.badgeFg, c.badgeBg)).toBeGreaterThanOrEqual(4.5);
        // Non-text contrast (1.4.11) for the accent bar and the badge's border.
        expect(contrast(c.bar, c.tint)).toBeGreaterThanOrEqual(3);
      });
    }
  }

  it('DNF and DNS look different from each other', () => {
    for (const scheme of ['light', 'dark'] as const) {
      expect(STATUS_COLOURS.dnf[scheme].tint).not.toBe(STATUS_COLOURS.dns[scheme].tint);
      expect(STATUS_COLOURS.dnf[scheme].bar).not.toBe(STATUS_COLOURS.dns[scheme].bar);
    }
  });

  it('knows who is out, and writes light-dark pairs', () => {
    expect(isOut('dnf')).toBe(true);
    expect(isOut('dns')).toBe(true);
    expect(isOut('riding')).toBe(false);
    expect(lightDark('dns', 'tint')).toBe('light-dark(#e3e7ec, #313942)');
  });

  it('works out contrast as WCAG does', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#ffffff', '#ffffff')).toBe(1);
  });
});
