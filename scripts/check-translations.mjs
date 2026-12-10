// Checks every translation in apps/desktop/src/locales against English (#310).
//
//   npm run check:translations              fail on a key English doesn't have, a placeholder
//                                           or tag that differs, an empty message, or a key
//                                           written twice; list the messages not translated yet
//   npm run check:translations -- --strict  also fail on a message not translated yet (release)
//
// A message a language doesn't have yet shows in English in the app, so a gap is listed (and in
// the CI run's summary) rather than failing every pull request that adds English wording. Guide
// pages (docs/guide/<lang>/) not translated yet are listed the same way, and so are translated
// pages and error-code entries whose English has changed since they were translated: each
// records the fingerprint of the English it was made from (`<!-- translated-from: … -->` on a
// page, `from` in errors.json). `--strict` fails on those too.

import { appendFileSync, existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'apps/desktop/src/locales');
const strict = process.argv.includes('--strict');
const guideDir = join(root, 'docs/guide');
const jiti = createJiti(import.meta.url);
const { ERROR_CATALOGUE, errorFingerprint, translationFingerprint } = await jiti.import(
  join(root, 'packages/core/src/errors.ts'),
);

/** Guide pages (`docs/guide/*.md`) a language has no translation of yet (#310). */
export function untranslatedPages(english, translated) {
  const have = new Set(translated);
  return english.filter((f) => !have.has(f)).map((f) => f.replace(/.md$/, ''));
}

/** The fingerprint a translated page records of its English (`<!-- translated-from: … -->`). */
export function translatedFrom(page) {
  return /^<!-- translated-from: ([0-9a-f]{8}) -->/.exec(page)?.[1] ?? null;
}

/**
 * Translated guide pages that don't say which English they were made from (a problem), and
 * those whose English has changed since (listed). `english` and `translated` map page names to
 * their text; the generated error-code page is checked through its errors.json instead.
 */
export function pagesBehind(english, translated) {
  const unstamped = [];
  const behind = [];
  for (const [name, text] of translated) {
    if (name === 'errors.md' || !english.has(name)) continue;
    const from = translatedFrom(text);
    if (from === null) unstamped.push(name.replace(/.md$/, ''));
    else if (from !== translationFingerprint(english.get(name)))
      behind.push(name.replace(/.md$/, ''));
  }
  return { unstamped, behind };
}

/** Error codes a language's errors.json hasn't translated, and those whose English changed. */
export function errorsBehind(wording) {
  const missing = [];
  const behind = [];
  for (const e of ERROR_CATALOGUE) {
    const theirs = wording?.codes?.[e.code];
    if (!theirs) missing.push(e.code);
    else if (theirs.from !== errorFingerprint(e)) behind.push(e.code);
  }
  return { missing, behind };
}

/** i18next's plural endings: a language may need forms English doesn't (e.g. French "many"). */
const PLURAL = /_(zero|one|two|few|many|other)$/;

/** Keys written twice in one object: JSON.parse keeps the last silently. */
export function duplicateKeys(text) {
  const dupes = [];
  const stack = [];
  const path = [];
  let i = 0;
  let pendingKey = null;
  const readString = () => {
    let out = '';
    i++; // opening quote
    while (text[i] !== '"') {
      if (text[i] === '\\') {
        out += text[i] + text[i + 1];
        i += 2;
      } else out += text[i++];
    }
    i++;
    return JSON.parse(`"${out}"`);
  };
  while (i < text.length) {
    const ch = text[i];
    if (ch === '{') {
      stack.push({ keys: new Set(), expectKey: true });
      if (pendingKey !== null) path.push(pendingKey);
      pendingKey = null;
      i++;
    } else if (ch === '}') {
      stack.pop();
      path.pop();
      i++;
    } else if (ch === '"') {
      const top = stack[stack.length - 1];
      const s = readString();
      if (top?.expectKey) {
        if (top.keys.has(s)) dupes.push([...path, s].join('.'));
        top.keys.add(s);
        top.expectKey = false;
        pendingKey = s;
      }
    } else if (ch === ',') {
      const top = stack[stack.length - 1];
      if (top) top.expectKey = true;
      pendingKey = null;
      i++;
    } else i++;
  }
  return dupes;
}

/** Every message as [dotted key, text]. */
export function flatten(obj, prefix = '') {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'string' ? [[prefix + k, v]] : flatten(v, `${prefix}${k}.`),
  );
}

/** The `{{placeholders}}` and `<tags>` in a message, sorted, which a translation must keep. */
export function markers(text) {
  const found = text.match(/\{\{\s*[^}]+?\s*\}\}|<\/?[A-Za-z0-9]+\s*\/?>/g) ?? [];
  return found.map((m) => m.replace(/\s+/g, '')).sort();
}

