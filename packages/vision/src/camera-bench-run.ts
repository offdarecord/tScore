/**
 * Run the camera-variety bench (#276) from the command line and write its report:
 *
 *     npm run bench:camera -- [--cards 12] [--labels 6] [--out camera-bench]
 *       [--only <words in a setting's name>]
 *
 * Prints the markdown report, and writes camera-bench.md and camera-bench.json to `--out`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  BENCH_CARDS,
  benchFrames,
  benchJson,
  benchReport,
  benchSetting,
  CAMERA_SETTINGS,
} from './camera-bench.js';
import { emptyMatRun, emptyMatWords } from './empty-mats.js';
import { LIGHT_DRIFTS, lightDriftRun, lightDriftWords } from './light-drift.js';
import { labelFrames, labelSetting, labelWords } from './label-bench.js';

const args = process.argv.slice(2);
const arg = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const perDesign = Number(arg('cards') ?? 12);
const out = arg('out') ?? 'camera-bench';
const only = arg('only')?.toLowerCase();

const frames = BENCH_CARDS.flatMap((card) => benchFrames(card, perDesign));
const settings = CAMERA_SETTINGS.filter((s) => !only || s.name.toLowerCase().includes(only));
const results = settings.map((s) => {
  const started = Date.now();
  const r = benchSetting(s, frames);
  console.error(
    `${s.name}: ${r.found}/${r.cards} found, ${r.wrong.length} wrong (${Date.now() - started} ms)`,
  );
  return r;
});
// Empty light mats with shadows, read as a sequence: never "card cut off" (#328).
const empty = !only || 'empty mats'.includes(only) ? emptyMatRun() : [];
// The light drifting through a run of cards, with and without the desk's adjustment (#326).
const drifts = LIGHT_DRIFTS.filter((d) => !only || d.name.toLowerCase().includes(only)).flatMap(
  (d) =>
    [false, true].map((adjust) => {
      const r = lightDriftRun(d, frames, adjust);
      console.error(
        `${d.name}, ${adjust ? 'adjusted' : 'not adjusted'}: ${r.found}/${r.cards} found`,
      );
      return r;
    }),
);
// Labels through each setting: QR codes and printed numbers read (#299).
const labelled = labelFrames(Number(arg('labels') ?? 6));
const labels = settings.map((s) => {
  const r = labelSetting(s, labelled);
  console.error(`${s.name}, labels: QR ${r.qr}, printed ${r.printed}, ${r.printedWrong} wrong`);
  return r;
});
const report = [
  benchReport(results),
  ...(drifts.length ? ['', ...lightDriftWords(drifts)] : []),
  ...(empty.length ? ['', ...emptyMatWords(empty)] : []),
  '',
  ...labelWords(labels),
].join('\n');
console.log(report);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'camera-bench.md'), report + '\n');
writeFileSync(
  join(out, 'camera-bench.json'),
  JSON.stringify({ ...benchJson(results, perDesign), labels, emptyMats: empty }, null, 2) + '\n',
);
console.error(`Written to ${join(out, 'camera-bench.md')} and camera-bench.json`);
