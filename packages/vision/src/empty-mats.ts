/**
 * Empty-mat frames for the camera bench (#328): light mats (mid-grey and grey-blue) with the
 * camera head's round shadow, a hard lamp shadow, and a dark strip at the view's edge (the
 * camera's base, or where the mat ends), as a sequence with the shadow drifting. Every frame
 * must read as no card: never "card cut off", which would flip the desk's message.
 *
 * Bench and tests only; the app never uses it.
 */
import type { RgbaImage } from './image.js';
import { readCard } from './reader.js';
import { syntheticLitMat, type SyntheticLitMat } from './synthetic.js';

export interface EmptyMat {
  readonly name: string;
  /** The mat's light, red, green and blue (grey-blue: more blue). */
  readonly level: number;
  readonly tint: readonly [number, number, number];
  readonly draw: (frame: number) => SyntheticLitMat;
}

const SIZE = { width: 960, height: 720 } as const;
const STRIP: readonly [number, number, number] = [8, 15, 34];
const GREY_BLUE: readonly [number, number, number] = [0.9, 1, 1.4];
const GREY: readonly [number, number, number] = [1, 1, 1];

/** A dark strip `w` pixels deep along the bottom edge, `len` long. */
const strip = (w: number, len: number) => (x: number, y: number) =>
  !(y > SIZE.height - w && x > 300 && x < 300 + len);

export const EMPTY_MATS: readonly EmptyMat[] = [
  ...(
    [
      ['mid-grey', 120, GREY],
      ['grey-blue', 50, GREY_BLUE],
    ] as const
  ).flatMap(([name, level, tint]): EmptyMat[] => [
    {
      name: `${name} mat, the camera head's round shadow`,
      level,
      tint,
      draw: (i) => ({ shadow: { x: 0.45 + i * 0.01, y: 0.45, radius: 0.22, depth: 0.75 } }),
    },
    {
      name: `${name} mat, a hard lamp shadow`,
      level,
      tint,
      draw: (i) => ({
        shadow: { x: 1.25 + i * 0.01, y: 0.5, radius: 0.6, depth: 0.8, edge: 0.02 },
      }),
    },
    {
      name: `${name} mat, a dark strip at the view's edge and the head's shadow`,
      level,
      tint,
      draw: (i) => ({
        shadow: { x: 0.5, y: 0.45 + i * 0.01, radius: 0.22, depth: 0.7 },
        beyond: STRIP,
        onMat: strip(20 + i * 2, 200 + i * 30),
      }),
    },
  ]),
];

/** A frame of an empty mat. */
export function emptyMatFrame(mat: EmptyMat, frame: number): RgbaImage {
  const img = syntheticLitMat({
    ...SIZE,
    mat: mat.level,
    noise: 3,
    seed: frame + 1,
    ...mat.draw(frame),
  });
  if (mat.tint !== GREY) {
    for (let i = 0; i < img.data.length; i += 4)
      for (let c = 0; c < 3; c++) img.data[i + c] = (img.data[i + c] ?? 0) * (mat.tint[c] ?? 1);
  }
  return img;
}

export interface EmptyMatResult {
  readonly mat: string;
  readonly frames: number;
  /** What the reader said: reason (or READ) → frames. */
  readonly said: Readonly<Record<string, number>>;
}

/** Read a sequence of `frames` frames of each empty mat. */
export function emptyMatRun(frames = 8): EmptyMatResult[] {
  return EMPTY_MATS.map((mat) => {
    const said: Record<string, number> = {};
    for (let i = 0; i < frames; i++) {
      const r = readCard(emptyMatFrame(mat, i));
      const key = r.ok ? 'READ' : r.reason;
      said[key] = (said[key] ?? 0) + 1;
    }
    return { mat: mat.name, frames, said };
  });
}

/** The empty-mat runs as report lines. */
export function emptyMatWords(results: readonly EmptyMatResult[]): string[] {
  return [
    '## Empty mats (#328)',
    '',
    'Every frame should read as no card.',
    '',
    '| Mat | Frames | No card | Anything else |',
    '| --- | --- | --- | --- |',
    ...results.map((r) => {
      const other = Object.entries(r.said)
        .filter(([k]) => k !== 'NO_CARD')
        .map(([k, n]) => `${k} ${n}`)
        .join(', ');
      return `| ${r.mat} | ${r.frames} | ${r.said['NO_CARD'] ?? 0} | ${other || 'none'} |`;
    }),
  ];
}
