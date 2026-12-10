// Generates the guide's error-code page (docs/guide/errors.md) from the error catalogue in
// packages/core/src/errors.ts (ADR 0012), and the same page in each language that has the
// page's wording in docs/guide/<lang>/errors.json (#310). Never edit a generated page by hand:
// change errors.ts, or translate errors.json.
//
//   npm run gen:errors               regenerate
//   npm run gen:errors -- --check    fail if a page is out of date (CI)

import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const guide = join(root, 'docs/guide');
const jiti = createJiti(import.meta.url);
const { renderErrorCatalogue } = await jiti.import(join(root, 'packages/core/src/errors.ts'));

const pages = [{ page: join(guide, 'errors.md'), wanted: renderErrorCatalogue() }];
for (const entry of await readdir(guide, { withFileTypes: true })) {
  const text = join(guide, entry.name, 'errors.json');
  if (!entry.isDirectory() || !existsSync(text)) continue;
  const wording = JSON.parse(await readFile(text, 'utf8'));
  pages.push({ page: join(guide, entry.name, 'errors.md'), wanted: renderErrorCatalogue(wording) });
}

let stale = false;
for (const { page, wanted } of pages) {
  const name = relative(root, page).replaceAll('\\', '/');
  if (process.argv.includes('--check')) {
    const current = await readFile(page, 'utf8').catch(() => '');
    if (current !== wanted) {
      console.error(`${name} is out of date. Run: npm run gen:errors`);
      stale = true;
    }
  } else {
    await writeFile(page, wanted);
    console.log(`Wrote ${name}`);
  }
}
if (stale) process.exit(1);
