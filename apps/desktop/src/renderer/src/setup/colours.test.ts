import { describe, expect, it } from 'vitest';
import { coloursInUse, nearestColour } from './colours';

describe('colours for a class', () => {
  it('offers each extra or mixed colour the event uses once', () => {
    const sky = { hex: '#00aaff', name: 'Sky' };
    expect(
      coloursInUse([
        { line: 'green' },
        { line: sky },
        { line: undefined },
        { line: { ...sky } },
        { line: 'none' },
        { line: { hex: '#8e3fb5' } },
      ]),
    ).toEqual([sky, { hex: '#8e3fb5' }]);
  });

  it('suggests the name of the nearest colour', () => {
    expect(nearestColour('#8e3fb5')).toBe('purple');
    expect(nearestColour('#ff0000')).toBe('red');
    expect(nearestColour('#fefefe')).toBe('white');
    expect(nearestColour('#1f60c0')).toBe('blue');
  });
});
