/**
 * Entry Place's scoring API (ADR 0017, #58): signing in, keeping the sign-in, and the calls the
 * riders import makes. Only the main process talks to Entry Place; the window gets the checked
 * results, never a token.
 *
 * Sign-in is OAuth 2.0 with PKCE for a desktop app (RFC 8252): the person signs in in their own
 * browser, which comes back to a one-off listener on 127.0.0.1. There is no client secret. The
 * client ID is added at build time (MAIN_VITE_ENTRY_PLACE_CLIENT_ID, a GitHub Actions secret for
 * releases, a git-ignored .env for running from source) and is never committed or logged.
 *
 * Automated tests (`TSCORE_TEST_ENTRY_PLACE`, development builds only) point every call at a
 * stand-in server on 127.0.0.1, and follow its sign-in page here instead of opening a browser.
 */
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { dirname, join } from 'node:path';
import {
  ImportError,
  readEntryPlaceEntrants,
  readEntryPlaceEvents,
  type EntryPlaceEntrants,
  type EntryPlaceEvent,
} from '@tscore/core';
import { app, net, safeStorage, session, shell } from 'electron';
import log from 'electron-log/main';
import { pageLanguage, t } from './i18n';

/** Entry Place's own addresses. Nothing else is ever sent a token. */
const PRODUCTION = {
  issuer: 'https://auth.entry.place',
  api: 'https://api.entry.place/api/v1',
  audience: 'https://api.entry.place/scoring',
} as const;

/** The callback ports registered for tScore's client ID: the first free one is used. */
const LOOPBACK_PORTS = [47821, 47822, 47823] as const;

/** Only what the riders import needs: no email or profile. */
const SCOPES = ['openid', 'offline_access', 'read:events', 'read:entrants-basic'] as const;

const SIGN_IN_TIMEOUT_MS = 5 * 60 * 1000;
const CALL_TIMEOUT_MS = 20_000;
/** An entry list is a few hundred rows; anything this big isn't one. */
const MAX_ANSWER_BYTES = 5 * 1024 * 1024;
/** Pages of events asked for (50 each): far more than any club runs. */
const MAX_EVENT_PAGES = 10;
/** Refresh this long before the access token runs out. */
const EARLY_REFRESH_MS = 60_000;

interface Config {
  readonly issuer: string;
  readonly api: string;
  readonly audience: string;
  readonly clientId: string;
  /** Tests only: follow the sign-in page here instead of opening the browser. */
  readonly followHere: boolean;
}

function config(): Config {
  const test = !app.isPackaged ? process.env['TSCORE_TEST_ENTRY_PLACE'] : undefined;
  if (test && /^http:\/\/127\.0\.0\.1:\d+$/.test(test)) {
    return {
      issuer: test,
      api: `${test}/api/v1`,
      audience: PRODUCTION.audience,
      clientId: 'tscore-test',
      followHere: true,
    };
  }
  return {
    ...PRODUCTION,
    clientId: (import.meta.env.MAIN_VITE_ENTRY_PLACE_CLIENT_ID ?? '').trim(),
    followHere: false,
  };
}

/** The error for each way a call can fail, in the desk's words (the catalogue has the rest). */
function problem(code: string, message: string): ImportError {
  return new ImportError(code, message, { key: `errors.${code}` });
}

const notSetUp = () =>
  problem('ENTRY_PLACE_NOT_SET_UP', "This copy of tScore can't connect to Entry Place.");
const signedOut = () =>
  problem('ENTRY_PLACE_SIGNED_OUT', 'Sign in to Entry Place again, then try again.');
const noSignal = () =>
  problem(
    'ENTRY_PLACE_NO_SIGNAL',
    "tScore couldn't reach Entry Place. Check the internet connection.",
  );
const unavailable = () =>
  problem(
    'ENTRY_PLACE_UNAVAILABLE',
    "Entry Place isn't answering just now. Try again in a few minutes.",
  );
const signInFailed = () =>
  problem('ENTRY_PLACE_SIGN_IN_FAILED', "Signing in to Entry Place didn't finish.");
const badAnswer = () =>
  problem('ENTRY_PLACE_BAD_ANSWER', "Entry Place sent an answer tScore doesn't understand.");

