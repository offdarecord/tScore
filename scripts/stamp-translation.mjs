// Records which English a translated guide page was made from (#310): sets the page's first line
// to `<!-- translated-from: … -->` with the English page's fingerprint, so `check:translations`
// can list the page when its English changes later. Run it once the translation matches the
// English as it is now.
//
//   npm run stamp:translation -- de event-day.md results.md
//
// For the error-code page, give errors.json and the codes now matching the English (or none,
// for every code the file translates): each code's `from` is set to its English fingerprint.
//
//   npm run stamp:translation -- de errors.json TS-CARD-001 TS-CARD-002

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url);
const { translationFingerprint, errorFingerprint, ERROR_CATALOGUE } = await jiti.import(
  join(root, 'packages/core/src/errors.ts'),
);

const [lang, ...args] = process.argv.slice(2);
const codes = args.filter((a) => a.startsWith('TS-'));
const pages = args.filter((a) => !a.startsWith('TS-'));
if (!lang || pages.length === 0) {
  console.error('Usage: npm run stamp:translation -- <lang> <page.md>... | errors.json [TS-…]');
  process.exit(1);
}
for (const page of pages) {
  if (page === 'errors.json') {
    const file = join(root, 'docs/guide', lang, page);
    const wording = JSON.parse(readFileSync(file, 'utf8'));
    for (const entry of ERROR_CATALOGUE) {
      const w = wording.codes[entry.code];
      if (!w || (codes.length > 0 && !codes.includes(entry.code))) continue;
      w.from = errorFingerprint(entry);
      console.log(`docs/guide/${lang}/errors.json: ${entry.code} translated from ${w.from}`);
    }
    writeFileSync(file, `${JSON.stringify(wording, null, 2)}\n`);
    continue;
  }
  const from = translationFingerprint(readFileSync(join(root, 'docs/guide', page), 'utf8'));
  const file = join(root, 'docs/guide', lang, page);
  const text = readFileSync(file, 'utf8').replace(
    /^<!-- translated-from: [0-9a-f]{8} -->\r?\n(\r?\n)?/,
    '',
  );
  // A blank line after it, as Prettier writes it.
  writeFileSync(file, `<!-- translated-from: ${from} -->\n\n${text}`);
  console.log(`docs/guide/${lang}/${page}: translated from ${from}`);
}
