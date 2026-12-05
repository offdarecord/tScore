/**
 * A camera simulator for the camera-variety bench (#276): a drawn card's picture, put through
 * what a document camera does to it on the way to tScore. Each camera setting is a list of
 * steps (tone curves, local tone mapping, colour cast, sharpening, texture, noise, JPEG, blur,
 * shadow, glare, size, rotation and tilt), applied in order, so they can be used alone or
 * combined. Seeded: the same picture, setting and seed always give the same result.
 *
 * Bench and tests only; the app never uses it. Invented pictures only.
 */
import { homography, project } from './corners.js';
import type { RgbaImage } from './image.js';

/** One thing a camera does to its picture. Grey levels are 0–255; sizes are in pixels. */
export type CameraStep =
  /**
   * A tone curve through these (in, out) points, straight between them, applied to each
   * colour. Lifts blacks when the darkest points map high (the column then shows grey).
   */
  | { readonly kind: 'curve'; readonly points: readonly (readonly [number, number])[] }
  /** Gamma (above 1 darkens the mid-tones) and contrast about mid-grey (1 = unchanged). */
  | { readonly kind: 'gamma'; readonly gamma: number; readonly contrast?: number }
  /**
   * Local tone mapping (WDR, HDR): each point is pulled towards mid-grey by its neighbourhood's
   * brightness, `strength` of the way, over about `radius` pixels. Dark areas beside bright
   * ones are lifted, with halos along the edges.
   */
  | { readonly kind: 'local-tone'; readonly radius: number; readonly strength: number }
  /** White balance off: each colour multiplied by its gain. */
  | { readonly kind: 'colour'; readonly gains: readonly [number, number, number] }
  /** Sharpening (an unsharp mask): halos of `amount` along every edge, `radius` pixels wide. */
  | { readonly kind: 'sharpen'; readonly radius: number; readonly amount: number }
  /**
   * A fine honeycomb texture, as a camera's sharpening and noise reduction leave on dark
   * areas: up to `depth` grey levels, every `period` pixels, fading out by `below` grey. A
   * period near 2 pixels beats with the pixel grid: moiré.
   */
  | {
      readonly kind: 'honeycomb';
      readonly period: number;
      readonly depth: number;
      readonly below: number;
    }
  /** Random noise: grey (the same on every colour) and colour (each colour its own). */
  | { readonly kind: 'noise'; readonly grey: number; readonly colour?: number }
  /** JPEG compression at this quality (1–100): 8 × 8 blocks, colour at half size. */
  | { readonly kind: 'jpeg'; readonly quality: number }
  /** Out of focus: a blur about `sigma` pixels across. */
  | { readonly kind: 'blur'; readonly sigma: number }
  /** Moved while the picture was taken: smeared `length` pixels at `angle` degrees. */
  | { readonly kind: 'motion'; readonly length: number; readonly angle: number }
  /**
   * A shadow. `soft`: the light falls off smoothly across the whole picture, by `depth` at the
   * far side. Otherwise a hard-edged shadow (a hand, a lamp's arm) covers the picture beyond a
   * straight edge through `at` (a fraction of the frame) at `angle` degrees, letting through
   * 1 − `depth` of the light, its edge `edge` pixels wide.
   */
  | {
      readonly kind: 'shadow';
      readonly soft: boolean;
      readonly depth: number;
      readonly angle: number;
      readonly at?: { readonly x: number; readonly y: number };
      readonly edge?: number;
    }
  /**
   * Glare: a bright spot at `at` (a fraction of the frame), `radius` pixels, up to `add` grey.
   * `stretch` draws it out into a streak that many times as long, at `angle` degrees (a glossy
   * card's reflection).
   */
  | {
      readonly kind: 'glare';
      readonly at: { readonly x: number; readonly y: number };
      readonly radius: number;
      readonly add: number;
      readonly stretch?: number;
      readonly angle?: number;
    }
  /** A patch clipped to pure white (255): the sensor full, nothing of the card left. */
  | {
      readonly kind: 'clip';
      readonly at: { readonly x: number; readonly y: number };
      readonly radius: number;
    }
  /** A smaller picture: `factor` of the size (each pixel the average of those it covers). */
  | { readonly kind: 'scale'; readonly factor: number }
  /** The picture turned `degrees` clockwise about its middle; the corners show `fill`. */
  | { readonly kind: 'rotate'; readonly degrees: number; readonly fill?: number }
  /**
   * A camera that isn't square to the card: the top of the picture `share` narrower than the
   * bottom (negative: wider), as a keystone.
   */
  | { readonly kind: 'tilt'; readonly share: number; readonly fill?: number };

