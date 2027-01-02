---
name: cut-release
description: Ship a tScore release. Runs the security sweep, finds release-please's open release PR, rewrites the changelog for club volunteers, checks event-file and results-format notes, gets CI to run, merges only after the maintainer confirms, then verifies the published installer and update metadata and drafts a short announcement and, for bigger releases, an email update. Use when a maintainer says "cut a release", "ship it", "publish the next version" or runs /cut-release.
disable-model-invocation: true
---

# /cut-release

Publishing a release is **outward-facing and hard to undo**: it creates a public tag, a GitHub
Release and an installer that every installed copy of tScore will auto-update to. Never merge
the release PR without the maintainer's explicit "yes" in this conversation, after showing them
the version and the final release notes.

Background: [ADR 0011](../../../docs/adr/0011-releases-and-changelog.md). release-please keeps a
release PR open on branch `release-please--branches--main--components--tScore` with label
`autorelease: pending`. Merging it tags `vX.Y.Z`, creates the GitHub Release (notes = the PR
body), and `.github/workflows/release.yml` builds the installer and attaches it.

Use the **Bash** tool for `gh ... --jq` commands; Windows PowerShell 5.1 mangles their quoting.

## 1. Preconditions

```sh
gh auth status
git -C <repo> status --porcelain        # must be empty
git -C <repo> fetch origin
gh run list --repo offdarecord/tScore --branch main --limit 3   # latest CI on main must be success
```

Stop and tell the maintainer if CI on `main` is failing.

## 1b. Security sweep (no prompting)

Run [`/security-sweep`](../security-sweep/SKILL.md) now, before looking at the release PR: it
fixes what it can in Dependabot, malware and code scanning alerts, merges its own pull request
once CI is green, and logs the rest for the next release. Its merge regenerates the release PR,
so it has to come first. **It blocks the release only if this release brings in a problem
(malware, a library advisory or a code scanning alert) that can't be fixed:** report it and
don't go on. Problems the previous release already had are warnings: show them to the
maintainer at step 7, with the version and notes.

## 2. Find the release PR

```sh
gh pr list --repo offdarecord/tScore --label "autorelease: pending" --state open \
  --json number,title,headRefName --jq '.[] | "\(.number) \(.title)"'
```

- **None open:** nothing to release. Only `feat:`, `fix:`, `perf:` and `revert:` PRs produce
  a release; `docs:`, `chore:`, `ci:`, `build:`, `test:` and `refactor:` do not. Say so and stop.
- Read the proposed version from the title (`chore(main): release X.Y.Z`).

## 3. Sanity-check the version

- **Pre-1.0:** tScore's **1.0.0 is reserved for the R1 finish line.** If the PR proposes
  `1.0.0` or higher and the maintainer has not said "this is 1.0", stop and ask.
- A **major** bump after 1.0 means an older tScore can no longer open new event files, or the
  results format broke. Confirm that is intended.

## 4. Review what's in it

```sh
gh pr view <N> --repo offdarecord/tScore --json body --jq .body
git -C <repo> log --oneline <previous-tag>..origin/main
git -C <repo> diff --stat <previous-tag>..origin/main -- schemas/ packages/core/src/migrations/
```

- If `schemas/tscore.results.v*.schema.json` changed: the notes need a **Results format**
  section saying what changed and whether consumers (e.g. trials.au) must act. A breaking change
  needs a new major schema id (`/2`) and consumers told _before_ release.
- If the event-file schema or migrations changed: the notes need an **Event files** section
  ("Events created with this version can't be opened by versions before X.Y.Z" when true).
- Hidden sections (`docs`, `chore`, `ci`, `build`, `test`, `refactor`) don't appear; that's
  intended.
