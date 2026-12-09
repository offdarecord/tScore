// Are the feature tour's pictures (docs/media, shown in docs/tour.md and the README) checked for
// this release? A release once went out without refreshing them (#350). You can't tell whether a
// screen in the tour changed without taking the pictures again, so:
//
//   node scripts/tour-check.mjs --stamp   after `npm run screenshots` succeeds: write
//                                         docs/media/tour-checked.json, so a run that changed no
//                                         picture still leaves something to commit
//   node scripts/tour-check.mjs           CI, on release PRs: fail if a screen changed after the
//                                         last commit to docs/media (or since the last release,
//                                         if docs/media hasn't changed since)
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

const isScreen = (f) => SCREEN_FILES.some((p) => p.test(f)) && !/\.test\.[cm]?[jt]sx?$/.test(f);

/**
 * What a release PR needs, given the commits since the last release, oldest first
 * ({ sha, subject, files }). The pictures must be newer than the last screen change: pictures
 * retaken early in a release, before more screens changed, don't count. Test files don't change
 * a screen. Pure, for the tests.
 */
export function judgeTour(commits) {
  let last = -1;
  commits.forEach((c, i) => {
    if (c.files.some((f) => f.startsWith('docs/media/'))) last = i;
  });
  const after = commits.slice(last + 1).filter((c) => c.files.some(isScreen));
  return {
    ok: after.length === 0,
    checkedAt: last >= 0 ? commits[last] : undefined,
    since: after.map((c) => ({ ...c, files: c.files.filter(isScreen) })),
  };
}

/** `git log --name-only` output with `@@<sha> <subject>` lines, as commits. */
export function parseLog(out) {
  const commits = [];
  for (const line of out.split('\n')) {
    if (line.startsWith('@@')) {
      const [sha, ...subject] = line.slice(2).split(' ');
      commits.push({ sha, subject: subject.join(' '), files: [] });
    } else if (line.trim() && commits.length) commits[commits.length - 1].files.push(line.trim());
  }
  return commits;
}

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();

function check() {
  // CI checks out one commit; the comparison needs the history and the release tags.
  if (git('rev-parse', '--is-shallow-repository') === 'true') {
    git('fetch', '--quiet', '--unshallow', '--tags', 'origin');
  }
  const tag = git('describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD');
  const log = git(
    'log',
    '--reverse',
    '--topo-order',
    '--format=@@%h %s',
    '--name-only',
    `${tag}..HEAD`,
  );
  const r = judgeTour(parseLog(log));
  if (r.ok) {
    console.log(
      r.checkedAt
        ? `Tour pictures checked in ${r.checkedAt.sha} (${r.checkedAt.subject}), after every screen change since ${tag}.`
        : `No screen changed since ${tag}; the tour's pictures stand.`,
    );
    return;
  }
  const head = r.checkedAt
    ? `Screens changed after the tour's pictures were last checked (${r.checkedAt.sha}):`
    : `Screens changed since ${tag}, but the tour's pictures weren't checked:`;
  const lines = r.since.flatMap((c) => [
    `  ${c.sha} ${c.subject}`,
    ...c.files.map((f) => `      ${f}`),
  ]);
  console.error(
    [head, ...lines].join('\n') +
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
