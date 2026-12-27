/**
 * The last look for a card's label (ADR 0022): its QR code found by its grid. A crease, mud or a
 * worn edge over one of a code's corner squares stops the ordinary reader finding it, though the
 * rest of the code has enough left to be read. Here the three corner squares are looked for
 * together, at the sizes and tilts labels have on cards, so one can be missing; the grid is then
 * lined up on everything a code always has in the same place, each module is judged against
 * those round it, and the code drawn afresh for the ordinary reader.
 *
 * What it says still comes only from the code's own error correction and a whole tScore label
 * text (`parseLabel`), so it's read right or not at all.
 */
import jsQR from 'jsqr';
import type { RgbaImage } from './image.js';
import { cropOf, headerBox, parseLabel, type FoundLabel, type LabelId } from './label.js';
import type { CardPose, FrameBox, Point } from './reader.js';

/** Modules along a label's QR code (old labels with a long event code have more: not looked for). */
const N = 25;
/** The code's size on real cards, in column widths, in steps the lining-up can close. */
const SIZES = [1.28, 1.42, 1.57, 1.74, 1.92];
/** Its tilt on the card, in degrees: labels are stuck on by hand. */
const TILTS = [-9, -6, -3, 0, 3, 6, 9];
/** How well the grid must fit, from 0 to 1, before it's worth reading. */
const LEAST_FIT = 0.3;
/** Places tried, best first. */
const PLACES = 3;

/** A grey picture, and how dark each pixel is against those round it: 1 dark, -1 light. */
interface Tones {
  readonly width: number;
  readonly height: number;
  readonly grey: Float32Array;
  readonly dark: Float32Array;
}

/** What every such code has in the same place: 1 dark, -1 light, 0 the label's own data. */
const FIXED: Int8Array = (() => {
  const out = new Int8Array(N * N);
  const set = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && c >= 0 && r < N && c < N) out[r * N + c] = dark ? 1 : -1;
  };
  for (let i = 8; i < N - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const square = (row: number, col: number, reach: number, light: number) => {
    for (let r = -reach; r <= reach; r++) {
      for (let c = -reach; c <= reach; c++) {
        const ring = Math.max(Math.abs(r), Math.abs(c));
        set(row + r, col + c, ring !== light && ring !== 4);
      }
    }
  };
  square(3, 3, 4, 2);
  square(3, N - 4, 4, 2);
  square(N - 4, 3, 4, 2);
  square(N - 7, N - 7, 2, 1);
  set(N - 8, 8, true);
  return out;
})();

/** Where the code's 15 format bits lie: each twice, as [row, column]. */
const FORMAT_AT = Array.from({ length: 15 }, (_, i) => [
  [i < 6 ? i : i < 8 ? i + 1 : N - 15 + i, 8] as const,
  [8, i < 8 ? N - 1 - i : i < 9 ? 7 : 14 - i] as const,
]);

/** The 32 format patterns a code can have (its correction level and mask). */
const FORMATS = Array.from({ length: 32 }, (_, data) => {
  let rest = data << 10;
  for (let bit = 14; bit >= 10; bit--) if (rest & (1 << bit)) rest ^= 0x537 << (bit - 10);
  return ((data << 10) | rest) ^ 0x5412;
});

/** How the grid lies: the code's four corners, and how far its sides bow (in pixels). */
interface Grid {
  readonly corners: readonly number[];
  readonly bow: readonly number[];
}

/** The pixel a place in the code lies at: `u` across it and `v` down it, 0 to 1. */
function placeIn({ corners: c, bow: b }: Grid, u: number, v: number): Point {
  const across = 4 * u * (1 - u);
  const down = 4 * v * (1 - v);
  const [tl, tr, br, bl] = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v];
  const at = (k: 0 | 1) =>
    tl * (c[k] ?? 0) +
    tr * (c[k + 2] ?? 0) +
    br * (c[k + 4] ?? 0) +
    bl * (c[k + 6] ?? 0) +
    across * (b[k * 2] ?? 0) +
    down * (b[k * 2 + 1] ?? 0);
  return { x: at(0), y: at(1) };
}

function sampled(img: Tones, of: Float32Array, x: number, y: number): number {
  const px = Math.min(img.width - 1.001, Math.max(0, x - 0.5));
  const py = Math.min(img.height - 1.001, Math.max(0, y - 0.5));
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const ax = px - x0;
  const ay = py - y0;
  const i = y0 * img.width + x0;
  return (
    (1 - ay) * ((1 - ax) * (of[i] ?? 0) + ax * (of[i + 1] ?? 0)) +
    ay * ((1 - ax) * (of[i + img.width] ?? 0) + ax * (of[i + img.width + 1] ?? 0))
  );
}

