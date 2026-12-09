/**
 * The camera-variety bench (#276): drawn VIC 16 and TAS 15 cards put through named camera
 * settings (`camera-sim.ts`), alone and combined, and read. For each setting: how many cards
 * were found, rows read right, rows sent to review, and rows read wrong (a wrong auto-accept,
 * the expensive error). Then the envelope the reader handles: the largest column ÷ paper, the
 * smallest card, the most blur.
 *
 * Bench and tests only; the app never uses it. Invented scores only.
 */
import type { RgbaImage } from './image.js';
import { readCard, REGIONAL_16, type ReaderProfile } from './reader.js';
import { simulateCamera, type CameraSetting, type CameraStep } from './camera-sim.js';
import { REGIONAL_EDGES, syntheticCard, type EdgeCut, type SyntheticCard } from './synthetic.js';
import { PROBABLE } from './row-decision.js';

/** A card design the bench draws. */
export interface BenchCard {
  readonly name: string;
  readonly profile: ReaderProfile;
  /** How the card is drawn (beyond its scores and pose). */
  readonly layout: Partial<SyntheticCard>;
  /** The card's long side, in column widths. */
  readonly length: number;
}

/** Column width the bench draws cards at, in pixels. */
export const BENCH_COLUMN = 32;
/** The frame the bench draws cards in: 4 : 3, as most document cameras send. */
export const BENCH_FRAME = { width: 1024, height: 768 } as const;

/**
 * The scene before the camera, as light off each thing: the mat darkest (black foam), the
 * printed black column a little lighter (ink on paper still reflects some light), white paper.
 * A camera's tone curve then makes of these what it does.
 */
export const SCENE = { mat: 4, column: 30, paper: 232 } as const;

const cardLength = (rows: number, header: number, pitch: number) =>
  REGIONAL_EDGES.below + (rows + header) * pitch + REGIONAL_EDGES.above;

/** The regional VIC 16 card and the 15-row card in the Tasmanian layout. */
export const BENCH_CARDS: readonly BenchCard[] = [
  {
    name: 'VIC 16',
    profile: REGIONAL_16,
    layout: {},
    length: cardLength(16, 1, REGIONAL_16.pitch),
  },
  {
    name: 'TAS 15',
    profile: { ...REGIONAL_16, id: 'fifteen', rows: 15 },
    layout: { digitWidth: 1, narrowSingles: true, header: 0.7, footerLine: 1.5 },
    length: cardLength(15, 0.7, REGIONAL_16.pitch),
  },
];

/** The VIC 16 card's long side in the bench's frames, in pixels. */
export const BENCH_CARD_PX = Math.round((BENCH_CARDS[0]?.length ?? 0) * BENCH_COLUMN);

/** What a setting stands for, measured or nominal, for the report's envelope. */
export interface SettingMeasures {
  /** The column's grey ÷ the paper's grey, as the camera shows them. */
  readonly columnPaper?: number;
  /** The mat's grey ÷ the paper's grey, before the camera. */
  readonly matPaper?: number;
  /** How much smaller the picture is (1 = as drawn). */
  readonly scale?: number;
  /** Focus blur, in pixels (its sigma). */
  readonly blur?: number;
  /** A hard shadow's edge, how many pixels wide. */
  readonly shadowEdge?: number;
  /** Glare over the holes: grey levels added at its brightest. */
  readonly glare?: number;
}

/** A camera setting on the bench: the camera's steps, and what changes before the camera. */
export interface BenchSetting extends CameraSetting {
  readonly family: string;
  /** What the card lies on, if not the black mat: its grey, or its colour at each point. */
  readonly mat?: {
    readonly level: number;
    readonly background?: (x: number, y: number) => readonly [number, number, number];
  };
  /** Steps placed for each card before the camera's own (a shadow's edge along a row). */
  readonly placed?: (frame: BenchFrame) => CameraStep[];
  /** The card drawn again with this changed for each card (holes off-centre, #315). */
  readonly redraw?: (frame: BenchFrame) => Partial<SyntheticCard>;
  /** The scores as redrawn, where the redraw changes them (a half-moon's 0 or 5, #317). */
  readonly truth?: (frame: BenchFrame) => readonly (number | null)[];
  readonly measures?: SettingMeasures;
}

const grey = (g: number): readonly [number, number, number] => [g, g, g];

/** A plain name for a mat's grey, in the scene's levels. */
function matName(level: number): string {
  return level < 20
    ? 'near-black'
    : level < 35
      ? 'charcoal'
      : level < 70
        ? 'dark grey'
        : 'mid-grey';
}

