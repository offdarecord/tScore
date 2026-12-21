/**
 * Saving results to one folder (#551): what goes where, and what each file is called. Pure: no
 * Electron, no files, so the naming rules are unit-tested (save-plan.test.ts).
 *
 *     DEMO1 results 2027-02-06\
 *       DEMO1 results 2027-02-06.pdf            full results
 *       DEMO1 summary results 2027-02-06.pdf    summary
 *       DEMO1 rider sheets 2027-02-06.pdf       every rider in one PDF, to print
 *       Rider sheets\   one PDF per rider: "004 Sam Example.pdf" (number first, so they sort)
 *       HTML\           full and summary results as one page each, to share and read on a phone
 *       Pictures\       one PNG per class ("DEMO1 results 2027-02-06 Trial 2.png"), for chats
 *       CSV\            summary CSV, sections CSV, results file (JSON)
 *
 * Final results go to a folder of their own ("DEMO1 results FINAL 2027-02-06", "… FINAL rev 2 …"),
 * so a provisional save never overwrites a final one.
 */
import { sectionsCsvPath } from '@tscore/core';
import { SAVE_RESULTS_GROUPS, SAVE_RESULTS_ITEMS, type SaveResultsItem } from '../shared/ipc';

/** The words a folder's files are named with, in the event's results language. */
export interface SaveWords {
  /** "results", "summary results", "rider sheets": part of a file's name. */
  readonly results: string;
  readonly summary: string;
  readonly sheets: string;
  /** Subfolders: "Rider sheets", "HTML", "CSV". */
  readonly sheetsFolder: string;
  readonly htmlFolder: string;
  readonly picturesFolder: string;
  readonly csvFolder: string;
}

export const ENGLISH_SAVE_WORDS: SaveWords = {
  results: 'results',
  summary: 'summary results',
  sheets: 'rider sheets',
  sheetsFolder: 'Rider sheets',
  htmlFolder: 'HTML',
  picturesFolder: 'Pictures',
  csvFolder: 'CSV',
};

/** The event as a folder's and its files' names need it. */
export interface SaveNaming {
  readonly code: string;
  /** Day 1's date, YYYY-MM-DD, if set. */
  readonly date?: string;
  /** The final revision in force, if results are final. */
  readonly finalRevision?: number;
}

/** A rider whose sheet is saved on its own. */
export interface SheetRider {
  readonly number: number;
  /** As published: a junior's surname may already be an initial. */
  readonly name: string;
}

/** Windows' reserved device names, which can't be a file's name whatever its ending. */
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

/**
 * A name that's safe as a file or folder name on Windows and macOS: no `<>:"/\|?*` or control
 * characters, no trailing dots or spaces, no reserved device name, at most 100 characters.
 */
export function safeName(name: string, fallback = 'results'): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex -- control characters aren't allowed in names
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
    .replace(/[. ]+$/, '');
  if (!cleaned) return fallback;
  return RESERVED.test(cleaned.split('.')[0] ?? '') ? `_${cleaned}` : cleaned;
}

/** "DEMO1 results 2027-02-06", "DEMO1 summary results FINAL rev 2 2027-02-06". */
export function baseName(naming: SaveNaming, what: string): string {
  const { code, date, finalRevision } = naming;
  const status =
    finalRevision === undefined ? '' : ` FINAL${finalRevision > 1 ? ` rev ${finalRevision}` : ''}`;
  return safeName(`${code} ${what}${status}${date ? ` ${date}` : ''}`);
}

/** The folder results are saved to, inside the event's exports folder by default. */
export function resultsFolderName(
  naming: SaveNaming,
  words: SaveWords = ENGLISH_SAVE_WORDS,
): string {
  return baseName(naming, words.results);
}

/** "004 Sam Example.pdf": the number padded so the files sort by number. */
export function riderSheetName(rider: SheetRider, width: number): string {
  const number = String(rider.number).padStart(Math.max(3, width), '0');
  return `${safeName(`${number} ${rider.name}`, number)}.pdf`;
}

/** A class with riders, and how many pictures it takes (#547). */
export interface PictureClass {
  readonly name: string;
  readonly pictures: number;
}

