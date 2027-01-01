---
name: security-sweep
description: Before every tScore release, fix as many open security alerts as possible without asking — Dependabot vulnerability and malware alerts, npm audit, and CodeQL code scanning — look for new security rules and new kinds of weakness that need a test, then log whatever can't be fixed yet so the next release tries again. Blocks a release only when it would bring in a problem that can't be fixed. Run by /cut-release as its first step, or on its own when a maintainer says "security sweep", "fix the security alerts" or runs /security-sweep.
disable-model-invocation: true
---

# /security-sweep

tScore aims to ship with no known security problem that has a fix. Each release starts with a
sweep of the repository's **Security** tab, so alerts are dealt with at least once per release,
not left to pile up.

**Standing approval:** the maintainer has said (#355) that the sweep runs **without prompting**:
make the fixes, open the pull request, and merge it once CI is green. Stop and ask only where a
step below says so. Everything still goes through a pull request; never push to `main`.

Use the **Bash** tool for `gh ... --jq` commands (PowerShell 5.1 mangles their quoting).
Background: [docs/maintainers/security-checks.md](../../../docs/maintainers/security-checks.md).

## The rule: fix, warn, or block

For every alert, of every kind (malware, library advisory, code scanning):

1. **Can it be fixed?** Fix it (steps 2–5). Always try first.
2. **Can't be fixed, and the previous release already had it?** Warn and log it (step 6), but
   **don't block**: holding this release back doesn't make users any safer than the version
   they already have.
3. **Can't be fixed, and this release brings it in?** **Block the release**: stop and tell the
   maintainer which change brought it in. Usually the fix is to revert or rework that change.

"The previous release had it" means it is in the latest release tag:

```sh
PREV=$(git describe --tags --abbrev=0 --match 'v*' origin/main)
# Library: the versions of <package> that release locked (malware and advisories)
git show "$PREV:package-lock.json" | node -e "const l=JSON.parse(require('fs').readFileSync(0,'utf8')).packages;for(const[k,v]of Object.entries(l))if(k.endsWith('node_modules/'+process.argv[1]))console.log(k,v.version)" <package>
# Code scanning: is the flagged code already in that release?
git show "$PREV:<path>" | grep -nF '<the flagged line>'
```

A library counts as already shipped only if a version the alert covers was locked at `$PREV`. A
code scanning alert counts as already shipped if the same flagged code is in `$PREV`, even if
its line number moved.

## 1. Gather

```sh
R=offdarecord/tScore
# Dependabot: malware first, then vulnerabilities
gh api "repos/$R/dependabot/alerts?state=open&classification=malware&per_page=100" --paginate \
  --jq '.[] | [.number, .dependency.package.name, .security_vulnerability.vulnerable_version_range, .security_advisory.ghsa_id] | @tsv'
gh api "repos/$R/dependabot/alerts?state=open&classification=general&per_page=100" --paginate \
  --jq '.[] | [.number, .security_advisory.severity, .dependency.package.name, .dependency.scope, (.security_vulnerability.first_patched_version.identifier // "no fix"), .security_advisory.ghsa_id] | @tsv'
# Code scanning (CodeQL)
gh api "repos/$R/code-scanning/alerts?state=open&per_page=100" --paginate \
  --jq '.[] | [.number, .rule.security_severity_level // .rule.severity, .rule.id, .most_recent_instance.location.path, .most_recent_instance.location.start_line] | @tsv'
# Security pull requests Dependabot already opened
gh pr list --repo $R --author "app/dependabot" --state open --json number,title,labels
# Local view, and the exceptions log
npm ci && npm run check:audit
```

Also read `.github/audit-exceptions.json`, and note every exception whose `until` date falls
before the next release is likely (about a month away).

If GitHub's "Malware" view returns an error, malware alerts may be switched off: tell the
maintainer to turn them on (Settings → Advanced Security → Dependabot → **Malware alerts**) and
carry on with the rest.

## 2. Malware

A malware alert means a package in the lockfile is known to be malicious. Fix it first, before
anything else.

1. Find how it arrives: `npm ls <package> --all`.
2. Remove it: drop or replace the direct dependency, or, if it's transitive, update the parent
   to a version without it, or pin a known-good version with `overrides` in the root
   `package.json`. Delete `node_modules`, run `npm install`, and confirm `npm ls <package>`
   shows no malicious version.
3. **Stop and tell the maintainer at once**, even if the fix worked, if the malicious version was
   ever installed (it's in `main`'s lockfile history): its install scripts may have run on their
   computer or in CI. They need to rotate the secrets those places hold (GitHub tokens, the
   release app key, signing settings). You don't rotate secrets yourself.
4. Dismiss a malware alert only if it is shown to be wrong (`inaccurate`), with the evidence in
   the comment, and tell the maintainer.
5. If it can't be removed, apply **the rule** above: block if this release brings it in; if the
   previous release already had it, warn the maintainer prominently (first line of the report)
   and log it (step 6).

## 3. Merge Dependabot's security pull requests

For each open Dependabot pull request that fixes an alert (its body names a GHSA advisory, or it
updates a package from step 1): if every required check passed, merge it
(`gh pr merge <N> --repo $R --squash`). If a check failed, try the fix in step 4 instead and
close that pull request with a comment pointing to yours. Leave ordinary version updates alone.

## 4. Fix the rest of the vulnerable libraries

On a branch from `origin/main` (`fix/security-sweep-<date>`), for every alert still open,
**all severities**, not only the high and critical ones CI fails on:

1. `npm audit fix` (never `--force`), then `npm update <package>`.
2. Still vulnerable because a parent pins an old range? Update the parent (`npm update <parent>`,
   or raise its version in `package.json` when it's a direct dependency).
3. Still stuck: add an `overrides` entry in the root `package.json` pinning the patched version,
   with the advisory in the commit message. A major-version override (e.g. `tar` 7 → 8 under
   `electron-builder`) is allowed **only for build tools**, and only if the full CI run passes,
   **including the Windows installer and the app end-to-end jobs**. Remove the override once the
   parent supports the fixed version.
4. **Age rule:** tScore takes library versions **at least 14 days old** (new releases are the
   ones supply-chain attacks use). Check with `npm view <package>@<version> time --json`. A fix
   younger than that is logged (step 6) with `until` set to the day it turns 14 days old.
5. Electron majors and TypeScript majors are upgraded by hand (ADR 0002, ADR 0010): log those
   instead.

After each change, run `npm ls <package> --all` to confirm the vulnerable version is gone.

## 5. Fix code scanning alerts

For each open CodeQL alert, read the rule's help (`gh api repos/$R/code-scanning/alerts/<N>
--jq .rule.help`) and the code it points at.

- **Real:** fix it in the same branch, with a unit test that shows the bad input is now handled
  (for a slow regular expression: a long crafted string that finishes quickly). CodeQL runs on
  the pull request; the alert closes when it merges.
- **False positive or used in a way that can't reach users** (tests, build scripts): dismiss it
  with a reason and a comment saying why:
  `gh api -X PATCH repos/$R/code-scanning/alerts/<N> -f state=dismissed -f dismissed_reason="false positive" -f dismissed_comment="…"`
  (`"won't fix"` or `"used in tests"` where those fit better.)
- **Real but too big to fix now:** apply **the rule** above. If the previous release already had
  it, leave it open (that's its log: the alert itself) and list it in the report as a warning.
  If this release brings it in, block. **Never describe an unfixed weakness in tScore's own code in a public issue,
  commit message or the exceptions file** ([SECURITY.md](../../../SECURITY.md)); the Security tab is
  visible only to maintainers.

## 5b. Look for new rules and new kinds of weakness

[Security standards](../../../docs/maintainers/security-standards.md) lists the rules tScore is tested
against. Two things make it out of date: the standards change, and tScore changes. Check both at
every release. Most of the time nothing is new, and this takes a few minutes.

**Have the standards changed?** Compare each with the page's "Editions compared" table:

```sh
# OWASP ASVS: the newest release
git ls-remote --tags https://github.com/OWASP/ASVS | grep -oE 'v[0-9]+\.[0-9]+\.[0-9]+(_release)?$' | sort -V | tail -1
# Electron's checklist: its rules now, and every change since the date in the table
curl -sS https://raw.githubusercontent.com/electron/electron/main/docs/tutorial/security.md | grep -E '^### [0-9]+\.'
gh api "repos/electron/electron/commits?path=docs/tutorial/security.md&since=<date compared>T00:00:00Z" \
  --jq '.[] | [.commit.committer.date, (.commit.message | split("\n")[0])] | @tsv'
```

- CWE Top 25: open <https://cwe.mitre.org/top25/> for the newest year. A new list comes out about
  once a year.
- RFC 8252: open <https://www.rfc-editor.org/rfc/rfc8252> and look for "Obsoleted by" or "Updated by"
  at the top.

When one has changed, read what's new, decide which rules can apply to an offline desktop app, and
update the edition and date in the table. A site that can't be reached goes in the report as **not
checked**, never as "no change".

**Has tScore changed?** Look at what this release adds:

```sh
git diff --stat "$PREV" origin/main -- apps/desktop/src packages schemas .github/workflows
git diff "$PREV" origin/main -- apps/desktop/src/shared/ipc.ts
```

A new kind of file it opens, a new call from a window, a new connection, permission or window, or a
new personal detail needs a test and a row. So does every weakness fixed since `$PREV`, including
those fixed in step 5.

**What to do with a new rule:**

- **tScore already meets it:** add the test and its row in this sweep's branch. Show that the test can
  fail: break the protection on your own copy, see it fail, and put it back.
- **tScore doesn't meet it:** treat it as a real code scanning alert (step 5): fix it with its test
  and row, or apply **the rule**. An unfixed one goes only to the maintainer, never in the page, the
  pull request, an issue or a commit message.
- **A whole new ASVS edition** (5.1, 6.0) is a piece of work of its own, because rule numbers can
  move. Don't hold the release for it: tell the maintainer and offer a separate pull request.

## 6. Log what's left

Whatever is still open after steps 2–5 gets another try at the next release:

Only alerts the previous release already had are logged; new ones that can't be fixed block the
release (**the rule** above).

- **High or critical library advisories and malware** (`npm audit` reports both, and they fail
  CI): add or renew an entry in `.github/audit-exceptions.json`: the GHSA id, why it can't be
  fixed yet, whether it can reach users, "already in vX.Y.Z", and `until` no later than the next
  release is likely (at most three months). A renewed entry says what was tried this time. One
  that can reach users is also a warning in the report.
- **Moderate and low library advisories:** the open Dependabot alert is the log; list them in
  the report.
- Remove exceptions whose advisory is fixed (`npm run check:audit` shows which are still used).
- Licences: run `npm run check:licences`. Remove any exception in `.github/licences.json` it
  warns is no longer needed, and check each remaining one still holds (the package is still
  build- or test-only). A library that ships in the installer with a licence that isn't allowed
  **blocks** the release: stop and tell the maintainer.
- Don't dismiss Dependabot alerts to make the list shorter: an open alert is how the next
  sweep finds it.

## 7. Pull request and merge

If anything changed: run `npm run check`, open a pull request titled
`fix(deps): security sweep before <version>` (lower-case after the colon), whose body lists each
alert as **fixed**, **dismissed (why)** or **logged until <date>**, and any rules added in step 5b
(the rule and its test only). Code scanning alerts that
stay open are counted only ("1 code scanning alert deferred"), not described. Wait for every
required check; if they pass, merge it with `--squash` without asking. If one fails, fix it, or
revert that one fix and log the alert instead.

## Report

End with a short table for the maintainer: malware (count, and any secrets to rotate), library
alerts fixed / logged, code scanning fixed / dismissed / deferred, security rules (each standard: no
change, changed or not checked; and rules added), and the pull request link.
Put **warnings first**: anything unfixed that users already have (malware, or an advisory that
can reach users), so the maintainer can decide whether to tell clubs. Then say plainly whether
anything **blocks** the release, and which change brought it in.
`/cut-release` puts one plain line in the release notes when this sweep fixed something
("Updated libraries with known security problems.").
