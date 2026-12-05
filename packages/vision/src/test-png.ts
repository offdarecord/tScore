/**
 * A small PNG reader for tests in Node (the app decodes pictures in the browser): 8-bit grey,
 * grey and alpha, RGB, RGBA and palette pictures, not interlaced. Enough for the real captures
 * (`fixtures/cards/captures/`) and the built-in blank cards.
 */
import { inflateSync } from 'node:zlib';
import type { RgbaImage } from './image.js';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The picture in a PNG file's bytes. Throws, saying why, on one it can't read. */
export function decodePng(bytes: Uint8Array): RgbaImage {
  if (!SIGNATURE.every((b, i) => bytes[i] === b)) throw new Error('not a PNG file');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0;
  let height = 0;
  let depth = 0;
  let type = 0;
  let palette: Uint8Array | null = null;
  const data: Uint8Array[] = [];
  for (let at = 8; at + 8 <= bytes.length;) {
    const length = view.getUint32(at);
    const name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
    const body = bytes.subarray(at + 8, at + 8 + length);
    if (name === 'IHDR') {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      depth = body[8] ?? 0;
      type = body[9] ?? 0;
      if ((body[12] ?? 0) !== 0) throw new Error('interlaced PNGs are not supported');
    } else if (name === 'PLTE') palette = body;
    else if (name === 'IDAT') data.push(body);
    else if (name === 'IEND') break;
    at += 12 + length;
  }
  if (depth !== 8) throw new Error(`only 8-bit PNGs are supported (this one is ${depth}-bit)`);
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[type];
  if (!channels) throw new Error(`PNG colour type ${type} is not supported`);
  if (type === 3 && !palette) throw new Error('a palette PNG without its palette');
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const pixels = new Uint8Array(stride * height);
  // Undo each row's filter.
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)] ?? 0;
    const src = y * (stride + 1) + 1;
    const row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? (pixels[row + x - channels] ?? 0) : 0;
      const b = y > 0 ? (pixels[row - stride + x] ?? 0) : 0;
      const c = x >= channels && y > 0 ? (pixels[row - stride + x - channels] ?? 0) : 0;
      const v = raw[src + x] ?? 0;
      let out: number;
      if (filter === 0) out = v;
      else if (filter === 1) out = v + a;
      else if (filter === 2) out = v + b;
      else if (filter === 3) out = v + ((a + b) >> 1);
      else {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        out = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      }
      pixels[row + x] = out & 255;
    }
  }
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const p = i * channels;
    let rgb: [number, number, number];
    let alpha = 255;
    if (type === 3) {
      const k = (pixels[p] ?? 0) * 3;
      rgb = [palette?.[k] ?? 0, palette?.[k + 1] ?? 0, palette?.[k + 2] ?? 0];
    } else if (channels <= 2) {
      const g = pixels[p] ?? 0;
      rgb = [g, g, g];
      if (channels === 2) alpha = pixels[p + 1] ?? 255;
    } else {
      rgb = [pixels[p] ?? 0, pixels[p + 1] ?? 0, pixels[p + 2] ?? 0];
      if (channels === 4) alpha = pixels[p + 3] ?? 255;
    }
    rgba.set([...rgb, alpha], i * 4);
  }
  return { width, height, data: rgba };
}
