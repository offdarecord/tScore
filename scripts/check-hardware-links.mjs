// Checks the website's Recommended hardware page still points at products people can buy: opens
// each exact Amazon listing in site/hardware.json and reads whether it's on sale. Run by the
// weekly Hardware watch and by /cut-release. It warns and never blocks: a product going out of
// stock is outside our control, and the website can change at any time, separately from a release.
//
//   node scripts/check-hardware-links.mjs            a short report
//   node scripts/check-hardware-links.mjs --report   JSON, for the Hardware watch's warnings
//
// Amazon often answers automated requests with a robot check instead of the product. That's
// reported as "couldn't check", never as a problem. The request carries no affiliate tag, so a
// check is never counted as a visit.

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { amazonAvailability, loadHardware, productUrl } from './hardware.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = loadHardware(root);
const findings = [];
const unchecked = [];

for (const product of data.products) {
  if (!product.asin) {
    if (product.status === 'tested') {
      findings.push({
        id: product.id,
        kind: 'no-listing',
        text: `**${product.name}**: the page links to an Amazon search, not the exact listing that was tested. Add its \`asin\` in site/hardware.json.`,
      });
    }
    continue;
  }
  const url = productUrl(data.store, product);
  let state;
  try {
    const res = await fetch(url, {
      headers: {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) tScore-hardware-check',
        'accept-language': 'en-AU,en;q=0.9',
      },
      signal: AbortSignal.timeout(20_000),
    });
    state = amazonAvailability(res.status, await res.text());
  } catch {
    state = 'unchecked';
  }
  if (state === 'gone') {
    findings.push({
      id: product.id,
      kind: 'gone',
      text: `**${product.name}**: Amazon has no page for it any more (${url}). Find a new listing or take it off the page.`,
    });
  } else if (state === 'unavailable') {
    findings.push({
      id: product.id,
      kind: 'unavailable',
      text: `**${product.name}**: Amazon says it's currently unavailable (${url}). Wait a week, or link another listing.`,
    });
  } else if (state === 'unchecked') {
    unchecked.push({ id: product.id, text: `${product.name} (${url})` });
  }
}

if (process.argv.includes('--report')) {
  console.log(JSON.stringify({ findings, unchecked }, null, 2));
} else {
  for (const f of findings) console.log(`WARN  ${f.text.replace(/\*\*/g, '').replace(/`/g, '')}`);
  for (const u of unchecked)
    console.log(
      `?     couldn't check ${u.text}: Amazon couldn't be reached or asked for a robot check; open it in a browser`,
    );
  if (findings.length === 0 && unchecked.length === 0)
    console.log('Every hardware listing is on sale.');
}
