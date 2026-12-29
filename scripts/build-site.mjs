// Builds the project website (GitHub Pages) into _site/: the page in site/, the README and
// tour pictures from docs/media/, the guide's card exceptions picture, the banner, and the icons
// from the app icon, the Your club's card page's Supported cards list from presets/card-profiles/, and the Recommended hardware page's product cards from site/hardware.json. The Pages workflow runs it; locally:
//
//   npm run site      then open _site/index.html

import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadHardware, renderHardwarePage } from './hardware.mjs';
import { writeSiteIcons } from './site-icons.mjs';
import { loadSupportedCards, renderCardsPage } from './supported-cards.mjs';
import { loadVideos, renderHomePage } from './videos.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, '_site');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'media'), { recursive: true });
cpSync(join(root, 'site'), out, {
  recursive: true,
  filter: (src) => !src.endsWith('hardware.json') && !src.endsWith('videos.json'),
});
// The home page's how-to videos, from site/videos.json.
writeFileSync(
  join(out, 'index.html'),
  renderHomePage(readFileSync(join(root, 'site/index.html'), 'utf8'), loadVideos(root)),
);
// Your club's card: the Supported cards list and its blank card pictures, from
// presets/card-profiles/, so a card type built in later shows with no change here.
const cards = loadSupportedCards(root);
writeFileSync(
  join(out, 'cards.html'),
  renderCardsPage(readFileSync(join(root, 'site/cards.html'), 'utf8'), cards),
);
mkdirSync(join(out, 'cards'), { recursive: true });
for (const c of cards) {
  cpSync(join(root, 'presets/card-profiles', c.blankImage), join(out, c.picture));
}
// Recommended hardware: product cards and Amazon links from site/hardware.json.
writeFileSync(
  join(out, 'hardware.html'),
  renderHardwarePage(readFileSync(join(root, 'site/hardware.html'), 'utf8'), loadHardware(root)),
);
for (const f of readdirSync(join(root, 'docs/media')).filter((f) => f.endsWith('.png'))) {
  cpSync(join(root, 'docs/media', f), join(out, 'media', f));
}
cpSync(join(root, 'assets/tscore-banner.jpg'), join(out, 'media/banner.jpg'));
// The card exceptions picture, shared with the user guide's Card exceptions page (#452).
cpSync(
  join(root, 'docs/guide/images/card-row-exceptions.svg'),
  join(out, 'media/card-row-exceptions.svg'),
);
// The browser tab, bookmark and home-screen icons, from the app icon (#116).
writeSiteIcons(root, out);
console.log('Built _site/');
