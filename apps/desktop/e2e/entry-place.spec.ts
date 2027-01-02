import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { TscoreApi } from '../src/shared/ipc';
import { cardTypeBox, chooseCardType, launchApp, settled, type Launched } from './app';

// A stand-in for Entry Place's scoring API (ADR 0017): sign-in with PKCE, the event list and one
// event's basic entry list. Every name and value is invented. Never use real entrants here.

const EVENTS = [
  {
    id: '4821',
    code: '2027ExampleRd1',
    name: '2027 Example Trial Round 1',
    start_date: '2027-02-14',
    end_date: '2027-02-14',
    timezone: 'Australia/Melbourne',
    organisation: { id: 'o1', slug: 'example-mcc', name: 'Example MCC' },
  },
  {
    id: '4822',
    code: null,
    name: '2027 Example Two Day',
    start_date: '2027-03-06',
    end_date: '2027-03-07',
    timezone: 'Australia/Melbourne',
    organisation: { id: 'o2', slug: 'tmtc', name: 'Tasmanian Motorcycle Trials Club' },
  },
];

const entrant = (first: string, last: string, klass: string, licence: string, group = 'Rider') => ({
  'Entry Group': group,
  Class: klass,
  Competitive: 'Y',
  'First Name': first,
  'Last Name': last,
  Club: 'Example MCC',
  Machine: 'Example 250',
  'Licence Number': licence,
  'Licence Expiry': '2027-06-30',
  'Licence Notes': 'licence note never kept',
  // Fields Entry Place must never send. If it ever did, tScore drops them.
  Email: 'nobody@example.invalid',
});

const ENTRANTS = [
  entrant('Avery', 'Stone', 'Trial 4', '100001'),
  entrant('Blake', 'River', 'Trial 3 (B Grade)', '100002'),
  entrant('Casey', 'Hill', 'Trial 5 (Clubperson)', '100003'),
  entrant('Obi', 'Server', 'Observer', '', 'Observer'),
];

interface StandIn {
  readonly url: string;
  readonly scopes: string[];
  readonly revoked: string[];
  /** Each request for a token, by kind. */
  readonly asked: string[];
  readonly server: Server;
}

const body = (req: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let text = '';
    req.on('data', (c: Buffer) => (text += c.toString()));
    req.on('end', () => resolve(text));
  });

/** `state`: sent back instead of tScore's own, as a page that didn't start the sign-in would. */
async function startEntryPlace(state?: string): Promise<StandIn> {
  const challenges = new Map<string, string>();
  const scopes: string[] = [];
  const revoked: string[] = [];
  const asked: string[] = [];
  const server = createServer((req, res) => {
    void (async () => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const json = (status: number, value: unknown) =>
        res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(value));
      if (url.pathname === '/authorize') {
        const p = url.searchParams;
        scopes.push(p.get('scope') ?? '');
        if (p.get('code_challenge_method') !== 'S256') return json(400, { error: 'pkce' });
        challenges.set('code-1', p.get('code_challenge') ?? '');
        const back = new URL(p.get('redirect_uri') ?? '');
        back.searchParams.set('code', 'code-1');
        back.searchParams.set('state', state ?? p.get('state') ?? '');
        return res.writeHead(302, { Location: back.toString() }).end();
      }
      if (url.pathname === '/oauth/token' && req.method === 'POST') {
        const form = new URLSearchParams(await body(req));
        asked.push(form.get('grant_type') ?? '');
        if (form.get('grant_type') === 'authorization_code') {
          const verifier = form.get('code_verifier') ?? '';
          const expected = challenges.get(form.get('code') ?? '');
          const actual = createHash('sha256').update(verifier).digest('base64url');
          if (!expected || expected !== actual) return json(400, { error: 'invalid_grant' });
        }
        return json(200, { access_token: 'token-1', refresh_token: 'refresh-1', expires_in: 3600 });
      }
      if (url.pathname === '/oauth/revoke' && req.method === 'POST') {
        revoked.push((JSON.parse(await body(req)) as { token: string }).token);
        return json(200, {});
      }
      if (req.headers.authorization !== 'Bearer token-1') return json(401, { error: 'Sign in' });
      if (url.pathname === '/api/v1/me/events-upcoming') return json(200, { events: EVENTS });
      if (url.pathname === '/api/v1/events/4821/entrants-basic') {
        return json(200, { entrants: ENTRANTS });
      }
      return json(404, { error: 'Not found' });
    })();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, scopes, revoked, asked, server };
}

let run: Launched;
let window: Page;
let entryPlace: StandIn | null = null;

test.afterEach(async () => {
  await run?.app.close();
  entryPlace?.server.close();
  entryPlace = null;
});

