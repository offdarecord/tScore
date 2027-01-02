# Security standards

Which recognised security rules tScore is tested against, and the test that checks each one. Every
test here runs on every pull request, as part of **Lint, types, tests** and **App end-to-end**.

The [threat model](../threat-model.md) decides what matters to tScore. These standards make sure we
haven't forgotten something other people already know about.

- **[OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) 5.0.0**
  (Application Security Verification Standard): the usual checklist for how an app should be built.
  It's written for websites with accounts and servers, so much of it can't apply to an offline
  desktop app.
- **[Electron's security checklist](https://www.electronjs.org/docs/latest/tutorial/security)**: what
  the makers of Electron ask of every app built on it. It covers what the ASVS can't: the line
  between a window and the laptop.
- **[OAuth 2.0 for Native Apps](https://www.rfc-editor.org/rfc/rfc8252)** (RFC 8252): how a desktop
  app should sign in to a service. Only the Entry Place sign-in needs it.

This isn't a certificate, and tScore doesn't claim an ASVS level. A rule that isn't listed hasn't been
given a test of its own, which says nothing either way about tScore. Never note a weakness here: see
[reporting a vulnerability](../../SECURITY.md#reporting-a-vulnerability).

## Editions compared

| Standard                      | Edition                                                        | Compared   |
| ----------------------------- | -------------------------------------------------------------- | ---------- |
| OWASP ASVS                    | 5.0.0                                                          | 2027-01-01 |
| Electron's security checklist | 20 rules, at commit `54b8578b4db6f629df14f2ee884235863ef710c8` | 2027-01-02 |
| CWE Top 25                    | 2026                                                           | 2027-01-02 |
| RFC 8252                      | October 2017                                                   | 2027-01-02 |

The [CWE Top 25](https://cwe.mitre.org/top25/) is a yearly list of the most common dangerous
weaknesses in software. It has no table of its own here: it's used to spot a kind of weakness the
rules below don't cover.

## OWASP ASVS 5.0.0

The rules are in our own words; the numbers are the standard's.

| Rule   | What it asks                                                   | Test                                                                                                                           |
| ------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 1.2.1  | Names and notes can't become part of a page                    | `packages/core/src/security.test.ts`: "are built the same whatever a name, club, class or note says: %s"                       |
| 1.2.2  | Words put in a link can't change where it goes                 | `packages/core/src/security.test.ts`: "can't be given another address, heading or attachment"                                  |
| 1.2.4  | Words are never run as a database command                      | `packages/store/src/security.test.ts`: "is only ever text, never a command: %s"                                                |
| 1.2.5  | Words are never run as a program                               | `apps/desktop/src/main/security.test.ts`: "runs no other program, but to ask Windows where OneDrive is, with fixed words"      |
| 1.2.10 | A name can't be a formula in a spreadsheet                     | `packages/core/src/security.test.ts`: "hold no formula, and keep every name in its own cell"                                   |
| 1.3.2  | No code is made out of words (`eval`)                          | `apps/desktop/e2e/security.spec.ts`: "the window runs no code but its own, and loads nothing from elsewhere"                   |
| 1.5.1  | A spreadsheet can't make tScore read another file (XXE)        | `packages/store/src/security.test.ts`: "never reads another file through an XML entity"                                        |
| 1.5.2  | A file's contents can't change how tScore works                | `packages/core/src/security.test.ts`: "is read or refused, whatever is in it, and never changes how tScore works"              |
| 2.2.2  | The main process checks what a window sends                    | `apps/desktop/e2e/security.spec.ts`: "rubbish sent to every call is refused or ignored, and tScore carries on"                 |
| 2.3.3  | A job is done whole or not at all                              | `packages/store/src/import.test.ts`: "adds nobody if one rider fails"                                                          |
| 3.4.3  | A content policy limits what a page can load and run           | `apps/desktop/src/main/security.test.ts`: "allows only what ships inside tScore"                                               |
| 5.2.1  | Files too big to handle are refused                            | `packages/store/src/move.test.ts`: "refuses too much altogether, or too many files"                                            |
| 5.2.2  | A file is checked by what's in it, not its name                | `packages/store/src/logos.test.ts`: "takes only PNG or JPEG, by content, up to 1 MB, and up to 8 sponsors"                     |
| 5.2.3  | A zip's real size is checked before it's unpacked              | `packages/store/src/move.test.ts`: "refuses a file that says it unpacks to more, without unpacking it"                         |
| 5.3.2  | A card type from outside can't choose where it's saved         | `packages/store/src/security.test.ts`: "can never choose where it is saved"                                                    |
| 5.3.3  | A file in a zip can't be written outside its folder (zip slip) | `packages/store/src/security.test.ts`: "never writes outside its own folder: %s"                                               |
| 10.1.1 | The sign-in goes only where it's needed                        | `apps/desktop/e2e/entry-place.spec.ts`: "the sign-in never reaches the window, and is in no file as plain words"               |
| 10.1.2 | Only the sign-in tScore started is accepted                    | `apps/desktop/e2e/entry-place.spec.ts`: "a sign-in tScore did not start is refused"                                            |
| 10.2.3 | It asks for no more access than it needs                       | `apps/desktop/e2e/entry-place.spec.ts`: "riders come from Entry Place after signing in, with only the scoring details"         |
| 11.4.1 | No broken hash functions                                       | `apps/desktop/src/main/security.test.ts`: "uses sound cryptography, from Node"                                                 |
| 11.5.1 | Secrets that mustn't be guessed are truly random               | `apps/desktop/src/main/security.test.ts`: "uses sound cryptography, from Node"                                                 |
| 12.2.1 | Everything online goes over HTTPS                              | `apps/desktop/src/main/security.test.ts`: "sends the sign-in only over HTTPS, to Entry Place, and never follows a redirect"    |
| 12.3.2 | Certificate checks are never turned off                        | `apps/desktop/src/main/security.test.ts`: "never turn a protection off"                                                        |
| 13.2.4 | Only listed services are contacted                             | `apps/desktop/src/main/security.test.ts`: "goes online only to Entry Place and for updates"                                    |
| 15.2.1 | No library with a known serious weakness                       | `scripts/security-checks.test.mjs`: "passes a high one with a current exception, and fails once it expires"                    |
| 15.2.4 | Every library comes from where we expect, unaltered            | `scripts/security-checks.test.mjs`: "comes from npm or SheetJS, with a code to check it by"                                    |
| 15.3.1 | Only the details scoring needs are kept                        | `packages/core/src/import/import.test.ts`: "keeps only the columns the preset reads: no DOB, phone, contacts or typed numbers" |
| 15.3.2 | Calls online don't follow redirects                            | `apps/desktop/src/main/security.test.ts`: "sends the sign-in only over HTTPS, to Entry Place, and never follows a redirect"    |
| 15.3.6 | Crafted data can't alter every object (prototype pollution)    | `packages/core/src/security.test.ts`: "is read or refused, whatever is in it, and never changes how tScore works"              |
| 16.2.5 | The diagnostic log has no names                                | `apps/desktop/e2e/security.spec.ts`: "rubbish sent to every call is refused or ignored, and tScore carries on"                 |
| 16.4.2 | The audit log can't be changed from inside tScore              | `packages/store/src/event-store.test.ts`: "cannot change or delete score history or the audit log, even with SQL"              |
| 16.5.3 | A damaged file is refused cleanly, leaving nothing half done   | `packages/store/src/security.test.ts`: "is refused with a code when any part of it is damaged, leaving nothing behind"         |

Chapters with nothing for tScore to test:

- **4, 17** (web services, WebRTC): tScore has no server and makes no calls between browsers.
- **6, 7, 8** (passwords, sessions, permissions): there are no tScore accounts. Whoever is at the desk
  is trusted ([why](../threat-model.md#what-we-leave-to-others)).
- **9** (tokens that carry their own facts): Entry Place issues and checks them; tScore only hands
  them back.
- **14** (protecting data): what's kept and where it goes is in
  [the threat model](../threat-model.md#riders-details-leaving-the-laptop). The tests for 10.1.1,
  15.3.1 and 16.2.5 cover it.

## Electron's security checklist

| Rule | What it asks                                        | Test                                                                                                                 |
| ---- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 2    | No Node in a window                                 | `apps/desktop/e2e/security.spec.ts`: "every window is isolated and sandboxed, and has no Node or Electron in it"     |
| 3    | Windows are isolated from tScore's own code         | `apps/desktop/e2e/security.spec.ts`: "every window is isolated and sandboxed, and has no Node or Electron in it"     |
| 4    | Windows are sandboxed                               | `apps/desktop/src/main/security.test.ts`: "are made in three places, each isolated and sandboxed"                    |
| 5    | Windows get only the permissions they need          | `apps/desktop/e2e/window.spec.ts`: "the screens can copy and use the camera, and nothing more"                       |
| 6    | Web security stays on                               | `apps/desktop/src/main/security.test.ts`: "never turn a protection off"                                              |
| 7    | A strict content policy                             | `apps/desktop/e2e/security.spec.ts`: "the window runs no code but its own, and loads nothing from elsewhere"         |
| 8    | Nothing insecure is let in                          | `apps/desktop/src/main/security.test.ts`: "never turn a protection off"                                              |
| 9    | No experimental features                            | `apps/desktop/src/main/security.test.ts`: "never turn a protection off"                                              |
| 10   | No extra browser features switched on               | `apps/desktop/src/main/security.test.ts`: "never turn a protection off"                                              |
| 11   | No web pages embedded in a window (`<webview>`)     | `apps/desktop/src/main/security.test.ts`: "never turn a protection off"                                              |
| 13   | A window stays on tScore                            | `apps/desktop/e2e/window.spec.ts`: "the window stays on tScore, and still works after a reload"                      |
| 14   | A window can't open another                         | `apps/desktop/e2e/security.spec.ts`: "the window never leaves tScore, and only web pages over HTTPS open outside it" |
| 15   | Only safe addresses open outside tScore             | `apps/desktop/src/main/security.test.ts`: "opens only web pages over HTTPS and its own emails outside tScore"        |
| 16   | Electron still gets security fixes                  | `scripts/security-checks.test.mjs`: "fails once the major is out of support"                                         |
| 17   | Every call is checked for who's asking              | `apps/desktop/src/main/app-page.test.ts`: "is nothing else"                                                          |
| 19   | The packaged app's switches (fuses) are set         | `scripts/check-packaged.test.mjs`: "has Electron's switches set"                                                     |
| 20   | A window gets a fixed list of calls, never Electron | `apps/desktop/src/main/security.test.ts`: "are the listed ones: the window never gets Electron or Node"              |

## Changing a test or adding a rule

`scripts/security-standards.test.mjs` reads these tables and fails if a test named here has gone or
been renamed, so the page can't claim something that's no longer checked. Renamed a test? Change it
here too. Removing one needs a reason in the pull request.

Add a rule when a new feature brings it in (a new kind of file, a new connection), or when a
weakness is fixed: the fix, its test and its row go in the same pull request. [`/security-sweep`](../../.claude/skills/security-sweep/SKILL.md)
looks for both at every release.

Show that a new test can fail: break the protection on your own copy, see it fail, and put it back.

## The monthly check

Once a month, a scheduled task compares each standard with [Editions compared](#editions-compared):

```sh
# OWASP ASVS: the newest release
git ls-remote --tags https://github.com/OWASP/ASVS | grep -oE 'v[0-9]+\.[0-9]+\.[0-9]+(_release)?$' | sort -V | tail -1
# Electron's checklist: what has changed since the commit in the table
PAGE=https://raw.githubusercontent.com/electron/electron
curl -sSf "$PAGE/<commit>/docs/tutorial/security.md" -o before.md
curl -sSf "$PAGE/main/docs/tutorial/security.md" -o now.md
diff before.md now.md
git ls-remote https://github.com/electron/electron refs/heads/main   # the commit to put in the table
```

- **CWE Top 25:** open <https://cwe.mitre.org/top25/> for the newest year. Read the list there, not in
  a news story: they don't always match.
- **RFC 8252:** open <https://www.rfc-editor.org/rfc/rfc8252> and look for "Obsoleted by" or "Updated
  by" at the top.

Then:

- **Nothing has changed:** say so, and open nothing.
- **Something has changed:** decide which new rules can apply to an offline desktop app, add a test
  and a row for each, and update the edition and date above, in one pull request.
- **A whole new ASVS edition** (5.1, 6.0) is a piece of work of its own, because rule numbers can
  move: tell the maintainer first.
- **tScore doesn't meet a new rule:** fix it with its test and row. If it can't be fixed yet, tell
  only the maintainer, never this page, a pull request, an issue or a commit message.
- **A site can't be reached:** report that standard as **not checked**, never as "no change".
