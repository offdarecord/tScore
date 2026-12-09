import { describe, expect, it } from 'vitest';
import { judgeTour } from './tour-check.mjs';

describe('tour pictures before a release (#350)', () => {
  it('needs the pictures checked when a screen changed', () => {
    const r = judgeTour(['apps/desktop/src/renderer/src/scan/ScanDesk.tsx', 'CHANGELOG.md']);
    expect(r).toMatchObject({ ok: false, checked: false });
    expect(r.screens).toEqual(['apps/desktop/src/renderer/src/scan/ScanDesk.tsx']);
  });

  it('counts changed words on a screen', () => {
    expect(judgeTour(['apps/desktop/src/locales/en.json']).ok).toBe(false);
  });

  it('passes once docs/media was refreshed, even with no picture changed', () => {
    const r = judgeTour(['apps/desktop/src/locales/en.json', 'docs/media/tour-checked.json']);
    expect(r).toMatchObject({ ok: true, checked: true });
  });

  it('asks nothing when no screen changed', () => {
    const r = judgeTour(['packages/vision/src/reader.ts', 'apps/desktop/src/main/index.ts']);
    expect(r).toMatchObject({ ok: true, screens: [] });
  });

  it("ignores the renderer's tests", () => {
    expect(judgeTour(['apps/desktop/src/renderer/src/scan/scanLogic.test.ts']).ok).toBe(true);
  });
});
