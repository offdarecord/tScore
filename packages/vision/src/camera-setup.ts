/**
 * The Camera setup check (#277): run once per camera on each laptop, in three steps, judging
 * what the camera shows against the reader's envelope as the camera bench measured it (#276):
 *
 * 1. the empty mat: dark enough, matte, plain and evenly lit (#271's measures);
 * 2. a blank card: found, big enough, sharp, no glare or clipped white, no shadow across it,
 *    the column dark against the paper, holes dark against the paper (#275's measures);
 * 3. the test card: its known marks read right, row by row.
 *
 * Pass marks come from `CAMERA_ENVELOPE`, so they move when the bench re-measures the reader.
 * These only say what they see; the app turns the problems into words, and tunes the camera.
 */
import { CAMERA_ENVELOPE, type CameraEnvelope } from './camera-envelope.js';
import { toGrey, type RgbaImage } from './image.js';
import { paperLight } from './light.js';
import { cardLight, matLight, pictureArea, type PictureArea, type PictureBox } from './lighting.js';
import { emptyMat, type ViewSide } from './mat.js';
import type { FrameMeasures } from './measure.js';
import { lookOnMat, type CardShape } from './presence.js';
import {
  findRows,
  measureFrame,
  poseAt,
  readCard,
  type CardPose,
  type FrameBox,
  type Point,
} from './reader.js';
import { REGIONAL_EDGES } from './synthetic.js';
import { locateLabel, locateLabelFullSize } from './label.js';
import { readPrintedNumber, type DigitTemplate } from './printed-number.js';
import { TEST_CARD_EVENT, TEST_CARD_PATTERN, TEST_CARD_RIDER } from './test-card.js';

/**
 * The sharpness (`FrameMeasures.sharpness`) the camera bench's VIC 16 card shows through a focus
 * blur of so many pixels (a Gaussian's sigma), as `measureFrame` measures it: (blur, sharpness),
 * measured on the bench's frames (camera-setup.test.ts checks them). The measure is coarse: a
 * blur up to about 1.5 pixels all shows as about 0.25.
 */
export const SHARPNESS_AT_BLUR: readonly (readonly [number, number])[] = [
  [1.5, 0.25],
  [2, 0.18],
  [3, 0.14],
];

/** The sharpness a blur of `sigma` pixels leaves on the bench's card (straight between steps). */
export function sharpnessAtBlur(sigma: number): number {
  const t = SHARPNESS_AT_BLUR;
  const first = t[0] ?? [0, 1];
  if (sigma <= first[0]) return first[1];
  for (let i = 1; i < t.length; i++) {
    const [b0, s0] = t[i - 1] ?? first;
    const [b1, s1] = t[i] ?? first;
    if (sigma <= b1) return s0 + ((s1 - s0) * (sigma - b0)) / (b1 - b0);
  }
  return (t[t.length - 1] ?? first)[1];
}

/** The check's pass marks, from the reader's envelope. Null: the envelope gives none. */
export interface PassMarks {
  /** The column's level as a share of the paper's: at most this. */
  readonly columnPaper: number | null;
  /** The mat's level as a share of the paper's: at most this. */
  readonly matPaper: number | null;
  /** The card's long side in the picture the desk reads, in pixels: at least this. */
  readonly cardPx: number | null;
  /** How sharp the column's edges are, as a card blurred to the envelope's limit shows: at least this. */
  readonly sharpness: number | null;
  /** A bright spot on the card, in grey levels above the paper round it: at most this. */
  readonly glare: number | null;
  /**
   * The empty mat's grey level, where it is lit: at most this. Paper is never brighter than
   * white (255), so a mat brighter than `matPaper` of white is too light against any paper.
   */
  readonly matLevel: number | null;
  /**
   * The sharpest shadow edge across a card the reader handles, in pixels. Null: it handles none,
   * so any shadow #271 sees across the card fails; otherwise a shadow is only noted.
   */
  readonly shadowEdge: number | null;
}

/** The pass marks for an envelope (by default, the reader's as last measured). */
export function passMarks(env: CameraEnvelope = CAMERA_ENVELOPE): PassMarks {
  return {
    columnPaper: env.columnPaper,
    matPaper: env.matPaper,
    cardPx: env.cardPx,
    sharpness: env.blur === null ? null : sharpnessAtBlur(env.blur),
    glare: env.glare,
    matLevel: env.matPaper === null ? null : env.matPaper * 255,
    shadowEdge: env.shadowEdge,
  };
}

