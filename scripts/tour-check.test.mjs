import { describe, expect, it } from 'vitest';
import { judgeTour, parseLog } from './tour-check.mjs';

const c = (sha, ...files) => ({ sha, subject: `commit ${sha}`, files });
const SCREEN = 'apps/desktop/src/renderer/src/scan/ScanDesk.tsx';
const WORDS = 'apps/desktop/src/locales/en.json';
const PICTURES = ['docs/media/home.png', 'docs/media/tour-checked.json'];

describe('tour pictures before a release (#350)', () => {
  it('needs the pictures checked when a screen changed', () => {
    const r = judgeTour([c('a1', SCREEN, 'CHANGELOG.md')]);
    expect(r.ok).toBe(false);
    expect(r.checkedAt).toBeUndefined();
    expect(r.since).toEqual([c('a1', SCREEN)]);
  });

  it('counts changed words on a screen', () => {
    expect(judgeTour([c('a1', WORDS)]).ok).toBe(false);
  });

  it('passes when the pictures were checked after the last screen change, even unchanged', () => {
    const r = judgeTour([c('a1', SCREEN), c('a2', 'docs/media/tour-checked.json')]);
    expect(r).toMatchObject({ ok: true, checkedAt: { sha: 'a2' }, since: [] });
  });

  it('fails when a screen changed after the pictures were checked', () => {
    const r = judgeTour([c('a1', SCREEN), c('a2', ...PICTURES), c('a3', WORDS), c('a4', 'x.md')]);
    expect(r).toMatchObject({ ok: false, checkedAt: { sha: 'a2' } });
    expect(r.since.map((s) => s.sha)).toEqual(['a3']);
  });

  it('passes a screen change that retakes the pictures in the same commit', () => {
    expect(judgeTour([c('a1', SCREEN, ...PICTURES)]).ok).toBe(true);
  });

  it('asks nothing when no screen changed', () => {
    const r = judgeTour([
      c('a1', 'packages/vision/src/reader.ts', 'apps/desktop/src/main/index.ts'),
    ]);
    expect(r).toMatchObject({ ok: true, since: [] });
  });

  it("ignores the renderer's tests", () => {
    expect(judgeTour([c('a1', 'apps/desktop/src/renderer/src/scan/scanLogic.test.ts')]).ok).toBe(
      true,
    );
  });

  it("reads git log's output, with merge commits that list no files", () => {
    const log = `@@a1 feat: one\n\n${SCREEN}\n@@m2 Merge branch\n@@a3 docs: pictures\n\n${PICTURES[0]}\n`;
    expect(parseLog(log)).toEqual([
      { sha: 'a1', subject: 'feat: one', files: [SCREEN] },
      { sha: 'm2', subject: 'Merge branch', files: [] },
      { sha: 'a3', subject: 'docs: pictures', files: [PICTURES[0]] },
    ]);
  });
});
