/**
 * Drafting a new card design's true scores for the maintainer to eye-check (#515): each used
 * card read once, its draft scores written to a truth file, and one local HTML page (the
 * contact sheet) showing each card large beside its scores, to correct and save. Pure: the
 * runner (contact-sheet-run.ts) reads the photos and writes the files, both in the private
 * folder: the photos have riders' names.
 */
import type { RowReading } from './reader.js';

/** One used card as read. */
export interface DraftCard {
  /** The photo's file name. */
  readonly file: string;
  /** The rows as read, section 1 first; null when the card wasn't found on the photo. */
  readonly rows: readonly RowReading[] | null;
}

/** A row's draft: a score, X (not punched) or M (more than one punch), and whether to look twice. */
export interface DraftRow {
  readonly score: string;
  readonly doubt: boolean;
}

/** What the reader made of a row, as a truth file writes it. */
export function draftRow(row: RowReading): DraftRow {
  if (row.value !== null) return { score: String(row.value), doubt: row.flag !== undefined };
  return { score: row.flag === 'NO_PUNCH' ? 'X' : 'M', doubt: true };
}

/** A card's draft rows, and how many sections it was used for: up to its last punched row. */
export function draftCard(card: DraftCard, rows: number): { rows: DraftRow[]; used: number } {
  const drafted = card.rows
    ? card.rows.map(draftRow)
    : Array.from({ length: rows }, () => ({ score: '', doubt: true }));
  let used = drafted.length;
  while (used > 1 && drafted[used - 1]?.score === 'X') used--;
  return { rows: drafted, used };
}

const csvField = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** The truth file's header for a card type with `rows` sections. */
export function truthHeader(rows: number): string {
  return [
    'file',
    'card_profile',
    'rider_number',
    'day',
    'lap',
    'rows_used',
    ...Array.from({ length: rows }, (_, i) => `s${i + 1}`),
    'notes',
  ].join(',');
}

/** The draft truth file: every card's reading, to be eye-checked before anything trusts it. */
export function draftTruthCsv(cards: readonly DraftCard[], cardType: string, rows: number): string {
  const lines = cards.map((card) => {
    const d = draftCard(card, rows);
    const scores = Array.from({ length: rows }, (_, i) =>
      i < d.used ? (d.rows[i]?.score ?? '') : '',
    );
    const doubts = d.rows.flatMap((r, i) => (r.doubt && i < d.used ? [`s${i + 1}`] : []));
    const notes = card.rows
      ? doubts.length
        ? `check ${doubts.join(' ')}`
        : ''
      : 'card not found: type every score';
    return [card.file, cardType, '', '', '', String(d.used), ...scores, notes]
      .map(csvField)
      .join(',');
  });
  return `${[truthHeader(rows), ...lines].join('\n')}\n`;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The contact sheet: each card's photo (linked from where it is, never copied) beside a box per
 * section holding the draft score; rows the reader wasn't sure of are yellow. "Save truth.csv"
 * downloads the scores as corrected. `photoHref` is each photo's path from the page.
 */
export function contactSheetHtml(
  cards: readonly DraftCard[],
  cardType: string,
  rows: number,
  photoHref: (file: string) => string,
): string {
  const blocks = cards.map((card, n) => {
    const d = draftCard(card, rows);
    const boxes = Array.from({ length: rows }, (_, i) => {
      const r = d.rows[i];
      return `<label${r?.doubt ? ' class="doubt"' : ''}>s${i + 1} <input name="s${i + 1}" value="${esc(i < d.used ? (r?.score ?? '') : '')}" size="2"></label>`;
    }).join('');
    return `<section data-file="${esc(card.file)}">
  <h2>${n + 1}. ${esc(card.file)}${card.rows ? '' : ' <em>(card not found: type every score)</em>'}</h2>
  <div class="card"><a href="${esc(photoHref(card.file))}"><img src="${esc(photoHref(card.file))}" alt="" loading="lazy"></a>
  <div class="rows"><label>Sections used <input name="rows_used" value="${d.used}" size="2"></label>${boxes}
  <label class="notes">Notes <input name="notes" size="30"></label></div></div>
</section>`;
  });
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(cardType)}: true scores</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 16px; }
  .card { display: flex; gap: 16px; align-items: flex-start; }
  img { width: 360px; border: 1px solid #999; }
  .rows { display: grid; grid-template-columns: repeat(4, auto); gap: 6px 14px; align-content: start; }
  .rows label { white-space: nowrap; }
  .rows .notes { grid-column: 1 / -1; }
  .doubt { background: #ffe58a; }
  section { border-bottom: 2px solid #ccc; padding: 12px 0; }
  header { position: sticky; top: 0; background: #fff; padding: 8px 0; border-bottom: 1px solid #ccc; }
</style></head><body>
<header><strong>${esc(cardType)}</strong>: ${cards.length} cards. Check every card against its photo; X = not punched, M = more than one punch or between two scores. Yellow: the reader wasn't sure.
<button id="save">Save truth.csv</button></header>
${blocks.join('\n')}
<script>
const header = ${JSON.stringify(truthHeader(rows))};
const q = (v) => (/[",\\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v);
document.getElementById('save').addEventListener('click', () => {
  const lines = [...document.querySelectorAll('section')].map((s) => {
    const v = (n) => s.querySelector('[name="' + n + '"]').value.trim();
    const scores = Array.from({ length: ${rows} }, (_, i) => v('s' + (i + 1)));
    return [s.dataset.file, ${JSON.stringify(cardType)}, '', '', '', v('rows_used'), ...scores, v('notes')].map(q).join(',');
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([[header, ...lines].join('\\n') + '\\n'], { type: 'text/csv' }));
  a.download = 'truth.csv';
  a.click();
});
</script>
</body></html>
`;
}