/** A named camera setting: what it stands for, and its steps in order. */
export interface CameraSetting {
  readonly name: string;
  /** Which family of camera behaviour it belongs to, for the report. */
  readonly family?: string;
  readonly steps: readonly CameraStep[];
}

/** A picture being worked on: red, green and blue as floats, row by row. */
interface Planes {
  readonly width: number;
  readonly height: number;
  readonly rgb: Float32Array;
}

/** A small, repeatable random number generator (mulberry32). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A normally distributed random number (mean 0, spread 1). */
function gaussian(rand: () => number): number {
  const u = Math.max(1e-12, rand());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

const clamp = (x: number, lo = 0, hi = 255) => (x < lo ? lo : x > hi ? hi : x);

/** The picture through a camera setting. */
export function simulateCamera(img: RgbaImage, setting: CameraSetting, seed = 1): RgbaImage {
  let p = toPlanes(img);
  const rand = random(seed * 2654435761);
  for (const step of setting.steps) p = apply(p, step, rand);
  return fromPlanes(p);
}

function toPlanes(img: RgbaImage): Planes {
  const rgb = new Float32Array(img.width * img.height * 3);
  for (let i = 0, j = 0; j < rgb.length; i += 4, j += 3) {
    rgb[j] = img.data[i] ?? 0;
    rgb[j + 1] = img.data[i + 1] ?? 0;
    rgb[j + 2] = img.data[i + 2] ?? 0;
  }
  return { width: img.width, height: img.height, rgb };
}

function fromPlanes(p: Planes): RgbaImage {
  const data = new Uint8ClampedArray(p.width * p.height * 4);
  for (let i = 0, j = 0; j < p.rgb.length; i += 4, j += 3) {
    data[i] = Math.round(p.rgb[j] ?? 0);
    data[i + 1] = Math.round(p.rgb[j + 1] ?? 0);
    data[i + 2] = Math.round(p.rgb[j + 2] ?? 0);
    data[i + 3] = 255;
  }
  return { width: p.width, height: p.height, data };
}

function apply(p: Planes, step: CameraStep, rand: () => number): Planes {
  switch (step.kind) {
    case 'curve':
      return perValue(p, curveOf(step.points));
    case 'gamma': {
      const c = step.contrast ?? 1;
      return perValue(p, (v) => clamp(128 + (255 * (v / 255) ** step.gamma - 128) * c));
    }
    case 'local-tone':
      return localTone(p, step.radius, step.strength);
    case 'colour':
      return mapPixels(p, (rgb) => rgb.map((v, c) => clamp(v * (step.gains[c] ?? 1))));
    case 'sharpen':
      return sharpen(p, step.radius, step.amount);
    case 'honeycomb':
      return honeycomb(p, step.period, step.depth, step.below);
    case 'noise':
      return noise(p, step.grey, step.colour ?? 0, rand);
    case 'jpeg':
      return jpeg(p, step.quality);
    case 'blur':
      return mapChannels(p, (plane) => gaussianBlur(plane, p.width, p.height, step.sigma));
    case 'motion':
      return motion(p, step.length, step.angle);
    case 'shadow':
      return shadow(p, step);
    case 'glare':
      return glare(p, step);
    case 'clip': {
      const cx = step.at.x * p.width;
      const cy = step.at.y * p.height;
      return mapPixels(p, (rgb, i) => {
        const r = Math.hypot((i % p.width) - cx, Math.floor(i / p.width) - cy);
        // A soft rim a couple of pixels wide, pure white inside.
        const t = clamp((step.radius - r) / 2 + 0.5, 0, 1);
        return rgb.map((v) => v + (255 - v) * t);
      });
    }
    case 'scale':
      return scale(p, step.factor);
    case 'rotate':
      return rotate(p, step.degrees, step.fill);
    case 'tilt':
      return tilt(p, step.share, step.fill);
  }
}

/** Each value through a function (the same for every colour). */
function perValue(p: Planes, f: (v: number) => number): Planes {
  const table = new Float32Array(256);
  for (let v = 0; v < 256; v++) table[v] = f(v);
  const rgb = new Float32Array(p.rgb.length);
  for (let i = 0; i < rgb.length; i++) {
    // Between table entries, straight-line.
    const v = clamp(p.rgb[i] ?? 0);
    const lo = Math.floor(v);
    const hi = Math.min(255, lo + 1);
    rgb[i] = (table[lo] ?? 0) + ((table[hi] ?? 0) - (table[lo] ?? 0)) * (v - lo);
  }
  return { ...p, rgb };
}

function curveOf(points: readonly (readonly [number, number])[]): (v: number) => number {
  const pts = [...points].sort((a, b) => a[0] - b[0]);
  return (v) => {
    const first = pts[0];
    const last = pts[pts.length - 1];
    if (!first || !last) return v;
    if (v <= first[0]) return clamp(first[1]);
    if (v >= last[0]) return clamp(last[1]);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      if (a && b && v <= b[0]) return clamp(a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]));
    }
    return v;
  };
}

