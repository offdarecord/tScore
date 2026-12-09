// `npm run screenshots`: the main screens of the invented demo event, saved for the README and
// the feature tour (docs/media/), then stamped as checked (scripts/tour-check.mjs).
//
//   npm run screenshots                the English pictures in docs/media/, and the same screens
//                                      in German in docs/media/de/ (#310): the longest of the
//                                      shipped languages, looked at with the tour each release
//                                      so wording cut off or squeezed is seen by a person
//   npm run screenshots -- --lang es   one language only, in docs/media/es/, to check a
//                                      translation's layout. Not stamped, not committed.

import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Languages whose pictures are kept beside the tour and reviewed every release. */
const REVIEWED = ['de'];

const desktop = join(dirname(fileURLToPath(import.meta.url)), '../apps/desktop');
const at = process.argv.indexOf('--lang');
const only = at >= 0 ? process.argv[at + 1] : undefined;
if (at >= 0 && (!only || !/^[a-z]{2}$/.test(only))) {
  console.error('Usage: npm run screenshots -- --lang <two-letter code, such as de>');
  process.exit(1);
}

function run(command, lang = 'en') {
  const r = spawnSync(command, {
    cwd: desktop,
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, TSCORE_SHOTS_LANG: lang },
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const shots = (lang) => run('npx playwright test -c playwright.screenshots.config.ts', lang);

run('npx electron-vite build');
if (only && only !== 'en') {
  shots(only);
  console.log(`Saved in docs/media/${only}/. Not part of the tour, so not stamped.`);
} else {
  shots('en');
  if (!only) for (const lang of REVIEWED) shots(lang);
  run('node ../../scripts/tour-check.mjs --stamp');
}
