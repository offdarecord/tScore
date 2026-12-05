/**
 * Even out the light on a card before reading it (#270). A document camera's head, under one
 * overhead light, can cast a hard round shadow over part of the card; light can also fall off
 * from one end to the other. Read against one paper level for the whole card, paper in shadow
 * looks too close to a hole.
 *
 * The paper's light at every point is estimated by a grey closing (each point's brightest
 * surroundings, then the darkest of those): it fills the holes, the printing and the black
 * column, all narrower than its reach, with the light on the paper round them. A closing keeps a
 * shadow's edge where it is, even one running through the holes: a hole on the shadowed side is
 * filled from the shadowed paper beside it, never from the lit paper across the edge. Each point
 * of the card is then divided by its paper's light, so the paper reads alike in shadow and out of
 * it, and holes stay as dark as the mat showing through them. The mat round the card is left as
 * it is.
 *
 * A card in even light is read exactly as it was: the picture is only changed when the paper's
 * light differs across it by more than a few per cent.
 */
import type { GreyImage } from './image.js';

/**
 * The light is estimated on a smaller copy, about this many pixels on its long side: each of
 * its pixels is a block of the picture (4 × 4 at the desk's 1280-pixel frames). It is first
 * estimated on one half that size, enough to tell that the light is even: then nothing changes.
 */
const WORK_SIZE = 320;

/**
 * The closing's reach (half its width), as a share of the picture's long side. The card's
 * column must fit inside the picture, and it is about 15 column widths long, so the column is
 * narrower than a fifteenth of the long side: the closing, a tenth across, always spans it.
 */
const REACH = 1 / 20;

/** Paper's light: never below this grey level, nor this share of the brightest paper's. */
const LEAST_LIGHT = { level: 48, share: 0.3 } as const;

/**
 * Light even to within this share across the paper (its 2nd to its 98th percentile) is left as
 * it is: then the picture is read exactly as before.
 */
const EVEN = 0.9;

/** A pixel is taken as lit by the dimmest light round it at least this share of its own level. */
const OWN = 0.9;

/** Where the light round a block is even to within this share, the whole block is evened alike. */
const FLAT = 0.94;

/** The light on the paper across a picture, and the levels found with it. */
export interface PaperLight {
  /** Each pixel of `light` is a block this many pixels square of the picture. */
  readonly f: number;
  /** The paper's light at each block: the grey closing. */
  readonly light: GreyImage;
  /** Each block's average brightness. */
  readonly blocks: GreyImage;
  /** The brightest paper's light (grey level). */
  readonly paper: number;
  /** Below this light is the mat, not paper. */
  readonly least: number;
  /** The mat's grey level: the darkest large area. */
  readonly mat: number;
  /** The light is even across the paper (or there is none): nothing to even out. */
  readonly even: boolean;
  /** There is paper in the picture: something brighter than the mat, larger than a speck. */
  readonly hasPaper: boolean;
}

/** Measure the light on the paper across a picture. */
export function paperLight(grey: GreyImage): PaperLight {
  const coarse = lightAt(grey, WORK_SIZE / 2, false);
  return coarse.even ? coarse : lightAt(grey, WORK_SIZE, true);
}

/** The light measured on a copy `size` pixels on its long side, with a round closing or a square. */
function lightAt(grey: GreyImage, size: number, round: boolean): PaperLight {
  const long = Math.max(grey.width, grey.height);
  const f = Math.max(1, Math.floor(long / size));
  const small = blocks(grey, f);
  const light = closing(small, Math.max(1, Math.ceil((long * REACH) / f)), round);
  const sw = light.width;
  const sh = light.height;
  const ld = light.data;
  const darks = new Uint32Array(256);
  for (let i = 0; i < small.data.length; i++) {
    const v = small.data[i] as number;
    darks[v] = (darks[v] ?? 0) + 1;
  }
  const mat = percentile(darks, small.data.length, 0.02);

  // The brightest paper's light, and how far the dimmest paper's falls below it. Paper is where
  // the light is a paper's, and all round it too: not the card's own edge, half on the mat.
  const all = new Uint32Array(256);
  for (let i = 0; i < ld.length; i++) {
    const v = ld[i] as number;
    all[v] = (all[v] ?? 0) + 1;
  }
  const paper = percentile(all, ld.length, 0.995);
  const least = Math.max(LEAST_LIGHT.level, LEAST_LIGHT.share * paper, mat + LEAST_LIGHT.level);
  const papers = new Uint32Array(256);
  let count = 0;
  for (let y = 2; y < sh - 2; y++) {
    for (let x = 2; x < sw - 2; x++) {
      const i = y * sw + x;
      const v = ld[i] as number;
      if (v < least) continue;
      if (
        (ld[i - 2] as number) < least ||
        (ld[i + 2] as number) < least ||
        (ld[i - 2 * sw] as number) < least ||
        (ld[i + 2 * sw] as number) < least
      ) {
        continue;
      }
      papers[v] = (papers[v] ?? 0) + 1;
      count++;
    }
  }
  const even =
    count === 0 || percentile(papers, count, 0.02) >= EVEN * percentile(papers, count, 0.98);
  return { f, light, blocks: small, paper, least, mat, even, hasPaper: count > 0 };
}

