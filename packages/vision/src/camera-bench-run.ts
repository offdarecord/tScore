/**
 * Run the camera-variety bench (#276) from the command line and write its report:
 *
 *     npm run bench:camera -- [--cards 12] [--out camera-bench] [--only <words in a setting's name>]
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
const report = [benchReport(results), ...(empty.length ? ['', ...emptyMatWords(empty)] : [])].join(
  '\n',
);
console.log(report);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'camera-bench.md'), report + '\n');
writeFileSync(
  join(out, 'camera-bench.json'),
  JSON.stringify({ ...benchJson(results, perDesign), emptyMats: empty }, null, 2) + '\n',
);
console.error(`Written to ${join(out, 'camera-bench.md')} and camera-bench.json`);
