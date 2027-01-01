# Threat model

What tScore protects, what it defends against, and what it leaves to the laptop and the people
running the event. Use it to decide how careful a change needs to be, and to judge whether a
security finding matters.

tScore is an offline desktop app, used by a few volunteers on a club laptop. It isn't a web service:
there are no tScore accounts, no server, and it holds no payment details. The likeliest harm at an
event is a lost or wrong score, and the likeliest privacy harm is riders' details ending up
somewhere they shouldn't.

This page records the choices. How alerts are found and fixed is in
[security checks](maintainers/security-checks.md). To report a problem, see
[SECURITY.md](../SECURITY.md).

## What we protect, in order

1. **The scores.** No confirmed card is lost, and no score is wrong or changed without a trace.
2. **Riders' details.** Names, clubs, licence numbers and card photos, many of them juniors'. They
   leave the laptop only when a person sends them, or in the backups described
   [below](#riders-details-leaving-the-laptop).
3. **The laptop.** It's often borrowed. A file tScore opens, or an update it installs, must never
   run someone else's code.
4. **The Entry Place sign-in.** Entry Place built its scoring API for least privilege. The sign-in can
   only read a club's events and a basic entry list (names, class, club, machine and licence
   details). The API leaves out birth dates, contact, medical and payment details, so a stolen
   sign-in can't reach them.
5. **What we release.** Every club installs it, so the build, its libraries and the release steps
   need the most care of all.

## What we defend against

| What could happen                                                        | What stops it                                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Power cut, crash, flat battery or a stick pulled out mid-save            | Each card is saved in one transaction before the OK sound. The file is checked when opened, and backups are automatic ([ADR 0005](adr/0005-sqlite-one-file-per-event.md)). A test kills tScore while it's saving.                                                                          |
| The camera misreads a card                                               | A doubtful card goes to a person. A missed section is always flagged. The photo is kept with the score.                                                                                                                                                                                    |
| A volunteer makes a mistake                                              | Undo. Scores and the audit log are append-only, enforced inside the event file ([ADR 0007](adr/0007-append-only-scores-and-audit.md)).                                                                                                                                                     |
| A damaged or hostile file: entry list, event, card type, results, logo   | It's opened only when the desk picks it, checked before use, and refused with a plain message if it's wrong. Formulas and macros never run ([ADR 0014](adr/0014-reading-entry-list-spreadsheets.md)).                                                                                      |
| A name or club that contains HTML or a spreadsheet formula               | It's escaped on every page, PDF, label and shared results file, and made harmless in CSV. Shared results pages allow no scripts.                                                                                                                                                           |
| Something running in the window that shouldn't be                        | The Electron baseline: isolated and sandboxed window, no remote content, strict Content Security Policy, and only the calls listed in `ipc.ts`, with the sender checked ([ADR 0010](adr/0010-build-and-test-tooling.md)).                                                                  |
| An entry list with birth dates, addresses, phone numbers or medical data | Only the columns in the import preset are copied out. The rest is dropped before it reaches the window, the event file or a log.                                                                                                                                                           |
| Names leaking through a support request                                  | The diagnostic log has numbers and ids only. The computer's user name is taken out of the log in a problem report. The report is a file the person sends themselves, and photos go in only if they tick a box ([ADR 0012](adr/0012-logging-and-error-codes.md)).                           |
| Someone on the network, or another app, going after the sign-in          | The person signs in in their own browser, over HTTPS, with a one-time code. tScore never sees the password. The sign-in is saved only if the system can encrypt it, and never reaches the window, a log or an event file ([ADR 0017](adr/0017-connect-to-entry-place-api.md)).             |
| A bad library, a stolen key or a tampered release                        | Changes reach `main` only by pull request. Libraries are locked, at least 14 days old and checked on every change. Secrets are blocked from being pushed. A [sweep](maintainers/security-checks.md#at-every-release) runs before each release, and its file codes (SHA-256) are published. |

## What we leave to others

These are choices, not oversights. Don't add features, prompts or complexity to cover them without a
new ADR.

- **A person who can already use the laptop.** tScore trusts whoever is at the desk. It has no
  passwords, roles or lock screen: in a tent with a queue they'd cost more scores than they'd save.
  The laptop's own sign-in protects the event.
- **A lost or stolen laptop or USB stick.** Event files and backups are ordinary files, so a club can
  always open or rescue them. Disk encryption (BitLocker, FileVault) is the laptop's job.
- **A laptop that already has malware, or an administrator acting against the club.** No desktop app
  can defend itself from the system it runs on.
- **Someone at the desk set on cheating.** The audit log shows honest changes clearly. It isn't
  evidence against a person who edits the event file with other tools.
- **The services people choose.** tScore can't control what OneDrive, email, Facebook or Entry Place
  do with a file once it's there.
- **Being offline.** No signal is normal, not an attack. Nothing on the day may need the internet.

## Riders' details leaving the laptop

Everything that can take them off it. Anything new belongs on this list, and needs a person to ask
for it.

- **Results and series files** the desk saves. Junior surnames can be cut to an
  initial. Rider sheets can carry photos of that rider's cards.
- **An event saved as one file**, to move or share it. It holds everything, photos included.
- **Backups** copied to a USB stick the desk chose or, when Documents is synced (OneDrive, say), to
  the laptop's own cloud folder. This is the one that happens without asking, because a dead laptop
  mustn't take the event with it. Photos stay out unless the desk ticks a box
  ([backups](guide/backups.md)).
- **A problem report** with the photos box ticked, or **a card type** shared with a picture of a
  blank card.

By itself tScore goes online only to look for a new version, and never while an event is open. It
talks to Entry Place only when the desk asks. Sending results there isn't built yet, and will be the
desk's choice.

## Rules for new work

- **New file or answer from outside:** treat it as hostile. Check its size and shape before using it,
  take only the fields you need, and refuse the whole thing if it's wrong.
- **New call from the window:** add it to `src/shared/ipc.ts` first. The main process checks what it's
  given, and never takes a path or address from the window on trust.
- **New network connection:** needs an ADR. It's made by the main process, over HTTPS, to a named
  host, with a time limit and a size limit. The day must still work without it.
- **New personal detail:** don't, unless scoring or results need it. Say why in the pull request.
- **New log line:** numbers and ids, never names.
- **New file, call or connection:** add its security test, and its row in
  [security standards](maintainers/security-standards.md).
- **New library:** prefer none. If there must be one, see
  [security checks](maintainers/security-checks.md).

## How careful to be

For people and AI assistants, when writing or reviewing a change.

- **Stop and fix** anything that can lose or silently change a score, send riders' details somewhere
  new, run code from a file, weaken the Electron baseline, or let someone alter a release.
- **Fix in the normal way** a bad file that only freezes or closes tScore. It's a bug with an easy
  way out: reopen, and every confirmed card is still there.
- **Leave alone** anything that needs an attacker who is already signed in to the laptop, or that
  matters only to a website with many users: login limits, sessions, cross-site attacks on a server
  we don't have.
- **Don't trade the desk's speed or a rider's score for a threat not listed here.** If you think one
  is missing, propose a change to this page.
- **Never describe an unfixed weakness in public**: not in an issue, a pull request, a commit or this
  page. Use [private reporting](../SECURITY.md).

## When to revisit this page

Before building any of these, because each changes who could reach tScore:

- several laptops scoring one event ([#56](https://github.com/offdarecord/tScore/issues/56)), when
  tScore would accept connections from other machines;
- live results online ([#57](https://github.com/offdarecord/tScore/issues/57)), or sending results to
  any service;
- anything that keeps a password, a payment or a new kind of personal detail.