/**
 * A measure "well inside" a limit (#277) is no more than this share of the way to it: closer
 * than that, the step still passes, but says the camera is near the edge of what reads.
 */
export const WELL_INSIDE = 0.85;

/**
 * Clipped white: paper at or above this grey level (a few pixels' mean, so not noise) has lost
 * what was there. A part of the card (one of #271's 40 cells) is clipped when at least
 * CLIPPED_CELL of it is; one clipped part is enough to fail.
 */
const CLIPPED_LEVEL = 254;
const CLIPPED_CELL = 0.25;
/**
 * A light mat pattern or weave: more than this share of the mat's pixels brighter than the
 * mat limit. Then the pattern can look like holes, or hide them.
 */
const PATTERN_SHARE = 0.1;

// ---- Step 1: the empty mat ----------------------------------------------------------------

/** What can be wrong with the empty mat. */
export type MatProblem =
  /** Most of the mat is too light for holes to show clearly against it. */
  | { readonly kind: 'tooLight'; readonly level: number; readonly limit: number }
  /** Part of the mat is too bright: shiny, or catching a lamp. */
  | { readonly kind: 'shiny'; readonly where: PictureArea; readonly box: PictureBox }
  /** A light pattern or weave across the mat. */
  | { readonly kind: 'patterned'; readonly share: number }
  /** Something other than the mat shows at these sides of the picture (a table, the floor). */
  | { readonly kind: 'notFilling'; readonly sides: readonly ViewSide[] }
  /** A shadow on the mat (#271). */
  | { readonly kind: 'shadow'; readonly where: PictureArea; readonly box: PictureBox };

export interface MatStep {
  readonly ok: boolean;
  /** The mat's grey level where it's lit (the cells' median). */
  readonly level: number;
  /** The darkest part's level as a share of the lit level (1 = even), from #271's measure. */
  readonly evenness: number;
  readonly problems: readonly MatProblem[];
  /**
   * The picture has a strong colour cast (#325): the mat, dark as it is, shows clearly this
   * colour. Not a problem the reader minds, but likely a camera setting left from before.
   */
  readonly cast?: MatCast;
}

/** A colour cast on the mat (#325). */
export type MatCast = 'blue' | 'red' | 'green';

/** The mat shows a cast when its colours spread this much, and this share of its brightest. */
const CAST_SPREAD = 20;
const CAST_SHARE = 0.45;

/** The mat's colour cast, from its dark pixels' mean colour (#325); null: none to speak of. */
export function matCast(frame: RgbaImage): MatCast | null {
  const d = frame.data;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let p = 0; p < d.length; p += 4 * 7) {
    const l = luma(d, p);
    if (l > 95) continue;
    r += d[p] ?? 0;
    g += d[p + 1] ?? 0;
    b += d[p + 2] ?? 0;
    n++;
  }
  if (n === 0) return null;
  const rgb = [r / n, g / n, b / n];
  const most = Math.max(...rgb);
  const spread = most - Math.min(...rgb);
  if (spread < CAST_SPREAD || spread < CAST_SHARE * most) return null;
  return rgb[2] === most ? 'blue' : rgb[0] === most ? 'red' : 'green';
}

/** The empty mat is cut into this many cells across its long side, as #271's measure is. */
const MAT_CELLS = 10;

function luma(d: RgbaImage['data'], p: number): number {
  return ((d[p] ?? 0) * 299 + (d[p + 1] ?? 0) * 587 + (d[p + 2] ?? 0) * 114) / 1000;
}

/** Step 1: is the empty mat dark enough, matte, plain and evenly lit? */
export function checkMat(frame: RgbaImage, marks: PassMarks = passMarks()): MatStep {
  const step = matStep(frame, marks);
  const cast = matCast(frame);
  return cast ? { ...step, cast } : step;
}

