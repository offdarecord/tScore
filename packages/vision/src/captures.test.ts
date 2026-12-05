import { cardProfile, type CardProfile } from '@tscore/core';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { blankReferenceFor, type BlankReference } from './blank-reference.js';
import { toGrey, type RgbaImage } from './image.js';
import { readCard, readerProfile, type ReaderProfile } from './reader.js';
import { decodeRow } from './row-decision.js';
import { syntheticCard } from './synthetic.js';
import { blankReferenceFromStraight } from './teach.js';
import { decodePng } from './test-png.js';

// Real captures (#276): blank cards and cards punched in known test patterns, with no rider
// labels or names, photographed through real cameras. Each picture has a sidecar JSON saying
// what is on it (fixtures/cards/captures/README.md). Passes with no captures in the folder.

const DIR = join(import.meta.dirname, '../../../fixtures/cards/captures');
const PRESETS = join(import.meta.dirname, '../../../presets/card-profiles');

/** What a capture's sidecar says (see the folder's README). */
interface Sidecar {
  readonly camera: string;
  readonly light: string;
  /** What the card lies on: `black`, or its shade or colour (`charcoal`, `navy`, …). */
  readonly mat: string;
  /** The card profile's id, e.g. regional-16 or tas-15. */
  readonly card: string;
  /** Per section, from section 1: the values punched (none: left blank). */
  readonly rows: readonly (readonly number[])[];
  /** Degrees clockwise to turn the picture first, as tScore's Rotate does (default 0). */
  readonly turn?: 0 | 90 | 180 | 270;
  /**
   * `read`: the card must be found and every row read right. `safe` (default): the card may
   * go to "no card" or rows to review, but no row may be read as a wrong score.
   */
  readonly expect?: 'read' | 'safe';
}

/** Why a sidecar can't be used, or null. */
function sidecarProblem(s: Partial<Sidecar>, profile: ReaderProfile | null): string | null {
  if (typeof s.camera !== 'string' || !s.camera) return 'no "camera"';
  if (typeof s.light !== 'string' || !s.light) return 'no "light"';
  if (typeof s.mat !== 'string' || !s.mat) return 'no "mat"';
  if (!profile) return `no card profile "${String(s.card)}"`;
  if (!Array.isArray(s.rows) || s.rows.length !== profile.rows) {
    return `"rows" must list all ${profile.rows} sections`;
  }
  for (const [i, row] of s.rows.entries()) {
    if (!Array.isArray(row) || row.some((v) => !profile.values.includes(v as number))) {
      return `section ${i + 1}: values must be from ${profile.values.join(', ')}`;
    }
  }
  if (s.turn !== undefined && ![0, 90, 180, 270].includes(s.turn))
    return '"turn" must be 0, 90, 180 or 270';
  if (s.expect !== undefined && s.expect !== 'read' && s.expect !== 'safe') {
    return '"expect" must be "read" or "safe"';
  }
  return null;
}

/** The picture turned clockwise by a quarter turn, `times` times. */
function turned(img: RgbaImage, times: number): RgbaImage {
  let out = img;
  for (let t = 0; t < times % 4; t++) {
    const { width: w, height: h } = out;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const from = (y * w + x) * 4;
        const to = (x * h + (h - 1 - y)) * 4;
        for (let c = 0; c < 4; c++) data[to + c] = out.data[from + c] ?? 0;
      }
    }
    out = { width: h, height: w, data };
  }
  return out;
}

/** The card type as the scan desk reads it: its profile, and its blank card when shipped. */
function deskCard(id: string): { profile: ReaderProfile; reference: BlankReference } | null {
  const card = cardProfile(id) as CardProfile | undefined;
  if (!card) return null;
  const profile = readerProfile(card);
  let reference = blankReferenceFor(profile);
  if (card.blank_image && card.grid.on_card) {
    const blank = decodePng(readFileSync(join(PRESETS, card.blank_image)));
    reference = blankReferenceFromStraight(toGrey(blank), card, profile);
  }
  return { profile, reference };
}

/** What went wrong reading a capture, or an empty list. */
function checkCapture(img: RgbaImage, sidecar: Sidecar): string[] {
  const desk = deskCard(sidecar.card);
  const problem = sidecarProblem(sidecar, desk?.profile ?? null);
  if (problem || !desk) return [`sidecar: ${problem ?? 'no card profile'}`];
  const { profile, reference } = desk;
  const r = readCard(turned(img, (sidecar.turn ?? 0) / 90), profile, reference);
  const expectRead = sidecar.expect === 'read';
  if (!r.ok) return expectRead ? [`card not read: ${r.reason}`] : [];
  const problems: string[] = [];
  r.card.rows.forEach((row, i) => {
    const punched = profile.values.map((v) => sidecar.rows[i]?.includes(v) ?? false);
    const d = decodeRow(profile.values, punched, { inverse: profile.inverseCorrections });
    const truth = d.kind === 'value' ? d.value : null;
    if (row.value !== null && row.value !== truth) {
      problems.push(`section ${i + 1}: WRONG, read ${row.value}, punched ${truth ?? d.kind}`);
    } else if (expectRead && row.value !== truth) {
      problems.push(`section ${i + 1}: sent to review (${row.flag ?? 'unsure'}), punched ${truth}`);
    }
  });
  return problems;
}

