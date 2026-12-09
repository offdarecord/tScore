import { parsePage, type GuidePage } from './markdown';

/**
 * The user guide (`docs/guide/`), built into the app so help works with no internet. The same
 * files are what GitHub shows. A page translated into a language sits in `docs/guide/<lang>/`
 * under the same name (#310); any page not translated yet shows in English.
 */
const sources = import.meta.glob<string>('../../../../../../docs/guide/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const translatedSources = import.meta.glob<string>('../../../../../../docs/guide/*/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const imageUrls = import.meta.glob<string>(
  '../../../../../../docs/guide/images/*.{png,jpg,jpeg,svg,webp}',
  { import: 'default', eager: true },
);

const fileName = (path: string) => path.slice(path.lastIndexOf('/') + 1);

export const GUIDE: ReadonlyMap<string, GuidePage> = new Map(
  Object.entries(sources).map(([path, md]) => {
    const id = fileName(path).replace(/\.md$/, '');
    return [id, parsePage(id, md)] as const;
  }),
);

/** Each language's translated pages, by language ("es") then page id. Never `images`. */
export const TRANSLATED: ReadonlyMap<string, ReadonlyMap<string, GuidePage>> = (() => {
  const out = new Map<string, Map<string, GuidePage>>();
  for (const [path, md] of Object.entries(translatedSources)) {
    const parts = path.split('/');
    const lang = parts.at(-2) ?? '';
    if (lang === 'images') continue;
    const id = fileName(path).replace(/\.md$/, '');
    const pages = out.get(lang) ?? new Map<string, GuidePage>();
    pages.set(id, parsePage(id, md));
    out.set(lang, pages);
  }
  return out;
})();

const merged = new Map<string, ReadonlyMap<string, GuidePage>>();

/** The guide in a language: its translated pages, and the English page for any other (#310). */
export function guideFor(lang: string): ReadonlyMap<string, GuidePage> {
  const pages = TRANSLATED.get(lang);
  if (!pages) return GUIDE;
  let guide = merged.get(lang);
  if (!guide) {
    guide = new Map([...GUIDE, ...pages]);
    merged.set(lang, guide);
  }
  return guide;
}

/** Whether a page shows in English because the language has no translation of it yet. */
export function inEnglishOnly(lang: string, page: string): boolean {
  return lang !== 'en' && TRANSLATED.has(lang) && !TRANSLATED.get(lang)?.has(page);
}

/** The contents page (`docs/guide/README.md`). */
export const CONTENTS = 'README';

/** The URL of an image a page refers to (`images/foo.png`), if the image exists. */
export function guideImage(href: string): string | undefined {
  const m = /^(?:\.\.?\/)?images\/([^/]+)$/.exec(href);
  if (!m) return undefined;
  const entry = Object.entries(imageUrls).find(([path]) => fileName(path) === m[1]);
  return entry?.[1];
}