function matStep(frame: RgbaImage, marks: PassMarks): MatStep {
  const long = Math.max(frame.width, frame.height);
  const across = Math.max(2, Math.round((MAT_CELLS * frame.width) / long));
  const down = Math.max(2, Math.round((MAT_CELLS * frame.height) / long));
  const sums = new Float64Array(across * down);
  const counts = new Uint32Array(across * down);
  const brights = new Uint32Array(across * down);
  const limit = marks.matLevel ?? 255;
  // Every pixel's level, in whole grey levels, for the mat's median.
  const histogram = new Uint32Array(256);
  let bright = 0;
  let seen = 0;
  const d = frame.data;
  for (let y = 0; y < frame.height; y += 2) {
    const cy = Math.min(down - 1, Math.floor((y * down) / frame.height));
    for (let x = 0; x < frame.width; x += 2) {
      const cx = Math.min(across - 1, Math.floor((x * across) / frame.width));
      const l = luma(d, (y * frame.width + x) * 4);
      const c = cy * across + cx;
      sums[c] = (sums[c] ?? 0) + l;
      counts[c] = (counts[c] ?? 0) + 1;
      histogram[Math.min(255, Math.round(l))] = (histogram[Math.min(255, Math.round(l))] ?? 0) + 1;
      seen++;
      if (l > limit) {
        bright++;
        brights[c] = (brights[c] ?? 0) + 1;
      }
    }
  }
  const levels = Array.from(sums, (s, c) => s / Math.max(1, counts[c] ?? 1));
  // The mat's level: its median pixel, so a light weave or a shiny patch doesn't lift it.
  let level = 0;
  for (let g = 0, run = 0; g < 256; g++) {
    run += histogram[g] ?? 0;
    if (run >= seen / 2) {
      level = g;
      break;
    }
  }
  const light = matLight(frame);
  const evenness = light.lit > 0 ? light.ratio : 1;
  const problems: MatProblem[] = [];
  if (level > limit) {
    problems.push({ kind: 'tooLight', level, limit });
    return { ok: false, level, evenness, problems };
  }
  // A pattern runs across the mat: bright pixels in most cells, not in one patch.
  const patternCells = Array.from(brights).filter(
    (b, c) => b > (PATTERN_SHARE / 2) * (counts[c] ?? 0),
  ).length;
  if (seen > 0 && bright / seen > PATTERN_SHARE && patternCells > 0.6 * across * down) {
    problems.push({ kind: 'patterned', share: bright / seen });
    return { ok: false, level, evenness, problems };
  }
  // Something else in view at a side (a table below the mat) is said as that, not as shine.
  const view = emptyMat(frame);
  const edgeSides = view.onMat ? [] : view.short;
  if (edgeSides.length) problems.push({ kind: 'notFilling', sides: edgeSides });
  // Bright cells away from the sides that show something else: shine, or a lamp's reflection.
  let x0 = 1;
  let y0 = 1;
  let x1 = 0;
  let y1 = 0;
  let sx = 0;
  let sy = 0;
  let n = 0;
  levels.forEach((v, c) => {
    if (v <= limit) return;
    const cx = c % across;
    const cy = Math.floor(c / across);
    const side: ViewSide | null =
      cy === 0
        ? 'top'
        : cy === down - 1
          ? 'bottom'
          : cx === 0
            ? 'left'
            : cx === across - 1
              ? 'right'
              : null;
    if (side && edgeSides.includes(side)) return;
    n++;
    sx += (cx + 0.5) / across;
    sy += (cy + 0.5) / down;
    x0 = Math.min(x0, cx / across);
    y0 = Math.min(y0, cy / down);
    x1 = Math.max(x1, (cx + 1) / across);
    y1 = Math.max(y1, (cy + 1) / down);
  });
  if (n > 0) {
    problems.push({ kind: 'shiny', where: pictureArea(sx / n, sy / n), box: { x0, y0, x1, y1 } });
  }
  if (!problems.length && !light.even && light.dark && light.where) {
    problems.push({ kind: 'shadow', where: light.where, box: light.dark });
  }
  return { ok: problems.length === 0, level, evenness, problems };
}

// ---- Step 2: a blank card -------------------------------------------------------------------

/** How one measure compares with its pass mark. */
export type MarkState = 'good' | 'near' | 'fail';

/** A measure with its pass mark. */
export interface Marked {
  readonly value: number;
  /** The pass mark (null: the envelope gives none, so it isn't judged). */
  readonly mark: number | null;
  /** The pass mark is a most (true) or a least (false). */
  readonly most: boolean;
  readonly state: MarkState;
}

