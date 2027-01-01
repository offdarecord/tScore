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

## Security controls

Each control, when it works, and what it's for. How they run and what we do about an alert is in
[security checks](docs/maintainers/security-checks.md).

**The code and its libraries**

| Control                             | When                           | Objective                                                                                          |
| ----------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------- |
| CodeQL code scanning                | Every pull request, and weekly | Find security flaws in our own code and build steps                                                |
| Lint, type checks and tests         | Every pull request             | Catch bad code before it's merged                                                                  |
| Security tests                      | Every pull request             | Try hostile files, names and calls, rule by rule from OWASP ASVS and Electron's checklist          |
| Library audit (`npm audit`)         | Every pull request             | Stop a library with a known high or critical weakness; an exception needs a reason and an end date |
| Dependabot alerts                   | As soon as one is published    | Learn of a newly found weakness, or a malicious package, in a library we use                       |
| Dependabot updates                  | Weekly                         | Keep libraries current                                                                             |
| Dependency watch                    | Weekly                         | Cover what the scanners miss: Electron's support window and SheetJS                                |
| 14-day wait on new library versions | Every update                   | Avoid a tampered version, usually caught in its first days                                         |
| Secret scanning                     | Every push                     | Keep passwords and keys out of the public code                                                     |
| Pull requests only                  | Every change                   | Have every change checked before it joins `main`                                                   |
| Security sweep                      | Every release                  | Fix every alert that can be fixed; stop a release that would bring in a problem that can't be      |

**The app**

| Control                                                                    | Objective                                                    |
| -------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Isolated, sandboxed windows with no remote content                         | Keep anything in a window away from the laptop and its files |
| Listed, sender-checked calls between window and app                        | Let a window ask only for what tScore offers                 |
| Files checked before use; macros and formulas never run                    | Stop a damaged or hostile file doing harm                    |
| Append-only scores and audit log                                           | Make every change to a score traceable                       |
| One transaction per card, and automatic backups                            | Never lose a confirmed card                                  |
| Entry Place sign-in in your own browser, saved only if it can be encrypted | Never see your password, and protect the sign-in             |

## How we protect riders' privacy

- **It stays with the club.** There are no tScore accounts, servers, analytics or tracking in the
  app. The README lists [what tScore sends and when](README.md#privacy).
- **We take only what scoring needs.** Birth dates, addresses, phone numbers and medical details in
  an entry list are dropped as it's read, and never saved.
- **Logs have no names.** A problem report includes card photos only if you tick the box.
- **Juniors' surnames** can be cut to an initial on results.
- **Real riders never appear in this project.** Tests and pictures use invented people.