- **The tour's pictures, every release that changes a screen** (#350). You can't tell whether a
  screen in the tour changed without taking the pictures again, so don't judge it: if anything
  under `apps/desktop/src/renderer/` or `apps/desktop/src/locales/` changed since the last tag,
  run `npm run screenshots` on an up-to-date `main` (any time of day). Look at every
  picture in `docs/media/`, update `docs/tour.md`'s and the README's alt text if a screen
  changed, and merge a `docs:` pull request with the changed pictures and
  `docs/media/tour-checked.json` (written on every successful run) **before** the release PR.
  The release PR's **Lint, types, tests** check runs `node scripts/tour-check.mjs` and fails
  until that's done. The pictures must be newer than the last screen change: if a screen PR
  merges after them, take them again. Run `node scripts/tour-check.mjs` on `main` to see
  which commits still need it. The script fails rather than save a picture showing anything from this
  computer.
- **Scan speed on the venue laptop** (#289). If the PR proposes `1.0.0`, or anything under
  `packages/vision/` or `apps/desktop/src/renderer/src/scan/` changed since the last tag, ask
  the maintainer whether they have timed 100 real cards on the venue laptop for this version
  ([docs/maintainers/scan-speed.md](../../../docs/maintainers/scan-speed.md)). It's theirs to
  do, not yours: if it isn't in the page's Results table yet, say so and ask whether to go
  ahead without it. Never ask for or handle the card photos.

- **Real cards.** If anything under `packages/vision/` or `presets/card-profiles/` changed since the
  last tag, run `npm run test:real-cards` on an up-to-date `main`, on a computer with the private
  real cards folder (the maintainer's MSI laptop or HomePC;
  [docs/maintainers/real-cards.md](../../../docs/maintainers/real-cards.md)). Show its table at
  step 7. **Stop if any row is read wrong** or a card type reads worse than the baseline. If this
  computer doesn't have the folder, ask the maintainer to run it. Only its counts may be quoted.

## 5. Rewrite the notes for volunteers

Draft new wording and **show it to the maintainer before committing**. Rules:

- Audience: a club secretary or results-desk volunteer, not a developer. Plain Australian
  English. Say what they'll notice and what (if anything) they must do.
- Keep the version heading and date line release-please wrote. Keep the sections **Added**,
  **Changed**, **Fixed**, plus **Event files** and **Results format** when relevant.
- One line per change; keep the PR links. Merge lines that are one user-visible change.
- Remove developer-only noise that slipped into visible sections.
- **Privacy:** no rider names, club member names, licence numbers or real event details.
- If the security sweep fixed anything, one line under **Fixed**: "Updated libraries with known
  security problems." Never describe an unfixed weakness.

Apply the same text in **both** places, on the release PR branch:

1. `CHANGELOG.md`: replace the new version's entry only (leave older entries untouched).
2. The PR body: replace only the release notes between the first `---` and the last `---`
   lines (keep release-please's header and footer). The GitHub Release notes are taken from
   the PR body.

```sh
git -C <repo> switch release-please--branches--main--components--tScore
git -C <repo> pull --ff-only
# edit CHANGELOG.md
git -C <repo> commit -am "docs: reword release notes for volunteers"
git -C <repo> push
gh pr edit <N> --repo offdarecord/tScore --body-file <file with the full new body>
git -C <repo> switch main
```

Do this **last, just before merging**: if anything else merges to `main` meanwhile,
release-please regenerates the PR and the edits are lost. Check `origin/main` hasn't moved
before merging; if it has, redo this step.

## 6. Get CI to run

release-please updates the release PR as the tScore Release GitHub App
([docs/maintainers/release-app.md](../../../docs/maintainers/release-app.md)), so CI and the PR
title check start on their own, and again when you push the reworded changelog (step 5). If the
app isn't set up, release-please falls back to the workflow token and GitHub starts nothing on
the PR: check that `gh pr checks <N>` lists all the required checks, and if any are missing,
close and reopen the PR:

```sh
gh pr close <N> --repo offdarecord/tScore && gh pr reopen <N> --repo offdarecord/tScore
```

Wait for the required checks (`Lint, types, tests`, `App end-to-end`, `Windows installer`,
`conventional-title`, `macOS passed on main`)
in the background (`gh pr checks <N> --repo offdarecord/tScore --watch`). If any fail, stop and
report; don't merge around them.

`macOS passed on main` is how macOS stays mandatory for releases while it is only advice on
ordinary PRs: it waits (up to 4 hours) for the `macOS tests` job to pass in main's CI run for the
commit the release PR is based on. If GitHub has no free Mac, the re-run workflow tries again every
30 minutes and this check keeps waiting. If it fails, the Mac tests really failed on main: fix that
on main first (release-please then updates the PR).

## 7. Confirm, then merge

Show the maintainer: version, final release notes, that CI is green, and any warnings from the
security sweep (step 1b). Remind them the
installer is unsigned until code signing is set up (SmartScreen will warn). Ask for an explicit
yes. Only then:

```sh
gh pr merge <N> --repo offdarecord/tScore --squash
```

## 8. Verify the published release

Watch the `Release` workflow run on `main` to completion:

```sh
gh run list --repo offdarecord/tScore --workflow release.yml --branch main --limit 1
gh run watch <run-id> --repo offdarecord/tScore --exit-status
```

Then check the release:

```sh
gh release view vX.Y.Z --repo offdarecord/tScore --json isDraft,isPrerelease,assets \
  --jq '.isDraft, .isPrerelease, [.assets[].name]'
gh release download vX.Y.Z --repo offdarecord/tScore --pattern latest.yml --dir <scratch dir>
```

Pass only if:

- not a draft;
- assets are exactly `tScore-Setup-X.Y.Z.exe`, `tScore-Setup-X.Y.Z.exe.blockmap`, `latest.yml`;
- `latest.yml` says `version: X.Y.Z` and `path: tScore-Setup-X.Y.Z.exe`, with a `sha512`.

If the installer job failed, the tag and release exist without assets: report it, fix the
cause, and re-run the failed job (`gh run rerun <run-id> --failed`). Never delete a published
tag without the maintainer's say-so.

## 9. Verify auto-update (when a previous release exists)

This installs software, so **ask first**. On a Windows machine with the previous version
installed, start tScore while online with no event open, wait about a minute, then quit. Check
`%APPDATA%\tScore\logs\main.log` for the update being found and downloaded; start tScore again
and confirm Help → About shows X.Y.Z. If the maintainer prefers, give them these steps instead
of doing it.

## 10. Draft the announcement and the email update

**Announcement, every release.** Write 3–5 plain sentences for the trials.au tScore page or a
Facebook post: what's new for clubs, anything they must do, the download link
(`https://github.com/offdarecord/tScore/releases/tag/vX.Y.Z`).

**Email update, bigger releases only.** People who sign up on the website
(<https://offdarecord.github.io/tScore/#updates>) are promised emails about bigger releases, once
a month at most. Recommend an email, with the reason in one line, only when both are true:

- the release has something clubs will notice or must act on, not just small fixes;
- the last email went out at least a month ago. Ask the maintainer for the date, or see the
  [archive](https://buttondown.com/tScore/archive/).

If so, draft a subject line and fill in a scratch copy of [`release-email.html`](release-email.html):
what's new since the last **email** (not just since the last release), anything clubs must do, and the
download link. Keep its layout and its inline styles. Leave no blank lines in it, because
Buttondown would read what follows as ordinary text. Keep link words in their `<span>`: Buttondown
recolours links, and the button's words can't be read without it. Check that no `[[…]]` is left. If there's no
email, say "no email this time"; its news goes in the next one.

If this session has the Buttondown key (a cloud session's network secret; never ask for it in the
chat), put the email in Buttondown with `POST https://api.buttondown.com/v1/emails` and a JSON body of
`subject`, `description` (the preview line in an inbox), `body`, `"template": "classic"` (the default
one adds a second heading above ours) and **`"status": "draft"`**. Never leave
`status` out: Buttondown then sends the email straight away. Check that the reply says `draft`.
Without the key, give the maintainer the filled-in file to paste into a new email.

**Don't post or send either.** The maintainer sends themselves a test from the draft, looks at it on a
phone and a laptop, then sends the email from Buttondown.
Never ask for the subscriber list, and never put an address in the repository, an issue or a log.
Email only people who signed up: don't add clubs from anywhere else.

## Finish

Report: version, release link, the security sweep's table, verification results (and anything
skipped), the draft announcement, and the draft email update or why there isn't one.
