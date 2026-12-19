// The website's Supported cards list (site/cards.html): one line per card type built into tScore
// that the scan desk reads, each linking to its blank card picture. Built from
// presets/card-profiles/ by build-site.mjs, so a card type added there shows on the website with
// no other change. Only punched cards are listed: the scan desk reads punched cards only, and a
// pen-marked card is kept just so old events open (ADR 0019).

import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { escape } from './hardware.mjs';

/** Every built-in card type the scan desk reads, by name. */
export function loadSupportedCards(root) {
  const dir = join(root, 'presets/card-profiles');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))
    .filter((p) => p.marking_style === 'punch')
    .map((p) => {
      if (!p.blank_image) throw new Error(`presets/card-profiles/${p.id}.json: no blank_image`);
      return {
        id: p.id,
        name: p.name,
        // The name already says the region and the sections; a club, if the file names one, doesn't.
        club: p.credit?.club ?? '',
        // Non-breaking spaces, so a phone never splits the size over two lines.
        size: `${Math.round(p.card.width_mm)}\u00a0×\u00a0${Math.round(p.card.height_mm)}\u00a0mm`,
        blankImage: p.blank_image,
        picture: `cards/${p.id}${extname(p.blank_image)}`,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

/** The list items for the page's `<!-- cards:supported -->` marker. */
export function renderSupportedCards(cards) {
  return cards
    .map((c) => {
      const facts = [c.club, c.size, 'punched'].filter(Boolean);
      return `<li><a href="${escape(c.picture)}">${escape(c.name)}</a>: ${escape(facts.join(', '))}</li>`;
    })
    .join('\n');
}

/** Fills the page's `<!-- cards:supported -->` marker. */
export function renderCardsPage(template, cards) {
  if (!template.includes('<!-- cards:supported -->')) {
    throw new Error('site/cards.html: no <!-- cards:supported --> marker');
  }
  return template.replace('<!-- cards:supported -->', renderSupportedCards(cards));
}
