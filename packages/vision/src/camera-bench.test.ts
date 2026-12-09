import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { CAMERA_ENVELOPE, type CameraEnvelope } from './camera-envelope.js';
import {
  BENCH_CARD_PX,
  BENCH_CARDS,
  benchFrames,
  benchJson,
  benchReport,
  benchSetting,
  CAMERA_SETTINGS,
  handled,
  readTimes,
  type SettingMeasures,
  type SettingResult,
} from './camera-bench.js';

// The camera-variety bench (#276), in CI: every camera setting, on drawn VIC 16 and TAS 15
// cards (invented scores). A setting the reader can't handle must go to "no card" or review,
// never to a wrong score. CI draws 2 cards of each design per setting (CAMERA_BENCH_CARDS to
// change it); `npm run bench:camera` runs more. With CAMERA_BENCH_OUT set, the report is
// written there as camera-bench.md and camera-bench.json.

const PER_DESIGN = Number(process.env['CAMERA_BENCH_CARDS'] ?? 2);
const OUT = process.env['CAMERA_BENCH_OUT'];

/**
 * Settings where main's reader auto-accepts a wrong score, waiting for the camera-tolerant
 * reader (#275). Their "no wrong score" check is enabled once it lands; they are still run
 * and reported. Empty: every setting is checked.
 */
// None now: #275's reader gives no wrong rows on any setting (bench of 12 cards a design).
const AWAITING_275: ReadonlySet<string> = new Set<string>([]);

/**
 * The slowest median read time per frame allowed in CI, in milliseconds (#289). Generous: the
 * desk reads a frame every 250 ms, and CI runners (macOS too) are slower and busier than a
 * laptop. A median past this is a real slowdown, not a slow runner.
 */
const MEDIAN_READ_MS = 150;

/** Settings the reader must handle today: every card found, ≥ 95% of rows read, none wrong. */
const MUST_READ = [
  'as drawn',
  'first document camera (column ÷ paper 0.26)',
  'JPEG quality 70',
  'card 300 px long',
];

describe('the camera-variety bench', () => {
  const frames = BENCH_CARDS.flatMap((card) => benchFrames(card, PER_DESIGN));
  const results: SettingResult[] = [];

  afterAll(() => {
    if (results.length === 0) return;
    const report = benchReport(results);
    console.log(report);
    if (OUT) {
      mkdirSync(OUT, { recursive: true });
      writeFileSync(join(OUT, 'camera-bench.md'), report + '\n');
      writeFileSync(
        join(OUT, 'camera-bench.json'),
        JSON.stringify(benchJson(results, PER_DESIGN), null, 2) + '\n',
      );
    }
  });

  it.each(CAMERA_SETTINGS.map((s) => [s.name, s] as const))(
    '%s: no wrong auto-accepts',
    (name, setting) => {
      const r = benchSetting(setting, frames);
      results.push(r);
      if (AWAITING_275.has(name)) return;
      expect(r.wrong).toEqual([]);
      if (MUST_READ.includes(name)) expect(handled(r), `${name} should read`).toBe(true);
    },
    120_000,
  );

  it('still handles the envelope the Camera setup check uses (#277)', () => {
    // Each limit's own setting, on this run's cards. (Only after the settings above have run.)
    const at = (pick: (m: SettingMeasures) => number | undefined, value: number) =>
      results.find((r) => r.measures && pick(r.measures) === value);
    const limits: [
      keyof CameraEnvelope,
      (m: SettingMeasures) => number | undefined,
      number | null,
    ][] = [
      ['columnPaper', (m) => m.columnPaper, CAMERA_ENVELOPE.columnPaper],
      ['matPaper', (m) => m.matPaper, CAMERA_ENVELOPE.matPaper],
      ['blur', (m) => m.blur, CAMERA_ENVELOPE.blur],
      ['shadowEdge', (m) => m.shadowEdge, CAMERA_ENVELOPE.shadowEdge],
      ['glare', (m) => m.glare, CAMERA_ENVELOPE.glare],
      [
        'cardPx',
        (m) => (m.scale === undefined ? undefined : Math.round(m.scale * BENCH_CARD_PX)),
        CAMERA_ENVELOPE.cardPx,
      ],
    ];
    for (const [name, pick, value] of limits) {
      if (value === null) continue;
      const r = at(pick, value);
      expect(r, `no setting at the ${name} limit ${value}`).toBeDefined();
      if (r) expect(handled(r), `${r.setting} (the ${name} limit)`).toBe(true);
    }
  });

  it("reads a frame well inside the desk's quarter second (#289)", () => {
    // Over every setting's frames, after the settings above have run.
    const times = readTimes(results);
    expect(times.map((t) => t.card)).toEqual(BENCH_CARDS.map((c) => c.name));
    for (const t of times) {
      expect(t.median, `${t.card}: median read time per frame`).toBeLessThanOrEqual(MEDIAN_READ_MS);
    }
  });

  it('names every setting once, and keeps the lists to real settings', () => {
    const names = CAMERA_SETTINGS.map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
    for (const n of [...AWAITING_275, ...MUST_READ]) expect(names).toContain(n);
  });
});
