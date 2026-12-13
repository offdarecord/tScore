/**
 * The class catalogue (presets/classes/, #377): the classes clubs run, in results order, with
 * the decorated forms their names take in entry lists. It tidies a name only when the name is
 * one of those forms, so regional names ("A Grade"), age-qualified names ("Veterans 55 Plus")
 * and graded classes ("Twinshock B") keep the name the club gave them. It never merges one
 * class into another: that is the desk's choice at import.
 */
import au from '../../../../presets/classes/au.json';
import type { CatalogueClass, ClassCatalogue } from '../generated/classes.js';
import { validateClassCatalogueSchema } from '../generated/validators.js';
import { checkSchema } from '../validation.js';
import { norm } from './presets.js';

export type { CatalogueClass, ClassCatalogue } from '../generated/classes.js';

/** Results order for a name the catalogue doesn't know: after its classes, before Minder. */
export const UNKNOWN_CLASS_ORDER = 900;

/** What a new class starts with, from the catalogue. Only the settings that differ are set. */
export interface ClassDefaults {
  readonly junior?: true;
  readonly sidecar?: true;
  readonly scored?: false;
}

/** Check a catalogue against its schema and the rules the schema can't express. */
export function checkCatalogue(data: unknown): ClassCatalogue {
  const r = checkSchema<ClassCatalogue>(validateClassCatalogueSchema, data);
  if (!r.ok) {
    throw new Error(
      `Class catalogue is not valid: ${r.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`,
    );
  }
  const seen = new Map<string, string>();
  for (const c of r.value.classes) {
    for (const n of [c.name, ...(c.also_called ?? []), ...(c.regional_names ?? [])]) {
      const other = seen.get(key(n));
      if (other !== undefined) {
        throw new Error(`Class catalogue: "${n}" is in both ${other} and ${c.name}.`);
      }
      seen.set(key(n), c.name);
    }
  }
  return r.value;
}

/** The catalogue shipped with tScore. */
export const CLASS_CATALOGUE: ClassCatalogue = checkCatalogue(au);

/** How names are compared: `norm`, with en and em dashes read as hyphens. */
function key(name: string): string {
  return norm(name).replace(/[‐-―]/g, '-');
}

interface Index {
  /** Every name and decorated form → its class (what tidying renames). */
  readonly byForm: ReadonlyMap<string, CatalogueClass>;
  /** The same, plus regional names (what takes a class's order and settings). */
  readonly byAnyName: ReadonlyMap<string, CatalogueClass>;
  /** Every name, longest first, for "starts with" matches. */
  readonly prefixes: readonly (readonly [string, CatalogueClass])[];
}

const indexes = new WeakMap<ClassCatalogue, Index>();
function indexOf(catalogue: ClassCatalogue): Index {
  let index = indexes.get(catalogue);
  if (!index) {
    const byForm = new Map<string, CatalogueClass>();
    const byAnyName = new Map<string, CatalogueClass>();
    for (const c of catalogue.classes) {
      for (const n of [c.name, ...(c.also_called ?? [])]) byForm.set(key(n), c);
      for (const n of [c.name, ...(c.also_called ?? []), ...(c.regional_names ?? [])]) {
        byAnyName.set(key(n), c);
      }
    }
    const prefixes = [...byAnyName].sort((a, b) => b[0].length - a[0].length);
    index = { byForm, byAnyName, prefixes };
    indexes.set(catalogue, index);
  }
  return index;
}

/**
 * The catalogue class this name is, or the one it's a kind of. A regional name ("A Grade")
 * is the class it stands for; "Twinshock B" and "Veterans 55 Plus" start with a catalogue
 * name, so they're kinds of Twinshock and Veterans.
 */
function kindOf(
  name: string,
  catalogue: ClassCatalogue,
): { readonly c: CatalogueClass; readonly exact: boolean } | undefined {
  const n = key(name);
  const c = indexOf(catalogue).byAnyName.get(n);
  if (c) return { c, exact: true };
  for (const [form, cls] of indexOf(catalogue).prefixes) {
    if (n.startsWith(form) && /^[^\p{L}\p{N}+]/u.test(n.slice(form.length))) {
      return { c: cls, exact: false };
    }
  }
  return undefined;
}

/**
 * The catalogue name for a decorated form ("Trial 4+ (C+ Grade)" → "Trial 4 Plus", "Twin
 * Shock" → "Twinshock"); any other name as written, with its spaces tidied. Regional names
 * ("A Grade"), age-qualified names ("Veterans 55 Plus") and graded classes ("Twinshock B")
 * are never renamed.
 */
