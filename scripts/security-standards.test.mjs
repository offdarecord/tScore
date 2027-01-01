import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Every rule in docs/maintainers/security-standards.md names the test that checks it. A test that
// has gone, or been renamed, fails here, so the page can't claim what's no longer checked.

const root = resolve(import.meta.dirname, '..');
const page = readFileSync(resolve(root, 'docs/maintainers/security-standards.md'), 'utf8');

/** The table rows under a heading: the rule's number, and the file and title of its test. */
function rules(heading) {
  const section = page.split(/^## /m).find((s) => s.startsWith(heading)) ?? '';
  return section
    .split('\n')
    .filter((line) => /^\| *\d/.test(line))
    .map((line) => {
      const [, rule, , test] = line.split('|').map((cell) => cell.trim());
      const [, file, title] = /^`([^`]+)`: "(.+)"$/.exec(test) ?? [];
      return { rule, file, title };
    });
}

/** Whether the source has a test with exactly this title, however its quotes are written. */
function hasTest(source, title) {
  const plain = source.replaceAll("\\'", "'");
  return [`'${title}',`, `"${title}",`].some((quoted) => {
    const at = plain.indexOf(`(${quoted}`);
    return at > 0 && /\b(?:it|test)(?:\.each\(\w+\))?$/.test(plain.slice(0, at));
  });
}

describe.each([
  ['OWASP ASVS', /^(?:[1-9]|1[0-7])\.\d+\.\d+$/, 25],
  ["Electron's security checklist", /^(?:[1-9]|1\d|20)$/, 10],
])('%s', (heading, number, least) => {
  const listed = rules(heading);

  it('lists each rule once, by its number', () => {
    expect(listed.length).toBeGreaterThanOrEqual(least);
    for (const { rule } of listed) expect(rule).toMatch(number);
    expect(new Set(listed.map((r) => r.rule)).size).toBe(listed.length);
  });

  it.each(listed)('$rule is checked by a test that exists', ({ file, title }) => {
    expect(file, 'written as `file`: "title"').toBeTruthy();
    expect(existsSync(resolve(root, file)), file).toBe(true);
    expect(hasTest(readFileSync(resolve(root, file), 'utf8'), title), `${file}: ${title}`).toBe(
      true,
    );
  });
});