/** The picture's greys, and how dark each is against the mean of a square `reach` round it. */
function tonesOf(img: RgbaImage, reach: number): Tones {
  const { width: w, height: h, data } = img;
  const grey = new Float32Array(w * h);
  const sums = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const g = 0.299 * (data[i] ?? 0) + 0.587 * (data[i + 1] ?? 0) + 0.114 * (data[i + 2] ?? 0);
      grey[y * w + x] = g;
      row += g;
      sums[(y + 1) * (w + 1) + x + 1] = (sums[y * (w + 1) + x + 1] ?? 0) + row;
    }
  }
  const sorted = Float32Array.from(grey.filter((_, i) => i % 7 === 0)).sort();
  const at = (share: number) => sorted[Math.floor(share * (sorted.length - 1))] ?? 0;
  const half = Math.max(12, (at(0.95) - at(0.05)) / 3);
  const dark = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - reach);
    const y1 = Math.min(h, y + reach + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - reach);
      const x1 = Math.min(w, x + reach + 1);
      const sum =
        (sums[y1 * (w + 1) + x1] ?? 0) -
        (sums[y0 * (w + 1) + x1] ?? 0) -
        (sums[y1 * (w + 1) + x0] ?? 0) +
        (sums[y0 * (w + 1) + x0] ?? 0);
      const mean = sum / ((x1 - x0) * (y1 - y0));
      dark[y * w + x] = Math.max(-1, Math.min(1, (mean - (grey[y * w + x] ?? 0)) / half));
    }
  }
  return { width: w, height: h, grey, dark };
}

/** The corner square's pattern, with the light line round it: 9 × 9 modules. */
const SQUARE = Array.from({ length: 81 }, (_, i) => {
  const ring = Math.max(Math.abs((i % 9) - 4), Math.abs(Math.floor(i / 9) - 4));
  return { r: Math.floor(i / 9) - 4, c: (i % 9) - 4, s: ring === 2 || ring === 4 ? -1 : 1 };
});

/**
 * The likeliest places for the code, best first: where three corner squares of one size and tilt
 * lie together. The card's axes are used throughout, at two steps to a module.
 */
function places(img: Tones, pose: CardPose, middle: Point, wide: number, tall: number): Grid[] {
  const found: { score: number; grid: Grid; at: Point }[] = [];
  const { up, right } = pose;
  for (const size of SIZES) {
    const module = (size * pose.width) / N;
    const step = module / 2;
    const cols = Math.ceil(wide / step);
    const rows = Math.ceil(tall / step);
    const pixel = (c: number, r: number) => {
      const a = (c - cols / 2) * step;
      const b = (r - rows / 2) * step;
      return {
        x: middle.x + right.x * a - up.x * b,
        y: middle.y + right.y * a - up.y * b,
      };
    };
    // Each step's darkness, averaged over a module, so specks and scratches count for little.
    const dark = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = pixel(c, r);
        if (p.x < 0 || p.y < 0 || p.x >= img.width || p.y >= img.height) continue;
        dark[r * cols + c] = sampled(img, img.dark, p.x, p.y);
      }
    }
    const squares = new Float32Array(cols * rows);
    const offsets = SQUARE.map((q) => ({ at: q.r * 2 * cols + q.c * 2, s: q.s / 81 }));
    for (let r = 8; r < rows - 8; r++) {
      for (let c = 8; c < cols - 8; c++) {
        const i = r * cols + c;
        let sum = 0;
        for (const o of offsets) sum += (dark[i + o.at] ?? 0) * o.s;
        squares[i] = Math.max(0, sum);
      }
    }
    // The best within a step each way, so tilts and sizes between those tried still meet.
    const best = new Float32Array(cols * rows);
    for (let r = 1; r < rows - 1; r++) {
      for (let c = 1; c < cols - 1; c++) {
        const i = r * cols + c;
        let most = 0;
        for (const d of [-cols, 0, cols])
          for (let e = -1; e <= 1; e++) most = Math.max(most, squares[i + d + e] ?? 0);
        best[i] = most;
      }
    }
    const apart = (N - 7) * 2;
    for (const tilt of TILTS) {
      const a = (tilt * Math.PI) / 180;
      const dc = Math.round(apart * Math.cos(a));
      const dr = Math.round(apart * Math.sin(a));
      let top = { score: 0, c: 0, r: 0 };
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const [rr, rc, br, bc] = [r + dr, c + dc, r + dc, c - dr];
          if (rr < 0 || rr >= rows || rc >= cols || br >= rows || bc < 0 || bc >= cols) continue;
          const score =
            (best[r * cols + c] ?? 0) + (best[rr * cols + rc] ?? 0) + (best[br * cols + bc] ?? 0);
          if (score > top.score) top = { score, c, r };
        }
      }
      if (top.score === 0) continue;
      const corner = (u: number, v: number) => {
        const x = (u * N - 3.5) * 2;
        const y = (v * N - 3.5) * 2;
        return pixel(
          top.c + 0.5 + x * Math.cos(a) - y * Math.sin(a) - 0.5,
          top.r + 0.5 + x * Math.sin(a) + y * Math.cos(a) - 0.5,
        );
      };
      const four = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
      found.push({
        score: top.score,
        grid: { corners: four.flatMap((p) => [p.x, p.y]), bow: [0, 0, 0, 0] },
        at: corner(0.5, 0.5),
      });
    }
  }
  found.sort((a, b) => b.score - a.score);
  const out: typeof found = [];
  for (const f of found) {
    const near = out.some((o) => Math.hypot(o.at.x - f.at.x, o.at.y - f.at.y) < 0.12 * pose.width);
    if (!near) out.push(f);
    if (out.length === PLACES) break;
  }
  return out.map((f) => f.grid);
}