// ── Tokens ──────────────────────────────────────────────────────────────────────────────────

interface Tokens {
  readonly accessToken: string;
  readonly refreshToken: string | null;
  /** Milliseconds since 1970. */
  readonly expiresAt: number;
}

const tokenFile = () => join(app.getPath('userData'), 'entry-place.bin');
/** Kept in memory too; the only copy when the system can't encrypt. */
let held: Tokens | null = null;
let loaded = false;

function canEncrypt(): boolean {
  try {
    return safeStorage.isEncryptionAvailable();
  } catch {
    // No keychain here: the sign-in is kept in memory only.
    return false;
  }
}

function loadTokens(): Tokens | null {
  if (loaded) return held;
  loaded = true;
  const file = tokenFile();
  if (!existsSync(file) || !canEncrypt()) return held;
  try {
    const parsed: unknown = JSON.parse(safeStorage.decryptString(readFileSync(file)));
    const t = parsed as Partial<Tokens> | null;
    if (t && typeof t.accessToken === 'string' && typeof t.expiresAt === 'number') {
      held = {
        accessToken: t.accessToken,
        refreshToken: typeof t.refreshToken === 'string' ? t.refreshToken : null,
        expiresAt: t.expiresAt,
      };
    }
  } catch (err) {
    log.warn('entry place sign-in not read back; signing in again will replace it', {
      code: (err as NodeJS.ErrnoException).code ?? (err as Error).name,
    });
  }
  return held;
}

function saveTokens(tokens: Tokens): void {
  held = tokens;
  loaded = true;
  if (!canEncrypt()) {
    log.info('entry place sign-in kept for this session only: the system cannot encrypt it');
    return;
  }
  const file = tokenFile();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, safeStorage.encryptString(JSON.stringify(tokens)), { mode: 0o600 });
}

function forgetTokens(): void {
  held = null;
  loaded = true;
  rmSync(tokenFile(), { force: true });
}

function tokensFrom(json: unknown, previous: Tokens | null): Tokens {
  const j = json as Record<string, unknown> | null;
  if (!j || typeof j['access_token'] !== 'string') throw badAnswer();
  const seconds = typeof j['expires_in'] === 'number' ? j['expires_in'] : 0;
  return {
    accessToken: j['access_token'],
    // Refresh tokens rotate: a new one replaces the old.
    refreshToken:
      typeof j['refresh_token'] === 'string'
        ? j['refresh_token']
        : (previous?.refreshToken ?? null),
    expiresAt: Date.now() + seconds * 1000,
  };
}

// ── HTTP ────────────────────────────────────────────────────────────────────────────────────

interface Answer {
  readonly status: number;
  readonly json: unknown;
}

/** One request to Entry Place. `what` names it in the log, without ids or query. */
async function request(
  what: string,
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: string } = {},
): Promise<Answer> {
  const started = performance.now();
  let response: Response;
  try {
    response = await net.fetch(url, {
      method: init.method ?? 'GET',
      headers: { Accept: 'application/json', ...init.headers },
      ...(init.body !== undefined && { body: init.body }),
      redirect: 'error',
      // Asked for afresh each time, and nothing kept between calls.
      cache: 'no-store',
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = (err as Error).name === 'TimeoutError';
    log.warn('entry place call failed', { what, timedOut, ms: elapsed(started) });
    throw timedOut ? unavailable() : noSignal();
  }
  const length = Number(response.headers.get('content-length') ?? 0);
  if (length > MAX_ANSWER_BYTES) throw badAnswer();
  const text = await response.text();
  if (text.length > MAX_ANSWER_BYTES) throw badAnswer();
  let json: unknown = undefined;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON: an error page from something in between, or a broken answer.
  }
  const ms = elapsed(started);
  if (response.ok) log.info('entry place call', { what, status: response.status, ms });
  else {
    // Entry Place's error message names no one; it's kept to explain a refusal.
    const error = (json as { error?: unknown } | undefined)?.error;
    log.warn('entry place refused', {
      what,
      status: response.status,
      ms,
      ...(typeof error === 'string' && { error: error.slice(0, 120) }),
    });
  }
  if (response.status === 429 || response.status >= 500) throw unavailable();
  return { status: response.status, json };
}

/** At each start: tScore's pages come from its own folder, so no web cache is worth keeping. */
export function clearWebCache(): void {
  session.defaultSession.clearCache().catch((err: unknown) => {
    log.warn('web cache not cleared', err);
  });
}

const elapsed = (started: number) => Math.round(performance.now() - started);

// ── Sign-in ─────────────────────────────────────────────────────────────────────────────────

const base64url = (b: Buffer) => b.toString('base64url');

/** The sign-in waiting for its browser to come back, so Cancel can stop it. */
let waiting: { cancel: () => void } | null = null;

function listen(server: Server, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const onError = () => resolve(false);
    server.once('error', onError);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', onError);
      resolve(true);
    });
  });
}

