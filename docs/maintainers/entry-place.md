# Entry Place connection

tScore can import riders straight from Entry Place
([ADR 0017](../adr/0017-connect-to-entry-place-api.md)). It signs in with OAuth (PKCE, no
secret) through a client ID that Entry Place issued for tScore alone. Entry Place asked that the
ID stay out of this public repository, so it is added at build time.

## Setting it up (repository owner, once)

1. In the repository's **Settings → Secrets and variables → Actions**, add a repository secret
   named `ENTRY_PLACE_CLIENT_ID` holding the client ID.
2. The release workflow passes it to the Windows and Mac builds as
   `MAIN_VITE_ENTRY_PLACE_CLIENT_ID`. Without it, releases build as usual and **Import from
   Entry Place…** says it isn't in this copy.

The client ID's registered callbacks are `http://127.0.0.1:47821/callback`, `:47822` and
`:47823`. tScore uses the first free one. Changing them needs Entry Place to change the client.

## Running from source

Copy `apps/desktop/.env.example` to `apps/desktop/.env` and fill in the client ID. Git ignores
`.env`. Never commit the ID, put it in an issue or PR, or paste it into a log.

## Tests

The automated tests never reach Entry Place. `e2e/entry-place.spec.ts` starts a stand-in
server with invented events and entrants and points the app at it with
`TSCORE_TEST_ENTRY_PLACE` (development builds only). It checks the PKCE exchange, the scopes
asked for, that extra fields are dropped, and sign-out.
