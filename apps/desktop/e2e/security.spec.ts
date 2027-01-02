import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test, type ElectronApplication, type Page } from '@playwright/test';
import type { TscoreApi } from '../src/shared/ipc';
import { chooseCardType, launchApp, type Launched } from './app';

// What the running app allows, tried for real: the source is checked in
// src/main/security.test.ts. Which security standard each test answers is in
// docs/maintainers/security-standards.md.

let run: Launched;
let window: Page;

test.beforeEach(async () => {
  run = await launchApp();
  ({ window } = run);
  await expect(window.getByRole('button', { name: 'New event' })).toBeVisible();
});

test.afterEach(async () => {
  await run?.app.close();
});

async function newEvent(): Promise<void> {
  await window.getByRole('button', { name: 'New event' }).click();
  await chooseCardType(window);
  await window.getByRole('button', { name: 'Add the usual classes' }).click();
  await window.getByLabel('Event name').fill('Example Club Trial');
  await window.getByLabel(/^Date\b/).fill('2027-02-14');
  await window.getByRole('button', { name: 'Create event' }).click();
  await expect(window.getByRole('heading', { name: 'Event setup', level: 1 })).toBeVisible();
}

/** Nothing leaves tScore in these tests: what it asks the laptop to open is kept instead. */
async function keepWhatOpens(app: ElectronApplication): Promise<() => Promise<string[]>> {
  await app.evaluate(({ dialog, shell }) => {
    const opened: string[] = [];
    (globalThis as { opened?: string[] }).opened = opened;
    shell.openExternal = (url) => {
      opened.push(url);
      return Promise.resolve();
    };
    shell.openPath = () => Promise.resolve('');
    shell.showItemInFolder = () => undefined;
    shell.trashItem = () => Promise.resolve();
    dialog.showOpenDialog = (() =>
      Promise.resolve({ canceled: true, filePaths: [] })) as typeof dialog.showOpenDialog;
    dialog.showSaveDialog = (() =>
      Promise.resolve({ canceled: true, filePath: '' })) as typeof dialog.showSaveDialog;
  });
  return () => app.evaluate(() => (globalThis as { opened?: string[] }).opened ?? []);
}

test('every window is isolated and sandboxed, and has no Node or Electron in it', async () => {
  await newEvent();
  const opening = run.app.waitForEvent('window');
  await window.evaluate(() =>
    (
      globalThis as unknown as { tscore: { showLiveScores(): Promise<unknown> } }
    ).tscore.showLiveScores(),
  );
  const bigScreen = await opening;
  await bigScreen.waitForLoadState('domcontentloaded');

  const settings = await run.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows().map((w) => {
      const p = (
        w.webContents as unknown as { getLastWebPreferences(): Record<string, unknown> }
      ).getLastWebPreferences();
      return [
        p['contextIsolation'],
        p['sandbox'],
        p['webSecurity'],
        p['nodeIntegration'],
        p['nodeIntegrationInWorker'],
        p['nodeIntegrationInSubFrames'],
        p['webviewTag'],
        p['allowRunningInsecureContent'],
        p['experimentalFeatures'],
      ];
    }),
  );
  expect(settings).toHaveLength(2);
  for (const s of settings) {
    expect(s).toEqual([true, true, true, false, false, false, false, false, false]);
  }

  for (const page of [window, bigScreen]) {
    const found = await page.evaluate(() => {
      const g = globalThis as unknown as Record<string, unknown>;
      const api = g['tscore'] as Record<string, unknown>;
      return {
        node: [
          'require',
          'process',
          'module',
          'Buffer',
          'global',
          'electron',
          'ipcRenderer',
        ].filter((name) => g[name] !== undefined),
        notCalls: Object.keys(api).filter((name) => typeof api[name] !== 'function'),
        locked: Object.isFrozen(api),
      };
    });
    expect(found).toEqual({ node: [], notCalls: [], locked: true });
  }
});

test('the window runs no code but its own, and loads nothing from elsewhere', async () => {
  const blocked = await window.evaluate(async () => {
    const refused: string[] = [];
    document.addEventListener('securitypolicyviolation', (e) => refused.push(e.effectiveDirective));
    const g = globalThis as { ran?: string[] };
    g.ran = [];
    const add = (tag: string, set: Record<string, string>, text = '') => {
      const el = document.createElement(tag);
      for (const [name, value] of Object.entries(set)) el.setAttribute(name, value);
      el.textContent = text;
      document.body.append(el);
    };
    add('script', {}, 'ran.push("inline script")');
    add('script', { src: 'https://example.invalid/x.js' });
    add('script', { src: 'data:text/javascript,ran.push("data script")' });
    add('img', { src: 'x:', onerror: 'ran.push("handler")' });
    add('img', { src: 'https://example.invalid/x.png' });
    add('iframe', { src: 'https://example.invalid/' });
    add('object', { data: 'https://example.invalid/x' });
    add('link', { rel: 'stylesheet', href: 'https://example.invalid/x.css' });
    const fetched = await fetch('https://example.invalid/').then(
      () => true,
      () => false,
    );
    // Making code out of words (what eval does), from a timer: what a test calls directly is let off.
    const evaluated = await new Promise<boolean>((done) =>
      setTimeout(() => {
        try {
          const Make = (() => undefined).constructor as new (code: string) => () => unknown;
          new Make('return 1')();
          done(true);
        } catch {
          done(false);
        }
      }),
    );
    await new Promise((done) => setTimeout(done, 500));
    return { refused: [...new Set(refused)].sort(), ran: g.ran, fetched, evaluated };
  });
  expect(blocked.ran).toEqual([]);
  expect(blocked.fetched).toBe(false);
  expect(blocked.evaluated).toBe(false);
  expect(blocked.refused).toEqual(
    expect.arrayContaining([
      'connect-src',
      'frame-src',
      'img-src',
      'object-src',
      'script-src',
      'script-src-attr',
      'script-src-elem',
      'style-src-elem',
    ]),
  );
});