/** The page the browser is left on, in the screens' language. The words are tScore's own. */
const PAGE = (heading: string) =>
  `<!doctype html><html lang="${pageLanguage()}"><head><meta charset="utf-8"><title>tScore</title></head>` +
  `<body style="font:16px/1.5 sans-serif;margin:15vh auto;max-width:32rem"><h1>${heading}</h1>` +
  `<p>${t('entryPlace.closeTab')}</p></body></html>`;

/**
 * Wait on 127.0.0.1 for the browser to come back with the code. Resolves with null when cancelled.
 */
async function callback(expectedState: string) {
  let settle!: (code: string | null) => void;
  let fail!: (err: Error) => void;
  const result = new Promise<string | null>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname !== '/callback') {
      res.writeHead(404).end();
      return;
    }
    const reply = (status: number, heading: string) =>
      res
        .writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' })
        .end(PAGE(heading));
    const code = url.searchParams.get('code');
    const error = url.searchParams.get('error');
    if (url.searchParams.get('state') !== expectedState) {
      reply(400, t('entryPlace.notFinishedPage'));
      log.warn('entry place sign-in refused', { reason: 'state' });
      fail(signInFailed());
    } else if (error || !code) {
      reply(400, t('entryPlace.notFinishedPage'));
      log.warn('entry place sign-in refused', { reason: (error ?? 'no code').slice(0, 40) });
      fail(signInFailed());
    } else {
      reply(200, t('entryPlace.signedInPage'));
      settle(code);
    }
  });
  let port: number | null = null;
  for (const p of LOOPBACK_PORTS) {
    if (await listen(server, p)) {
      port = p;
      break;
    }
  }
  if (port === null) {
    log.warn('entry place sign-in: no loopback port free', { ports: LOOPBACK_PORTS.join(',') });
    throw signInFailed();
  }
  const timer = setTimeout(() => {
    log.warn('entry place sign-in timed out');
    fail(signInFailed());
  }, SIGN_IN_TIMEOUT_MS);
  const close = () => {
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
  };
  return { port, result, close, cancel: () => settle(null) };
}

/** Whether this copy can connect, and whether someone is signed in. */
export function entryPlaceState(): { readonly available: boolean; readonly signedIn: boolean } {
  const available = config().clientId !== '';
  return { available, signedIn: available && loadTokens() !== null };
}