/**
 * Where a point of a drawn card is in its frame, as a fraction of the frame: on section
 * `section`'s row, `across` column widths right of the column's centre.
 */
export function rowPoint(f: BenchFrame, section: number, across: number): { x: number; y: number } {
  const { profile, layout } = f.card;
  const a = (f.angle * Math.PI) / 180;
  const up = { x: Math.sin(a), y: -Math.cos(a) };
  const right = { x: -up.y, y: up.x };
  const top = (profile.rows + (layout.header ?? 1)) * profile.pitch;
  const u = (profile.rows - section + 0.5) * profile.pitch - top / 2;
  const x = f.at.x * BENCH_FRAME.width + (up.x * u + right.x * across) * BENCH_COLUMN;
  const y = f.at.y * BENCH_FRAME.height + (up.y * u + right.y * across) * BENCH_COLUMN;
  return { x: x / BENCH_FRAME.width, y: y / BENCH_FRAME.height };
}

/** A tone curve through the scene's mat, column and paper to the levels a camera shows them at. */
function levels(mat: number, column: number, paper: number, white = paper + 12): CameraStep {
  return {
    kind: 'curve',
    points: [
      [0, 0],
      [SCENE.mat, mat],
      [SCENE.column, column],
      [SCENE.paper, paper],
      [255, Math.min(255, white)],
    ],
  };
}

/** Lifted blacks: mat ≈ 2, paper ≈ 200, the column at `ratio` of the paper. */
const lifted = (ratio: number): BenchSetting => ({
  name: `lifted blacks, column ÷ paper ${ratio.toFixed(2)}`,
  family: 'tone',
  steps: [levels(2, 200 * ratio, 200)],
  measures: { columnPaper: ratio },
});

/** The card at `px` pixels long (the VIC 16 card; the TAS 15 card is a little shorter). */
const small = (px: number): BenchSetting => ({
  name: `card ${px} px long`,
  family: 'resolution',
  steps: [{ kind: 'scale', factor: px / BENCH_CARD_PX }],
  measures: { scale: px / BENCH_CARD_PX },
});

/** Measured from the first document camera (5 Dec field test): mat ≈ 2, column ÷ paper ≈ 0.26. */
const FIRST_CAMERA: CameraStep[] = [levels(2, 55, 212), { kind: 'noise', grey: 3 }];

/**
 * Measured from the Gawervan KB-700 (5 Dec field test): mat ≈ 2, column ≈ 115, paper ≈ 189
 * (column ÷ paper ≈ 0.61), and a fine honeycomb texture from its sharpening on dark areas.
 */
const KB_700: CameraStep[] = [
  levels(2, 115, 189, 200),
  { kind: 'sharpen', radius: 1.2, amount: 0.8 },
  { kind: 'honeycomb', period: 3.2, depth: 24, below: 190 },
  { kind: 'noise', grey: 3 },
  { kind: 'jpeg', quality: 85 },
];

