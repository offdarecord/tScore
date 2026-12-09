import type { Token, Tokens } from 'marked';
import { calloutOf, plainText, type GuidePage } from './markdown';

/**
 * Searching the user guide for key words (#349). Pure, so it's tested without the app: the guide
 * is split into sections (a heading and the text under it), and a section matches when it holds
 * every word typed.
 */

/** One heading's part of a page. */
export interface GuideSection {
  readonly page: string;
  readonly pageTitle: string;
  /** The heading's id; undefined for text above the page's first heading. */
  readonly anchor?: string;
  readonly heading: string;
  readonly text: string;
}

/** A section that matches, with a short piece of text around the first hit. */
export interface SearchHit {
  readonly page: string;
  readonly pageTitle: string;
  readonly anchor?: string;
  readonly heading: string;
  readonly snippet: { readonly before: string; readonly match: string; readonly after: string };
}

/** Fewer letters than this match too much to be useful. */
export const LEAST_QUERY = 2;
/** The most results listed (the best ones). */
export const MOST_HITS = 30;
/** Letters of text either side of the hit in a snippet. */
const AROUND = 40;

/** The words of a search, lower-case, each at least LEAST_QUERY letters. */
export function queryWords(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= LEAST_QUERY);
}

/** Plain text of a block token and everything inside it. */
function blockText(token: Token): string {
  switch (token.type) {
    case 'heading':
    case 'paragraph':
      return plainText((token as Tokens.Paragraph).tokens);
    case 'text': {
      const t = token as Tokens.Text;
      return t.tokens ? plainText(t.tokens) : t.text;
    }
    case 'list':
      return (token as Tokens.List).items
        .map((item) => item.tokens.map(blockText).join(' '))
        .join(' ');
    case 'table': {
      const t = token as Tokens.Table;
      return [...t.header, ...t.rows.flat()].map((cell) => plainText(cell.tokens)).join(' ');
    }
    case 'blockquote': {
      const q = token as Tokens.Blockquote;
      return (calloutOf(q)?.body ?? q.tokens).map(blockText).join(' ');
    }
    case 'code':
      return (token as Tokens.Code).text;
    default:
      return '';
  }
}

/** A page's sections, in order. */
export function sectionsOf(page: GuidePage): GuideSection[] {
  const sections: GuideSection[] = [];
  let current: { anchor?: string; heading: string; parts: string[] } = {
    heading: page.title,
    parts: [],
  };
  const finish = () => {
    const text = current.parts.join(' ').replace(/\s+/g, ' ').trim();
    if (text || current.anchor) {
      sections.push({
        page: page.id,
        pageTitle: page.title,
        ...(current.anchor !== undefined && { anchor: current.anchor }),
        heading: current.heading,
        text,
      });
    }
  };
  for (const token of page.tokens) {
    if (token.type === 'heading') {
      finish();
      const h = token as Tokens.Heading;
      current = { anchor: page.headingIds.get(h) ?? '', heading: plainText(h.tokens), parts: [] };
    } else {
      current.parts.push(blockText(token));
    }
  }
  finish();
  return sections;
}

/** Every section of the guide, worked out once. */
export function indexGuide(guide: ReadonlyMap<string, GuidePage>): GuideSection[] {
  return [...guide.values()].flatMap(sectionsOf);
}

const count = (text: string, word: string) => {
  let n = 0;
  for (let i = text.indexOf(word); i >= 0; i = text.indexOf(word, i + word.length)) n++;
  return n;
};

function snippetOf(text: string, at: number, length: number): SearchHit['snippet'] {
  const from = Math.max(0, at - AROUND);
  const to = Math.min(text.length, at + length + AROUND);
  // Start and end on a word, with an ellipsis where text was cut.
  let before = text.slice(from, at);
  let after = text.slice(at + length, to);
  if (from > 0) before = '…' + before.replace(/^\S*\s/, '');
  if (to < text.length) after = after.replace(/\s\S*$/, '') + '…';
  return { before, match: text.slice(at, at + length), after };
}

/**
 * The sections that hold every word of the query, best first: the whole phrase in the heading,
 * then words in the heading, then the phrase in the text, then the most hits.
 */
export function searchGuide(sections: readonly GuideSection[], query: string): SearchHit[] {
  const words = queryWords(query);
  if (words.length === 0) return [];
  const phrase = words.join(' ');
  const scored: { hit: SearchHit; score: number; order: number }[] = [];
  sections.forEach((s, order) => {
    const heading = s.heading.toLowerCase();
    const text = s.text.toLowerCase();
    const both = `${heading} ${text}`;
    if (!words.every((w) => both.includes(w))) return;
    let score = 0;
    if (heading.includes(phrase)) score += 1000;
    score += 100 * words.filter((w) => heading.includes(w)).length;
    if (text.includes(phrase)) score += 50;
    score += Math.min(
      20,
      words.reduce((n, w) => n + count(text, w), 0),
    );
    // The snippet shows the phrase if the text has it, else the first word found in the text.
    const inText = [phrase, ...words].find((w) => text.includes(w));
    const at = inText ? text.indexOf(inText) : -1;
    const snippet =
      inText && at >= 0 ? snippetOf(s.text, at, inText.length) : snippetOf(s.text, 0, 0);
    scored.push({
      hit: {
        page: s.page,
        pageTitle: s.pageTitle,
        ...(s.anchor !== undefined && { anchor: s.anchor }),
        heading: s.heading,
        snippet,
      },
      score,
      order,
    });
  });
  return scored.sort((a, b) => b.score - a.score || a.order - b.order).map((s) => s.hit);
}

/**
 * What to highlight on the open page: the whole phrase where the page has it, otherwise each
 * word of the query.
 */
export function findTerms(pageText: string, query: string): string[] {
  const words = queryWords(query);
  const phrase = words.join(' ');
  if (words.length > 1 && pageText.toLowerCase().includes(phrase)) return [phrase];
  return words;
}

/** Where the terms are found in a piece of text: offsets into `text`, in order, not overlapping. */
export function findIn(text: string, terms: readonly string[]): { start: number; end: number }[] {
  const lower = text.toLowerCase();
  const found: { start: number; end: number }[] = [];
  for (const w of terms) {
    for (let i = lower.indexOf(w); i >= 0; i = lower.indexOf(w, i + w.length)) {
      found.push({ start: i, end: i + w.length });
    }
  }
  found.sort((a, b) => a.start - b.start || b.end - a.end);
  // One word can sit inside another's hit ("card" inside "card type"): keep the first.
  const kept: { start: number; end: number }[] = [];
  for (const f of found) if (f.start >= (kept.at(-1)?.end ?? 0)) kept.push(f);
  return kept;
}
