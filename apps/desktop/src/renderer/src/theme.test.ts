import { describe, expect, it } from 'vitest';
import { STATUS } from './theme';
import { contrast } from './riders/statusLook';

/** Each status text colour and the box it sits on (#342). */
const PAIRS = [
  ['--ts-ok-fg', '--ts-ok-bg'],
  ['--ts-warn-fg', '--ts-warn-bg'],
  ['--ts-warn-fg', '--ts-warn-pane'],
  ['--ts-missed-fg', '--ts-warn-pane'],
  ['--ts-error-fg', '--ts-error-bg'],
  ['--ts-info-fg', '--ts-info-bg'],
  ['--ts-selected-fg', '--ts-selected-bg'],
  ['--ts-quiet-fg', '--ts-quiet-bg'],
  ['--ts-quiet-fg', '--ts-not-ridden-bg'],
  ['--ts-off-fg', '--ts-off-bg'],
  ['--ts-muted-fg', '--ts-muted-bg'],
] as const;

describe('status colours (#342)', () => {
  for (const scheme of ['light', 'dark'] as const) {
    for (const [fg, bg] of PAIRS) {
      it(`${fg} on ${bg} meets WCAG AA in ${scheme}`, () => {
        expect(contrast(STATUS[scheme][fg], STATUS[scheme][bg])).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it('gives every colour a value in Light and in Dark', () => {
    expect(Object.keys(STATUS.dark).sort()).toEqual(Object.keys(STATUS.light).sort());
  });
});
