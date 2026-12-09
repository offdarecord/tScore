// `npm run screenshots`: the main screens of the invented demo event, saved for the README and
// the feature tour (docs/media/), then stamped as checked (scripts/tour-check.mjs).
//
//   npm run screenshots                the English pictures in docs/media/
//   npm run screenshots -- --lang de   the same screens in German, in docs/media/de/ (#310),
//                                      to check a translation's layout. Not stamped.

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktop = join(dirname(fileURLToPath(import.meta.url)), '../apps/desktop');
const at = process.argv.indexOf('--lang');
const lang = at >= 0 ? process.argv[at + 1] : 'en';
if (!lang || !/^[a-z]{2}$/.test(lang)) {
  console.error('Usage: npm run screenshots -- --lang <two-letter code, such as de>');
  process.exit(1);
}

function run(command) {
  const r = spawnSync(command, {
    cwd: desktop,
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, TSCORE_SHOTS_LANG: lang },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

run('npx electron-vite build');
run('npx playwright test -c playwright.screenshots.config.ts');
if (lang === 'en') run('node ../../scripts/tour-check.mjs --stamp');
else console.log(`Saved in docs/media/${lang}/. Not part of the tour, so not stamped.`);