/** What's wrong with one language against English. */
export function compare(english, other) {
  const en = new Map(flatten(english));
  const problems = [];
  const missing = [];
  const theirs = new Map(flatten(other));
  for (const [key, text] of theirs) {
    const base = key.replace(PLURAL, '');
    const source =
      en.get(key) ?? (PLURAL.test(key) ? (en.get(`${base}_other`) ?? en.get(base)) : undefined);
    if (source === undefined) {
      problems.push(`${key}: not in English (renamed or removed?)`);
      continue;
    }
    if (text.trim() === '') problems.push(`${key}: empty`);
    const want = markers(source).join(' ');
    const got = markers(text).join(' ');
    // A plural form may leave out {{count}} ("one" can say "a card"); other markers must match.
    const relax = (s) =>
      PLURAL.test(key)
        ? s
            .split(' ')
            .filter((m) => m && m !== '{{count}}')
            .join(' ')
        : s;
    if (relax(want) !== relax(got)) {
      problems.push(
        `${key}: placeholders or tags differ: English has [${want}], this has [${got}]`,
      );
    }
  }
  for (const key of en.keys()) if (!theirs.has(key)) missing.push(key);
  return { problems, missing };
}

async function main() {
  const files = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  const read = async (f) => {
    const text = await readFile(join(dir, f), 'utf8');
    return { text, json: JSON.parse(text) };
  };
  const english = await read('en.json');
  let failed = false;
  const summary = [
    '## Translations',
    '',
    '| Language | Messages translated | Not yet (shows English) | Guide pages not yet translated | Guide pages behind English |',
  ];
  summary.push('| --- | --- | --- | --- | --- |');
  const guidePages = (await readdir(guideDir)).filter((f) => f.endsWith('.md'));
  const total = flatten(english.json).length;
  const report = (lang, problems) => {
    if (problems.length === 0) return;
    failed = true;
    console.error(`\n${lang}: ${problems.length} problem(s)`);
    for (const p of problems) console.error(`  ${p}`);
  };
  report(
    'en',
    duplicateKeys(english.text).map((k) => `${k}: written twice`),
  );
  for (const f of files.filter((f) => f !== 'en.json')) {
    const lang = f.replace(/\.json$/, '');
    const { text, json } = await read(f);
    const { problems, missing } = compare(english.json, json);
    report(lang, [...duplicateKeys(text).map((k) => `${k}: written twice`), ...problems]);
    console.log(`${lang}: ${total - missing.length} of ${total} translated`);
    if (missing.length > 0) {
      const shown = missing.slice(0, 50);
      console.log(`  not translated yet (shows English): ${shown.join(', ')}`);
      if (missing.length > shown.length)
        console.log(`  …and ${missing.length - shown.length} more`);
      if (strict) {
        failed = true;
        console.error(`${lang}: ${missing.length} message(s) not translated (--strict)`);
      }
    }
    const translatedPages = existsSync(join(guideDir, lang))
      ? await readdir(join(guideDir, lang))
      : [];
    const pagesToDo = untranslatedPages(guidePages, translatedPages);
    if (pagesToDo.length > 0) console.log(`  guide pages in English only: ${pagesToDo.join(', ')}`);
    const texts = async (folder, names) =>
      new Map(
        await Promise.all(names.map(async (f) => [f, await readFile(join(folder, f), 'utf8')])),
      );
    const { unstamped, behind } = pagesBehind(
      await texts(guideDir, guidePages),
      await texts(
        join(guideDir, lang),
        translatedPages.filter((f) => f.endsWith('.md')),
      ),
    );
    report(
      lang,
      unstamped.map(
        (p) => `docs/guide/${lang}/${p}.md: no "<!-- translated-from: … -->" first line`,
      ),
    );
    const errorsJson = join(guideDir, lang, 'errors.json');
    const codes = existsSync(errorsJson)
      ? errorsBehind(JSON.parse(await readFile(errorsJson, 'utf8')))
      : null;
    const pagesBehindEnglish = [...behind, ...(codes?.behind.length ? ['errors'] : [])];
    if (pagesBehindEnglish.length > 0) {
      console.log(
        `  guide pages whose English has changed since: ${pagesBehindEnglish.join(', ')}`,
      );
      for (const p of behind)
        console.log(
          `    ${p}: see \`git log -p docs/guide/${p}.md\`, then set translated-from to ${translationFingerprint(await readFile(join(guideDir, `${p}.md`), 'utf8'))}`,
        );
      if (codes?.behind.length)
        console.log(`    errors.json, English changed: ${codes.behind.join(', ')}`);
    }
    if (codes?.missing.length)
      console.log(`  error codes not translated yet: ${codes.missing.join(', ')}`);
    if (strict && (pagesBehindEnglish.length > 0 || codes?.missing.length)) {
      failed = true;
      console.error(`${lang}: guide pages behind English (--strict)`);
    }
    summary.push(
      `| ${lang} | ${total - missing.length} of ${total} | ${missing.length} | ${pagesToDo.join(', ') || 'none'} | ${pagesBehindEnglish.join(', ') || 'none'} |`,
    );
  }
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary.join('\n')}\n`);
  }
  if (failed) process.exit(1);
  console.log('Translations: keys and placeholders match English.');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