/** The modules a fit is judged on: all that are always the same, and the data. */
const JUDGED = Array.from({ length: N * N }, (_, i) => i).map((i) => ({
  u: ((i % N) + 0.5) / N,
  v: (Math.floor(i / N) + 0.5) / N,
  want: FIXED[i] ?? 0,
}));
const ALWAYS = JUDGED.filter((m) => m.want !== 0).length;

/** How well a grid fits: what's always there in its place, and the data clearly dark or light. */
function fitOf(img: Tones, grid: Grid): number {
  let fixed = 0;
  let clear = 0;
  for (const { u, v, want } of JUDGED) {
    const p = placeIn(grid, u, v);
    const dark = sampled(img, img.dark, p.x, p.y);
    if (want !== 0) fixed += want * dark;
    else clear += Math.abs(dark);
  }
  return 0.7 * (fixed / ALWAYS) + 0.3 * (clear / (JUDGED.length - ALWAYS));
}

/** Line a grid up: moved, turned, stretched, then each corner and the bow of its sides alone. */
function linedUp(img: Tones, start: Grid, module: number): { grid: Grid; fit: number } {
  let grid = start;
  let fit = fitOf(img, grid);
  const moves: ((d: number) => Grid)[] = [
    ...[0, 1].map((k) => (d: number) => ({
      ...grid,
      corners: grid.corners.map((x, i) => (i % 2 === k ? x + d : x)),
    })),
    // The right side, then the bottom: its size each way; then both turned together.
    (d) => ({ ...grid, corners: grid.corners.map((x, i) => (i === 2 || i === 4 ? x + d : x)) }),
    (d) => ({ ...grid, corners: grid.corners.map((x, i) => (i === 5 || i === 7 ? x + d : x)) }),
    (d) => ({
      ...grid,
      corners: grid.corners.map((x, i) => x + d * ([0, 0, 0, 1, -1, 1, -1, 0][i] ?? 0)),
    }),
    ...grid.corners.map((_, k) => (d: number) => ({
      ...grid,
      corners: grid.corners.map((x, i) => (i === k ? x + d : x)),
    })),
    ...grid.bow.map((_, k) => (d: number) => ({
      ...grid,
      bow: grid.bow.map((x, i) => (i === k ? x + d : x)),
    })),
  ];
  for (const by of [1, 0.5, 0.25]) {
    for (let round = 0; round < 6; round++) {
      let better = false;
      for (const move of moves) {
        for (const d of [by * module, -by * module]) {
          const next = move(d);
          const f = fitOf(img, next);
          if (f <= fit + 1e-4) continue;
          grid = next;
          fit = f;
          better = true;
          break;
        }
      }
      if (!better) break;
    }
  }
  return { grid, fit };
}

