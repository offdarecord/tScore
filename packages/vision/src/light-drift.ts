/**
 * The light-drift bench (#326): cards read one after another while the light on the mat slowly
 * brightens or darkens past the reader's range, with and without the scan desk's adjustment
 * (`LightAdjuster`) stepping a simulated camera's brightness between cards. For each run: rows
 * read right, rows read wrong, the steps taken, and how often a step went back the other way
 * (hunting). The adjustment is only ever applied between cards, as the desk does.
 *
 * Bench and tests only; the app never uses it. Invented scores only.
 */
import type { BenchFrame } from './camera-bench.js';
import { simulateCamera } from './camera-sim.js';
import { passMarks } from './camera-setup.js';
import { LightAdjuster, lightRange, type LightControl } from './light-adjust.js';
import { readCard } from './reader.js';

/** A drift: the light at the first card and at the last, as a share of the bench's own. */
export interface LightDrift {
  readonly name: string;
  readonly from: number;
  readonly to: number;
}

export const LIGHT_DRIFTS: readonly LightDrift[] = [
  { name: 'light brightening to 3×', from: 1, to: 3 },
  { name: 'light darkening to 0.3×', from: 1, to: 0.3 },
];

/** The simulated camera's brightness control: grey levels added to the picture. */
const CONTROL = { name: 'brightness', min: -64, max: 64, step: 1 } as const;

export interface DriftResult {
  readonly drift: string;
  readonly adjusted: boolean;
  readonly cards: number;
  readonly found: number;
  readonly rows: number;
  readonly right: number;
  readonly wrong: number;
  /** The brightness after each step, in order. */
  readonly steps: readonly number[];
  /** Steps that went the other way from the one before (hunting). */
  readonly reversals: number;
  /** Times the desk asked for the camera's own button. */
  readonly buttons: number;
}

/** Read `frames` in order under a drifting light; `adjust`: with the desk's adjustment. */
export function lightDriftRun(
  drift: LightDrift,
  frames: readonly BenchFrame[],
  adjust: boolean,
): DriftResult {
  const adjuster = new LightAdjuster(lightRange(passMarks(), null));
  let brightness = 0;
  let found = 0;
  let rows = 0;
  let right = 0;
  let wrong = 0;
  let buttons = 0;
  const steps: number[] = [];
  const n = frames.length;
  frames.forEach((f, i) => {
    const light = drift.from + ((drift.to - drift.from) * i) / Math.max(1, n - 1);
    // The light on the scene, then the camera's brightness added (clipped at black and white).
    const seen = simulateCamera(
      f.frame,
      {
        name: drift.name,
        steps: [
          {
            kind: 'curve',
            points: [
              [0, brightness],
              [255, 255 * light + brightness],
            ],
          },
          { kind: 'noise', grey: 2 },
        ],
      },
      f.seed,
    );
    const r = readCard(seen, f.card.profile);
    rows += f.truth.length;
    if (r.ok) {
      found++;
      r.card.rows.forEach((row, k) => {
        const truth = f.truth[k] ?? null;
        if (row.value === null ? truth === null : row.value === truth) right++;
        else if (row.value !== null) wrong++;
      });
      adjuster.add(r.card.measured);
    }
    if (!adjust) return;
    // Between cards, the mat clear: as the desk does.
    const control: LightControl = { ...CONTROL, value: brightness };
    const d = adjuster.decide(control, true);
    if (d.kind === 'button') buttons++;
    if (d.kind === 'step') {
      brightness = d.to;
      steps.push(d.to);
    }
  });
  let reversals = 0;
  const moves = steps.map((s, i) => Math.sign(s - (i ? (steps[i - 1] ?? 0) : 0)));
  for (let i = 1; i < moves.length; i++) if (moves[i] !== moves[i - 1]) reversals++;
  return {
    drift: drift.name,
    adjusted: adjust,
    cards: n,
    found,
    rows,
    right,
    wrong,
    steps,
    reversals,
    buttons,
  };
}

/** The drift runs as report lines. */
export function lightDriftWords(results: readonly DriftResult[]): string[] {
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  return [
    '## Light drift (#326)',
    '',
    '| Drift | Adjusted | Cards read | Rows right | Wrong | Steps | Reversals | Button asked |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...results.map(
      (r) =>
        `| ${r.drift} | ${r.adjusted ? 'yes' : 'no'} | ${r.found}/${r.cards} | ` +
        `${pct(r.right / Math.max(1, r.rows))} | ${r.wrong} | ${r.steps.length} | ` +
        `${r.reversals} | ${r.buttons} |`,
    ),
  ];
}
