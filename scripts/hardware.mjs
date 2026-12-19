// The website's Recommended hardware page: its product list (site/hardware.json), the Amazon
// links, the product cards, and how an Amazon page says whether a product is still on sale.
// Product links open in a new tab, so the page stays open for comparing.
// Used by build-site.mjs (the page) and check-hardware-links.mjs (the release and weekly check).
//
// Affiliate links go on the website only, never in the user guide: the guide is built into the
// app's offline Help, and Amazon's Associates policies don't allow its links in desktop software.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const GROUPS = ['cameras', 'cameras-untested', 'labels', 'mat-light', 'other'];
export const STATUSES = {
  tested: { badge: 'Tested: recommended', className: 'ok' },
  untested: { badge: 'Untested', className: 'warn' },
  needed: { badge: 'Needed', className: 'need' },
  optional: { badge: 'Optional', className: 'opt' },
};

/** Reads site/hardware.json and checks its shape, so a typo fails the build, not the page. */
export function loadHardware(root) {
  const data = JSON.parse(readFileSync(join(root, 'site/hardware.json'), 'utf8'));
  const problems = hardwareProblems(data);
  if (problems.length > 0) throw new Error(`site/hardware.json: ${problems.join('; ')}`);
  return data;
}

const STORE = /^https:\/\/www\.amazon\.[a-z.]+$/;

export function hardwareProblems(data) {
  const problems = [];
  if (!/^https:\/\/www\.amazon\.[a-z.]+$/.test(data.store ?? ''))
    problems.push('store must be an Amazon site');
  if (!data.storeName) problems.push('storeName is missing');
  if (typeof data.affiliateTag !== 'string') problems.push('affiliateTag must be a string');
  const ids = new Set();
  for (const p of data.products ?? []) {
    const where = p.id ?? '(no id)';
    if (!/^[a-z0-9-]+$/.test(p.id ?? ''))
      problems.push(`${where}: id must be lower-case words and hyphens`);
    if (ids.has(p.id)) problems.push(`${where}: id used twice`);
    ids.add(p.id);
    if (!GROUPS.includes(p.group)) problems.push(`${where}: unknown group ${p.group}`);
    if (!(p.status in STATUSES)) problems.push(`${where}: unknown status ${p.status}`);
    if (!p.name || !p.text) problems.push(`${where}: needs a name and text`);
    if (p.asin && !/^[A-Z0-9]{10}$/.test(p.asin))
      problems.push(`${where}: asin must be 10 letters or digits`);
    if (!p.asin && !p.search) problems.push(`${where}: needs an asin or a search`);
    for (const e of p.elsewhere ?? []) {
      if (!STORE.test(e.store ?? '')) problems.push(`${where}: ${e.region} needs an Amazon store`);
      if (!e.region || !e.storeName || !e.text || !e.search) {
        problems.push(`${where}: each elsewhere needs a region, storeName, text and search`);
      }
    }
  }
  return problems;
}

/** The product's Amazon link: its exact listing, or a search until the listing is known. */
export function productUrl(store, product, tag = '') {
  const url = product.asin
    ? new URL(`/dp/${product.asin}`, store)
    : new URL(`/s?k=${encodeURIComponent(product.search)}`, store);
  if (tag) url.searchParams.set('tag', tag);
  return url.toString();
}

