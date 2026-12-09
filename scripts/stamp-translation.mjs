// Records which English a translated guide page was made from (#310): sets the page's first line
// to `<!-- translated-from: … -->` with the English page's fingerprint, so `check:translations`
// can list the page when its English changes later. Run it once the translation matches the
// English as it is now.
//
//   npm run stamp:translation -- de event-day.md results.md

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url);
const { translationFingerprint } = await jiti.import(join(root, 'packages/core/src/errors.ts'));

const [lang, ...pages] = process.argv.slice(2);
if (!lang || pages.length === 0) {
  console.error('Usage: npm run stamp:translation -- <lang> <page.md>...');
  process.exit(1);
}
for (const page of pages) {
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