function mapPixels(p: Planes, f: (rgb: [number, number, number], i: number) => number[]): Planes {
  const rgb = new Float32Array(p.rgb.length);
  for (let i = 0; i < rgb.length; i += 3) {
    const out = f([p.rgb[i] ?? 0, p.rgb[i + 1] ?? 0, p.rgb[i + 2] ?? 0], i / 3);
    rgb[i] = out[0] ?? 0;
    rgb[i + 1] = out[1] ?? 0;
    rgb[i + 2] = out[2] ?? 0;
  }
  return { ...p, rgb };
}

/** Each colour as its own plane, through a function, and back. */
function mapChannels(p: Planes, f: (plane: Float32Array) => Float32Array): Planes {
  const n = p.width * p.height;
  const rgb = new Float32Array(p.rgb.length);
  for (let c = 0; c < 3; c++) {
    const plane = new Float32Array(n);
    for (let i = 0; i < n; i++) plane[i] = p.rgb[i * 3 + c] ?? 0;
    const out = f(plane);
    for (let i = 0; i < n; i++) rgb[i * 3 + c] = out[i] ?? 0;
  }
  return { ...p, rgb };
}

function luma(p: Planes): Float32Array {
  const n = p.width * p.height;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] =
      (p.rgb[i * 3] ?? 0) * 0.299 +
      (p.rgb[i * 3 + 1] ?? 0) * 0.587 +
      (p.rgb[i * 3 + 2] ?? 0) * 0.114;
  }
  return out;
}

/** A box blur `r` pixels each way, along rows then columns (edges repeat). */
function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r < 1) return src;
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const pass = (
    from: Float32Array,
    to: Float32Array,
    n: number,
    lines: number,
    stride: number,
    step: number,
  ) => {
    for (let l = 0; l < lines; l++) {
      const base = l * stride;
      let sum = 0;
      for (let k = -r; k <= r; k++) sum += from[base + clampI(k, n) * step] ?? 0;
      for (let k = 0; k < n; k++) {
        to[base + k * step] = sum / (2 * r + 1);
        sum +=
          (from[base + clampI(k + r + 1, n) * step] ?? 0) -
          (from[base + clampI(k - r, n) * step] ?? 0);
      }
    }
  };
  pass(src, tmp, w, h, w, 1);
  pass(tmp, out, h, w, 1, w);
  return out;
}

const clampI = (k: number, n: number) => (k < 0 ? 0 : k >= n ? n - 1 : k);

/** About a Gaussian blur of spread `sigma`: three box blurs. */
function gaussianBlur(src: Float32Array, w: number, h: number, sigma: number): Float32Array {
  if (sigma <= 0) return src;
  // Three boxes of radius r have variance 3 · ((2r + 1)² − 1) / 12.
  const r = Math.max(1, Math.round((Math.sqrt(4 * sigma * sigma + 1) - 1) / 2));
  return boxBlur(boxBlur(boxBlur(src, w, h, r), w, h, r), w, h, r);
}

function localTone(p: Planes, radius: number, strength: number): Planes {
  const around = gaussianBlur(luma(p), p.width, p.height, radius);
  return mapPixels(p, (rgb, i) => {
    const lift = strength * (128 - (around[i] ?? 0));
    return rgb.map((v) => clamp(v + lift));
  });
}

