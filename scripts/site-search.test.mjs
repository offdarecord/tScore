import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// What search engines and link previews read from each website page. A new page in site/ fails
// here until it has its own title, description and address, and is in site/sitemap.xml.

const SITE = 'https://offdarecord.github.io/tScore/';
const site = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'site');
const pages = readdirSync(site)
  // Not a page: Google Search Console reads google….html to check that the website is ours.
  .filter((f) => f.endsWith('.html') && !/^google[0-9a-f]+\.html$/.test(f))
  .map((file) => {
    const html = readFileSync(join(site, file), 'utf8');
    const find = (pattern) => html.match(pattern)?.[1];
    return {
      file,
      html,
      url: SITE + (file === 'index.html' ? '' : file),
      title: find(/<title>([^<]*)<\/title>/),
      description: find(/<meta\s+name="description"\s+content="([^"]*)"/),
      canonical: find(/<link rel="canonical" href="([^"]*)"/),
      og: (name) => find(new RegExp(`<meta\\s+property="og:${name}"\\s+content="([^"]*)"`)),
    };
  });

describe('Website pages in search results', () => {
  it.each(pages)('$file has a title and description short enough to show whole', (page) => {
    expect(page.title).toMatch(/ · tScore$/);
    expect(page.title.length).toBeLessThanOrEqual(60);
    expect(page.description.length).toBeGreaterThanOrEqual(70);
    expect(page.description.length).toBeLessThanOrEqual(160);
    expect(page.html.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it.each(pages)('$file says its own address, and a shared link shows the same words', (page) => {
    expect(page.canonical).toBe(page.url);
    expect(page.og('url')).toBe(page.url);
    expect(page.og('title')).toBe(page.title);
    expect(page.og('description')).toBe(page.description);
    expect(page.og('image')).toBe(`${SITE}media/banner.jpg`);
    const names = [...page.html.matchAll(/property="(og:[^"]*)"/g)].map((m) => m[1]);
    expect(names).toEqual([...new Set(names)]);
    expect(page.html).not.toMatch(/<meta\s+name="robots"[^>]*noindex/);
  });

  it('no two pages share a title or description', () => {
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
    expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length);
  });

  it("keeps Google Search Console's ownership file as Google gave it", () => {
    const file = 'google7b1c35f7f47062bb.html';
    expect(readFileSync(join(site, file), 'utf8').trim()).toBe(`google-site-verification: ${file}`);
  });

  it('the sitemap lists every page and nothing else', () => {
    const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
    const listed = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);
    expect(listed.sort()).toEqual(pages.map((p) => p.url).sort());
  });
});
