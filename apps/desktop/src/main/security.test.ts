import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The Electron baseline (ADR 0010) and the app's reach, checked from the source, so a new window,
// call or connection can't quietly go round them. What the running app really does is checked in
// e2e/security.spec.ts. Which security standard each answers is in
// docs/maintainers/security-standards.md.

const SRC = join(import.meta.dirname, '..');
const ROOT = join(SRC, '../../..');

/** The source files under `folder` (tests left out), without their comments. */
function sources(folder: string): Map<string, string> {
  return new Map(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && /\.tsx?$/.test(f.name) && !/\.test(-\w+)?\.tsx?$/.test(f.name))
      .map((f) => {
        const path = join(f.parentPath, f.name);
        const code = readFileSync(path, 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/(^|\s)\/\/.*$/gm, '$1');
        return [path.slice(folder.length + 1).replaceAll('\\', '/'), code];
      }),
  );
}

const app = sources(SRC);
const packages = new Map([
  ...sources(join(ROOT, 'packages/core/src')),
  ...sources(join(ROOT, 'packages/store/src')),
]);
const filesWith = (pattern: RegExp, from = app) =>
  [...from].filter(([, code]) => pattern.test(code)).map(([file]) => file);

describe('windows', () => {
  it('are made in three places, each isolated and sandboxed', () => {
    expect(filesWith(/new BrowserWindow\(/).sort()).toEqual([
      'main/index.ts',
      'main/live.ts',
      'main/results.ts',
    ]);
    for (const file of ['main/index.ts', 'main/live.ts', 'main/results.ts']) {
      const code = app.get(file)!;
      const windows = code.match(/new BrowserWindow\(/g)!.length;
      expect(code.match(/contextIsolation: true/g), file).toHaveLength(windows);
      expect(code.match(/sandbox: true/g), file).toHaveLength(windows);
      expect(code.match(/setWindowOpenHandler\(/g), file).toHaveLength(windows);
      expect(code.match(/'will-navigate'/g), file).toHaveLength(windows);
    }
  });

  it('run no scripts at all when they only print', () => {
    expect(app.get('main/results.ts')).toContain('javascript: false');
    expect(app.get('main/results.ts')).not.toContain('preload');
  });

  it('never turn a protection off', () => {
    const off =
      /contextIsolation: false|sandbox: false|webSecurity: false|nodeIntegration\w*: true|allowRunningInsecureContent|experimentalFeatures|enableBlinkFeatures|webviewTag|<webview|disable-web-security|no-sandbox|ignore-certificate-errors|certificate-error|setCertificateVerifyProc|NODE_TLS_REJECT_UNAUTHORIZED|rejectUnauthorized/;
    expect(filesWith(off)).toEqual([]);
  });
});

describe("the page's content policy", () => {
  it('allows only what ships inside tScore', () => {
    const html = readFileSync(join(SRC, 'renderer/index.html'), 'utf8');
    const policy = /http-equiv="Content-Security-Policy"\s+content="([^"]+)"/.exec(html)?.[1] ?? '';
    const rules = Object.fromEntries(
      policy.split(';').map((rule) => {
        const [name, ...values] = rule.trim().split(/\s+/);
        return [name, values.join(' ')];
      }),
    );
    expect(rules).toEqual({
      'default-src': "'self'",
      'script-src': "'self'",
      // Mantine writes its styles into the page.
      'style-src': "'self' 'unsafe-inline'",
      'img-src': "'self' data: blob:",
      'media-src': "'self' blob: mediastream:",
      'connect-src': "'self'",
      'object-src': "'none'",
      'base-uri': "'none'",
      'form-action': "'none'",
    });
  });
});

describe('calls from a window', () => {
  it('all go through the one place that checks who is calling', () => {
    expect(filesWith(/\bipcMain\b/)).toEqual(['main/index.ts']);
    const main = app.get('main/index.ts')!;
    expect(main.match(/\bipcMain\.\w+\(/g)).toEqual(['ipcMain.handle(']);
    expect(main).toMatch(
      /ipcMain\.handle\(channel, \(event, \.\.\.args\) => \{\s*if \(!isTrustedSender\(event\)\) \{/,
    );
  });

  it('are the listed ones: the window never gets Electron or Node', () => {
    expect(filesWith(/\bipcRenderer\b/)).toEqual(['preload/index.ts']);
    const preload = app.get('preload/index.ts')!;
    expect(preload.match(/exposeInMainWorld\([^)]*\)/g)).toEqual([
      "exposeInMainWorld('tscore', api)",
    ]);
    // A call names its channel from the list, never one the window chooses.
    expect(preload.match(/ipcRenderer\.invoke\((\w+)/g)).toEqual(['ipcRenderer.invoke(channel']);
    for (const [, channel] of preload.matchAll(/\bcall\(([^)]*)\)/g)) {
      expect(channel).toMatch(/^IPC\.\w+$/);
    }
    for (const file of app.keys()) {
      if (!file.startsWith('renderer/')) continue;
      expect(app.get(file), file).not.toMatch(/from '(?:electron|node:[^']+)'|\brequire\(/);
    }
  });
});

describe('what tScore can reach', () => {
  it('goes online only to Entry Place and for updates', () => {
    expect(
      filesWith(/\bnet\.(?:fetch|request)\(|\bWebSocket\b|\bXMLHttpRequest\b|\bEventSource\b/),
    ).toEqual(['main/entry-place.ts']);
    expect(filesWith(/from 'node:(?:https?|net|tls|dgram|http2)'/)).toEqual([
      'main/entry-place.ts',
    ]);
    expect(filesWith(/electron-updater/)).toEqual(['main/updates.ts']);
    expect(filesWith(/\bfetch\(|from 'node:(?:https?|net|tls|dgram|http2)'/, packages)).toEqual([]);
  });

  it('sends the sign-in only over HTTPS, to Entry Place, and never follows a redirect', () => {
    const code = app.get('main/entry-place.ts')!;
    const hosts = [...code.matchAll(/'(https?:\/\/[^/']+)/g)].map(([, origin]) => origin);
    expect([...new Set(hosts)].sort()).toEqual([
      'http://127.0.0.1',
      'https://api.entry.place',
      'https://auth.entry.place',
    ]);
    expect(code).toContain("redirect: 'error'");
    expect(code).toContain("server.listen(port, '127.0.0.1'");
    expect(code).toContain("code_challenge_method: 'S256'");
  });

  it('runs no other program, but to ask Windows where OneDrive is, with fixed words', () => {
    expect(filesWith(/child_process/)).toEqual(['main/places.ts']);
    const code = app.get('main/places.ts')!;
    expect(code).toMatch(/import \{ execFileSync \} from 'node:child_process'/);
    expect(
      code.match(/execFileSync\(\s*'reg',\s*\['query', '[^'$]+', '\/s', '\/v', 'UserFolder'\]/g),
    ).toHaveLength(1);
    expect(filesWith(/child_process/, packages)).toEqual([]);
  });

  it('opens only web pages over HTTPS and its own emails outside tScore', () => {
    // Each of these opens an address tScore built, or checks for https:// first.
    expect(filesWith(/\bopenExternal\(/).sort()).toEqual([
      'main/card-profiles.ts',
      'main/entry-place.ts',
      'main/index.ts',
      'main/live.ts',
      'main/suggestion.ts',
    ]);
    for (const file of ['main/index.ts', 'main/live.ts']) {
      expect(app.get(file)!.match(/.*openExternal\(.*/g)).toEqual([
        "    if (url.startsWith('https://')) void shell.openExternal(url);",
      ]);
    }
  });
});

describe('secrets and checks', () => {
  it('uses sound cryptography, from Node', () => {
    const all = new Map([...app, ...packages]);
    const hashes = [...all.values()].flatMap((code) =>
      [...code.matchAll(/createHash\(([^)]*)\)/g)].map(([, name]) => name),
    );
    expect([...new Set(hashes)]).toEqual(["'sha256'"]);
    expect(filesWith(/\bcreate(?:Cipher|Decipher|Hmac)|\bcrypto-js\b|\bmd5\b/i, all)).toEqual([]);
    // What a sign-in rests on is 128 bits or more, never Math.random.
    const sizes = [...app.get('main/entry-place.ts')!.matchAll(/randomBytes\((\d+)\)/g)];
    expect(sizes.map(([, bytes]) => Number(bytes))).toEqual([32, 16]);
    expect(
      filesWith(/Math\.random\(/, all).filter((file) => !file.startsWith('renderer/')),
    ).toEqual([]);
  });
});

describe('the event file', () => {
  it('is asked with fixed commands: words go in as values, never into the command', () => {
    const putIn = [...packages.values()].flatMap((code) =>
      [...code.matchAll(/\b(?:prepare|exec)\(\s*`([^`]*)`/g)].flatMap(([, sql]) =>
        [...sql!.matchAll(/\$\{([^}]*)\}/g)].map(([, what]) => what),
      ),
    );
    // Each from tScore's own code: a fixed reason, a number, and one of a fixed list of columns.
    expect(putIn.sort()).toEqual(['DISCARDED_REASON', 'SCHEMA_VERSION', 'column']);
  });
});
