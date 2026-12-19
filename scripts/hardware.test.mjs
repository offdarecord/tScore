import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  amazonAvailability,
  hardwareProblems,
  loadHardware,
  productUrl,
  renderHardwarePage,
} from './hardware.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = loadHardware(root);
const template = readFileSync(join(root, 'site/hardware.html'), 'utf8');
const STORE = 'https://www.amazon.com.au';

describe('Recommended hardware page', () => {
  it('has a well-formed product list', () => {
    expect(hardwareProblems(data)).toEqual([]);
  });

  it('lists as tested only cameras the user guide says read cards', () => {
    const guide = readFileSync(join(root, 'docs/guide/cameras.md'), 'utf8');
    const tested = guide.slice(
      guide.indexOf('## Tested cameras'),
      guide.indexOf('## Recommended kit'),
    );
    for (const p of data.products.filter((p) => p.status === 'tested')) {
      const rows = tested.split('\n').filter((l) => l.startsWith(`| ${p.name} `));
      expect(
        rows.some((r) => r.includes('**Reads')),
        p.name,
      ).toBe(true);
    }
  });

  it('links an exact listing, or a search until the listing is known', () => {
    expect(productUrl(STORE, { asin: 'B07PQJZK66' })).toBe(
      'https://www.amazon.com.au/dp/B07PQJZK66',
    );
    expect(productUrl(STORE, { asin: '', search: 'Avery L7651' })).toBe(
      'https://www.amazon.com.au/s?k=Avery%20L7651',
    );
    expect(productUrl(STORE, { asin: 'B07PQJZK66' }, 'tscore-22')).toBe(
      'https://www.amazon.com.au/dp/B07PQJZK66?tag=tscore-22',
    );
  });

  it('fills every marker and says nothing about affiliates until a tag is set', () => {
    const page = renderHardwarePage(template, { ...data, affiliateTag: '' });
    expect(page).not.toMatch(/<!-- hardware:/);
    expect(page).not.toMatch(/affiliate|Associate|tag=|sponsored/i);
    for (const p of data.products) expect(page).toContain(p.name);
  });

  it('marks every link and adds the disclosure once a tag is set', () => {
    const page = renderHardwarePage(template, { ...data, affiliateTag: 'tscore-22' });
    const links = page.match(/href="https:\/\/www\.amazon[^"]*"/g) ?? [];
    const own = links.filter((l) => l.startsWith(`href="${STORE}/`));
    expect(own).toHaveLength(data.products.length);
    for (const l of own) expect(l).toContain('tag=tscore-22');
    // A tag earns only on the store that issued it: other countries' links stay plain.
    const others = links.filter((l) => !l.startsWith(`href="${STORE}/`));
    expect(others.length).toBeGreaterThan(0);
    for (const l of others) expect(l).not.toContain('tag=');
    expect(page.match(/<span>\(affiliate link\)<\/span>/g)).toHaveLength(data.products.length);
    expect(page.match(/rel="sponsored noopener"/g)).toHaveLength(data.products.length);
    expect(page).toContain('As an Amazon Associate');
    // Every Amazon link opens in a new tab, and can't reach back into this page.
    expect(page.match(/target="_blank" rel="[a-z ]*noopener"/g)).toHaveLength(links.length);
  });

  it('points every in-page link and icon at something on the page', () => {
    const page = renderHardwarePage(template, data).replace(/<!--[\s\S]*?-->/g, '');
    const ids = new Set([...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
    const targets = [...page.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
    // The step panels link to the laptop, camera, look-alikes, labels and mat sections.
    expect(targets).toEqual(
      expect.arrayContaining([
        'own-h',
        'camera-h',
        'untested',
        'labels-h',
        'mat-h',
        'icon-printer',
      ]),
    );
    for (const t of targets) expect(ids, `#${t}`).toContain(t);
  });

  it('refuses a typo in the product list', () => {
    const bad = { ...data, products: [{ ...data.products[0], status: 'tsted', asin: 'abc' }] };
    expect(hardwareProblems({ ...data, storeName: '' })).toEqual(['storeName is missing']);
    expect(hardwareProblems(bad)).toEqual([
      'gawervan-kb-700: unknown status tsted',
      'gawervan-kb-700: asin must be 10 letters or digits',
    ]);
  });
});

describe("reading an Amazon product page's availability", () => {
  it('reads a product on sale', () => {
    expect(
      amazonAvailability(
        200,
        '<div id="availability">In stock</div><input id="add-to-cart-button">',
      ),
    ).toBe('ok');
  });

  it('reads a product listed but not for sale', () => {
    expect(amazonAvailability(200, '<div id="outOfStock">Currently unavailable.</div>')).toBe(
      'unavailable',
    );
  });

  it('reads a page that no longer exists', () => {
    expect(amazonAvailability(404, "Sorry! We couldn't find that page")).toBe('gone');
  });

  it('never reports a robot check or an error as a problem', () => {
    expect(amazonAvailability(200, '<form action="/errors/validateCaptcha">')).toBe('unchecked');
    expect(amazonAvailability(503, '')).toBe('unchecked');
    expect(amazonAvailability(200, '<html>something else</html>')).toBe('unchecked');
  });
});