function marked(value: number, mark: number | null, most: boolean): Marked {
  if (mark === null) return { value, mark, most, state: 'good' };
  const fail = most ? value > mark : value < mark;
  const near = most ? value > WELL_INSIDE * mark : value < mark / WELL_INSIDE;
  return { value, mark, most, state: fail ? 'fail' : near ? 'near' : 'good' };
}

/** What can be wrong with the blank card's picture. */
export type CardProblem =
  | { readonly kind: 'hand' }
  | { readonly kind: 'noCard' }
  | { readonly kind: 'small'; readonly px: number; readonly mark: number }
  | { readonly kind: 'clipped'; readonly share: number }
  | { readonly kind: 'glare'; readonly add: number; readonly mark: number }
  /** A bright spot on the black column: it can hide the column, or the holes beside it. */
  | { readonly kind: 'columnGlare'; readonly add: number; readonly mark: number }
  | { readonly kind: 'shadow'; readonly ratio: number }
  | { readonly kind: 'noColumn' }
  | { readonly kind: 'columnGrey'; readonly share: number; readonly mark: number }
  | { readonly kind: 'matLight'; readonly share: number; readonly mark: number }
  | { readonly kind: 'blurred'; readonly sharpness: number; readonly mark: number };

/** Something the card showed that the reader handles, said but not failed (a shadow, when the
 * envelope says the reader reads through one). */
export type CardNote = Extract<CardProblem, { readonly kind: 'shadow' }>;

export interface CardStep {
  readonly ok: boolean;
  /** The reader's measures of the frame (#275). */
  readonly measures: FrameMeasures;
  /** The card found on the mat, if any. */
  readonly card: CardShape | null;
  /** Each measure against its pass mark (absent: not measured). */
  readonly column?: Marked;
  readonly mat?: Marked;
  readonly size?: Marked;
  readonly sharpness?: Marked;
  /** The brightest spot on the card above its paper, in grey levels. */
  readonly glare?: Marked;
  /** The share of the card's parts clipped to white. */
  readonly clipped: number;
  /**
   * How far the paper is from neutral grey (#325): its colours' spread as a share of its
   * brightest colour (0: white or grey paper; 0.3: clearly blue or orange). Tuning judges white
   * balance by it. Absent: no card found.
   */
  readonly paperCast?: number;
  readonly problems: readonly CardProblem[];
  /** Things seen that the reader handles, worth putting right all the same (a shadow). */
  readonly notes: readonly CardNote[];
}

/** A card shape's outline: top left, top right, bottom right, bottom left (short side first). */
export function outlineOf(card: CardShape): Point[] {
  const a = { x: Math.cos(card.angle), y: Math.sin(card.angle) };
  const b = { x: -a.y, y: a.x };
  const L = card.length / 2;
  const W = card.width / 2;
  const at = (s: number, t: number) => ({
    x: card.centre.x + a.x * s * L + b.x * t * W,
    y: card.centre.y + a.y * s * L + b.y * t * W,
  });
  return [at(-1, -1), at(-1, 1), at(1, 1), at(1, -1)];
}

/** The mean level of the 3 × 3 pixels round a point: a camera's noise smoothed a little. */
function lumaNear(frame: RgbaImage, x: number, y: number): number {
  let sum = 0;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= frame.width || yy >= frame.height) continue;
      sum += luma(frame.data, (yy * frame.width + xx) * 4);
      n++;
    }
  }
  return n ? sum / n : 0;
}

/**
 * The card's paper in cells, 4 across and 10 along it (as #271's card measure): each cell's
 * paper level (a high quantile, so ink, holes and printing don't count) and its brightest point,
 * and the share of cells clipped to white.
 */
/**
 * The paper's colour cast (#325): the mean colour of the brighter half of the card's pixels
 * (its paper, not its column or ink), as the spread of its colours over its brightest colour.
 */