/** A file to write: its path inside the folder (with `/`), and the item it belongs to. */
export interface PlannedFile {
  readonly item: SaveResultsItem;
  readonly path: string;
  /** For a rider sheet: whose. */
  readonly rider?: number;
  /** For a picture: its class, and which of the class's pictures (from 0). */
  readonly picture?: { readonly className: string; readonly part: number };
}

/** "… Trial 2.png", or "… Trial 2 (2 of 3).png" when a long class takes more than one. */
export function pictureName(results: string, cls: PictureClass, part: number): string {
  const of = cls.pictures > 1 ? ` (${part + 1} of ${cls.pictures})` : '';
  return `${safeName(`${results} ${cls.name}${of}`)}.png`;
}

/** Every file the chosen items make, in the order they're written. */
export function plannedFiles(
  naming: SaveNaming,
  items: readonly SaveResultsItem[],
  riders: readonly SheetRider[],
  words: SaveWords = ENGLISH_SAVE_WORDS,
  classes: readonly PictureClass[] = [],
): PlannedFile[] {
  const chosen = new Set(items);
  const results = baseName(naming, words.results);
  const width = String(Math.max(0, ...riders.map((r) => r.number))).length;
  const summary = baseName(naming, words.summary);
  const csv = `${words.csvFolder}/${results}.csv`;
  const out: PlannedFile[] = [];
  const add = (item: SaveResultsItem, ...paths: string[]) => {
    if (chosen.has(item)) for (const path of paths) out.push({ item, path });
  };
  add('pdf', `${results}.pdf`);
  add('pdf-summary', `${summary}.pdf`);
  add('sheets-pdf', `${baseName(naming, words.sheets)}.pdf`);
  add('html', `${words.htmlFolder}/${results}.html`);
  add('html-summary', `${words.htmlFolder}/${summary}.html`);
  if (chosen.has('pictures')) {
    for (const cls of classes) {
      for (let part = 0; part < cls.pictures; part++) {
        out.push({
          item: 'pictures',
          path: `${words.picturesFolder}/${pictureName(results, cls, part)}`,
          picture: { className: cls.name, part },
        });
      }
    }
  }
  add('csv', csv, sectionsCsvPath(csv));
  add('results-file', `${words.csvFolder}/${results}.json`);
  if (chosen.has('sheets')) {
    // Two riders' names may clean up to the same file name: the number keeps them apart.
    for (const r of [...riders].sort((a, b) => a.number - b.number)) {
      out.push({
        item: 'sheets',
        path: `${words.sheetsFolder}/${riderSheetName(r, width)}`,
        rider: r.number,
      });
    }
  }
  return out;
}

/** Only the items tScore knows, each once, in its own order; none means every one. */
export function itemsOf(value: unknown): SaveResultsItem[] {
  if (!Array.isArray(value)) return [...SAVE_RESULTS_ITEMS];
  const asked = new Set(value.filter((v): v is string => typeof v === 'string'));
  return SAVE_RESULTS_ITEMS.filter((i) => asked.has(i));
}

/** How many files each group makes, for the dialog's preview and the saved line. */
export function countsByGroup(files: readonly PlannedFile[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const g of SAVE_RESULTS_GROUPS) {
    counts[g.id] = files.filter((f) => g.items.includes(f.item)).length;
  }
  return counts;
}

/**
 * Of the files tScore wrote here last time, the ones this save doesn't write again: removed, so
 * a withdrawn rider's old sheet doesn't linger. Never a file tScore didn't write.
 */
export function leftOver(before: readonly string[], now: readonly PlannedFile[]): string[] {
  const writing = new Set(now.map((f) => f.path.toLowerCase()));
  return before.filter((p) => !writing.has(p.toLowerCase()) && isOurs(p));
}

/** A path tScore could have written: relative, no `..`, ending in one of its file types. */
function isOurs(path: string): boolean {
  return (
    typeof path === 'string' &&
    !path.startsWith('/') &&
    !/^[a-zA-Z]:/.test(path) &&
    !path.includes('\\') &&
    path.split('/').every((p) => p !== '' && p !== '.' && p !== '..') &&
    /\.(pdf|csv|json|html|png)$/i.test(path)
  );
}
