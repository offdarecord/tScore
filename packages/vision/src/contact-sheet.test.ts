import { describe, expect, it } from 'vitest';
import { contactSheetHtml, draftCard, draftTruthCsv, type DraftCard } from './contact-sheet.js';
import { parseTruth } from './real-cards.js';
import type { RowReading } from './reader.js';

const row = (section: number, value: number | null, flag?: RowReading['flag']): RowReading =>
  ({
    section,
    darkness: [],
    punched: [],
    value,
    inverse: false,
    margin: 0.5,
    ...(flag && { flag }),
  }) as RowReading;

const cards: DraftCard[] = [
  {
    file: 'card-01.jpg',
    rows: [row(1, 0), row(2, 3, 'PROBABLE'), row(3, null, 'MULTI_PUNCH'), row(4, null, 'NO_PUNCH')],
  },
  { file: 'card-02.jpg', rows: null },
];

describe('drafting true scores for a new card design (#515)', () => {
  it('drafts each row, stopping at the last punched one, flagging doubts', () => {
    const d = draftCard(cards[0] as DraftCard, 4);
    expect(d.used).toBe(3);
    expect(d.rows.map((r) => r.score)).toEqual(['0', '3', 'M', 'X']);
    expect(d.rows.map((r) => r.doubt)).toEqual([false, true, true, true]);
  });

  it('writes a truth file the real-card tools read back', () => {
    const csv = draftTruthCsv(cards, 'example-4', 4);
    // The card not found has no scores yet: a truth file with it isn't read until it's typed.
    const back = parseTruth(csv.split('\n').slice(0, 2).join('\n'));
    expect(back[0]).toEqual({ file: 'card-01.jpg', cardType: 'example-4', scores: [0, 3, null] });
    expect(csv).toContain('card-02.jpg,example-4,,,,4,,,,,card not found: type every score');
  });

  it('shows each card beside its scores, linking the photo where it is', () => {
    const html = contactSheetHtml(cards, 'example-4', 4, (f) => `../photos/${f}`);
    expect(html).toContain('<img src="../photos/card-01.jpg"');
    expect(html).toContain('<label class="doubt">s2 <input name="s2" value="3"');
    expect(html).toContain('<input name="rows_used" value="3"');
    expect(html.match(/<section /g)).toHaveLength(2);
  });
});
