/**
 * The labels on the camera bench (#299): drawn VIC 16 cards with a printed label in its true
 * proportions (a 13 mm QR code, the rider's number 17 pt beside it, in tScore's stand-in
 * digits), put through each camera setting. For each: how many labels' QR codes read, how many
 * printed numbers read, and how many printed numbers read as another rider's (never wanted: the
 * desk only suggests, but a wrong suggestion costs a person's attention).
 *
 * Bench and tests only; the app never uses it. Invented numbers only.
 */
import { qrMatrix, qrPayload } from '@tscore/core';
import {
  BENCH_CARDS,
  benchFrames,
  type BenchCard,
  type BenchFrame,
  type BenchSetting,
} from './camera-bench.js';
import { simulateCamera } from './camera-sim.js';
import { locateLabel } from './label.js';
import { digitTemplates, readPrintedNumber } from './printed-number.js';
import { readCard } from './reader.js';
import { standInDigitPictures, syntheticCard, type SyntheticCard } from './synthetic.js';

/** Riders the bench's numbers are taken from. */
const RIDERS = new Set(Array.from({ length: 400 }, (_, i) => i + 1));

/** A bench frame with a label, and the rider's number on it. */
export interface LabelFrame extends BenchFrame {
  readonly number: number;
}

/** The bench's VIC 16 cards, each with a printed label for its own rider. */
export function labelFrames(count: number): LabelFrame[] {
  const vic = BENCH_CARDS[0] as BenchCard;
  return benchFrames(vic, count).map((f, i) => {
    const number = 1 + ((f.seed * 97 + i * 13) % 399);
    const drawn: SyntheticCard = {
      ...f.drawn,
      label: qrMatrix(qrPayload('BENCH', number, 1, 1)),
      labelPlace: { v: -1.85, top: 1.9, size: 1.33 },
      printed: { number, u: 1.4, v: -0.35, height: 0.44, lap: { text: 'LAP 1', share: 0.5 } },
    };
    return { ...f, drawn, frame: syntheticCard(drawn, vic.profile), number };
  });
}

/** How one setting went for the labels. */
export interface LabelResult {
  readonly setting: string;
  readonly cards: number;
  /** Cards found (their labels looked at). */
  readonly found: number;
  /** Labels whose QR code read, as this rider's. */
  readonly qr: number;
  /** Printed numbers read as this rider's. */
  readonly printed: number;
  /** Printed numbers read as another rider's. */
  readonly printedWrong: number;
}

/** Read every label frame through a setting. */
export function labelSetting(setting: BenchSetting, frames: readonly LabelFrame[]): LabelResult {
  const templates = digitTemplates(standInDigitPictures());
  let found = 0;
  let qr = 0;
  let printed = 0;
  let printedWrong = 0;
  for (const f of frames) {
    const mat = setting.mat;
    const scene = mat
      ? syntheticCard(
          { ...f.drawn, mat: mat.level, ...(mat.background ? { background: mat.background } : {}) },
          f.card.profile,
        )
      : f.frame;
    const steps = [...(setting.placed?.(f) ?? []), ...setting.steps];
    const seen = simulateCamera(scene, { name: setting.name, steps }, f.seed);
    const r = readCard(seen, f.card.profile);
    if (!r.ok) continue;
    found++;
    if (locateLabel(seen, r.card.pose)?.id.number === f.number) qr++;
    const n = readPrintedNumber(seen, r.card.pose, templates, RIDERS).number;
    if (n === f.number) printed++;
    else if (n !== null) printedWrong++;
  }
  return { setting: setting.name, cards: frames.length, found, qr, printed, printedWrong };
}

/** The labels' part of the bench report. */
export function labelWords(results: readonly LabelResult[]): string[] {
  const wrong = results.reduce((a, r) => a + r.printedWrong, 0);
  return [
    '## Labels (#299)',
    '',
    `Printed numbers read as another rider's: **${wrong}**.`,
    '',
    '| Setting | Cards found | QR read | Printed number read | Printed number wrong |',
    '|---|---|---|---|---|',
    ...results.map(
      (r) =>
        `| ${r.setting} | ${r.found}/${r.cards} | ${r.qr} | ${r.printed} | ${r.printedWrong} |`,
    ),
  ];
}