function sharpen(p: Planes, radius: number, amount: number): Planes {
  return mapChannels(p, (plane) => {
    const soft = gaussianBlur(plane, p.width, p.height, radius);
    const out = new Float32Array(plane.length);
    for (let i = 0; i < plane.length; i++) {
      const v = plane[i] ?? 0;
      out[i] = clamp(v + amount * (v - (soft[i] ?? 0)));
    }
    return out;
  });
}

function honeycomb(p: Planes, period: number, depth: number, below: number): Planes {
  const k = (2 * Math.PI) / period;
  const dirs = [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3].map((a) => [Math.cos(a), Math.sin(a)]);
  const y = luma(p);
  return mapPixels(p, (rgb, i) => {
    const dark = Math.max(0, 1 - (y[i] ?? 0) / below);
    if (dark === 0) return rgb;
    const px = i % p.width;
    const py = Math.floor(i / p.width);
    let pattern = 0;
    for (const [dx, dy] of dirs) pattern += Math.cos(k * (px * (dx ?? 0) + py * (dy ?? 0)));
    const add = (depth * pattern * dark) / 3;
    return rgb.map((v) => clamp(v + add));
  });
}

function noise(p: Planes, grey: number, colour: number, rand: () => number): Planes {
  return mapPixels(p, (rgb) => {
    const g = gaussian(rand) * grey;
    return rgb.map((v) => clamp(v + g + (colour ? gaussian(rand) * colour : 0)));
  });
}

/** The standard JPEG quantisation tables (luma, chroma), scaled for a quality as libjpeg does. */
const LUMA_Q = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56,
  14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113,
  92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99,
];
const CHROMA_Q = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99,
  47, 66, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
];

function qualityTable(base: readonly number[], quality: number): Float32Array {
  const q = clamp(quality, 1, 100);
  const s = q < 50 ? 5000 / q : 200 - 2 * q;
  return Float32Array.from(base, (b) => clamp(Math.floor((b * s + 50) / 100), 1, 255));
}

/** The 8-point DCT's basis: COS[x * 8 + u] = c(u) · cos((2x + 1) u π / 16). */
const COS = (() => {
  const t = new Float32Array(64);
  for (let x = 0; x < 8; x++) {
    for (let u = 0; u < 8; u++) {
      const c = u === 0 ? Math.SQRT1_2 : 1;
      t[x * 8 + u] = (c / 2) * Math.cos(((2 * x + 1) * u * Math.PI) / 16);
    }
  }
  return t;
})();

/** One plane through JPEG's lossy part: 8 × 8 DCT, quantise, and back. */
function jpegPlane(src: Float32Array, w: number, h: number, table: Float32Array): Float32Array {
  const out = new Float32Array(src.length);
  const block = new Float32Array(64);
  const tmp = new Float32Array(64);
  for (let by = 0; by < h; by += 8) {
    for (let bx = 0; bx < w; bx += 8) {
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          block[y * 8 + x] = (src[clampI(by + y, h) * w + clampI(bx + x, w)] ?? 0) - 128;
        }
      }
      // Forward DCT, rows then columns.
      for (let y = 0; y < 8; y++) {
        for (let u = 0; u < 8; u++) {
          let s = 0;
          for (let x = 0; x < 8; x++) s += (block[y * 8 + x] ?? 0) * (COS[x * 8 + u] ?? 0);
          tmp[y * 8 + u] = s;
        }
      }
      for (let u = 0; u < 8; u++) {
        for (let v = 0; v < 8; v++) {
          let s = 0;
          for (let y = 0; y < 8; y++) s += (tmp[y * 8 + u] ?? 0) * (COS[y * 8 + v] ?? 0);
          const q = table[v * 8 + u] ?? 1;
          block[v * 8 + u] = Math.round(s / q) * q;
        }
      }
      // Inverse DCT, columns then rows.
      for (let u = 0; u < 8; u++) {
        for (let y = 0; y < 8; y++) {
          let s = 0;
          for (let v = 0; v < 8; v++) s += (block[v * 8 + u] ?? 0) * (COS[y * 8 + v] ?? 0);
          tmp[y * 8 + u] = s;
        }
      }
      for (let y = 0; y < 8 && by + y < h; y++) {
        for (let x = 0; x < 8 && bx + x < w; x++) {
          let s = 0;
          for (let u = 0; u < 8; u++) s += (tmp[y * 8 + u] ?? 0) * (COS[x * 8 + u] ?? 0);
          out[(by + y) * w + bx + x] = s + 128;
        }
      }
    }
  }
  return out;
}

