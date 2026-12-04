/**
 * Card profiles on this laptop (issue #108): the built-in ones shipped with tScore, plus any a
 * club imported from a `.tscore-card` file or (next, #107) taught on this laptop. Imported
 * profiles live in the app settings folder, `card-profiles/<id>.json`, each with its blank
 * card's picture beside it. They're always `assisted`: a person confirms every card.
 *
 * Kept free of Electron so it can be tested with plain Node; the app passes in its folder.
 */
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import {
  BLANK_IMAGE_MAX_BYTES,
  CARD_PROFILES,
  CARD_SHARE_MAX_BYTES,
  CARD_SHARE_PROFILE,
  badCardFile,
  blankImageName,
  blankImageType,
  canBeTrusted,
  canonicalCardType,
  cardTypeNameProblem,
  importedCardProfile,
  sharedCardProfile,
  type BlankImageType,
  type CardCredit,
  type CardProfile,
  TRUST_RUN,
} from '@tscore/core';
import { strToU8, unzipSync, zipSync, type Zippable } from 'fflate';

const FOLDER = 'card-profiles';
/** Each card type's trust run and whether this laptop trusts it (#186): not a .json profile. */
const TRUST_FILE = 'card-trust.state';

/** What this laptop keeps about trusting the card types added on it (#186). */
interface TrustState {
  /** Cards in a row confirmed at the scan desk with no change and clear margins. */
  readonly runs: Record<string, number>;
  /** Card types the desk chose to trust, with the date. */
  readonly trusted: Record<string, string>;
}

/** Where a card type added on this laptop stands on being trusted. */
export interface TrustRun {
  readonly run: number;
  /** The run is long enough, the type isn't trusted yet and can be: offer to trust it. */
  readonly offer: boolean;
}

/** A profile, and whether it came with tScore or was added on this laptop. */
export interface KnownCardProfile {
  readonly profile: CardProfile;
  readonly builtIn: boolean;
  /** Added on this laptop and trusted here after a run of confirmed cards (#186). */
  readonly trustedHere?: boolean;
}

/** A blank card's picture. */
export interface BlankImage {
  readonly type: BlankImageType;
  readonly bytes: Uint8Array;
}

/** What a `.tscore-card` file holds, once checked. */
export interface SharedCard {
  readonly profile: CardProfile;
  readonly image: BlankImage | null;
}

/** Read and check a `.tscore-card` file's bytes. Refuses anything that isn't exactly one. */
export function unpackCardShare(bytes: Uint8Array): SharedCard {
  if (bytes.length > CARD_SHARE_MAX_BYTES) throw badCardFile('it is far too big');
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(bytes, {
      // Never unpack something too big to be a blank card's picture.
      filter: (f) => {
        if (f.originalSize > BLANK_IMAGE_MAX_BYTES) throw new Error('too big');
        return true;
      },
    });
  } catch {
    throw badCardFile("it isn't a .tscore-card file, or it's damaged");
  }
  const names = Object.keys(entries).filter((n) => !n.endsWith('/'));
  const raw = entries[CARD_SHARE_PROFILE];
  if (!raw) throw badCardFile('it has no card profile in it');
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch {
    throw badCardFile("its card profile can't be read");
  }
  const named = (data as { blank_image?: unknown } | null)?.blank_image;
  const imageName = names.find((n) => n !== CARD_SHARE_PROFILE);
  const extra = names.filter((n) => n !== CARD_SHARE_PROFILE && n !== imageName);
  if (extra.length || (imageName !== undefined && imageName !== named)) {
    throw badCardFile('it holds something other than a card profile and its picture');
  }
  if (named !== undefined && imageName === undefined) {
    throw badCardFile("it's incomplete: the blank card's picture is missing");
  }
  const profile = importedCardProfile(data);
  let image: BlankImage | null = null;
  if (imageName !== undefined) {
    const imageBytes = entries[imageName] as Uint8Array;
    const type = blankImageType(imageBytes);
    if (!type || imageName !== blankImageName(type)) {
      throw badCardFile("the blank card's picture isn't a PNG or JPEG picture");
    }
    image = { type, bytes: imageBytes };
  }
  return { profile, image };
}

/** The bytes of a `.tscore-card` file: the profile (with the credit given) and its picture. */
export function packCardShare(
  profile: CardProfile,
  image: BlankImage | null,
  credit?: CardCredit,
): Uint8Array {
  const shared = sharedCardProfile(profile, image?.type ?? null, credit);
  const zip: Zippable = {
    [CARD_SHARE_PROFILE]: strToU8(JSON.stringify(shared, null, 2) + '\n'),
  };
  if (image) zip[blankImageName(image.type)] = [image.bytes, { level: 0 }];
  // A fixed date, so the same profile always makes the same file.
  return zipSync(zip, { mtime: new Date('2026-01-01T00:00:00Z') });
}