export function paperCast(frame: RgbaImage, outline: readonly Point[]): number | null {
  const [tl, tr, br, bl] = outline;
  if (!tl || !tr || !br || !bl) return null;
  const d = frame.data;
  const px: { luma: number; r: number; g: number; b: number }[] = [];
  // Points across the card on a grid between its corners, a little in from its edges.
  const N = 24;
  for (let i = 1; i < N; i++) {
    for (let j = 1; j < N; j++) {
      const s = i / N;
      const t = j / N;
      const x = Math.round((1 - t) * ((1 - s) * tl.x + s * tr.x) + t * ((1 - s) * bl.x + s * br.x));
      const y = Math.round((1 - t) * ((1 - s) * tl.y + s * tr.y) + t * ((1 - s) * bl.y + s * br.y));
      if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) continue;
      const p = (y * frame.width + x) * 4;
      const r = d[p] ?? 0;
      const g = d[p + 1] ?? 0;
      const b = d[p + 2] ?? 0;
      px.push({ luma: (r * 299 + g * 587 + b * 114) / 1000, r, g, b });
    }
  }
  if (px.length < 20) return null;
  px.sort((a, b) => b.luma - a.luma);
  const paper = px.slice(0, Math.ceil(px.length / 2));
  const mean = (k: 'r' | 'g' | 'b') => paper.reduce((s, p) => s + p[k], 0) / paper.length;
  const rgb = [mean('r'), mean('g'), mean('b')];
  const most = Math.max(...rgb);
  if (most <= 0) return null;
  return Math.round(((most - Math.min(...rgb)) / most) * 1000) / 1000;
}

function paperCells(
  frame: RgbaImage,
  outline: readonly Point[],
): { levels: number[]; peaks: number[]; clipped: number } {
  const [tl, tr, br, bl] = outline;
  if (!tl || !tr || !br || !bl) return { levels: [], peaks: [], clipped: 0 };
  const at = (s: number, t: number) => ({
    x: (1 - t) * ((1 - s) * tl.x + s * tr.x) + t * ((1 - s) * bl.x + s * br.x),
    y: (1 - t) * ((1 - s) * tl.y + s * tr.y) + t * ((1 - s) * bl.y + s * br.y),
  });
  const inset = 0.08;
  const span = 1 - 2 * inset;
  const levels: number[] = [];
  const peaks: number[] = [];
  let clipped = 0;
  const N = 16;
  for (let j = 0; j < 10; j++) {
    for (let i = 0; i < 4; i++) {
      const values: number[] = [];
      for (let bb = 0; bb < N; bb++) {
        for (let aa = 0; aa < N; aa++) {
          const s = inset + (span * (i + (aa + 0.5) / N)) / 4;
          const t = inset + (span * (j + (bb + 0.5) / N)) / 10;
          const p = at(s, t);
          const x = Math.round(p.x);
          const y = Math.round(p.y);
          if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) continue;
          values.push(lumaNear(frame, x, y));
        }
      }
      if (values.length < (N * N) / 2) continue;
      values.sort((a, b) => a - b);
      levels.push(values[Math.floor(0.9 * (values.length - 1))] ?? 0);
      peaks.push(values[values.length - 1] ?? 0);
      const white = values.filter((v) => v >= CLIPPED_LEVEL).length;
      if (white >= CLIPPED_CELL * values.length) clipped++;
    }
  }
  return { levels, peaks, clipped: levels.length ? clipped / levels.length : 0 };
}

/**
 * Step 2: a blank card on the mat. `frame` is the picture as the desk reads it (its long side
 * at the desk's reading size), so the card's size is what the reader sees.
 */
