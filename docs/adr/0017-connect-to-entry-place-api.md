# 0017. Connect to Entry Place over its API

- **Status:** Accepted
- **Date:** 2026-12-13

## Context

Most Australian clubs take entries on Entry Place. Today the desk downloads its entry list
export and imports the file ([ADR 0014](0014-reading-entry-list-spreadsheets.md)). Entry Place
now offers an API for scoring apps
([#339](https://github.com/offdarecord/tScore/issues/339)). With it, the desk could sign in,
pick the event and get the riders, and later the event setup, without handling a file. tScore
could also send results back.

This is new ground for tScore:

- tScore would sign a person in and keep a credential between runs.
- tScore would exchange rider data with an outside service from inside the app.
- The only outbound traffic today is the update check
  ([ADR 0010](0010-build-and-test-tooling.md)). The renderer allows `connect-src 'self'` only.
- tScore runs at venues with no signal, so the event can never depend on the service.

The API uses OAuth 2.0 for a desktop app. The entrants call returns the same columns as Entry
Place's basic export. Results go up as a Trials Result document
([ADR 0013](0013-trials-result-protocol.md)).

## Decision

**Sign-in**

- OAuth 2.0 authorisation code flow with PKCE (S256), as a public client with no secret
  (RFC 8252). The person signs in in their own web browser, opened with
  `shell.openExternal`. tScore never sees their password.
- The redirect is a one-off listener on `127.0.0.1`, on one of the ports registered for
  tScore's client ID. It accepts one callback with the right `state`, then closes. It also
  closes after a timeout or a cancel.
- tScore asks only for the scopes it uses: `openid`, `offline_access`, reading events, reading
  the basic entry list, and, once results upload is built, writing results. It doesn't ask for
  the person's email or profile.

**Credentials**

- Tokens are kept in the app's own data folder, encrypted with Electron `safeStorage`
  (DPAPI on Windows, Keychain on macOS). If encryption isn't available, they're kept in memory
  for that run only.
- Tokens never go in an event file, a backup, the diagnostic log, a support zip or the
  renderer. **Sign out** revokes the refresh token and deletes the file.
- **The client ID is not committed.** Entry Place asked that it stay out of the public repo.
  The release workflow adds it at build time from a GitHub Actions secret. Running from source
  reads it from a local `.env` that git ignores. Builds without one show Entry Place as not
  available.

**Network**

- Only the main process talks to Entry Place, using `net.fetch`, over HTTPS, to the Entry
  Place API and sign-in hosts only. Each call has a timeout and a response size cap.
- The renderer's Content Security Policy doesn't change. Club and sponsor logos are
  downloaded by main, accepted only as PNG or JPEG under a size cap, re-encoded and stored in
  the event file. The window never loads a remote address.
- New IPC goes through `src/shared/ipc.ts`, with the sender checked as for every other call.
- Every response is checked for the shape tScore expects before use (`@tscore/core`, unit
  tested). A response that doesn't match is refused with an error code, not partly used.

**Privacy**

- The entrants call goes through the same step as the file import: only the columns the
  Entryplace preset declares are copied out. Everything else is dropped before it crosses IPC
  or reaches the event file or the logs. A test pads a response with extra fields and checks
  that none survive.
- Licence numbers are read, as the file import does, because series points match riders by
  them.
- tScore keeps Entry Place's **PRIN** (public rider id) with each rider when the API gives it,
  and sends it back with results so riders' results link to their Entry Place profile. This
  replaces "PRIN: not sent" in the
  [trials result mapping](../interop/trials-result-protocol.md). Licence numbers are still
  never sent in results.
- Officials' names and roles may be stored for the results' thank-you block. Never their
  contact details.
- The diagnostic log records the call, HTTP status, Entry Place's error, timing, counts and
  ids. Never names, tokens, the client ID or response bodies.

**Offline first**

- Everything is fetched before the event and copied into the event file, with an audit entry
  naming Entry Place as the source. Nothing at the venue needs Entry Place.
- Importing the export file stays as the fallback, and works without signing in.
- **Update from Entry Place** shows what changed since the last fetch. The desk chooses what
  to apply. Nothing the desk has edited is overwritten silently, and every applied change is
  an audit entry.
- Rider numbers never move once issued, and a withdrawn rider's number is never reused,
  whatever Entry Place sends.
- Results upload, when built, queues while there's no signal and never blocks the desk.

**Errors**

- Each failure a person can hit gets a code under Importing entries (`TS-IMP-NNN`,
  [ADR 0012](0012-logging-and-error-codes.md)): no signal, Entry Place unavailable, sign-in
  expired or not finished, not an organiser of this club or event not found, a response tScore
  can't read, and a copy of tScore built without the client ID.

## Consequences

- Clubs on Entry Place can import riders, and later set up the event, without a file.
- tScore now depends on an outside API that can change. The response schemas and a scheduled,
  non-required contract check against Entry Place's sandbox (credentials in a GitHub Actions
  secret) catch changes early. The automated tests use a stand-in server with invented data.
- Release builds need the client ID secret. Forks and source builds work without Entry Place.
- The security sweep now covers the sign-in listener, token storage and the network client.
- Exporting results to Entry Place needs the Trials Result version Entry Place accepts.
  Raising the exporter's version is part of that work.

## Alternatives considered

- **Keep the file import only.** Rejected: it's a download, a file pick and a chance of an
  old file for every event, and it can't pick up late entries cleanly.
- **Commit the client ID.** For a desktop app it can't be truly hidden, but Entry Place asked
  us not to publish it, so it's a build secret instead.
- **Dynamic client registration** (each install registers itself). Not offered by Entry Place.
- **Call the API from the renderer.** Rejected: it would loosen the CSP and put tokens in the
  window, against ADR 0010's baseline.
- **Use Entry Place's MCP server.** It's for AI assistants. tScore doesn't need it.
