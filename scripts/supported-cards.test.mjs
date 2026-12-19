import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CARD_PROFILES, isRetiredCardType } from '../packages/core/src/card-profiles.ts';
import { loadSupportedCards, renderCardsPage, renderSupportedCards } from './supported-cards.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cards = loadSupportedCards(root);
const template = readFileSync(join(root, 'site/cards.html'), 'utf8');

describe("Your club's card page: Supported cards", () => {
  it('lists every built-in card type the app offers, and no retired one', () => {
    const offered = CARD_PROFILES.filter((p) => !isRetiredCardType(p.id)).map((p) => p.id);
    expect(cards.map((c) => c.id).sort()).toEqual([...offered].sort());
  });

  it('links each card to its blank picture, which exists', () => {
    for (const c of cards) {
      expect(existsSync(join(root, 'presets/card-profiles', c.blankImage))).toBe(true);
      expect(c.picture).toMatch(new RegExp(`^cards/${c.id}\\.(png|jpg)$`));
    }
  });

  it('gives each card its name, linked to its blank picture, and its club if named', () => {
    const vic = cards.find((c) => c.id === 'regional-16');
    expect(renderSupportedCards([vic])).toBe(
      '<li><a href="cards/regional-16.png">VIC 16 sections</a></li>',
    );
    expect(renderSupportedCards([{ ...vic, club: 'Some Trials Club' }])).toBe(
      '<li><a href="cards/regional-16.png">VIC 16 sections</a> (Some Trials Club)</li>',
    );
  });

  it('fills the page marker', () => {
    const page = renderCardsPage(template, cards);
    expect(page).not.toContain('<!-- cards:supported -->');
    for (const c of cards) expect(page).toContain(`>${c.name}</a>`);
  });

  it('escapes text from a card file', () => {
    const html = renderSupportedCards([{ ...cards[0], name: '<b>Club & "Co"</b>', club: '' }]);
    expect(html).toContain('&lt;b&gt;Club &amp; &quot;Co&quot;&lt;/b&gt;');
  });

  it('fails the build if the page loses its marker', () => {
    expect(() => renderCardsPage('<html></html>', cards)).toThrow(/cards:supported/);
  });
});