export function checkBlankCard(frame: RgbaImage, marks: PassMarks = passMarks()): CardStep {
  const measures = measureFrame(frame);
  const view = lookOnMat(frame);
  const problems: CardProblem[] = [];
  if (view.hand) problems.push({ kind: 'hand' });
  // The card's outline: from its column, where the reader finds one (a VIC 16 card's edges round
  // it), else the light card-shaped area on the mat.
  const read = readCard(frame);
  // Where the column is: as read, else as found without reading the rows (#186).
  const found = read.ok ? null : findRows(frame);
  const pose = read.ok ? read.card.pose : found?.ok ? found.pose : null;
  const outline = pose ? poseOutline(pose) : paperOutline(frame);
  const notes: CardNote[] = [];
  // A card too small to look card-shaped to the desk can still have a column the reader finds.
  const px = measures.card?.length ?? view.card?.length ?? null;
  const tooSmall = px !== null && marks.cardPx !== null && px < marks.cardPx;
  if (!outline && !tooSmall) {
    problems.push({ kind: 'noCard' });
    return { ok: false, measures, card: view.card, clipped: 0, problems, notes };
  }
  let size: Marked | undefined;
  if (px !== null) {
    size = marked(px, marks.cardPx, false);
    if (size.state === 'fail') problems.push({ kind: 'small', px, mark: size.mark ?? 0 });
  }
  let glare: Marked | undefined;
  let clipped = 0;
  let cast: number | null = null;
  if (outline) {
    const cells = paperCells(frame, outline);
    clipped = cells.clipped;
    cast = paperCast(frame, outline);
    const sorted = [...cells.levels].sort((a, b) => a - b);
    const typical = sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
    // A hot-spot's peak (the brightest point of any part of the card) above the paper's typical
    // level.
    glare = marked(
      Math.max(0, Math.round(Math.max(0, ...cells.peaks) - typical)),
      marks.glare,
      true,
    );
    // Uneven paper (#271's measure) is glare when only a few parts (under a third) are well above
    // the paper's typical level; a shadow when the brighter parts are as many as the rest.
    const light = cardLight(frame, outline);
    const above = sorted.filter((v) => v > typical + (marks.glare ?? 60) / 2).length;
    const brightOdd = glare.state === 'fail' && above < sorted.length / 3;
    if (clipped > 0) problems.push({ kind: 'clipped', share: clipped });
    else if (glare.state === 'fail' && (light.even || brightOdd)) {
      problems.push({ kind: 'glare', add: glare.value, mark: glare.mark ?? 0 });
    }
    // A shadow #271 sees on the card fails when the reader handles no hard shadow edge (the
    // envelope's shadowEdge is null), and is noted when it does.
    if (!light.even && !brightOdd) {
      (marks.shadowEdge === null ? problems : notes).push({ kind: 'shadow', ratio: light.ratio });
      // The lit paper beside the shadow isn't glare.
      glare = undefined;
    }
  }
  // Glare on the black column: a bright spot along it, above the column's own level.
  if (pose && marks.glare !== null) {
    const add = columnGlare(frame, pose);
    if (add > marks.glare) problems.push({ kind: 'columnGlare', add, mark: marks.glare });
  }
  const column =
    measures.columnShare === null
      ? undefined
      : marked(measures.columnShare, marks.columnPaper, true);
  if (!column) {
    // Too small, or in shadow: that's the reason to give, not the column.
    if (
      !tooSmall &&
      !problems.some((p) => ['shadow', 'columnGlare', 'clipped', 'glare'].includes(p.kind))
    )
      problems.push({ kind: 'noColumn' });
  } else if (column.state === 'fail') {
    problems.push({ kind: 'columnGrey', share: column.value, mark: column.mark ?? 0 });
  }
  const mat = marked(measures.matShare, marks.matPaper, true);
  if (mat.state === 'fail')
    problems.push({ kind: 'matLight', share: mat.value, mark: mat.mark ?? 0 });
  const sharp =
    measures.sharpness === null ? undefined : marked(measures.sharpness, marks.sharpness, false);
  if (sharp?.state === 'fail') {
    problems.push({ kind: 'blurred', sharpness: sharp.value, mark: sharp.mark ?? 0 });
  }
  return {
    ok: problems.length === 0,
    measures,
    card: view.card,
    clipped,
    ...(cast !== null && { paperCast: cast }),
    mat,
    ...(size && { size }),
    ...(glare && { glare }),
    ...(column && { column }),
    ...(sharp && { sharpness: sharp }),
    problems,
    notes,
  };
}

/**
 * How much brighter the column's brightest stretch is than the column as a whole, in grey
 * levels: glare on it. Looked at down both sides of the column, clear of its white row marks.
 */
function columnGlare(frame: RgbaImage, pose: CardPose): number {
  const at = poseAt(pose);
  const span = pose.length / pose.width;
  const levels: number[] = [];
  for (let k = 1; k < 60; k++) {
    const u = (k / 60) * span;
    let sum = 0;
    for (const v of [-0.36, 0.36]) {
      const p = at(u, v);
      sum += lumaNear(frame, Math.round(p.x), Math.round(p.y));
    }
    levels.push(sum / 2);
  }
  // Each stretch a column width long, so a single speck of noise doesn't count.
  const run = Math.max(1, Math.round(60 / span));
  const stretches = levels.map((_, i) => {
    const part = levels.slice(i, i + run);
    return part.reduce((t, v) => t + v, 0) / part.length;
  });
  const sorted = [...levels].sort((a, b) => a - b);
  const typical = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return Math.max(0, Math.round(Math.max(...stretches) - typical));
}

