import { cardProfile, type CardProfile } from '@tscore/core';
import { describe, expect, it, vi } from 'vitest';
import { keepCardType } from './keepCardType';

// Saving a new card type never fails quietly (#186): a missing part, or a blank card picture
// that can't be made into a file, comes back as an error, and nothing is saved.

const PROFILE = cardProfile('regional-16') as CardProfile;
const STRAIGHT = { width: 2, height: 2, data: new Uint8Array(4) };

describe('keeping a new card type', () => {
  it('says what is missing, and saves nothing', async () => {
    const save = vi.fn();
    vi.stubGlobal('window', { tscore: { saveTaughtCard: save } });
    const r = await keepCardType(null, STRAIGHT, 'columns');
    expect(r).toMatchObject({ ok: false, error: { code: 'TS-CARD-011' } });
    if (!r.ok) expect(r.error.message).toMatch(/circles on its scores/);
    const noPicture = await keepCardType(PROFILE, null, null);
    expect(noPicture).toMatchObject({ ok: false, error: { code: 'TS-CARD-011' } });
    expect(save).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("says so when the blank card's picture can't be made, and saves nothing", async () => {
    const save = vi.fn();
    vi.stubGlobal('window', { tscore: { saveTaughtCard: save } });
    const r = await keepCardType(PROFILE, STRAIGHT, null, () => Promise.reject(new Error('no')));
    expect(r).toMatchObject({ ok: false, error: { code: 'TS-CARD-012' } });
    expect(save).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('saves by the shelf path when everything is there', async () => {
    const save = vi
      .fn()
      .mockResolvedValue({ ok: true, value: { profile: PROFILE, replaced: false } });
    vi.stubGlobal('window', { tscore: { saveTaughtCard: save } });
    const png = new Uint8Array([1, 2, 3]);
    const r = await keepCardType(PROFILE, STRAIGHT, null, () => Promise.resolve(png));
    expect(r.ok).toBe(true);
    expect(save).toHaveBeenCalledWith(PROFILE, png);
    vi.unstubAllGlobals();
  });
});
