# Security policy

Clubs trust tScore with their results and their riders' details, many of them juniors'. Being free
and run by volunteers doesn't lower the bar: security and privacy are part of every change, and most
of the checks are automatic, so they don't depend on someone remembering.

## Supported versions

Only the latest stable release receives fixes.

## Reporting a vulnerability

Please **do not** open a public issue for a security problem.

Report it privately through GitHub: on the repository page, go to **Security → Report a
vulnerability**. Include the tScore version, what you found, and how to reproduce it.
Leave out real rider data.

We aim to acknowledge reports within 7 days. tScore is maintained by volunteers, so please
allow reasonable time for a fix before disclosing publicly.

## What counts

The [threat model](docs/threat-model.md) says what tScore defends against and what it leaves to the
laptop and the people running the event. If you're not sure, report it anyway.

## How we keep tScore secure

| When                      | What happens                                                                                                                                                                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Every change**          | Every library is checked for known problems; a high or critical one stops the change unless an exception is recorded with a reason and an end date. The code is scanned (CodeQL), pushed secrets are blocked, and nothing reaches `main` without a pull request. |
| **Every week**            | Library updates are proposed (Dependabot), all the code is scanned again, and a Dependency watch checks two things the scanners can't see: whether Electron, which tScore runs on, is current and supported, and whether SheetJS has a new version.              |
| **As soon as it's known** | GitHub alerts us to a newly found weakness, or a malicious package, in any library we use.                                                                                                                                                                       |
| **Every release**         | A security sweep works through every open alert, of every severity. What can be fixed is fixed first. A problem the release would bring in, and that can't be fixed, stops the release.                                                                          |

New library versions wait 14 days before we take them, because a tampered one is usually caught in
its first days. [Security checks](docs/maintainers/security-checks.md) has the detail.

## How we protect riders' privacy

- **It stays with the club.** There are no tScore accounts, servers, analytics or tracking in the
  app. The README lists [what tScore sends and when](README.md#privacy).
- **We take only what scoring needs.** Birth dates, addresses, phone numbers and medical details in
  an entry list are dropped as it's read, and never saved.
- **Logs have no names.** A problem report includes card photos only if you tick the box.
- **Juniors' surnames** can be cut to an initial on results.
- **Real riders never appear in this project.** Tests and pictures use invented people.
