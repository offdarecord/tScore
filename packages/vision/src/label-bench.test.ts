import { describe, expect, it } from 'vitest';
import { CAMERA_SETTINGS } from './camera-bench.js';
import { labelFrames, labelSetting } from './label-bench.js';

// The labels on the camera bench (#299), in CI: a few settings, a few drawn labels each
// (invented numbers). A printed number may go unread, but never read as another rider's.
// `npm run bench:camera` runs every setting.

const SETTINGS = [
  'as drawn',
  'first document camera (column ÷ paper 0.26)',
  'JPEG quality 70',
  'grey noise 12',
  'deep hard shadow along the column',
  'card 300 px long',
];

describe('labels on the camera bench (#299)', () => {
  const frames = labelFrames(4);

  it.each(SETTINGS)(
    '%s: no printed number read as another rider',
    (name) => {
      const setting = CAMERA_SETTINGS.find((s) => s.name === name);
      expect(setting).toBeDefined();
      if (!setting) return;
      const r = labelSetting(setting, frames);
      expect(r.printedWrong).toBe(0);
      if (name === 'as drawn') expect(r.printed).toBe(r.found);
    },
    120_000,
  );
});