function jpeg(p: Planes, quality: number): Planes {
  const { width: w, height: h } = p;
  const n = w * h;
  const Y = new Float32Array(n);
  const cb = new Float32Array(n);
  const cr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = p.rgb[i * 3] ?? 0;
    const g = p.rgb[i * 3 + 1] ?? 0;
    const b = p.rgb[i * 3 + 2] ?? 0;
    Y[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    cb[i] = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    cr[i] = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  }
  // Colour at half size each way (4:2:0), as cameras send it.
  const hw = Math.ceil(w / 2);
  const hh = Math.ceil(h / 2);
  const half = (plane: Float32Array) => {
    const out = new Float32Array(hw * hh);
    for (let y = 0; y < hh; y++) {
      for (let x = 0; x < hw; x++) {
        let s = 0;
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ] as const) {
          s += plane[clampI(2 * y + dy, h) * w + clampI(2 * x + dx, w)] ?? 0;
        }
        out[y * hw + x] = s / 4;
      }
    }
    return out;
  };
  const lumaQ = qualityTable(LUMA_Q, quality);
  const chromaQ = qualityTable(CHROMA_Q, quality);
  const y2 = jpegPlane(Y, w, h, lumaQ);
  const cb2 = jpegPlane(half(cb), hw, hh, chromaQ);
  const cr2 = jpegPlane(half(cr), hw, hh, chromaQ);
  const rgb = new Float32Array(p.rgb.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const j = (y >> 1) * hw + (x >> 1);
      const yy = y2[i] ?? 0;
      const b = (cb2[j] ?? 128) - 128;
      const r = (cr2[j] ?? 128) - 128;
      rgb[i * 3] = clamp(yy + 1.402 * r);
      rgb[i * 3 + 1] = clamp(yy - 0.344136 * b - 0.714136 * r);
      rgb[i * 3 + 2] = clamp(yy + 1.772 * b);
    }
  }
  return { ...p, rgb };
}

/** A colour's value at a point, between pixels; outside the picture, `fill`. */
function at(p: Planes, x: number, y: number, c: number, fill: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 >= p.width - 1 || y0 >= p.height - 1) return fill;
  const fx = x - x0;
  const fy = y - y0;
  const i = (y0 * p.width + x0) * 3 + c;
  const row = p.width * 3;
  const d = p.rgb;
  const top = (d[i] ?? 0) * (1 - fx) + (d[i + 3] ?? 0) * fx;
  const bottom = (d[i + row] ?? 0) * (1 - fx) + (d[i + row + 3] ?? 0) * fx;
  return top * (1 - fy) + bottom * fy;
}

function motion(p: Planes, length: number, angle: number): Planes {
  const a = (angle * Math.PI) / 180;
  const steps = Math.max(2, Math.ceil(length));
  const offsets = Array.from({ length: steps + 1 }, (_, k) => (k / steps - 0.5) * length);
  return mapPixels(p, (rgb, i) => {
    const x = i % p.width;
    const y = Math.floor(i / p.width);
    return rgb.map((v, c) => {
      let s = 0;
      for (const o of offsets) s += at(p, x + o * Math.cos(a), y + o * Math.sin(a), c, v);
      return s / offsets.length;
    });
  });
}

function shadow(p: Planes, step: Extract<CameraStep, { kind: 'shadow' }>): Planes {
  const a = (step.angle * Math.PI) / 180;
  const nx = Math.cos(a);
  const ny = Math.sin(a);
  const cx = (step.at?.x ?? 0.5) * p.width;
  const cy = (step.at?.y ?? 0.5) * p.height;
  // How far across the picture the light runs, along the shadow's direction.
  const reach = Math.abs(nx) * p.width + Math.abs(ny) * p.height;
  const edge = Math.max(0.5, step.edge ?? 2);
  return mapPixels(p, (rgb, i) => {
    const x = i % p.width;
    const y = Math.floor(i / p.width);
    const d = (x - cx) * nx + (y - cy) * ny;
    let light: number;
    if (step.soft) {
      const t = clamp(d / reach + 0.5, 0, 1);
      light = 1 - step.depth * t * t * (3 - 2 * t);
    } else {
      const t = clamp(d / edge + 0.5, 0, 1);
      light = 1 - step.depth * t;
    }
    return rgb.map((v) => v * light);
  });
}

