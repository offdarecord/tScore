# Security checks

How known vulnerabilities in tScore and the libraries it ships are found, how their licences are
checked, and what to do about each kind of alert.

| What                                                                   | Checked by                                                          | When                                | You hear about it as                                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------- |
| tScore's own code, and the CI workflows                                | **CodeQL** (GitHub code scanning, default setup)                    | Every pull request, and weekly      | A failed check on the pull request; the **Security → Code scanning** tab                |
| npm libraries (React, Mantine, Electron's own advisories, build tools) | **Dependabot alerts** and **security updates**                      | As soon as an advisory is published | An alert email, and a Dependabot pull request with the fix                              |
| Malicious npm packages (supply-chain attacks)                          | **Dependabot malware alerts**                                       | As soon as GitHub lists the package | An alert on **Security → Dependabot → Malware**; fixed at the next release              |
| The same, on every change                                              | `npm run check:audit` in CI                                         | Every pull request                  | A failed **Lint, types, tests** check                                                   |
| Electron's Chromium and Node                                           | `npm run check:electron` in CI, and the weekly **Dependency watch** | Every pull request; Mondays         | A failed check once Electron is out of support; an **Electron watch** issue before that |
| SheetJS (`xlsx`)                                                       | Weekly **Dependency watch**                                         | Mondays                             | A **SheetJS x.y.z is out** issue                                                        |
| Secrets (passwords, keys)                                              | GitHub secret scanning with push protection                         | Every push                          | The push is refused                                                                     |
| The packaged app: Electron's switches are set and it starts            | `scripts/check-packaged.mjs` in CI and the release build            | Every pull request and release      | A failed **Windows installer** or **macOS tests** check                                 |
| Library licences (every library, dev ones included)                    | `npm run check:licences` in CI and `npm run check`                  | Every pull request                  | A failed **Lint, types, tests** check                                                   |

What the tests check, rule by rule, against OWASP's standard and Electron's checklist is in
[security standards](security-standards.md).

Library updates that aren't security fixes come from Dependabot's weekly version updates
(`.github/dependabot.yml`). Its `cooldown` holds each new version back until it is 14 days old;
security updates don't wait.

The actions in `.github/workflows/` are named by their full commit, with the version beside it
(`actions/checkout@3d3c42e… # v7.0.1`), so what runs changes only by pull request. Dependabot
updates both. Name a new action the same way, and give each job only the permissions it needs.

## At every release

`/cut-release` starts with [`/security-sweep`](../../.claude/skills/security-sweep/SKILL.md),
which works through every open alert on the **Security** tab without asking:

- **Malware alerts:** the package is removed or pinned to a clean version; if the bad version
  was ever installed, the maintainer rotates secrets.
- **Dependabot alerts, all severities:** Dependabot's security pull requests are merged, then
  `npm audit fix`, updates of the parent package, and `overrides` for build tools. Library
  versions must be at least 14 days old.
- **Code scanning alerts:** fixed with a test, or dismissed with the reason when they can't
  reach users.
- **Anything new in this release**, such as a kind of file or a connection, gets a security test.
- **Anything left** is logged and tried again at the next release: high and critical library
  advisories in `.github/audit-exceptions.json` with an expiry no later than the next release;
  everything else stays open on the Security tab. Unfixed weaknesses in tScore's own code are
  never described in public.

**Fix, warn or block.** Anything with a fix is fixed. Something that can't be fixed yet but was
already in the previous release is a warning, logged for next time: holding the release back
wouldn't make users safer. Only something this release would bring in, and that can't be
fixed, blocks the release.

The sweep's fixes go in one `fix(deps): security sweep before X.Y.Z` pull request, merged once
CI is green.

## Every month

A scheduled task looks for newer editions of the [security standards](security-standards.md#the-monthly-check)
and opens a pull request if a new rule needs a test.

## Why Electron needs its own check

tScore runs on Electron, which ships its own copy of Chromium and Node. Most security fixes for
tScore's runtime are Chromium and Node fixes, and they reach tScore only as new Electron releases,
not as advisories the scanners can see. Electron fixes security problems only in its **three
newest stable majors**, and a new major ships about every 8 weeks, so each major gets about six
months of fixes.

- **Minor and patch releases** carry those fixes. Dependabot opens a pull request weekly: merge
  it promptly.
- **Majors** are upgraded by hand (ADR 0002). The Electron watch opens an issue when a new major
  is out, warns (with an expected date) when tScore's major is the oldest still supported, and
  marks the issue **Urgent** once it isn't. From then on, `check:electron` fails CI, so a release
  can't go out on an unsupported Electron.

## When `check:audit` fails

It fails on **high or critical** advisories in any library, including dev dependencies, because
the build bundles Electron, React and Mantine into the installer. Moderate and low ones are
printed as notes.

1. Look at the advisory link. Usually `npm update <package>`, or the Dependabot pull request,
   fixes it.
2. If no fix exists yet and the package truly can't reach users (a build-only tool, say), add an
   exception to `.github/audit-exceptions.json`: the `GHSA-…` id, the reason, and an `until`
   date no more than three months away (the release sweep sets it to the next release). CI fails again after that date, so the decision is
   revisited.

```json
{
  "id": "GHSA-xxxx-xxxx-xxxx",
  "reason": "electron-builder only, at build time; no fix yet",
  "until": "2027-02-28"
}
```

## When `check:licences` fails

tScore is Apache-2.0, and the installer bundles its libraries, so every library must have a
licence we can ship. The check reads each package's licence from `package-lock.json` (every
platform's packages, dev ones included: Electron, React and Mantine are dev dependencies because
the build bundles them). It needs no install and no network, and sends nothing anywhere.

A licence passes if `.github/licences.json` lists it under `allowed`: only permissive licences
(MIT, ISC, BSD, Apache-2.0 and the like, the Apache Software Foundation's
[Category A](https://www.apache.org/legal/resolved.html#category-a)). An `OR` expression
passes if one choice is allowed; `AND` needs all of them. A package with no licence, or
`UNLICENSED`, fails.

1. Look at the package in the error and why it came in (`npm ls <package> --all`). Usually the
   answer is a different library, or an older version with an allowed licence.
2. If its licence truly works for tScore (say, a weak copyleft licence like MPL-2.0 on a build or
   test tool that never ships in the installer), add an exception to `.github/licences.json` in
   a pull request the maintainer approves: the package (`lightningcss-*` covers a family), its
   exact licence string, and why it's fine.

```json
{
  "package": "axe-core",
  "licence": "MPL-2.0",
  "reason": "Accessibility checker used only by the end-to-end tests; never in the installer."
}
```

The libraries' licence texts ship with the app: `scripts/licence-file.mjs` writes them to
`open-source-licences.txt` each time electron-builder packs, and **About → Open-source licences**
opens it. New libraries are picked up by themselves.

An exception names one licence, so if the package later changes licence the check fails again.
An exception that no longer matches any library is a warning: remove it.

**Never** add a copyleft licence (GPL, AGPL, LGPL) to `allowed`, or excuse one for a library that
ships in the installer.

## When the SheetJS issue opens

SheetJS publishes only on its own site (the npm copy is old and has known problems), so nothing
else tracks it. The issue lists the steps: read the changelog, change the URL in
`packages/store/package.json`, `npm install`, and run the import tests.

## Reporting a vulnerability

See [SECURITY.md](../../SECURITY.md): privately, through GitHub's security advisories.