/**
 * The card's outline from the paper's light (#275's estimate, which a shadow doesn't break): the
 * largest area lit as paper is, along and across its main axis. Null when there's none, or it
 * isn't card-shaped (long and narrow, as `lookOnMat` judges a card).
 */
function paperOutline(frame: RgbaImage): Point[] | null {
  const { light: img, least, f } = paperLight(toGrey(frame, 'luma'));
  const { width: w, height: h, data } = img;
  const seen = new Uint8Array(w * h);
  let best: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || (data[start] ?? 0) < least) continue;
    const pixels: number[] = [];
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop() ?? 0;
      pixels.push(p);
      const x = p % w;
      for (const n of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
        if (n < 0 || n >= w * h || seen[n] || (data[n] ?? 0) < least) continue;
        seen[n] = 1;
        stack.push(n);
      }
    }
    if (pixels.length > best.length) best = pixels;
  }
  if (best.length < 12) return null;
  let cx = 0;
  let cy = 0;
  for (const p of best) {
    cx += p % w;
    cy += Math.floor(p / w);
  }
  cx /= best.length;
  cy /= best.length;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const p of best) {
    const dx = (p % w) - cx;
    const dy = Math.floor(p / w) - cy;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let a0 = Infinity;
  let a1 = -Infinity;
  let b0 = Infinity;
  let b1 = -Infinity;
  for (const p of best) {
    const dx = (p % w) - cx;
    const dy = Math.floor(p / w) - cy;
    const a = dx * ux + dy * uy;
    const b = -dx * uy + dy * ux;
    a0 = Math.min(a0, a);
    a1 = Math.max(a1, a);
    b0 = Math.min(b0, b);
    b1 = Math.max(b1, b);
  }
  const length = (a1 - a0 + 1) * f;
  const across = (b1 - b0 + 1) * f;
  if (length < 2 * across || length > 5.5 * across) return null;
  return outlineOf({
    centre: {
      x: (cx + 0.5 + ((a0 + a1) / 2) * ux - ((b0 + b1) / 2) * uy) * f,
      y: (cy + 0.5 + ((a0 + a1) / 2) * uy + ((b0 + b1) / 2) * ux) * f,
    },
    length,
    width: across,
    angle,
  });
}

/** A VIC 16 card's outline round its column, as the reader placed it. */
function poseOutline(pose: CardPose): Point[] {
  const at = poseAt(pose);
  const e = REGIONAL_EDGES;
  const top = pose.length / pose.width + e.above;
  return [at(top, -e.left), at(top, e.right), at(-e.below, e.right), at(-e.below, -e.left)];
}

/**
 * How much sharper a picture must be to count as better when tuning (#296): a tenth, so one
 * frame's noise doesn't swap a camera's own settings for others no better.
 */
export const SHARPER_BY = 1.1;

/** The problems tuning won't keep a camera setting with, counted. */
const TUNING_BLOCKS: ReadonlySet<CardProblem['kind']> = new Set([
  'noCard',
  'hand',
  'clipped',
  'glare',
  'columnGlare',
  'noColumn',
  'matLight',
]);
const blocking = (s: CardStep) => s.problems.filter((p) => TUNING_BLOCKS.has(p.kind)).length;

/**
 * Whether a blank-card picture is good enough that a shorter exposure is worth more than a darker
 * column (#397): nothing tuning avoids, and a column clearly dark against the paper (well inside
 * its pass mark). A short exposure freezes a camera swaying in the wind instead of smearing it.
 */
export function clearlyGood(step: CardStep): boolean {
  return blocking(step) === 0 && step.column?.state === 'good';
}

/**
 * Which of two blank-card pictures (taken with different camera settings) is better for
 * reading, for tuning the camera: one with a card and no glare, clipped white or other
 * new problem first; then the darker column against the paper (by more than a little); then
 * the clearly sharper card (by `SHARPER_BY`). Negative: `a` is better; zero: neither clearly is.
 */
