import { ERROR_CATALOGUE, errorAnchor } from '@tscore/core';
import { describe, expect, it } from 'vitest';
import { CONTENTS, GUIDE, guideFor, guideImage, inEnglishOnly, TRANSLATED } from './guide';
import { linksIn, resolveLink } from './markdown';
import { HELP_TOPICS } from './topics';

const anchors = (page: string) => new Set(GUIDE.get(page)?.headingIds.values() ?? []);

/** Why a page and heading can't be reached, or null if it can. */
function broken(page: string, anchor?: string): string | null {
  if (!GUIDE.has(page)) return `no page ${page}.md`;
  if (anchor && !anchors(page).has(anchor)) return `no heading #${anchor} on ${page}.md`;
  return null;
}

describe('user guide', () => {
  it('is built into the app, with a contents page', () => {
    expect(GUIDE.size).toBeGreaterThan(5);
    expect(GUIDE.has(CONTENTS)).toBe(true);
  });

  it('gives every page a title', () => {
    for (const page of GUIDE.values()) expect(page.title, page.id).not.toBe(page.id);
  });

  it('lists every page on the contents page', () => {
    const listed = new Set(
      linksIn(GUIDE.get(CONTENTS)?.tokens ?? []).links.map((href) => {
        const t = resolveLink(CONTENTS, href);
        return t.kind === 'page' ? t.page : href;
      }),
    );
    const missing = [...GUIDE.keys()].filter((id) => id !== CONTENTS && !listed.has(id));
    expect(missing).toEqual([]);
  });

  it('has no broken links or missing images', () => {
    const problems: string[] = [];
    for (const page of GUIDE.values()) {
      const { links, images } = linksIn(page.tokens);
      for (const href of links) {
        const t = resolveLink(page.id, href);
        if (t.kind === 'other') problems.push(`${page.id}.md: ${href} isn't a guide page or https`);
        if (t.kind === 'page') {
          const why = broken(t.page, t.anchor);
          if (why) problems.push(`${page.id}.md: ${href}: ${why}`);
        }
      }
      for (const src of images) {
        if (!guideImage(src))
          problems.push(`${page.id}.md: image ${src} not in docs/guide/images/`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('has a page and heading for every screen', () => {
    const problems = Object.entries(HELP_TOPICS).flatMap(([screen, t]) => {
      const why = broken(t.page, 'anchor' in t ? t.anchor : undefined);
      return why ? [`${screen}: ${why}`] : [];
    });
    expect(problems).toEqual([]);
  });

  it('has an entry for every error code', () => {
    const missing = ERROR_CATALOGUE.filter((e) => broken('errors', errorAnchor(e.code)));
    expect(missing.map((e) => e.code)).toEqual([]);
  });
});

describe('the guide in other languages (#310)', () => {
  for (const [lang, pages] of TRANSLATED) {
    it(`${lang}: every page translates an English page, keeping its heading ids`, () => {
      const problems: string[] = [];
      for (const [id, page] of pages) {
        const english = GUIDE.get(id);
        if (!english) {
          problems.push(`${lang}/${id}.md has no English page`);
          continue;
        }
        const theirs = [...page.headingIds.values()];
        const ours = [...english.headingIds.values()];
        if (theirs.join(' ') !== ours.join(' '))
          problems.push(`${lang}/${id}.md headings [${theirs}] are not [${ours}]`);
      }
      expect(problems).toEqual([]);
    });

    it(`${lang}: has no broken links or missing images`, () => {
      const problems: string[] = [];
      for (const page of pages.values()) {
        const { links, images } = linksIn(page.tokens);
        for (const href of links) {
          const t = resolveLink(page.id, href);
          if (t.kind === 'other') problems.push(`${lang}/${page.id}.md: ${href}`);
          if (t.kind !== 'page') continue;
          const target = t.english || !pages.has(t.page) ? GUIDE.get(t.page) : pages.get(t.page);
          // A link to a page not translated yet goes up a folder (`../page.md`), as on GitHub.
          if (!t.english && !pages.has(t.page) && t.page !== page.id)
            problems.push(`${lang}/${page.id}.md: ${href} isn't translated: write ../${t.page}.md`);
          if (!target) problems.push(`${lang}/${page.id}.md: ${href}: no such page`);
          else if (t.anchor && ![...target.headingIds.values()].includes(t.anchor))
            problems.push(`${lang}/${page.id}.md: ${href}: no heading #${t.anchor}`);
        }
        for (const src of images)
          if (!guideImage(src)) problems.push(`${lang}/${page.id}.md: image ${src}`);
      }
      expect(problems).toEqual([]);
    });

    it(`${lang}: shows translated pages and English for the rest`, () => {
      const guide = guideFor(lang);
      expect(guide.size).toBe(GUIDE.size);
      for (const id of pages.keys()) expect(guide.get(id)).toBe(pages.get(id));
      expect(inEnglishOnly(lang, CONTENTS)).toBe(!pages.has(CONTENTS));
      expect(inEnglishOnly('en', 'errors')).toBe(false);
    });
  }
});