/**
 * The picture with the light on its paper evened out, or the same picture when the light is
 * already even (or there is no paper in it). The mat round the card is left as it is.
 */
export function evenLight(grey: GreyImage, light: PaperLight = paperLight(grey)): GreyImage {
  if (light.even) return grey;
  return divide(grey, light, light.paper, false);
}

/**
 * The picture relative to its paper (#275): each point of the paper over the paper's light
 * there, so the paper reads 255 wherever it is, shadow or not, and the card's printing, column
 * and holes read as the share of the paper they let through. Everything darker than paper all
 * round (the mat) reads as paper too, so only the card's own dark parts are dark.
 */
export function relativeToPaper(grey: GreyImage, light: PaperLight = paperLight(grey)): GreyImage {
  return divide(grey, light, 255, true);
}

/**
 * Each pixel over its paper's light, times `target`. The mat is left as it is, or (`matAsPaper`)
 * set to `target`.
 */
function divide(
  grey: GreyImage,
  { f, light, least }: PaperLight,
  target: number,
  matAsPaper: boolean,
): GreyImage {
  const sw = light.width;
  const sh = light.height;
  const ld = light.data;
  const brightest = target;
  // Each pixel over its paper's light. The mat is left as it is. Where the light round a block
  // is even, the block is evened alike; otherwise each pixel takes the dimmest light of the
  // blocks round it that is at least about as bright as itself, so a shadow's sharp edge, even
  // one running through a hole, is followed to the pixel.
  const { width: w, height: h } = grey;
  const g = grey.data;
  const out = matAsPaper ? new Uint8Array(w * h).fill(target) : g.slice();
  const near = new Uint8Array(9);
  for (let by = 0; by < sh; by++) {
    const y0 = by * f;
    const y1 = by === sh - 1 ? h : y0 + f;
    for (let bx = 0; bx < sw; bx++) {
      let lo = 256;
      let hi = 0;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const row = Math.min(sh - 1, Math.max(0, by + dy)) * sw;
        for (let dx = -1; dx <= 1; dx++) {
          const v = ld[row + Math.min(sw - 1, Math.max(0, bx + dx))] as number;
          near[n++] = v;
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      if (hi < least) continue;
      const x0 = bx * f;
      const x1 = bx === sw - 1 ? w : x0 + f;
      if (lo >= least && lo >= FLAT * hi) {
        const k = brightest / (ld[by * sw + bx] as number);
        for (let y = y0; y < y1; y++) {
          for (let i = y * w + x0, end = y * w + x1; i < end; i++) {
            const e = (g[i] as number) * k;
            out[i] = e >= brightest ? brightest : (e + 0.5) | 0;
          }
        }
        continue;
      }
      for (let y = y0; y < y1; y++) {
        for (let i = y * w + x0, end = y * w + x1; i < end; i++) {
          const v = g[i] as number;
          const floor = v * OWN;
          let l = 256;
          for (let c = 0; c < 9; c++) {
            const candidate = near[c] as number;
            if (candidate >= floor && candidate < l) l = candidate;
          }
          if (l === 256) l = v;
          // The mat round the card (and anything as dark) is left as it is.
          if (l < least) {
            if (matAsPaper) out[i] = target;
            continue;
          }
          const e = (v * brightest) / (l > v ? l : v);
          out[i] = e >= 255 ? 255 : (e + 0.5) | 0;
        }
      }
    }
  }
  return { width: w, height: h, data: out };
}

/**
 * A smaller copy, each pixel the average of a block `f` pixels square of the picture (of every
 * other pixel in it, for large blocks: plenty to smooth camera noise, and quicker).
 */
function blocks(img: GreyImage, f: number): GreyImage {
  const w = Math.max(1, Math.floor(img.width / f));
  const h = Math.max(1, Math.floor(img.height / f));
  const step = f >= 6 ? 2 : 1;
  const out = new Uint8Array(w * h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      let n = 0;
      for (let dy = 0; dy < f; dy += step) {
        const row = (y * f + dy) * img.width + x * f;
        for (let dx = 0; dx < f; dx += step) {
          sum += d[row + dx] as number;
          n++;
        }
      }
      out[y * w + x] = (sum / n + 0.5) | 0;
    }
  }
  return { width: w, height: h, data: out };
}

/** The level below which `share` of the counted pixels lie. */
function percentile(hist: Uint32Array, total: number, share: number): number {
  const target = share * total;
  let seen = 0;
  for (let v = 0; v < 256; v++) {
    seen += hist[v] ?? 0;
    if (seen >= target) return v;
  }
  return 255;
}