/** Paper this much more neutral (in paperCast) is clearly better white balance (#325). */
export const NEUTRAL_BY = 0.04;

/**
 * Which of two blank-card pictures has the better white balance (#325): fewer problems that
 * stop the card being read, then clearly more neutral paper (by NEUTRAL_BY). The column and
 * sharpness don't depend on white balance, so an extreme colour temperature isn't kept for them.
 */
export function compareWhiteBalance(a: CardStep, b: CardStep): number {
  const blocking = (s: CardStep) =>
    s.problems.filter((p) => ['noCard', 'hand', 'noColumn'].includes(p.kind)).length;
  const ba = blocking(a);
  const bb = blocking(b);
  if (ba !== bb) return ba - bb;
  const ca = a.paperCast ?? 0;
  const cb = b.paperCast ?? 0;
  return Math.abs(ca - cb) > NEUTRAL_BY ? ca - cb : 0;
}

export function compareForTuning(a: CardStep, b: CardStep): number {
  const ba = blocking(a);
  const bb = blocking(b);
  if (ba !== bb) return ba - bb;
  const ca = a.column?.value ?? 1;
  const cb = b.column?.value ?? 1;
  if (Math.abs(ca - cb) > 0.02) return ca - cb;
  const sa = a.sharpness?.value ?? 0;
  const sb = b.sharpness?.value ?? 0;
  if (sa > sb * SHARPER_BY || sb > sa * SHARPER_BY) return sb - sa;
  return 0;
}

// ---- Step 3: the test card ------------------------------------------------------------------

/** One section of the test card: the value printed and the value read. */
export interface TestRow {
  readonly section: number;
  readonly expected: number;
  /** The value read, or null when the row couldn't be read. */
  readonly read: number | null;
  readonly ok: boolean;
}

/** Whether the test card's label read (#299): its QR code, and its printed number. */
export interface TestLabel {
  readonly qr: boolean;
  /** Null when there were no digits to compare it with (no canvas to draw them). */
  readonly printed: boolean | null;
}

/** Any rider number a label might carry, so the printed number is read as on the desk. */
const ANY_RIDER: ReadonlySet<number> = new Set(Array.from({ length: 999 }, (_, i) => i + 1));

export type TestCardStep =
  | {
      readonly ok: boolean;
      readonly found: true;
      readonly rows: readonly TestRow[];
      /** Shown as advice: the rows decide whether the step passes. */
      readonly label: TestLabel;
    }
  | {
      readonly ok: false;
      readonly found: false;
      readonly reason: 'NO_CARD' | 'CARD_CUT_OFF' | 'TOO_SMALL' | 'TILTED' | 'UNSURE';
    };

/** How the test card's label is read, as the desk reads labels (#299). */
export interface TestLabelLook {
  /** The label font's digits, to read the printed number by. */
  readonly templates?: readonly DigitTemplate[];
  /** The camera's full-size picture cut to a box in the frame, for a second look. */
  readonly fullResolution?: (box: FrameBox) => RgbaImage | null;
}

/**
 * Step 3: read the test card, and compare each row with its known mark. Also say whether its
 * label's QR code and printed number read (#299), with the desk's own second look at full size.
 */
export function checkTestCard(
  frame: RgbaImage,
  pattern: readonly number[] = TEST_CARD_PATTERN,
  look: TestLabelLook = {},
): TestCardStep {
  const r = readCard(frame);
  if (!r.ok) return { ok: false, found: false, reason: r.reason };
  const rows = pattern.map((expected, k) => {
    const row = r.card.rows[k];
    const read = row && !row.flag && !row.inverse ? row.value : null;
    return { section: k + 1, expected, read, ok: read === expected };
  });
  const pose = r.card.pose;
  const { templates = [], fullResolution } = look;
  const id = (
    locateLabel(frame, pose) ??
    (fullResolution ? locateLabelFullSize(frame, pose, fullResolution).found : null)
  )?.id;
  const label: TestLabel = {
    qr: id?.event === TEST_CARD_EVENT && id.number === TEST_CARD_RIDER,
    printed:
      templates.length < 10
        ? null
        : readPrintedNumber(frame, pose, templates, ANY_RIDER, fullResolution).number ===
          TEST_CARD_RIDER,
  };
  return { ok: rows.every((x) => x.ok), found: true, rows, label };
}