/** The captures in the folder: each picture with its sidecar. */
function captures(): { name: string; picture: string; sidecar: string | null }[] {
  if (!existsSync(DIR)) return [];
  const files = readdirSync(DIR);
  return files
    .filter((f) => ['.png', '.jpg', '.jpeg'].includes(extname(f).toLowerCase()))
    .map((f) => {
      const json = f.slice(0, -extname(f).length) + '.json';
      return {
        name: f,
        picture: join(DIR, f),
        sidecar: files.includes(json) ? join(DIR, json) : null,
      };
    });
}

describe('real captures (fixtures/cards/captures)', () => {
  const found = captures();

  it('has a sidecar for every picture, and pictures as PNG', () => {
    for (const c of found) {
      expect(
        c.sidecar,
        `${c.name} needs a sidecar ${c.name.replace(/\.\w+$/, '.json')}`,
      ).not.toBeNull();
      expect(extname(c.name).toLowerCase(), `${c.name}: save it as PNG (see the README)`).toBe(
        '.png',
      );
    }
  });

  it.each(found.filter((c) => c.sidecar && extname(c.name).toLowerCase() === '.png'))(
    'reads $name as its sidecar says',
    ({ picture, sidecar }) => {
      const meta = JSON.parse(readFileSync(sidecar as string, 'utf8')) as Sidecar;
      expect(checkCapture(decodePng(readFileSync(picture)), meta)).toEqual([]);
    },
    60_000,
  );
});

describe('checking a capture', () => {
  // A drawn card standing in for a capture, so the check itself is tested while the folder is empty.
  const rows: number[][] = Array.from({ length: 16 }, (_, i) => [[0, 1, 2, 3, 5][i % 5] ?? 0]);
  rows[3] = [];
  rows[6] = [0, 1, 2, 5]; // an inverse correction: 3
  const sidecar: Sidecar = {
    camera: 'drawn',
    light: 'even',
    mat: 'black',
    card: 'regional-16',
    rows,
    expect: 'read',
  };
  const drawn = syntheticCard({ punches: rows, angle: 4 });

  it('passes a card read as punched, turned as the sidecar says', () => {
    expect(checkCapture(drawn, sidecar)).toEqual([]);
    expect(checkCapture(turned(drawn, 3), { ...sidecar, turn: 90 })).toEqual([]);
  });

  it('fails a wrong score, and a card that must read but did not', () => {
    const wrong = rows.map((r, i) => (i === 0 ? [5] : r));
    expect(checkCapture(drawn, { ...sidecar, rows: wrong })).toEqual([
      'section 1: WRONG, read 0, punched 5',
    ]);
    const mat: RgbaImage = syntheticCard({ punches: [], at: { x: 5, y: 5 } });
    expect(checkCapture(mat, sidecar)).toEqual(['card not read: NO_CARD']);
    expect(checkCapture(mat, { ...sidecar, expect: 'safe' })).toEqual([]);
  });

  it('refuses a sidecar that does not say what is on the card', () => {
    expect(checkCapture(drawn, { ...sidecar, rows: rows.slice(1) })).toEqual([
      'sidecar: "rows" must list all 16 sections',
    ]);
    expect(checkCapture(drawn, { ...sidecar, mat: '' })).toEqual(['sidecar: no "mat"']);
    expect(checkCapture(drawn, { ...sidecar, card: 'nope' })).toEqual([
      'sidecar: no card profile "nope"',
    ]);
  });

  it('reads against the shipped blank card, as the scan desk does', () => {
    const tas = deskCard('tas-15');
    expect(tas?.profile.rows).toBe(15);
    // Its printed digits make some of the blank's cells darker than plain paper.
    expect(Math.min(...(tas?.reference.levels ?? [1]))).toBeLessThan(0.8);
  });

  it('reads PNG files', () => {
    // A 2 × 2 RGB PNG, its rows filtered two ways: red, blue; green, white.
    const chunk = (name: string, body: Uint8Array) => {
      const head = Buffer.alloc(8);
      head.writeUInt32BE(body.length);
      head.write(name, 4, 'latin1');
      return Buffer.concat([head, body, Buffer.alloc(4)]); // the checksum isn't checked
    };
    const ihdr = Buffer.from([0, 0, 0, 2, 0, 0, 0, 2, 8, 2, 0, 0, 0]);
    const rows = [1, 255, 0, 0, 1, 0, 255, 2, 1, 255, 0, 255, 255, 0];
    const png = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk('IHDR', ihdr),
      chunk('IDAT', deflateSync(Buffer.from(rows))),
      chunk('IEND', new Uint8Array()),
    ]);
    const img = decodePng(png);
    expect([img.width, img.height]).toEqual([2, 2]);
    expect([...img.data]).toEqual([
      255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 255, 255, 255, 255, 255,
    ]);
    expect(() => decodePng(Buffer.from('not a png'))).toThrow(/not a PNG/);
  });
});
