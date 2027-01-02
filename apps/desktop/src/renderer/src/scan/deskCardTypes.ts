/**
 * The card types the scan desk reads (#150): every type the event accepts that this laptop has,
 * each with the blank card its cells are read against. Each card is read as the accepted type
 * its layout matches; when two match equally, the event's default wins.
 *
 * Kept apart from the screen so it can be tested on drawn cards.
 */
import { canonicalCardType, lookAlikesOf, lookAlikeSets, type CardProfile } from '@tscore/core';
import {
  blankReferenceFor,
  blankReferenceFromStraight,
  cardPrint,
  outlined,
  readCardByPrint,
  readCard,
  readCardFromCorners,
  readerProfile,
  type BlankReference,
  type CardCorners,
  type CardPrint,
  type CardReading,
  type GreyImage,
  type Outlined,
  type ReaderProfile,
  type ReadOptions,
  type ReadResult,
  type RgbaImage,
} from '@tscore/vision';
import { builtInBlankUrl } from '../cards/builtInBlanks';

/** A card type the desk can read: its profile, the reader's view of it, and its blank card. */
export interface DeskReader {
  readonly profile: CardProfile;
  /** Shipped with tScore. Otherwise added on this laptop. */
  readonly builtIn: boolean;
  readonly reader: ReaderProfile;
  readonly reference: BlankReference;
  /** A card with no black column: its print, to find it by (#130). Null when it can't be. */
  readonly print: CardPrint | null;
}

/** A reading, and the card type it was read as. */
export interface TypedReading {
  readonly card: CardReading;
  readonly type: DeskReader;
}

/** Each card type tried on a frame, with its result: `ok` or the reason (#203). */
export type Tried = readonly { readonly cardType: string; readonly result: string }[];

export type TypedResult =
  | { readonly ok: true; readonly reading: TypedReading }
  | (Extract<ReadResult, { ok: false }> & { readonly tried?: Tried });

/**
 * The desk's view of a card type. Whether its clear cards save by themselves is the desk's
 * choice (automatic saving), the same for every card type. Its cells are read against
 * its blank card when it has one (`blank`, the straightened picture kept with it, or shipped with
 * a built-in type, #241); the regional card against its drawn blank. Null when the camera can't
 * read this type.
 */
export function deskReader(
  profile: CardProfile,
  builtIn: boolean,
  blank: GreyImage | null,
  gates = false,
): DeskReader | null {
  const p = profile;
  let reader: ReaderProfile;
  try {
    reader = readerProfile(p);
  } catch {
    return null; // A locator the camera can't use yet: Manual entry only.
  }
  // A gate trial (ADR 0018): every punched gate counts, with no corrections.
  if (gates) reader = { ...reader, sumMarks: true, inverseCorrections: false };
  let reference = blankReferenceFor(reader);
  let print: CardPrint | null = null;
  if (blank && p.grid.on_card) {
    try {
      reference = blankReferenceFromStraight(blank, p, reader);
      if (p.locator === 'card-edges') print = cardPrint(blank, p);
    } catch {
      // A picture that can't be used: read against plain paper, and a person confirms anyway.
    }
  }
  return { profile: p, builtIn, reader, reference, print };
}

/**
 * How well a reading fits its card type: the share of its rows read cleanly (a score, or plainly
 * empty). A card read with the wrong layout has printing and lines where the cells should be, so
 * fewer of its rows read cleanly. (A card with another number of rows is read with its own count,
 * and loses to a type with that count: see {@link chooseReading}.)
 */
export function fit(card: CardReading): number {
  const clean = card.rows.filter((r) => r.flag === undefined || r.flag === 'NO_PUNCH').length;
  return card.rows.length ? clean / card.rows.length : 0;
}

/** Whether a card was read with its type's own number of rows, not another read from the card. */
export function ownRows(r: TypedReading): boolean {
  return r.card.rows.length === r.type.profile.rows;
}

/**
 * The best reading: one read with its type's own number of rows before one whose row count was
 * read from the card (#186), then the one that fits its type best; when two are equal, the
 * earlier type in the list (the desk lists the event's default first).
 */
export function chooseReading(readings: readonly TypedReading[]): TypedReading | null {
  let best: TypedReading | null = null;
  const better = (r: TypedReading, b: TypedReading) =>
    ownRows(r) !== ownRows(b) ? ownRows(r) : fit(r.card) > fit(b.card);
  for (const r of readings) if (!best || better(r, best)) best = r;
  return best;
}

/** The most useful reason a card wasn't read, as the reader ranks them. */
const RANK: Record<Extract<ReadResult, { ok: false }>['reason'], number> = {
  NO_CARD: 1,
  TOO_SMALL: 2,
  TILTED: 2,
  UNSURE: 2,
  CARD_CUT_OFF: 3,
};

/**
 * Read as each type in turn and keep the best. A reading that fits its type perfectly can't be
 * beaten, and the earlier type wins a tie, so the rest aren't tried: a card of the event's default
 * type costs one read, as when the event had one card type.
 */
function pick(types: readonly DeskReader[], read: (type: DeskReader) => ReadResult): TypedResult {
  const results: { result: ReadResult; type: DeskReader }[] = [];
  for (const type of types) {
    const result = read(type);
    results.push({ result, type });
    if (result.ok && fit(result.card) === 1 && ownRows({ card: result.card, type })) break;
  }
  const readings = results.flatMap(({ result, type }) =>
    result.ok ? [{ card: result.card, type }] : [],
  );
  const best = chooseReading(readings);
  if (best) return { ok: true, reading: best };
  let worst: Extract<ReadResult, { ok: false }>['reason'] = 'NO_CARD';
  for (const { result } of results) {
    if (!result.ok && RANK[result.reason] > RANK[worst]) worst = result.reason;
  }
  const tried = results.map(({ result, type }) => ({
    cardType: type.profile.id,
    result: result.ok ? 'ok' : result.reason,
  }));
  return { ok: false, reason: worst, tried };
}