/** Text made safe to put in the page's HTML. */
export const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** One group's product cards, as list items for the page's `<ul class="kit">`. */
export function renderGroup(data, group) {
  const tagged = data.affiliateTag !== '';
  return data.products
    .filter((p) => p.group === group)
    .map((p) => {
      const s = STATUSES[p.status];
      const link = p.asin
        ? `${p.linkName ?? p.name} on ${data.storeName}`
        : `Find it on ${data.storeName}`;
      const rel = tagged ? 'sponsored noopener' : 'noopener';
      const note = tagged ? ' <span>(affiliate link)</span>' : '';
      // Other countries' Amazon stores: the tag only earns on the store it was issued for.
      const elsewhere = (p.elsewhere ?? []).map((e) => {
        const own = tagged && e.store === data.store;
        const url = productUrl(e.store, e, own ? data.affiliateTag : '');
        return `    <li><strong>${escape(e.region)}:</strong> ${escape(e.text)} <a href="${escape(url)}" target="_blank" rel="${own ? 'sponsored noopener' : 'noopener'}">Find it on ${escape(e.storeName)}</a>${own ? ' <span>(affiliate link)</span>' : ''}</li>`;
      });
      return [
        `<li>`,
        `  <span class="badge ${s.className}">${s.badge}</span>`,
        `  <h3>${escape(p.name)}</h3>`,
        `  <p>${escape(p.text)}</p>`,
        `  <p class="buy"><a href="${escape(productUrl(data.store, p, data.affiliateTag))}" target="_blank" rel="${rel}">${escape(link)}</a>${note}</p>`,
        ...(elsewhere.length
          ? [
              `  <p id="${escape(p.id)}-elsewhere">Elsewhere:</p>`,
              '  <ul class="regions">',
              ...elsewhere,
              '  </ul>',
            ]
          : []),
        `</li>`,
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');
}

const DISCLOSURE =
  'Links marked <em>(affiliate link)</em> are Amazon affiliate links. As an Amazon Associate, ' +
  "tScore's maintainer earns from qualifying purchases, at no extra cost to you, which helps " +
  'keep tScore free. Everything here was tried with tScore or is asked for in the user guide, ' +
  'and you can buy it anywhere.';

/** Fills the page's `<!-- hardware:… -->` markers from the product list. */
export function renderHardwarePage(template, data) {
  const tagged = data.affiliateTag !== '';
  let page = template;
  for (const group of GROUPS)
    page = page.replace(`<!-- hardware:${group} -->`, renderGroup(data, group));
  page = page.replace(
    '<!-- hardware:disclosure -->',
    tagged ? `<p class="disclose">${DISCLOSURE}</p>` : '',
  );
  page = page.replace(
    '<!-- hardware:footer -->',
    tagged
      ? '<p>As an Amazon Associate, tScore’s maintainer earns from qualifying purchases.</p>'
      : '',
  );
  const left = page.match(/<!-- hardware:[a-z-]+ -->/);
  if (left) throw new Error(`site/hardware.html: unknown marker ${left[0]}`);
  return page;
}

/**
 * What an Amazon product page says about the product: `ok`, `unavailable` (listed but not for
 * sale), `gone` (no such page), or `unchecked` (Amazon answered with a robot check or an error,
 * so we can't tell: never reported as a problem).
 *
 * It reads the page's availability box first, then the buy buttons, and only then the
 * out-of-stock notice, never the whole page: Amazon's pages carry the words "Currently
 * unavailable" in scripts and hidden templates even when the product is on sale, so a search of
 * the whole page reported every listing as unavailable (Dec 2026).
 */
export function amazonAvailability(status, html) {
  if (status === 404 || status === 410) return 'gone';
  if (status === 503 || status === 429 || status >= 500) return 'unchecked';
  if (
    /validateCaptcha|Enter the characters you see below|api-services-support@amazon/i.test(html)
  ) {
    return 'unchecked';
  }
  if (status !== 200) return 'unchecked';
  const box = boxText(html, 'availability');
  if (/currently unavailable|out of stock|no longer available/i.test(box)) return 'unavailable';
  if (/in stock|left in stock|usually (dispatched|ships)|available to ship/i.test(box)) return 'ok';
  if (/id="(add-to-cart-button|buy-now-button)"/.test(html)) return 'ok';
  if (/currently unavailable/i.test(boxText(html, 'outOfStock'))) return 'unavailable';
  return 'unchecked';
}

/** The words in the element with this id, up to its first closing `</div>`, without tags. */
function boxText(html, id) {
  const start = html.indexOf(`id="${id}"`);
  if (start < 0) return '';
  const end = html.indexOf('</div>', start);
  // Only the words between tags count; the text is matched, never shown, so tags are dropped by
  // splitting rather than by a replace.
  return html
    .slice(html.indexOf('>', start) + 1, end < 0 ? undefined : end)
    .split('<')
    .map((part, i) => (i === 0 ? part : part.slice(part.indexOf('>') + 1)))
    .join(' ')
    .split(/\s+/)
    .join(' ')
    .trim();
}