/** Every setting the bench runs, alone then combined. */
export const CAMERA_SETTINGS: readonly BenchSetting[] = [
  { name: 'as drawn', family: 'baseline', steps: [] },
  // Measured from real cameras.
  { name: 'first document camera (column ÷ paper 0.26)', family: 'measured', steps: FIRST_CAMERA },
  { name: 'Gawervan KB-700 (column ÷ paper 0.61, honeycomb)', family: 'measured', steps: KB_700 },
  // Contrast and gamma.
  { name: 'gamma 0.6 (bright mid-tones)', family: 'tone', steps: [{ kind: 'gamma', gamma: 0.6 }] },
  { name: 'gamma 1.6 (dark mid-tones)', family: 'tone', steps: [{ kind: 'gamma', gamma: 1.6 }] },
  { name: 'low contrast', family: 'tone', steps: [{ kind: 'gamma', gamma: 1, contrast: 0.55 }] },
  { name: 'high contrast', family: 'tone', steps: [{ kind: 'gamma', gamma: 1, contrast: 1.5 }] },
  ...[0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map(lifted),
  // Local tone mapping.
  {
    name: 'WDR (local tone mapping)',
    family: 'tone',
    steps: [{ kind: 'local-tone', radius: 40, strength: 0.35 }],
  },
  {
    name: 'strong WDR, with halos',
    family: 'tone',
    steps: [{ kind: 'local-tone', radius: 15, strength: 0.6 }],
  },
  // Colour.
  {
    name: 'warm cast (tungsten)',
    family: 'colour',
    steps: [{ kind: 'colour', gains: [1.15, 1, 0.7] }],
  },
  {
    name: 'cool cast (shade)',
    family: 'colour',
    steps: [{ kind: 'colour', gains: [0.75, 0.92, 1.2] }],
  },
  {
    name: 'green cast (fluorescent)',
    family: 'colour',
    steps: [{ kind: 'colour', gains: [0.85, 1.12, 0.85] }],
  },
  {
    // Manual white balance at its coolest (#325): the black mat shows about (0, 2, 50).
    name: 'strong blue cast (white balance at its coolest)',
    family: 'colour',
    steps: [{ kind: 'colour', gains: [0.15, 0.3, 1.7] }],
  },
  // Sharpening and texture.
  {
    name: 'sharpening halos',
    family: 'sharpening',
    steps: [{ kind: 'sharpen', radius: 1.5, amount: 1 }],
  },
  {
    name: 'strong sharpening',
    family: 'sharpening',
    steps: [{ kind: 'sharpen', radius: 2.5, amount: 2.5 }],
  },
  {
    name: 'honeycomb on dark areas',
    family: 'sharpening',
    steps: [{ kind: 'honeycomb', period: 3.2, depth: 30, below: 160 }],
  },
  {
    name: 'moiré on dark areas',
    family: 'sharpening',
    steps: [{ kind: 'honeycomb', period: 2.15, depth: 30, below: 160 }],
  },
  // Noise.
  { name: 'grey noise 12', family: 'noise', steps: [{ kind: 'noise', grey: 12 }] },
  { name: 'grey noise 25', family: 'noise', steps: [{ kind: 'noise', grey: 25 }] },
  { name: 'colour noise', family: 'noise', steps: [{ kind: 'noise', grey: 4, colour: 18 }] },
  // JPEG.
  ...[90, 70, 50].map((quality) => ({
    name: `JPEG quality ${quality}`,
    family: 'jpeg',
    steps: [{ kind: 'jpeg', quality } as const],
  })),
  // Blur.
  ...[1, 1.5, 2, 3].map((sigma) => ({
    name: `focus blur ${sigma} px`,
    family: 'blur',
    steps: [{ kind: 'blur', sigma } as const],
    measures: { blur: sigma },
  })),
  ...[6, 12, 20].map((length) => ({
    name: `motion blur ${length} px`,
    family: 'blur',
    steps: [{ kind: 'motion', length, angle: 20 } as const],
  })),
  // Shadow: soft, then hard-edged with sharper and sharper edges, then along the column and
  // with its edge straight through a row of holes.
  {
    name: 'soft shadow across the card',
    family: 'shadow',
    steps: [{ kind: 'shadow', soft: true, depth: 0.55, angle: 30 }],
  },
  ...[24, 8, 3, 1].map((edge) => ({
    name: `hard shadow over half the card, edge ${edge} px`,
    family: 'shadow',
    steps: [
      {
        kind: 'shadow',
        soft: false,
        depth: 0.5,
        angle: -70,
        at: { x: 0.5, y: 0.5 },
        edge,
      } as const,
    ],
    measures: { shadowEdge: edge },
  })),
  {
    name: 'deep hard shadow along the column',
    family: 'shadow',
    steps: [{ kind: 'shadow', soft: false, depth: 0.7, angle: 5, at: { x: 0.5, y: 0.5 }, edge: 3 }],
  },
  {
    name: 'hard shadow edge through a row of holes',
    family: 'shadow',
    steps: [],
    placed: (f) => {
      // The edge runs along section 8's row, through the middle of its holes.
      const at = rowPoint(f, 8, 0);
      return [{ kind: 'shadow', soft: false, depth: 0.5, angle: f.angle - 90, at, edge: 2 }];
    },
  },
  // Glare: a hot-spot on the cells, brighter and brighter; a patch clipped to pure white; a
  // glossy card's reflection along the holes.
  ...[60, 120, 200].map((add) => ({
    name: `glare hot-spot on the holes, +${add}`,
    family: 'glare',
    steps: [],
    placed: (f: BenchFrame): CameraStep[] => [
      { kind: 'glare', at: rowPoint(f, 5, 1.5), radius: 1.2 * BENCH_COLUMN, add },
    ],
    measures: { glare: add },
  })),
  {
    name: 'glare hot-spot on the column',
    family: 'glare',
    steps: [{ kind: 'glare', at: { x: 0.5, y: 0.5 }, radius: 30, add: 160 }],
  },
  {
    name: 'glare clipped to pure white over the holes',
    family: 'glare',
    steps: [],
    placed: (f) => [{ kind: 'clip', at: rowPoint(f, 11, 1.5), radius: 0.9 * BENCH_COLUMN }],
  },
  {
    name: 'glossy card: a reflection along the holes',
    family: 'glare',
    steps: [],
    placed: (f) => [
      {
        kind: 'glare',
        at: rowPoint(f, 8, 1.5),
        radius: 0.5 * BENCH_COLUMN,
        add: 90,
        stretch: 8,
        angle: f.angle - 90,
      },
    ],
  },
  // The mat, seen round the card and through every hole: black to mid-grey, dark colours, a
  // weave, a sheen, and lighter at one end.
  ...[12, 25, 40, 60, 90, 120].map((level) => ({
    name: `${matName(level)} mat (mat ÷ paper ${(level / SCENE.paper).toFixed(2)})`,
    family: 'mat',
    steps: [],
    mat: { level },
    measures: { matPaper: Number((level / SCENE.paper).toFixed(2)) },
  })),
  ...(
    [
      ['navy', [8, 14, 48]],
      ['dark green', [12, 40, 20]],
      ['dark brown', [45, 28, 16]],
    ] as const
  ).map(([name, rgb]) => ({
    name: `${name} mat`,
    family: 'mat',
    steps: [],
    mat: { level: SCENE.mat, background: () => rgb },
  })),
  {
    name: 'woven black mat',
    family: 'mat',
    steps: [],
    mat: {
      level: SCENE.mat,
      background: (x, y) =>
        grey(12 + 7 * Math.sin(x * 1.1) * Math.sin(y * 1.1) + 4 * Math.sin(x * 0.37 + y * 0.53)),
    },
  },
  {
    name: 'black mat with a sheen',
    family: 'mat',
    steps: [],
    mat: {
      level: SCENE.mat,
      background: (x, y) => grey(SCENE.mat + 45 * Math.exp(-(((x - y * 0.6 - 300) / 120) ** 2))),
    },
  },
  {
    name: 'mat lighter at one end',
    family: 'mat',
    steps: [],
    mat: { level: SCENE.mat, background: (x) => grey(SCENE.mat + (60 * x) / BENCH_FRAME.width) },
  },
  // Size, rotation and tilt.
  ...[400, 300, 260, 220].map(small),
  { name: 'rotated 20°', family: 'geometry', steps: [{ kind: 'rotate', degrees: 20 }] },
  { name: 'rotated −35°', family: 'geometry', steps: [{ kind: 'rotate', degrees: -35 }] },
  { name: 'tilted (top 10% narrower)', family: 'geometry', steps: [{ kind: 'tilt', share: 0.1 }] },
  { name: 'tilted (top 20% wider)', family: 'geometry', steps: [{ kind: 'tilt', share: -0.2 }] },
  // Holes punched off-centre (#315): every hole, or one row's half off its cell.
  ...[0.1, 0.14, 0.18].map((du): BenchSetting => ({
    name: `every hole off-centre by ${du} column widths`,
    family: 'holes',
    steps: [],
    redraw: () => ({ holeOffset: { du, dv: 0 } }),
  })),
  {
    name: "one row's hole half off its cell",
    family: 'holes',
    steps: [],
    redraw: (f) => {
      const at = (f.seed * 3 + 1) % f.card.profile.rows;
      return { holeOffsets: f.truth.map((_, i) => (i === at ? { du: 0.17, dv: 0 } : undefined)) };
    },
  },
  {
    name: 'one row torn',
    family: 'holes',
    steps: [],
    redraw: (f) => {
      const at = (f.seed * 3 + 1) % f.card.profile.rows;
      return { torn: f.truth.map((t, i) => (i === at && t !== null ? [t] : [])) };
    },
  },
  // The card's edges (#317): half-moons punched over them, and damage there.
  ...[0.1, 0.2, 0.3].map((depth) => halfMoon('left', depth)),
  ...[0.1, 0.2, 0.3].map((depth) => halfMoon('right', depth)),
  edgeDamage('edge torn across three rows', (f, at) => [
    {
      kind: 'tear',
      side: 'left',
      from: rowMiddle(f, at + 1),
      to: rowMiddle(f, at - 1),
      depth: 0.15,
    },
  ]),
  edgeDamage('corner chewed', (f) => [
    {
      kind: 'chewed',
      side: 'right',
      from: rowMiddle(f, f.card.profile.rows - 1) - 0.6,
      to: rowMiddle(f, f.card.profile.rows - 1),
      depth: 0.25,
    },
  ]),
  edgeDamage('edge folded under across two rows', (f, at) => [
    { kind: 'tear', side: 'right', from: rowMiddle(f, at + 1), to: rowMiddle(f, at), depth: 0.3 },
  ]),
  edgeDamage('creases at the edge', (f, at) =>
    [at, at + 3, at + 6].map((k): EdgeCut => ({
      kind: 'crease',
      side: k % 2 ? 'left' : 'right',
      u: rowMiddle(f, k),
      length: 0.6,
    })),
  ),
  // Combined.
  {
    name: 'KB-700 under a soft shadow',
    family: 'combined',
    steps: [{ kind: 'shadow', soft: true, depth: 0.45, angle: 30 }, ...KB_700],
  },
  {
    name: 'first camera under a hard shadow',
    family: 'combined',
    steps: [{ kind: 'shadow', soft: false, depth: 0.5, angle: -70, edge: 4 }, ...FIRST_CAMERA],
  },
  {
    name: 'first camera on a charcoal mat',
    family: 'combined',
    steps: FIRST_CAMERA,
    mat: { level: 25 },
  },
  {
    name: 'dim tent: noise, blur and JPEG 70',
    family: 'combined',
    steps: [
      { kind: 'gamma', gamma: 1.2, contrast: 0.8 },
      { kind: 'noise', grey: 14, colour: 6 },
      { kind: 'blur', sigma: 1.2 },
      { kind: 'jpeg', quality: 70 },
    ],
  },
  {
    name: 'cheap webcam: small, sharpened, JPEG 60',
    family: 'combined',
    steps: [
      { kind: 'scale', factor: 360 / BENCH_CARD_PX },
      { kind: 'sharpen', radius: 1, amount: 1.2 },
      { kind: 'jpeg', quality: 60 },
    ],
  },
  {
    name: 'WDR, warm cast and noise, turned 12°',
    family: 'combined',
    steps: [
      { kind: 'rotate', degrees: 12 },
      { kind: 'local-tone', radius: 30, strength: 0.4 },
      { kind: 'colour', gains: [1.12, 1, 0.78] },
      { kind: 'noise', grey: 8 },
      { kind: 'jpeg', quality: 80 },
    ],
  },
];

/** One drawn card before the camera: its frame and its true scores (null: left unpunched). */
export interface BenchFrame {
  readonly card: BenchCard;
  readonly seed: number;
  readonly frame: RgbaImage;
  readonly truth: readonly (number | null)[];
  /** How it was drawn, to draw it again on another mat. */
  readonly drawn: SyntheticCard;
  /** Its turn (degrees clockwise) and the column's middle (a fraction of the frame). */
  readonly angle: number;
  readonly at: { readonly x: number; readonly y: number };
}

/** The middle of a row (index 0 = section 1), in column widths up from the grid's bottom. */
function rowMiddle(f: BenchFrame, row: number): number {
  const { rows, pitch } = f.card.profile;
  const k = Math.min(rows - 1, Math.max(0, row));
  return (rows - (k + 1) + 0.5) * pitch;
}

/** The row each card's edge setting is drawn on. */
const edgeRow = (f: BenchFrame) => 1 + ((f.seed * 3 + 1) % (f.card.profile.rows - 2));

/**
 * One row's score punched as a half-moon over an edge (#317), `depth` of the hole (radius 0.2)
 * on the card: the left edge's is the card's leftmost value (0), the right's its rightmost (5).
 */
function halfMoon(side: 'left' | 'right', depth: number): BenchSetting {
  const valueOf = (f: BenchFrame) => {
    const { values, cellOffsets } = f.card.profile;
    const at = (side === 'left' ? Math.min : Math.max)(...cellOffsets);
    return values[cellOffsets.indexOf(at)] ?? null;
  };
  return {
    name: `half-moon over the ${side} edge, ${Math.round((1 - depth / 0.4) * 100)}% off the card`,
    family: 'edges',
    steps: [],
    redraw: (f) => {
      const at = edgeRow(f);
      return {
        punches: f.truth.map((t, i) => (i === at || t === null ? [] : [t])),
        edgeCuts: [{ kind: 'half-moon', side, u: rowMiddle(f, at), depth }],
      };
    },
    truth: (f) => f.truth.map((t, i) => (i === edgeRow(f) ? valueOf(f) : t)),
  };
}

/** Damage at the card's edge (#317): never read as a score, its rows sent to a person. */
function edgeDamage(name: string, cuts: (f: BenchFrame, at: number) => EdgeCut[]): BenchSetting {
  return {
    name,
    family: 'edges',
    steps: [],
    redraw: (f) => ({ edgeCuts: cuts(f, edgeRow(f)) }),
  };
}

/** Draw `count` cards of a design, each with its own scores and pose. Repeatable. */
export function benchFrames(card: BenchCard, count: number): BenchFrame[] {
  const values = card.profile.values;
  return Array.from({ length: count }, (_, i) => {
    const seed = i + 1;
    let s = seed * 7919 + card.profile.rows;
    const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
    const truth: (number | null)[] = Array.from(
      { length: card.profile.rows },
      () => values[Math.floor(next() * values.length)] ?? 0,
    );
    // One row the observer missed: the reader must send it to review, whatever the camera.
    truth[(seed * 5) % card.profile.rows] = null;
    const angle = (next() - 0.5) * 12;
    const at = { x: 0.45 + next() * 0.1, y: 0.5 };
    const drawn: SyntheticCard = {
      punches: truth.map((t) => (t === null ? [] : [t])),
      ...card.layout,
      width: BENCH_FRAME.width,
      height: BENCH_FRAME.height,
      columnWidth: BENCH_COLUMN,
      angle,
      at,
      mat: SCENE.mat,
      columnInk: SCENE.column,
      paper: SCENE.paper,
      noise: 2,
      seed,
    };
    return { card, seed, frame: syntheticCard(drawn, card.profile), truth, drawn, angle, at };
  });
}

/** A wrong auto-accept: a row read as a score it doesn't have. */
export interface WrongAccept {
  readonly card: string;
  readonly seed: number;
  readonly section: number;
  readonly truth: number | null;
  readonly read: number;
}

/** How one setting went. */
export interface SettingResult {
  readonly setting: string;
  readonly family: string;
  readonly cards: number;
  /** Cards found and read (some rows may still go to review). */
  readonly found: number;
  /** Why the others weren't read: reason → count. */
  readonly refused: Readonly<Record<string, number>>;
  readonly rows: number;
  /** Rows read right (an unpunched row counts as right when it goes to review). */
  readonly right: number;
  /** Rows with a score that went to review instead (on cards found). */
  readonly review: number;
  readonly wrong: readonly WrongAccept[];
  /**
   * Rows offered as probable (#315): a likely score a person confirms, never saved by itself.
   * Counted apart from rows read, as rows a person looks at.
   */
  readonly probable: number;
  /** Of those, rows whose likely score was wrong: reported, not held to zero. */
  readonly probableWrong: readonly WrongAccept[];
  readonly measures?: SettingMeasures;
  /**
   * How long each frame's `readCard` took, in milliseconds, by card design (#289). Reported as
   * a median and the slowest per design, not kept in the JSON frame by frame.
   */
  readonly readMs: Readonly<Record<string, readonly number[]>>;
}

/** Read every frame through a setting. */
export function benchSetting(setting: BenchSetting, frames: readonly BenchFrame[]): SettingResult {
  let found = 0;
  let rows = 0;
  let right = 0;
  let review = 0;
  const refused: Record<string, number> = {};
  const wrong: WrongAccept[] = [];
  let probable = 0;
  const probableWrong: WrongAccept[] = [];
  const readMs: Record<string, number[]> = {};
  for (const f of frames) {
    const mat = setting.mat;
    const redrawn = setting.redraw?.(f);
    const scene =
      mat || redrawn
        ? syntheticCard(
            {
              ...f.drawn,
              ...redrawn,
              ...(mat && { mat: mat.level, ...(mat.background && { background: mat.background }) }),
            },
            f.card.profile,
          )
        : f.frame;
    const steps = [...(setting.placed?.(f) ?? []), ...setting.steps];
    const seen = simulateCamera(scene, { name: setting.name, steps }, f.seed);
    const started = performance.now();
    const r = readCard(seen, f.card.profile);
    (readMs[f.card.name] ??= []).push(performance.now() - started);
    const truths = setting.truth?.(f) ?? f.truth;
    rows += truths.length;
    if (!r.ok) {
      refused[r.reason] = (refused[r.reason] ?? 0) + 1;
      continue;
    }
    found++;
    r.card.rows.forEach((row, i) => {
      const truth = truths[i] ?? null;
      if (row.flag === PROBABLE) {
        // A person confirms it: like a row sent to review, but with its likely score.
        probable++;
        if (truth === null) right++;
        else review++;
        if (row.value !== truth) {
          probableWrong.push({
            card: f.card.name,
            seed: f.seed,
            section: i + 1,
            truth,
            read: row.value ?? -1,
          });
        }
        return;
      }
      if (row.value === null) {
        if (truth === null) right++;
        else review++;
      } else if (row.value === truth) right++;
      else wrong.push({ card: f.card.name, seed: f.seed, section: i + 1, truth, read: row.value });
    });
  }
  return {
    setting: setting.name,
    family: setting.family,
    cards: frames.length,
    found,
    refused,
    rows,
    right,
    review,
    wrong,
    probable,
    probableWrong,
    ...(setting.measures ? { measures: setting.measures } : {}),
    readMs,
  };
}

/** One card design's read times per frame, over every setting (#289). */
export interface ReadTime {
  readonly card: string;
  readonly frames: number;
  /** Milliseconds per frame. */
  readonly median: number;
  readonly p95: number;
  readonly slowest: number;
}

/**
 * The read time per frame (#289): the median, 95th percentile and slowest `readCard` per card
 * design, over every setting's frames. The scan desk reads a frame every 250 ms, so a median
 * well under that leaves the desk room; CI fails only past a generous limit.
 */
export function readTimes(results: readonly SettingResult[]): ReadTime[] {
  const byCard = new Map<string, number[]>();
  for (const r of results) {
    for (const [card, ms] of Object.entries(r.readMs)) {
      const all = byCard.get(card) ?? [];
      all.push(...ms);
      byCard.set(card, all);
    }
  }
  const round = (x: number) => Math.round(x * 10) / 10;
  return [...byCard].map(([card, ms]) => {
    const sorted = [...ms].sort((a, b) => a - b);
    const at = (q: number) =>
      sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
    return {
      card,
      frames: sorted.length,
      median: round(at(0.5)),
      p95: round(at(0.95)),
      slowest: round(sorted[sorted.length - 1] ?? 0),
    };
  });
}

/** The read times in words, for the report. */
export function readTimeWords(times: readonly ReadTime[]): string[] {
  return [
    `**Read time per frame** (\`readCard\`, frames ${BENCH_FRAME.width} × ${BENCH_FRAME.height}; the scan desk reads one every 250 ms):`,
    '',
    '| Card | Frames | Median | 95th percentile | Slowest |',
    '| --- | ---: | ---: | ---: | ---: |',
    ...times.map(
      (t) => `| ${t.card} | ${t.frames} | ${t.median} ms | ${t.p95} ms | ${t.slowest} ms |`,
    ),
  ];
}

/** The share of rows read right (0–1). */
export const readRate = (r: SettingResult) => r.right / Math.max(1, r.rows);

/** A setting the reader handles: every card found, nearly every row right, none wrong. */
export const handled = (r: SettingResult) =>
  r.wrong.length === 0 && r.found === r.cards && readRate(r) >= 0.95;

/**
 * The envelope the reader handles, from the sweeps that measure it: each limit is the hardest
 * step of its sweep reached with every easier step handled too (null: not even the easiest).
 * The Camera setup check (#277) takes its pass marks from these.
 */
export interface Envelope {
  /** The largest column ÷ paper handled (the camera's tones; mat ≈ 2, paper ≈ 200). */
  readonly columnPaper: number | null;
  /** The lightest mat handled, as mat ÷ paper (a plain grey mat, holes and all). */
  readonly matPaper: number | null;
  /** The smallest card handled, its long side in pixels. */
  readonly cardPx: number | null;
  /** The most focus blur handled, in pixels (a Gaussian's sigma). */
  readonly blur: number | null;
  /** The sharpest hard shadow edge handled (letting through half the light), in pixels wide. */
  readonly shadowEdge: number | null;
  /** The brightest glare hot-spot over the holes handled, in grey levels added (of 255). */
  readonly glare: number | null;
}

export function envelopeOf(results: readonly SettingResult[]): Envelope {
  /** Along a sweep, easiest first: the last value before the first setting not handled. */
  const reach = (pick: (m: SettingMeasures) => number | undefined, harderIsBigger: boolean) => {
    const sweep = results
      .flatMap((r) => {
        const v = r.measures ? pick(r.measures) : undefined;
        return v === undefined ? [] : [{ v, ok: handled(r) }];
      })
      .sort((x, y) => (harderIsBigger ? x.v - y.v : y.v - x.v));
    let out: number | null = null;
    for (const s of sweep) {
      if (!s.ok) break;
      out = s.v;
    }
    return out;
  };
  const scale = reach((m) => m.scale, false);
  return {
    columnPaper: reach((m) => m.columnPaper, true),
    matPaper: reach((m) => m.matPaper, true),
    cardPx: scale === null ? null : Math.round(scale * BENCH_CARD_PX),
    blur: reach((m) => m.blur, true),
    shadowEdge: reach((m) => m.shadowEdge, false),
    glare: reach((m) => m.glare, true),
  };
}

/** The envelope in words, for the report. */
export function envelopeWords(env: Envelope): string[] {
  const or = (v: number | null, f: (v: number) => string) =>
    v === null ? 'none of the sweep' : f(v);
  return [
    `- Largest column ÷ paper read: ${or(env.columnPaper, String)}`,
    `- Lightest mat at which holes still read (mat ÷ paper): ${or(env.matPaper, String)}`,
    `- Smallest card: ${or(env.cardPx, (v) => `${v} px long`)}`,
    `- Most focus blur: ${or(env.blur, (v) => `${v} px`)}`,
    `- Sharpest hard shadow edge (half the light): ${or(env.shadowEdge, (v) => `${v} px wide`)}`,
    `- Brightest glare over the holes: ${or(env.glare, (v) => `+${v} grey levels`)}`,
  ];
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** The report, as a markdown table and the envelope. */
export function benchReport(
  results: readonly SettingResult[],
  title = 'Camera-variety bench',
): string {
  const env = envelopeOf(results);
  const lines = [
    `## ${title}`,
    '',
    `Drawn ${BENCH_CARDS.map((c) => c.name).join(' and ')} cards, ${results[0]?.cards ?? 0} per setting, each with one row left unpunched. ` +
      `Read: rows read right (an unpunched row sent to review counts as right). Review: rows with a score sent to a person. ` +
      `Wrong: rows auto-accepted with the wrong score. Probable: rows offered with a likely score for a person ` +
      `to confirm (#315), counted with Review; Probable wrong: of those, likely scores that were wrong.`,
    '',
    '| Setting | Cards found | Read | Review | Wrong | Probable | Probable wrong | Not found (why) |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |',
    ...results.map((r) => {
      const why = Object.entries(r.refused)
        .map(([k, n]) => `${k} × ${n}`)
        .join(', ');
      const scored = r.rows - r.cards; // one row per card is unpunched
      const wrong = r.wrong.length === 0 ? '0' : `**${r.wrong.length}**`;
      return `| ${r.setting} | ${r.found}/${r.cards} | ${pct(readRate(r))} | ${pct(r.review / Math.max(1, scored))} | ${wrong} | ${r.probable} | ${r.probableWrong.length} | ${why || '–'} |`;
    }),
    '',
    ...readTimeWords(readTimes(results)),
    '',
    '**Envelope**: the hardest step of each sweep with it and every easier step handled (every card found, at least 95% of rows read, none wrong):',
    '',
    ...envelopeWords(env),
  ];
  const wrong = results.flatMap((r) => r.wrong.map((w) => ({ ...w, setting: r.setting })));
  if (wrong.length > 0) {
    lines.push(
      '',
      '**Wrong auto-accepts:**',
      '',
      ...wrong.map(
        (w) =>
          `- ${w.setting}: ${w.card} card ${w.seed}, section ${w.section}: read ${w.read}, ` +
          `was ${w.truth === null ? 'unpunched' : w.truth}`,
      ),
    );
  }
  return lines.join('\n');
}

/** The report as data, for CI and for comparing runs. */
export function benchJson(results: readonly SettingResult[], perDesign: number) {
  return {
    bench: 'camera-variety (#276)',
    cards: BENCH_CARDS.map((c) => c.name),
    perDesign,
    cardPx: BENCH_CARD_PX,
    wrongAutoAccepts: results.reduce((n, r) => n + r.wrong.length, 0),
    probable: results.reduce((n, r) => n + r.probable, 0),
    probableWrong: results.reduce((n, r) => n + r.probableWrong.length, 0),
    envelope: envelopeOf(results),
    readTimes: readTimes(results),
    // Read times are summed up above, not kept frame by frame.
    settings: results.map((r) => ({
      ...r,
      readMs: undefined,
      readRate: Number(readRate(r).toFixed(3)),
      handled: handled(r),
    })),
  };
}
