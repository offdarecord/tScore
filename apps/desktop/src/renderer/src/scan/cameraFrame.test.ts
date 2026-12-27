import { describe, expect, it } from 'vitest';
import { CAMERA_REST, cameraFrame } from './cameraFrame';

describe('the camera brightness animation', () => {
  it('shows the camera, then too bright, three presses, then clear', () => {
    const seen: string[] = [];
    const add = (what: string) => {
      if (seen.at(-1) !== what) seen.push(what);
    };
    for (let at = 0; at < 1; at += 0.004) {
      const f = cameraFrame(at);
      if (f.zoom < 0.01 && at < 0.5) add('whole camera');
      else if (f.hand.press > 0.5) add('press');
      else if (f.hand.shown > 0.9) add('hand');
      else if (f.verdict > 0.9) add(f.clear ? 'clear' : 'too bright');
    }
    expect(seen).toEqual([
      'whole camera',
      'too bright',
      'hand',
      'press',
      'hand',
      'press',
      'hand',
      'press',
      'hand',
      'clear',
    ]);
  });

  it('only ever gets darker, and rests on the clear card with the buttons close up', () => {
    let last = 1;
    for (let at = 0; at < 1; at += 0.004) {
      const { wash } = cameraFrame(at);
      expect(wash).toBeLessThanOrEqual(last);
      last = wash;
    }
    const rest = cameraFrame(CAMERA_REST);
    expect(rest).toMatchObject({ zoom: 1, picture: 1, verdict: 1, clear: true });
    expect(rest.wash).toBeCloseTo(0);
    expect(rest.hand.shown).toBeCloseTo(0);
  });
});