/** Sign in through the browser. False when the desk cancelled. */
export async function signIn(): Promise<boolean> {
  const c = config();
  if (!c.clientId) throw notSetUp();
  waiting?.cancel();
  const verifier = base64url(randomBytes(32));
  const challenge = base64url(createHash('sha256').update(verifier).digest());
  const state = base64url(randomBytes(16));
  const listener = await callback(state);
  waiting = listener;
  const redirectUri = `http://127.0.0.1:${listener.port}/callback`;
  try {
    const authorize = new URL(`${c.issuer}/authorize`);
    authorize.search = new URLSearchParams({
      response_type: 'code',
      client_id: c.clientId,
      redirect_uri: redirectUri,
      scope: SCOPES.join(' '),
      audience: c.audience,
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString();
    log.info('entry place sign-in started', { port: listener.port });
    if (c.followHere) void net.fetch(authorize.toString()).catch(() => undefined);
    else await shell.openExternal(authorize.toString());
    const code = await listener.result;
    if (code === null) {
      log.info('entry place sign-in cancelled');
      return false;
    }
    const answer = await request('token', `${c.issuer}/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: c.clientId,
        code,
        code_verifier: verifier,
        redirect_uri: redirectUri,
      }).toString(),
    });
    if (answer.status !== 200) {
      throw signInFailed();
    }
    saveTokens(tokensFrom(answer.json, null));
    log.info('entry place signed in', { canRefresh: held?.refreshToken !== null });
    return true;
  } finally {
    listener.close();
    if (waiting === listener) waiting = null;
  }
}

/** Stop a sign-in that is waiting for the browser. */
export function cancelSignIn(): void {
  waiting?.cancel();
}

/** Sign out: revoke the refresh token (best effort) and forget the sign-in on this laptop. */
export async function signOut(): Promise<void> {
  const c = config();
  const tokens = loadTokens();
  forgetTokens();
  log.info('entry place signed out');
  if (!tokens?.refreshToken || !c.clientId) return;
  try {
    await request('revoke', `${c.issuer}/oauth/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: c.clientId, token: tokens.refreshToken }),
    });
  } catch {
    // Signed out here either way; the refresh token also runs out on its own.
  }
}

async function refreshed(c: Config, tokens: Tokens): Promise<Tokens> {
  if (!tokens.refreshToken) {
    forgetTokens();
    throw signedOut();
  }
  const answer = await request('refresh', `${c.issuer}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: c.clientId,
      refresh_token: tokens.refreshToken,
    }).toString(),
  });
  if (answer.status !== 200) {
    forgetTokens();
    throw signedOut();
  }
  const next = tokensFrom(answer.json, tokens);
  saveTokens(next);
  return next;
}

/** A signed-in GET to the API, refreshing the sign-in once if it has run out. */
async function apiGet(what: string, path: string): Promise<unknown> {
  const c = config();
  if (!c.clientId) throw notSetUp();
  let tokens = loadTokens();
  if (!tokens) throw signedOut();
  if (tokens.expiresAt - EARLY_REFRESH_MS < Date.now()) tokens = await refreshed(c, tokens);
  const get = (t: Tokens) =>
    request(what, `${c.api}${path}`, { headers: { Authorization: `Bearer ${t.accessToken}` } });
  let answer = await get(tokens);
  if (answer.status === 401) answer = await get(await refreshed(c, tokens));
  if (answer.status === 401) {
    forgetTokens();
    throw signedOut();
  }
  if (answer.status === 403) {
    throw problem(
      'ENTRY_PLACE_NOT_ALLOWED',
      "This Entry Place sign-in can't see that club's events.",
    );
  }
  if (answer.status === 404) {
    throw problem('ENTRY_PLACE_NOT_FOUND', 'Entry Place no longer has that event.');
  }
  if (answer.status !== 200 || answer.json === undefined) throw badAnswer();
  return answer.json;
}

/** The signed-in person's events still to come (and those just ended), soonest first. */
export async function entryPlaceEvents(): Promise<EntryPlaceEvent[]> {
  const events: EntryPlaceEvent[] = [];
  for (let page = 0; page < MAX_EVENT_PAGES; page++) {
    const body = await apiGet('events', `/me/events-upcoming?limit=50&offset=${page * 50}`);
    const got = readEntryPlaceEvents(body).events;
    events.push(...got);
    if (got.length < 50) break;
  }
  const unique = [...new Map(events.map((e) => [e.id, e])).values()];
  unique.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));
  log.info('entry place events listed', { events: unique.length });
  return unique;
}

/** An Entry Place id (an event's or a club's), as the window passes it back. */
export function isEntryPlaceId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}

/** One event's riders, through the Entryplace preset: only the scoring columns survive. */
export async function entryPlaceEntrants(eventId: string): Promise<EntryPlaceEntrants> {
  const body = await apiGet('entrants', `/events/${encodeURIComponent(eventId)}/entrants-basic`);
  const read = readEntryPlaceEntrants(body);
  log.info('entry place entrants read', {
    entryPlaceEvent: eventId,
    rows: read.list.rows.length,
    fieldsDropped: read.dropped,
  });
  return read;
}
