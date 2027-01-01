// Is the packaged app built as it should be, and does it start? Checks the switches (fuses) that
// electron-builder.yml sets in Electron itself, then opens the app and waits for its first screen.
// The end-to-end tests run the unpackaged app, so this is the only check of the packaged one.
// For CI: it opens tScore with the computer's own tScore folders.
//
//   node scripts/check-packaged.mjs <tScore.exe, or tScore.app>

import { spawn } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Electron keeps its switches after this marker: a version, how many there are, then one each.
// https://www.electronjs.org/docs/latest/tutorial/fuses
const MARKER = Buffer.from('dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX');
const WANTED = {
  runAsNode: [0, false],
  enableNodeOptionsEnvironmentVariable: [2, false],
  enableNodeCliInspectArguments: [3, false],
  enableEmbeddedAsarIntegrityValidation: [4, true],
  onlyLoadAppFromAsar: [5, true],
};
const START_MS = 60_000;

/** The names of the switches that aren't as they should be. Pure, for the tests. */
export function wrongSwitches(binary) {
  const at = binary.indexOf(MARKER);
  if (at < 0) return ['none found'];
  const switches = binary.subarray(at + MARKER.length + 2);
  return Object.entries(WANTED)
    .filter(([, [n, on]]) => switches[n] !== (on ? '1' : '0').charCodeAt(0))
    .map(([name]) => name);
}

/** What the log says about a start: still waiting, started, or the line that went wrong. */
export function started(log) {
  const bad = log
    .split('\n')
    .find((l) => /did not load|failed to load|call refused|uncaughtException|process-gone/.test(l));
  if (bad) return bad;
  return log.includes('window loaded: desk');
}

const logFile = () =>
  process.platform === 'win32'
    ? join(process.env.APPDATA ?? '', 'tScore', 'logs', 'main.log')
    : join(homedir(), 'Library', 'Application Support', 'tScore', 'logs', 'main.log');

async function main(app) {
  const mac = app.endsWith('.app');
  const wrong = wrongSwitches(
    readFileSync(
      mac ? join(app, 'Contents/Frameworks/Electron Framework.framework/Electron Framework') : app,
    ),
  );
  if (wrong.length > 0) throw new Error(`Electron switches not set as wanted: ${wrong.join(', ')}`);
  console.log("Electron's switches are set.");

  const log = logFile();
  const from = existsSync(log) ? statSync(log).size : 0;
  const child = spawn(mac ? join(app, 'Contents/MacOS/tScore') : app, { stdio: 'inherit' });
  let ended = null;
  child.on('error', (err) => (ended = err.message));
  child.on('exit', (code, signal) => (ended = `code ${code ?? signal}`));
  const read = () => (existsSync(log) ? readFileSync(log).subarray(from).toString('utf8') : '');
  try {
    const until = Date.now() + START_MS;
    while (started(read()) === false && ended === null && Date.now() < until) {
      await new Promise((done) => setTimeout(done, 500));
    }
    // A moment more, for the first screen's own calls.
    await new Promise((done) => setTimeout(done, 2000));
    const state = started(read());
    if (ended !== null || state !== true) {
      console.error(read());
      throw new Error(`tScore didn't start: ${ended ?? (state || 'no screen in time')}`);
    }
    console.log('tScore starts and shows its first screen.');
  } finally {
    child.kill();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = process.argv[2];
  if (!app) throw new Error('Say which app: tScore.exe or tScore.app');
  await main(resolve(app));
}