/**
 * The card types a card can be found by itself with: those with a black section column first,
 * as they're quicker to look for, then those found by their outline and print (#130).
 */
export function selfFinding(types: readonly DeskReader[]): DeskReader[] {
  return [
    ...types.filter((t) => t.profile.locator === 'black-column'),
    ...types.filter((t) => t.print),
  ];
}

/** The event's card types the camera reads that it could take for each other, in sets (#658). */
export function lookAlikeTypes(types: readonly DeskReader[]): CardProfile[][] {
  return lookAlikeSets(selfFinding(types).map((t) => t.profile));
}

/**
 * The names of the event's other card types a card read as this one could be (#658). Such a card
 * never saves by itself: read as the wrong type, its rows can all look clear.
 */
export function couldAlsoBe(type: DeskReader, types: readonly DeskReader[]): string[] {
  return lookAlikesOf(
    type.profile,
    types.map((t) => t.profile),
  ).map((p) => p.name);
}

/**
 * Read a frame as each card type the camera can find, and keep the best fit. `options`:
 * the full-resolution picture, for a card small in the frame (#206). `looks`: the way the desk
 * last found each card type's column, by type id, tried first and kept up to date (#444).
 */
export function readAsAccepted(
  frame: RgbaImage,
  types: readonly DeskReader[],
  options: ReadOptions = {},
  looks?: Map<string, number>,
): TypedResult {
  let picture: Outlined | null = null;
  return pick(selfFinding(types), (type) => {
    if (type.print) {
      picture ??= outlined(frame);
      return readCardByPrint(picture, type.print, type.profile, type.reader, type.reference);
    }
    // The way this desk last found this card type's column, tried first (#444).
    const lookFirst = looks?.get(type.profile.id);
    const r = readCard(frame, type.reader, type.reference, {
      ...options,
      ...(lookFirst !== undefined && { lookFirst }),
    });
    if (r.ok && r.card.look !== undefined) looks?.set(type.profile.id, r.card.look);
    return r;
  });
}

/** Read a card from the corners the desk marked, as each card type that can be, and keep the best. */
export function readCornersAsAccepted(
  frame: RgbaImage,
  corners: CardCorners,
  types: readonly DeskReader[],
): TypedResult {
  // Corners place the grid by the card's edges, so the card's shape tells the types apart: the
  // types whose size is nearest the marked card's are tried first (the default first among equals).
  const side = (p: { x: number; y: number }, q: { x: number; y: number }) =>
    Math.hypot(p.x - q.x, p.y - q.y);
  const shape =
    (side(corners.topLeft, corners.bottomLeft) + side(corners.topRight, corners.bottomRight)) /
    (side(corners.topLeft, corners.topRight) + side(corners.bottomLeft, corners.bottomRight));
  const off = (t: DeskReader) =>
    Math.round(
      Math.abs(Math.log(shape / (t.profile.card.height_mm / t.profile.card.width_mm))) * 50,
    );
  const nearest = types
    .filter((t) => t.profile.grid.on_card !== undefined)
    .map((t, i) => ({ t, i, off: off(t) }))
    .sort((a, b) => a.off - b.off || a.i - b.i)
    .map((x) => x.t);
  return pick(nearest, (type) =>
    readCardFromCorners(frame, corners, type.profile, type.reader, type.reference),
  );
}

/**
 * The desk's readers for these card types (ids, the default first), from the card types on this
 * laptop, each with its blank card's picture loaded; for a gate trial, read as gate cards (ADR
 * 0018). A type not on this laptop, or one the camera can't read, is left out.
 */
export async function loadDeskReaders(
  ids: readonly string[],
  gates = false,
): Promise<DeskReader[]> {
  if (ids.length === 0) return [];
  const shelf = await window.tscore.cardProfiles();
  if (!shelf.ok) return [];
  const out: DeskReader[] = [];
  for (const id of ids) {
    const known = shelf.value.find((k) => k.profile.id === canonicalCardType(id));
    if (!known) continue;
    let blank: GreyImage | null = null;
    if (known.builtIn) {
      const url = builtInBlankUrl(known.profile.blank_image);
      if (url) blank = await greyFromUrl(url);
    } else if (known.profile.blank_image) {
      const image = await window.tscore.cardProfileImage(id);
      if (image.ok && image.value) blank = await greyFromUrl(image.value.url);
    }
    const reader = deskReader(known.profile, known.builtIn, blank, gates);
    if (reader) out.push(reader);
  }
  return out;
}

/** A blank card's picture (a data URL) as the grey picture it was kept as. */
export async function greyFromUrl(url: string): Promise<GreyImage | null> {
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || !canvas.width || !canvas.height) return null;
  ctx.drawImage(img, 0, 0);
  const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const data = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < data.length; i++) {
    // Kept grey, so any channel will do; luma in case a picture was saved in colour.
    data[i] = Math.round(
      0.299 * (rgba[i * 4] ?? 0) + 0.587 * (rgba[i * 4 + 1] ?? 0) + 0.114 * (rgba[i * 4 + 2] ?? 0),
    );
  }
  return { width: canvas.width, height: canvas.height, data };
}