/** Each module's grey: the mean over its middle. */
function modulesOf(img: Tones, grid: Grid): Float32Array {
  const out = new Float32Array(N * N);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      let sum = 0;
      for (const v of [0.25, 0.5, 0.75]) {
        for (const u of [0.25, 0.5, 0.75]) {
          const p = placeIn(grid, (c + u) / N, (r + v) / N);
          sum += sampled(img, img.grey, p.x, p.y);
        }
      }
      out[r * N + c] = sum / 9;
    }
  }
  return out;
}

/** Halfway between the lightest and darkest modules, over a square `reach` round each. */
function halfway(modules: Float32Array, reach: number): Float32Array {
  const out = new Float32Array(N * N);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const near: number[] = [];
      for (let y = Math.max(0, r - reach); y <= Math.min(N - 1, r + reach); y++)
        for (let x = Math.max(0, c - reach); x <= Math.min(N - 1, c + reach); x++)
          near.push(modules[y * N + x] ?? 0);
      near.sort((a, b) => a - b);
      const at = (share: number) => near[Math.round(share * (near.length - 1))] ?? 0;
      out[r * N + c] = (at(0.12) + at(0.88)) / 2;
    }
  }
  return out;
}

/** The code drawn afresh from its modules, its fixed parts and format put right, and read. */
export function readModules(dark: readonly boolean[]): LabelId | null {
  // Its format, damaged or not: the likeliest two of the 32 there are.
  const unlike = FORMATS.map((f) => {
    let bits = 0;
    FORMAT_AT.forEach((copies, i) => {
      for (const [r, c] of copies) if (dark[r * N + c] !== ((f >> i) & 1) > 0) bits++;
    });
    return { f, bits };
  }).sort((a, b) => a.bits - b.bits);
  const px = 4;
  const side = (N + 8) * px;
  for (const { f } of unlike.slice(0, 2)) {
    const drawn = dark.map((d, i) => (FIXED[i] ? (FIXED[i] ?? 0) > 0 : d));
    FORMAT_AT.forEach((copies, i) => {
      for (const [r, c] of copies) drawn[r * N + c] = ((f >> i) & 1) > 0;
    });
    const data = new Uint8ClampedArray(side * side * 4).fill(255);
    drawn.forEach((d, i) => {
      if (!d) return;
      const x0 = ((i % N) + 4) * px;
      const y0 = (Math.floor(i / N) + 4) * px;
      for (let y = y0; y < y0 + px; y++)
        for (let x = x0; x < x0 + px; x++) data.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
    });
    const found = jsQR(data, side, side, { inversionAttempts: 'dontInvert' });
    const id = found && parseLabel(found.data);
    if (id) return id;
  }
  return null;
}

/**
 * Look for the card's label by its QR code's grid, in the camera's full-size picture if there is
 * one. Corners are in the reading frame.
 */
export function locateLabelByGrid(
  frame: RgbaImage,
  pose: CardPose,
  fullResolution?: (box: FrameBox) => RgbaImage | null,
): FoundLabel | null {
  const box = headerBox(frame, pose);
  if (!box) return null;
  const picture = fullResolution?.(box) ?? cropOf(frame, box);
  const k = picture.width / box.width;
  const own: CardPose = { ...pose, width: pose.width * k, length: pose.length * k };
  const module = (1.57 * own.width) / N;
  const img = tonesOf(picture, Math.round(4 * module));
  // The header's middle: from the column's top up about 5 column widths, the card's full width.
  const along = pose.length + 2.25 * pose.width;
  const middle = {
    x: (pose.bottom.x + pose.up.x * along + pose.right.x * 0.25 * pose.width - box.x) * k,
    y: (pose.bottom.y + pose.up.y * along + pose.right.y * 0.25 * pose.width - box.y) * k,
  };
  for (const start of places(img, own, middle, 5.3 * own.width, 6.5 * own.width)) {
    const { grid, fit } = linedUp(img, start, module);
    if (fit < LEAST_FIT) continue;
    const modules = modulesOf(img, grid);
    for (const reach of [3, 5, N]) {
      const cut = halfway(modules, reach);
      const id = readModules(Array.from(modules, (g, i) => g < (cut[i] ?? 0)));
      if (!id) continue;
      const corners = [0, 2, 4, 6].map((i) => ({
        x: box.x + (grid.corners[i] ?? 0) / k,
        y: box.y + (grid.corners[i + 1] ?? 0) / k,
      }));
      return { id, corners };
    }
  }
  return null;
}