/**
 * A grey closing over an octagon `2 r + 1` pixels across: the brightest within it, then the
 * darkest of those. Nearly round, so it fits inside a round shadow right up to its rim, where a
 * square would reach out of the shadow into the light. The octagon is a square of side
 * `2 a + 1` grown by a diamond of reach `r - a`. Not `round`: a square, quicker.
 */
export function closing(img: GreyImage, r: number, round = true): GreyImage {
  const { width: w, height: h } = img;
  const a = round ? Math.round(r * (Math.SQRT2 - 1)) : r;
  const spare: Uint8Array = new Uint8Array(w * h);
  const grow = (src: Uint8Array, max: boolean) => {
    let data: Uint8Array = runs(src, w, h, a, max, true);
    data = runs(data, w, h, a, max, false);
    let other = spare;
    for (let k = a; k < r; k++) {
      cross(data, other, w, h, max);
      [data, other] = [other, data];
    }
    return data.slice();
  };
  return { width: w, height: h, data: grow(grow(img.data, true), false) };
}

/** The brightest (or darkest) of each pixel and its four neighbours, into `out`. */
function cross(src: Uint8Array, out: Uint8Array, w: number, h: number, max: boolean): void {
  for (let y = 0; y < h; y++) {
    const o = y * w;
    const up = y > 0 ? o - w : o;
    const down = y < h - 1 ? o + w : o;
    for (let x = 0; x < w; x++) {
      let v = src[o + x] as number;
      const l = src[o + (x > 0 ? x - 1 : x)] as number;
      const r = src[o + (x < w - 1 ? x + 1 : x)] as number;
      const u = src[up + x] as number;
      const d = src[down + x] as number;
      if (max) {
        if (l > v) v = l;
        if (r > v) v = r;
        if (u > v) v = u;
        if (d > v) v = d;
      } else {
        if (l < v) v = l;
        if (r < v) v = r;
        if (u < v) v = u;
        if (d < v) v = d;
      }
      out[o + x] = v;
    }
  }
}

/**
 * The brightest (or darkest) within `r` pixels along each row (or column), by van Herk's and
 * Gil and Werman's method: a few steps per pixel, however far the reach. Beyond the picture's
 * edges counts as neither.
 */
function runs(
  src: Uint8Array,
  w: number,
  h: number,
  r: number,
  max: boolean,
  alongRows: boolean,
): Uint8Array {
  const out = new Uint8Array(w * h);
  const n = alongRows ? w : h;
  const lines = alongRows ? h : w;
  const step = alongRows ? 1 : w;
  const k = 2 * r + 1;
  const padded = n + 2 * r;
  const len = Math.ceil(padded / k) * k;
  const line = new Uint8Array(len);
  const fwd = new Uint8Array(len);
  const back = new Uint8Array(len);
  const neutral = max ? 0 : 255;
  for (let j = 0; j < lines; j++) {
    const start = alongRows ? j * w : j;
    line.fill(neutral);
    for (let i = 0; i < n; i++) line[r + i] = src[start + i * step] ?? neutral;
    for (let b = 0; b < len; b += k) {
      let acc = line[b] ?? neutral;
      fwd[b] = acc;
      for (let i = b + 1; i < b + k; i++) {
        const v = line[i] ?? neutral;
        acc = max ? (v > acc ? v : acc) : v < acc ? v : acc;
        fwd[i] = acc;
      }
      acc = line[b + k - 1] ?? neutral;
      back[b + k - 1] = acc;
      for (let i = b + k - 2; i >= b; i--) {
        const v = line[i] ?? neutral;
        acc = max ? (v > acc ? v : acc) : v < acc ? v : acc;
        back[i] = acc;
      }
    }
    // The window over padded places i .. i + k - 1 is centred on pixel i.
    for (let i = 0; i < n; i++) {
      const a = back[i] ?? neutral;
      const b = fwd[i + k - 1] ?? neutral;
      out[start + i * step] = max ? (a > b ? a : b) : a < b ? a : b;
    }
  }
  return out;
}

/**
 * The mat's grey level round a place in the picture (#275): the darkest large area within
 * `reach` pixels of it, so a mat lighter at one end, or a dark corner of the frame, doesn't stand
 * for the mat beside the card.
 */
export function matLevelAround(light: PaperLight, x: number, y: number, reach: number): number {
  const { blocks: img, f } = light;
  const x0 = Math.max(0, Math.floor((x - reach) / f));
  const x1 = Math.min(img.width - 1, Math.ceil((x + reach) / f));
  const y0 = Math.max(0, Math.floor((y - reach) / f));
  const y1 = Math.min(img.height - 1, Math.ceil((y + reach) / f));
  const hist = new Uint32Array(256);
  let n = 0;
  for (let by = y0; by <= y1; by++) {
    for (let bx = x0; bx <= x1; bx++) {
      const v = img.data[by * img.width + bx] as number;
      hist[v] = (hist[v] ?? 0) + 1;
      n++;
    }
  }
  return n ? percentile(hist, n, 0.05) : light.mat;
}