export function tidyClassName(raw: string, catalogue: ClassCatalogue = CLASS_CATALOGUE): string {
  return indexOf(catalogue).byForm.get(key(raw))?.name ?? raw.replace(/\s+/g, ' ').trim();
}

/**
 * Where a class goes in results order (lower first). A regional name ("A Grade") takes the
 * place of the class it stands for; a kind of a catalogue class ("Twinshock B") comes straight
 * after it; sort ties by name. Unknown names come after the catalogue's
 * classes and before Minder.
 */
export function classOrder(name: string, catalogue: ClassCatalogue = CLASS_CATALOGUE): number {
  const k = kindOf(name, catalogue);
  if (!k) return UNKNOWN_CLASS_ORDER;
  return k.exact ? k.c.order : k.c.order + 1;
}

/** Results order for class names: by `classOrder`, then by name. */
export function compareClassNames(
  a: string,
  b: string,
  catalogue: ClassCatalogue = CLASS_CATALOGUE,
): number {
  return (
    classOrder(a, catalogue) - classOrder(b, catalogue) ||
    a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })
  );
}

/**
 * Settings for a new class with this name, from the catalogue class it is or is a kind of:
 * junior ("Sub Junior", "Mini Trial"), sidecar, or not scored (Minder).
 */
export function classDefaults(
  name: string,
  catalogue: ClassCatalogue = CLASS_CATALOGUE,
): ClassDefaults {
  const c = kindOf(name, catalogue)?.c;
  if (!c) return {};
  return {
    ...(c.junior === true && { junior: true }),
    ...(c.sidecar === true && { sidecar: true }),
    ...(c.scored === false && { scored: false }),
  };
}

/**
 * The usual line colour for a class with this name, from the catalogue class it is or is a kind
 * of ("Veterans 55 Plus" rides the Veterans line). Undefined when the catalogue gives none.
 */
export function catalogueLineOf(
  name: string,
  catalogue: ClassCatalogue = CLASS_CATALOGUE,
): CatalogueClass['line'] {
  return kindOf(name, catalogue)?.c.line;
}

/** The classes most events run (`common`), in results order. */
export function commonClasses(catalogue: ClassCatalogue = CLASS_CATALOGUE): CatalogueClass[] {
  return catalogue.classes.filter((c) => c.common).sort((a, b) => a.order - b.order);
}

/** The catalogue class a name is (by any of its names), if any. */
export function catalogueClassOf(
  name: string,
  catalogue: ClassCatalogue = CLASS_CATALOGUE,
): CatalogueClass | undefined {
  return indexOf(catalogue).byAnyName.get(key(name));
}

/**
 * True when `a` looks like a slip for `b`: one or two letters different ("Twinshok",
 * "Masterss"). Never for names that are different classes: different numbers ("Trial 4",
 * "Trial 5", "Veterans 55 Plus", "Veterans 60 Plus"), a different grade letter ("Twinshock
 * A", "Twinshock B", "B Grade", "C Grade"), or two different catalogue classes.
 */
export function isNearMiss(
  a: string,
  b: string,
  catalogue: ClassCatalogue = CLASS_CATALOGUE,
): boolean {
  const x = key(a);
  const y = key(b);
  if (x === y) return false;
  const shorter = Math.min(x.length, y.length);
  const allowed = shorter >= 8 ? 2 : shorter >= 4 ? 1 : 0;
  if (allowed === 0 || Math.abs(x.length - y.length) > allowed) return false;
  if ((x.match(/\d+/g) ?? []).join(' ') !== (y.match(/\d+/g) ?? []).join(' ')) return false;
  const words = (s: string) => s.split(/[^\p{L}\p{N}+]+/u).filter(Boolean);
  const wx = words(x);
  const wy = words(y);
  if (
    wx.length === wy.length &&
    wx.some((w, i) => w !== wy[i] && (w.length < 2 || (wy[i] ?? '').length < 2))
  ) {
    return false;
  }
  const cx = catalogueClassOf(a, catalogue);
  const cy = catalogueClassOf(b, catalogue);
  if (cx && cy && cx !== cy) return false;
  return editDistance(x, y, allowed) <= allowed;
}

/** Levenshtein distance, giving up (returning max + 1) once it's over `max`. */
function editDistance(a: string, b: string, max: number): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(
        (prev[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      row.push(v);
      best = Math.min(best, v);
    }
    if (best > max) return max + 1;
    prev = row;
  }
  return prev[b.length] ?? max + 1;
}