test('the window never leaves tScore, and only web pages over HTTPS open outside it', async () => {
  const opened = await keepWhatOpens(run.app);
  const here = window.url();
  await window.evaluate(() => {
    for (const url of [
      'http://example.invalid/',
      'javascript:alert(1)',
      'data:text/html,hello',
      'ms-settings:about',
      'mailto:someone@example.invalid',
      'https://example.invalid/guide',
    ]) {
      globalThis.open(url);
    }
  });
  await expect.poll(opened).toEqual(['https://example.invalid/guide']);
  expect(run.app.windows()).toHaveLength(1);

  for (const url of ['https://example.invalid/', 'http://127.0.0.1:9/', 'data:text/html,hello']) {
    await window.evaluate((to) => void (location.href = to), url);
    await window.waitForTimeout(200);
    expect(window.url()).toBe(here);
  }
  // Asked of the page itself: Playwright's own locators wait for a navigation that never comes.
  expect(await window.evaluate(() => document.body.innerText)).toContain('New event');
});

test('rubbish sent to every call is refused or ignored, and tScore carries on', async () => {
  test.setTimeout(120_000);
  await keepWhatOpens(run.app);
  const above = dirname(run.eventsDir);
  // With an event open, so the calls about riders, cards and results get past "no event is open".
  await newEvent();
  const entries = () =>
    window.evaluate(async () => {
      const { tscore } = globalThis as unknown as { tscore: TscoreApi };
      return (await tscore.riders()) as unknown;
    });
  await window.evaluate(async () => {
    const { tscore } = globalThis as unknown as { tscore: TscoreApi };
    const added = await tscore.addLateEntry({
      riders: [{ givenName: 'Avery', familyName: 'Stone' }],
      className: 'Trial 4',
      club: 'Example MCC',
      machine: 'Example 250',
      competitionStatus: 'competitive',
    });
    if (!added.ok) throw new Error(JSON.stringify(added));
  });
  const before = await entries();
  expect(JSON.stringify(before)).toContain('Avery');

  const calls = await window.evaluate(async () => {
    const api = (globalThis as unknown as { tscore: Record<string, (...a: unknown[]) => unknown> })
      .tscore;
    // These take nothing and end the run, or only listen: what they do isn't about rubbish.
    const leftOut =
      /^on[A-Z]|^(?:closeWindow|closeEvent|markFinal|restartToUpdate|setUnsaved|showLiveScores)$/;
    const names = Object.keys(api).filter((name) => !leftOut.test(name));
    const deep: unknown[] = [];
    let at = deep;
    for (let i = 0; i < 200; i++) at.push((at = []));
    const rubbish: unknown[] = [
      undefined,
      null,
      -1,
      NaN,
      1e308,
      '',
      '../../../../../../evil',
      'x'.repeat(100_000),
      [],
      [null, {}, -1],
      {},
      JSON.parse('{"__proto__":{"hacked":true},"constructor":{"prototype":{"hacked":true}}}'),
      { number: {}, day: -1, lap: 'x', scores: [99], folder: '..', file: '..', name: {}, code: [] },
      deep,
    ];
    const silent: string[] = [];
    for (const name of names) {
      for (const [i, junk] of rubbish.entries()) {
        const answered = await Promise.race([
          Promise.resolve(api[name]?.(junk, junk, junk)).then(
            () => true,
            () => true,
          ),
          new Promise<boolean>((done) => setTimeout(() => done(false), 10_000)),
        ]);
        if (!answered) silent.push(`${name} #${i}`);
      }
    }
    return { count: names.length, silent };
  });
  expect(calls.count).toBeGreaterThan(100);
  expect(calls.silent).toEqual([]);

  // The event is still open, with its rider just as they were.
  expect(await entries()).toEqual(before);
  // Still itself: no crash, nothing written beside its own folder, and it still answers.
  expect(
    await run.app.evaluate(() => ({ hacked: ({} as { hacked?: boolean }).hacked ?? false })),
  ).toEqual({ hacked: false });
  expect(readdirSync(above).filter((f) => f !== 'tScore')).toEqual([]);
  const log = readFileSync(join(run.userData, 'logs', 'main.log'), 'utf8');
  expect(log).not.toMatch(/uncaughtException|unhandledRejection|render-process-gone/);
  expect(statSync(join(run.userData, 'logs', 'main.log')).size).toBeLessThan(10 * 1024 * 1024);
  // The log has numbers and ids only, whatever went wrong (ADR 0012).
  expect(log).not.toMatch(/Avery|Stone|Example MCC/);
});