function glare(p: Planes, step: Extract<CameraStep, { kind: 'glare' }>): Planes {
  const cx = step.at.x * p.width;
  const cy = step.at.y * p.height;
  const a = ((step.angle ?? 0) * Math.PI) / 180;
  const long = step.radius * (step.stretch ?? 1);
  return mapPixels(p, (rgb, i) => {
    const dx = (i % p.width) - cx;
    const dy = Math.floor(i / p.width) - cy;
    const along = dx * Math.cos(a) + dy * Math.sin(a);
    const across = -dx * Math.sin(a) + dy * Math.cos(a);
    const r2 = (along / long) ** 2 + (across / step.radius) ** 2;
    const g = step.add * Math.exp(-r2 / 2);
    return rgb.map((v) => clamp(v + g));
  });
}

function scale(p: Planes, factor: number): Planes {
  if (factor >= 1) return p;
  const w = Math.max(1, Math.round(p.width * factor));
  const h = Math.max(1, Math.round(p.height * factor));
  const rgb = new Float32Array(w * h * 3);
  const fx = p.width / w;
  const fy = p.height / h;
  // Each new pixel: the average of the old pixels it covers (area-weighted).
  for (let y = 0; y < h; y++) {
    const y0 = y * fy;
    const y1 = y0 + fy;
    for (let x = 0; x < w; x++) {
      const x0 = x * fx;
      const x1 = x0 + fx;
      const sum = [0, 0, 0];
      let total = 0;
      for (let sy = Math.floor(y0); sy < Math.min(p.height, Math.ceil(y1)); sy++) {
        const wy = Math.min(y1, sy + 1) - Math.max(y0, sy);
        for (let sx = Math.floor(x0); sx < Math.min(p.width, Math.ceil(x1)); sx++) {
          const wgt = wy * (Math.min(x1, sx + 1) - Math.max(x0, sx));
          const i = (sy * p.width + sx) * 3;
          for (let c = 0; c < 3; c++) sum[c] = (sum[c] ?? 0) + (p.rgb[i + c] ?? 0) * wgt;
          total += wgt;
        }
      }
      for (let c = 0; c < 3; c++) rgb[(y * w + x) * 3 + c] = (sum[c] ?? 0) / total;
    }
  }
  return { width: w, height: h, rgb };
}

/** The picture's corner, as what lies beyond it when it is turned or tilted. */
function corner(p: Planes, c: number): number {
  return p.rgb[c] ?? 0;
}

function resample(
  p: Planes,
  from: (x: number, y: number) => { x: number; y: number },
  fill?: number,
): Planes {
  return mapPixels(p, (_rgb, i) => {
    const x = i % p.width;
    const y = Math.floor(i / p.width);
    const s = from(x + 0.5, y + 0.5);
    return [0, 1, 2].map((c) => at(p, s.x - 0.5, s.y - 0.5, c, fill ?? corner(p, c)));
  });
}

function rotate(p: Planes, degrees: number, fill?: number): Planes {
  const a = (degrees * Math.PI) / 180;
  const cx = p.width / 2;
  const cy = p.height / 2;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  // Each output point comes from the input point turned back.
  return resample(
    p,
    (x, y) => ({
      x: cx + (x - cx) * cos + (y - cy) * sin,
      y: cy - (x - cx) * sin + (y - cy) * cos,
    }),
    fill,
  );
}

function tilt(p: Planes, share: number, fill?: number): Planes {
  const { width: w, height: h } = p;
  const inset = (share * w) / 4;
  // The picture's corners go to a keystone: top narrower by `share`, bottom wider by as much.
  const from = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const to = [
    { x: inset, y: 0 },
    { x: w - inset, y: 0 },
    { x: w + inset, y: h },
    { x: -inset, y: h },
  ];
  const back = homography(to, from);
  if (!back) return p;
  return resample(p, (x, y) => project(back, { x, y }), fill);
}