/** The card profiles a laptop knows: built in, then imported, by name. */
export class CardProfileShelf {
  readonly #dir: string;
  readonly #builtIn: readonly CardProfile[];

  constructor(settingsDir: string, builtIn: readonly CardProfile[] = CARD_PROFILES) {
    this.#dir = join(settingsDir, FOLDER);
    this.#builtIn = builtIn;
  }

  /**
   * Every profile: built in first, then the imported ones by name. A kept file that no longer
   * checks out (edited by hand, or damaged) is left out rather than stopping the app, and so is
   * a copy imported before its card type came built in (#241): the built-in one stands for it.
   */
  list(): KnownCardProfile[] {
    const imported: CardProfile[] = [];
    let files: string[] = [];
    try {
      files = readdirSync(this.#dir).filter((f) => f.endsWith('.json'));
    } catch {
      // No folder yet: nothing imported.
    }
    for (const f of files) {
      try {
        const raw = JSON.parse(readFileSync(join(this.#dir, f), 'utf8')) as {
          blank_image?: unknown;
        };
        const p = importedCardProfile(raw, this.#builtIn);
        const image = typeof raw.blank_image === 'string' ? raw.blank_image : undefined;
        if (`${p.id}.json` === f) imported.push(this.#withImage(p, image));
      } catch {
        // Skipped: see above.
      }
    }
    imported.sort((a, b) => a.name.localeCompare(b.name));
    const { trusted } = this.#trust();
    return [
      ...this.#builtIn.map((profile) => ({ profile, builtIn: true })),
      ...imported.map((profile) =>
        trusted[profile.id] && canBeTrusted(profile)
          ? {
              profile: { ...profile, trust: 'trusted' as const },
              builtIn: false,
              trustedHere: true,
            }
          : { profile, builtIn: false },
      ),
    ];
  }

  /**
   * A card of a type added on this laptop, read at the scan desk and saved by a person (#186).
   * `clean`: confirmed with no change, every row read with a clear margin; the run grows.
   * Otherwise (a row left to a person, or read again) the run starts over. Built-in and trusted
   * types have no run.
   */
  cardRead(id: string, clean: boolean): TrustRun {
    const known = this.get(id);
    if (!known || known.builtIn || known.trustedHere) return { run: 0, offer: false };
    const state = this.#trust();
    const run = clean ? (state.runs[id] ?? 0) + 1 : 0;
    this.#writeTrust({ ...state, runs: { ...state.runs, [id]: run } });
    return { run, offer: run >= TRUST_RUN && canBeTrusted(known.profile) };
  }

  /**
   * Trust a card type added on this laptop, as the desk chose when offered: its clear cards
   * then save by themselves here. Only after the run; never by itself.
   */
  trust(id: string, today: string): KnownCardProfile {
    const known = this.get(id);
    const state = this.#trust();
    if (
      !known ||
      known.builtIn ||
      (state.runs[id] ?? 0) < TRUST_RUN ||
      !canBeTrusted(known.profile)
    ) {
      throw badCardFile("that card type can't be trusted yet");
    }
    this.#writeTrust({ runs: state.runs, trusted: { ...state.trusted, [id]: today } });
    return this.get(id) ?? known;
  }

  /** Not now: the run starts over, so tScore offers again after another full run. */
  notNow(id: string): void {
    const state = this.#trust();
    this.#writeTrust({ ...state, runs: { ...state.runs, [id]: 0 } });
  }

  #trust(): TrustState {
    try {
      const raw = JSON.parse(
        readFileSync(join(this.#dir, TRUST_FILE), 'utf8'),
      ) as Partial<TrustState>;
      const numbers = Object.entries(raw.runs ?? {}).filter(
        (e): e is [string, number] => Number.isInteger(e[1]) && (e[1] as number) >= 0,
      );
      const dates = Object.entries(raw.trusted ?? {}).filter(
        (e): e is [string, string] => typeof e[1] === 'string',
      );
      return { runs: Object.fromEntries(numbers), trusted: Object.fromEntries(dates) };
    } catch {
      return { runs: {}, trusted: {} };
    }
  }

  #writeTrust(state: TrustState): void {
    mkdirSync(this.#dir, { recursive: true });
    writeWhole(join(this.#dir, TRUST_FILE), JSON.stringify(state, null, 2) + '\n');
  }

  /** Every profile, for code that only needs the profiles themselves. */
  profiles(): CardProfile[] {
    return this.list().map((k) => k.profile);
  }

  /** The profile with this id (or a built-in's old id, #241), if this laptop knows it. */
  get(id: string): KnownCardProfile | undefined {
    const want = canonicalCardType(id);
    return this.list().find((k) => k.profile.id === want);
  }

  /** The blank card's picture kept with an imported profile, if any. */
  blankImage(id: string): BlankImage | null {
    const known = this.get(id);
    const name = known?.builtIn ? undefined : known?.profile.blank_image;
    if (!name) return null;
    try {
      const bytes = new Uint8Array(readFileSync(join(this.#dir, name)));
      const type = blankImageType(bytes);
      return type ? { type, bytes } : null;
    } catch {
      return null;
    }
  }

  /**
   * Keep a profile on this laptop: the one path every profile from outside tScore comes in by
   * (a `.tscore-card` file now; the Teach a card wizard next). It's checked, made `assisted`,
   * and replaces an earlier one with the same id. A built-in id is refused.
   */
  save(data: unknown, image: BlankImage | null): { profile: CardProfile; replaced: boolean } {
    const checked = importedCardProfile(data, this.#builtIn);
    if (
      image &&
      (image.bytes.length > BLANK_IMAGE_MAX_BYTES || blankImageType(image.bytes) !== image.type)
    ) {
      throw badCardFile("the blank card's picture isn't a PNG or JPEG picture");
    }
    mkdirSync(this.#dir, { recursive: true });
    const jsonFile = join(this.#dir, `${checked.id}.json`);
    const replaced = existsSync(jsonFile);
    const imageName = image ? `${checked.id}.${blankImageName(image.type)}` : undefined;
    const profile: CardProfile = { ...checked, ...(imageName && { blank_image: imageName }) };
    // Picture first, then the profile, each written whole, so a crash never leaves a profile
    // pointing at a half-written picture.
    for (const old of this.#imagesOf(checked.id)) {
      if (old !== imageName) rmSync(join(this.#dir, old), { force: true });
    }
    if (image && imageName) writeWhole(join(this.#dir, imageName), image.bytes);
    writeWhole(jsonFile, JSON.stringify(profile, null, 2) + '\n');
    // A card type saved again (taught again, or a newer file) earns trust again from the start.
    const state = this.#trust();
    if (state.runs[checked.id] !== undefined || state.trusted[checked.id] !== undefined) {
      const without = <T>(r: Record<string, T>) =>
        Object.fromEntries(Object.entries(r).filter(([k]) => k !== checked.id));
      this.#writeTrust({ runs: without(state.runs), trusted: without(state.trusted) });
    }
    return { profile, replaced };
  }

  /**
   * Import a `.tscore-card` file from disk. A card type this laptop already has keeps the name
   * it was given here (#153): a newer file updates how it's read, not what it's called.
   */
  importFile(path: string): { profile: CardProfile; replaced: boolean } {
    let size: number;
    try {
      size = statSync(path).size;
    } catch {
      throw badCardFile("the file can't be opened");
    }
    if (size > CARD_SHARE_MAX_BYTES) throw badCardFile('it is far too big');
    const shared = unpackCardShare(new Uint8Array(readFileSync(path)));
    const here = this.get(shared.profile.id);
    const profile =
      here && !here.builtIn ? { ...shared.profile, name: here.profile.name } : shared.profile;
    return this.save(profile, shared.image);
  }

  /**
   * Rename a card type added on this laptop (#153). Only its name changes: its id, how it's
   * read, its blank card and its trust stay, so events that use it are untouched. A built-in
   * card type's name comes with tScore. The name must be non-empty and not another card type's.
   */
  rename(id: string, name: string): CardProfile {
    const known = this.get(id);
    if (!known || known.builtIn) throw new Error(`No card type ${id} on this laptop to rename.`);
    const problem = cardTypeNameProblem(name, this.list(), id);
    if (problem) throw new Error(`That name can't be used for a card type (${problem}).`);
    const file = join(this.#dir, `${id}.json`);
    const kept = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    const renamed = { ...kept, name: name.trim() };
    importedCardProfile(renamed, this.#builtIn);
    writeWhole(file, JSON.stringify(renamed, null, 2) + '\n');
    return (this.get(id) ?? known).profile;
  }

  /** Save a profile this laptop knows as a `.tscore-card` file, with the credit typed in. */
  exportFile(id: string, path: string, credit?: CardCredit): CardProfile {
    const known = this.get(id);
    if (!known) throw badCardFile('this laptop no longer has that card type');
    const image = this.blankImage(id);
    const bytes = packCardShare(known.profile, image, credit);
    writeWhole(path, bytes);
    return sharedCardProfile(known.profile, image?.type ?? null, credit);
  }

  /** Pictures kept for this id (any type). */
  #imagesOf(id: string): string[] {
    try {
      return readdirSync(this.#dir).filter(
        (f) => f === `${id}.blank.png` || f === `${id}.blank.jpg`,
      );
    } catch {
      return [];
    }
  }

  /** A profile's picture is named after it; drop the name if the picture has gone. */
  #withImage(p: CardProfile, name: string | undefined): CardProfile {
    const ok = name !== undefined && this.#imagesOf(p.id).includes(name);
    return ok ? { ...p, blank_image: name } : p;
  }
}

/** Write a file whole: to a temporary name, then renamed over the old one. */
function writeWhole(path: string, data: string | Uint8Array): void {
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, path);
}
