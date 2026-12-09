import { describe, expect, it } from 'vitest';
import { GUIDE } from './guide';
import { parsePage } from './markdown';
import { findIn, findTerms, indexGuide, queryWords, searchGuide, sectionsOf } from './search';

const page = parsePage(
  'example',
  [
    '# Example page',
    '',
    'An opening line about the desk.',
    '',
    '## Card types',
    '',
    'Each **card type** is set up once.',
    '',
    '- A list item about backups',
    '',
    '> [!TIP]',
    '> Press F11 for full screen.',
    '',
    '| Key | Does |',
    '| --- | ---- |',
    '| F1 | Opens help |',
    '',
    '## Backups',
    '',
    'Backups are made every few minutes.',
  ].join('\n'),
);
const guide = new Map([['example', page]]);

describe('help search', () => {
  it('splits a page into its headings, with the text under each', () => {
    const sections = sectionsOf(page);
    expect(sections.map((s) => [s.anchor, s.heading])).toEqual([
      ['example-page', 'Example page'],
      ['card-types', 'Card types'],
      ['backups', 'Backups'],
    ]);
    // Lists, callouts (without their [!TIP] marker) and tables are searched too.
    const cards = sections[1]?.text ?? '';
    expect(cards).toContain('card type is set up once');
    expect(cards).toContain('A list item about backups');
    expect(cards).toContain('Press F11 for full screen.');
    expect(cards).not.toContain('[!TIP]');
    expect(cards).toContain('Opens help');
  });

  it('ignores case and needs every word, best heading first', () => {
    const sections = indexGuide(guide);
    const backups = searchGuide(sections, 'BACKUPS');
    expect(backups.map((h) => h.anchor)).toEqual(['backups', 'card-types']);
    expect(searchGuide(sections, 'f11 screen').map((h) => h.anchor)).toEqual(['card-types']);
    expect(searchGuide(sections, 'f11 nowhere')).toEqual([]);
  });

  it('gives a short piece of text around the hit', () => {
    const [hit] = searchGuide(indexGuide(guide), 'f11');
    expect(hit?.snippet.match).toBe('F11');
    expect(hit?.snippet.before.length).toBeLessThanOrEqual(42);
    expect(hit?.snippet.before.startsWith('…')).toBe(true);
  });

  it('needs at least two letters', () => {
    expect(queryWords('a  b ')).toEqual([]);
    expect(searchGuide(indexGuide(guide), 'a')).toEqual([]);
  });

  it('highlights the whole phrase where the page has it, otherwise each word', () => {
    expect(findTerms('Each card type is set up', 'Card Type')).toEqual(['card type']);
    expect(findTerms('Each card is a type', 'card type')).toEqual(['card', 'type']);
    expect(findIn('Card types and cards', ['card'])).toEqual([
      { start: 0, end: 4 },
      { start: 15, end: 19 },
    ]);
    // A word inside another word's hit isn't counted twice.
    expect(findIn('card type', ['card type', 'card'])).toEqual([{ start: 0, end: 9 }]);
  });

  it('finds what a scorer looks for in the real guide', () => {
    const sections = indexGuide(GUIDE);
    const pages = (q: string) => new Set(searchGuide(sections, q).map((h) => h.page));
    expect(pages('backup')).toContain('backups');
    expect(pages('F11').size).toBeGreaterThan(0);
    expect(pages('card type').size).toBeGreaterThan(0);
    // Every hit leads to a heading that's on its page.
    for (const hit of searchGuide(sections, 'card')) {
      const anchors = new Set(GUIDE.get(hit.page)?.headingIds.values());
      if (hit.anchor) expect(anchors, `${hit.page}#${hit.anchor}`).toContain(hit.anchor);
    }
  });
});