async function accessible(name: string) {
  await settled(window);
  const results = await new AxeBuilder({ page: window })
    .setLegacyMode(true)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations.map(
      (v) => `${name}: ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
    ),
  ).toEqual([]);
}

async function newEventAtRiders() {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-14');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await window
    .getByRole('navigation', { name: 'Event' })
    .getByRole('button', { name: 'Riders' })
    .click();
  await expect(window.getByRole('heading', { name: 'Riders', level: 2 })).toBeVisible();
}

/** An Entry Place button shows Entry Place's logo mark beside its words, loaded (#543). */
async function showsLogo(name: string): Promise<void> {
  const mark = window.getByRole('button', { name }).locator('img[data-entry-place-mark]');
  await expect(mark).toBeVisible();
  expect(await mark.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(80);
}

test('riders come from Entry Place after signing in, with only the scoring details', async () => {
  entryPlace = await startEntryPlace();
  run = await launchApp(undefined, { TSCORE_TEST_ENTRY_PLACE: entryPlace.url });
  ({ window } = run);
  await newEventAtRiders();

  await showsLogo('Import from Entry Place…');
  // Entry Place comes first, then the entry list file with its spreadsheet mark.
  const imports = window.getByRole('main').getByRole('button', { name: /^Import from/ });
  await expect(imports).toHaveText(['Import from Entry Place…', 'Import from entry list…']);
  await expect(imports.nth(1).locator('svg[data-entry-list-mark]')).toBeVisible();
  await accessible('riders, none yet');
  await window.getByRole('button', { name: 'Import from Entry Place…' }).click();
  const dialog = window.getByRole('dialog', { name: 'Import from Entry Place' });
  await expect(dialog.getByText(/tScore never sees your password/)).toBeVisible();
  await accessible('signed out');

  await dialog.getByRole('button', { name: 'Sign in to Entry Place' }).click();
  await expect(dialog.getByRole('radiogroup', { name: 'Choose the event' })).toBeVisible();
  // Only what the riders import needs: never the person's email or profile.
  expect(entryPlace.scopes).toEqual(['openid offline_access read:events read:entrants-basic']);
  await expect(dialog.getByRole('radio', { name: '2027 Example Trial Round 1' })).toBeChecked();
  await expect(dialog.getByText(/Example MCC/).first()).toBeVisible();
  await accessible('events');

  await dialog.getByRole('button', { name: 'Import riders' }).click();
  await expect(window.getByRole('heading', { name: 'Import riders' })).toBeVisible();
  await expect(window.getByText('✓ Recognised: Entry Place')).toBeVisible();
  const preview = window.getByRole('table', { name: 'New riders' });
  await expect(preview).toContainText('Avery');
  await expect(preview).not.toContainText('Obi');
  await window.getByRole('button', { name: 'Import 3 riders' }).click();
  await expect(window.getByRole('status')).toContainText('3 riders imported.');
  await expect(window.locator('body')).not.toContainText('nobody@example.invalid');
  await expect(window.locator('body')).not.toContainText('licence note never kept');
  // Nor are they left in any file, the event's or the app's own.
  for (const dropped of ['nobody@example.invalid', 'licence note never kept']) {
    expect(filesHolding(run.userData, dropped)).toEqual([]);
    expect(filesHolding(run.eventsDir, dropped)).toEqual([]);
  }

  // Still signed in: the events come straight up, and signing out forgets the sign-in.
  await window.getByRole('button', { name: 'Import from Entry Place…' }).click();
  await expect(dialog.getByRole('radiogroup', { name: 'Choose the event' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Sign out of Entry Place' }).click();
  await expect(dialog.getByRole('button', { name: 'Sign in to Entry Place' })).toBeVisible();
  expect(entryPlace.revoked).toEqual(['refresh-1']);
});

test('a new event is filled in from Entry Place, then made with its riders', async () => {
  entryPlace = await startEntryPlace();
  run = await launchApp(undefined, { TSCORE_TEST_ENTRY_PLACE: entryPlace.url });
  ({ window } = run);
  await window.getByRole('button', { name: 'New event' }).click();
  await showsLogo('Fill in from Entry Place…');
  await window.getByRole('button', { name: 'Fill in from Entry Place…' }).click();
  const dialog = window.getByRole('dialog', { name: 'New event from Entry Place' });
  await dialog.getByRole('button', { name: 'Sign in to Entry Place' }).click();

  // A two-day event of a club tScore knows: both dates, a code from its name, and its card types.
  await dialog.getByRole('radio', { name: '2027 Example Two Day' }).check();
  await dialog.getByRole('button', { name: 'Use this event' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(window.getByLabel('Event name')).toHaveValue('2027 Example Two Day');
  await expect(window.getByLabel('Event code')).toHaveValue('2027ETD');
  await expect(window.getByLabel(/^Day 1 date/)).toHaveValue('2027-03-06');
  await expect(window.getByLabel(/^Day 2 date/)).toHaveValue('2027-03-07');
  await expect(cardTypeBox(window)).toHaveValue('TAS 15 sections');
  await expect(cardTypeBox(window, 2)).toHaveValue('TAS small 15 sections');
  await accessible('filled in');

  // Another event replaces it. The desk chooses the card of a club tScore doesn't know.
  await window.getByRole('button', { name: 'Fill in from Entry Place…' }).click();
  await dialog.getByRole('radio', { name: '2027 Example Trial Round 1' }).check();
  await dialog.getByRole('button', { name: 'Use this event' }).click();
  await expect(window.getByLabel('Event code')).toHaveValue('2027EXAMPLERD1');
  await expect(window.getByLabel('Club', { exact: true })).toHaveValue('Example MCC');
  await expect(window.getByLabel(/^Date\b/)).toHaveValue('2027-02-14');
  await expect(cardTypeBox(window)).toHaveValue('');
  await chooseCardType(window);

  await showsLogo('Get riders from Entry Place');
  await window.getByRole('button', { name: 'Get riders from Entry Place' }).click();
  await expect(window.getByRole('table', { name: 'New riders' })).toContainText('Avery');
  // Back on the form, the event and where it came from are still there.
  await window.getByRole('button', { name: 'Cancel' }).click();
  await expect(window.getByLabel('Event name')).toHaveValue('2027 Example Trial Round 1');
  await expect(cardTypeBox(window)).toHaveValue('VIC 16 sections');
  await window.getByRole('button', { name: 'Get riders from Entry Place' }).click();
  await window.getByRole('button', { name: 'Import 3 riders' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
  await expect(window.getByLabel('Event name')).toHaveValue('2027 Example Trial Round 1');
});

test('a copy of tScore without Entry Place says so, and points to the export file', async () => {
  run = await launchApp();
  ({ window } = run);
  await newEventAtRiders();
  await window.getByRole('button', { name: 'Import from Entry Place…' }).click();
  const dialog = window.getByRole('dialog', { name: 'Import from Entry Place' });
  await expect(dialog.getByText('Not in this copy of tScore')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Sign in to Entry Place' })).toHaveCount(0);
  await accessible('unavailable');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
});

/** Whether a file holds `text` as plain words. One Windows has locked is the browser's own. */
function holds(file: string, text: string): boolean {
  try {
    return readFileSync(file).includes(text);
  } catch (err) {
    if (['EBUSY', 'EPERM', 'ENOENT'].includes((err as NodeJS.ErrnoException).code ?? '')) {
      return false;
    }
    throw err;
  }
}

/** Every file under a folder that holds `text` as plain words. */
const filesHolding = (folder: string, text: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name))
    .filter((file) => holds(file, text));

test('a sign-in tScore did not start is refused', async () => {
  entryPlace = await startEntryPlace('not-the-one-tscore-sent');
  run = await launchApp(undefined, { TSCORE_TEST_ENTRY_PLACE: entryPlace.url });
  ({ window } = run);
  await newEventAtRiders();
  await window.getByRole('button', { name: 'Import from Entry Place…' }).click();
  const dialog = window.getByRole('dialog', { name: 'Import from Entry Place' });
  await dialog.getByRole('button', { name: 'Sign in to Entry Place' }).click();
  await expect(dialog.getByText("Signing in to Entry Place didn't finish.")).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Sign in to Entry Place' })).toBeVisible();
  // The code that came with it is never used.
  expect(entryPlace.scopes).toHaveLength(1);
  expect(entryPlace.asked).toEqual([]);
});

test('the sign-in never reaches the window, and is in no file as plain words', async () => {
  entryPlace = await startEntryPlace();
  run = await launchApp(undefined, { TSCORE_TEST_ENTRY_PLACE: entryPlace.url });
  ({ window } = run);
  await newEventAtRiders();
  await window.getByRole('button', { name: 'Import from Entry Place…' }).click();
  const dialog = window.getByRole('dialog', { name: 'Import from Entry Place' });
  await dialog.getByRole('button', { name: 'Sign in to Entry Place' }).click();
  await expect(dialog.getByRole('radiogroup', { name: 'Choose the event' })).toBeVisible();
  expect(entryPlace.asked).toEqual(['authorization_code']);

  const told = await window.evaluate(async () => {
    const { tscore } = globalThis as unknown as { tscore: TscoreApi };
    return JSON.stringify([
      await tscore.entryPlaceState(),
      await tscore.entryPlaceEvents(),
      { ...localStorage },
      { ...sessionStorage },
      document.cookie,
    ]);
  });
  expect(told).toContain('2027 Example Trial Round 1');
  for (const secret of ['token-1', 'refresh-1']) {
    expect(told).not.toContain(secret);
    expect(filesHolding(run.userData, secret)).toEqual([]);
    expect(filesHolding(run.eventsDir, secret)).toEqual([]);
  }
});
