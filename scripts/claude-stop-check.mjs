#!/usr/bin/env node
/**
 * Claude Code "Stop" hook (#340, .claude/settings.json): before a session says it's done, lint
 * the files it changed and type-check, so a broken rule is caught while the session still has
 * the context to fix it. Prints the problems and exits 2, which sends them back to the session.
 *
 * Fast when nothing changed: it skips if the changed files are the same as at its last pass.
 * Never blocks twice in a row (`stop_hook_active`), so a session can't loop on it; the full
 * `npm run check` in CI is still the gate.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const input = (() => {
  try {
    return JSON.parse(readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
})();
if (input.stop_hook_active) process.exit(0);

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
let root;
try {
  root = git('rev-parse', '--show-toplevel');
} catch {
  process.exit(0);
}
process.chdir(root);

// Files changed on this branch (against origin/main) and not yet committed.
const base = (() => {
  try {
    return git('merge-base', 'HEAD', 'origin/main');
  } catch {
    return 'HEAD';
  }
})();
const changed = new Set(
  [
    git('diff', '--name-only', '--diff-filter=d', base),
    git('ls-files', '--others', '--exclude-standard'),
  ]
    .join('\n')
    .split('\n')
    .filter((f) => /\.(ts|tsx|mjs|js)$/.test(f) && existsSync(f)),
);
if (changed.size === 0) process.exit(0);

const files = [...changed].sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(f));
const stamp = join(git('rev-parse', '--git-path', 'claude-stop-check'));
const digest = hash.digest('hex');
if (existsSync(stamp) && readFileSync(stamp, 'utf8') === digest) process.exit(0);

// Run the tools' own scripts with this Node, never through a shell: file names are passed as
// arguments as they are, with nothing to quote.
const npmCli = [
  join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
  join(dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js'),
].find((p) => existsSync(p));
const eslintCli = join(root, 'node_modules/eslint/bin/eslint.js');
if (!npmCli || !existsSync(eslintCli)) process.exit(0); // Not installed: CI still checks.
const run = (script, args) => {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  return { ok: r.status === 0, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim() };
};
const problems = [];
const lint = run(eslintCli, ['--no-warn-ignored', ...files]);
if (!lint.ok) problems.push(`Lint (CLAUDE.md → Lessons explains each rule):\n${lint.out}`);
const types = run(npmCli, ['run', 'typecheck', '--silent']);
if (!types.ok) problems.push(`Type check:\n${types.out}`);

if (problems.length) {
  process.stderr.write(
    `Checks failed on the files changed on this branch. Fix them before finishing, or say why not.\n\n${problems.join('\n\n')}\n`,
  );
  process.exit(2);
}
writeFileSync(stamp, digest);
