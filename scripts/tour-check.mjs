// Are the feature tour's pictures (docs/media, shown in docs/tour.md and the README) checked for
// this release? A release once went out without refreshing them (#350). You can't tell whether a
// screen in the tour changed without taking the pictures again, so:
//
//   node scripts/tour-check.mjs --stamp   after `npm run screenshots` succeeds: write
//                                         docs/media/tour-checked.json, so a run that changed no
//                                         picture still leaves something to commit
//   node scripts/tour-check.mjs           CI, on release PRs: fail if screens changed since the
//                                         last release but docs/media didn't
//
// See CLAUDE.md → Lessons and .claude/skills/cut-release/SKILL.md step 4.

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const STAMP = 'docs/media/tour-checked.json';

/** Files whose change can change what a screen looks like or says. */
export const SCREEN_FILES = [/^apps\/desktop\/src\/renderer\//, /^apps\/desktop\/src\/locales\//];

/**
 * What a release PR needs, given the files changed since the last release. Pure, for the tests.
 * Test files don't change a screen.
 */
export function judgeTour(changed) {
  const screens = changed.filter(
    (f) => SCREEN_FILES.some((p) => p.test(f)) && !/\.test\.[cm]?[jt]sx?$/.test(f),
  );
  const checked = changed.some((f) => f.startsWith('docs/media/'));
  return { ok: screens.length === 0 || checked, screens, checked };
}

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

function check() {
  // CI checks out one commit; the comparison needs the history and the release tags.
  if (git('rev-parse', '--is-shallow-repository') === 'true') {
    git('fetch', '--quiet', '--unshallow', '--tags', 'origin');
  }
  const tag = git('describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD');
  const changed = git('diff', '--name-only', `${tag}...HEAD`).split('\n').filter(Boolean);
  const r = judgeTour(changed);
  if (r.ok) {
    console.log(
      r.screens.length
        ? `Tour pictures checked since ${tag}.`
        : `No screen changed since ${tag}; the tour's pictures stand.`,
    );
    return;
  }
  console.error(
    `Screens changed since ${tag}, but the tour's pictures weren't checked:\n` +
      r.screens.map((f) => `  ${f}`).join('\n') +
      '\n\nRun `npm run screenshots` (after 11:00 local time) on main, look at each picture, and' +
      ' merge a docs: PR with docs/media/ before this release PR. See' +
      ' .claude/skills/cut-release/SKILL.md step 4.',
  );
  process.exitCode = 1;
}

function stamp() {
  const from = git('describe', '--tags', '--always', '--match', 'v*', 'HEAD');
  const on = new Date().toISOString().slice(0, 10);
  writeFileSync(join(ROOT, STAMP), JSON.stringify({ checkedFrom: from, on }, null, 2) + '\n');
  console.log(`Tour pictures checked from ${from}; ${STAMP} written. Commit it with the pictures.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--stamp')) stamp();
  else check();
}
