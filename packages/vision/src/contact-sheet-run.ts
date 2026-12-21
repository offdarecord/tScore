/**
 * Draft a new card design's true scores from its used-card photos, for the maintainer to
 * eye-check (#515):
 *
 *     npm run card:truth -- --profile <card.json | card.tscore-card> --photos <folder> [--out <folder>]
 *
 * Reads every JPEG in `--photos` with the card type, and writes `truth-draft.csv` and
 * `contact-sheet.html` to `--out` (default: the photos folder itself). Open the contact sheet,
 * check every card against its photo, correct the scores and press "Save truth.csv"; then
 * `npm run tune:profiles -- --profile … --photos … --truth truth.csv`. The photos have riders'
 * names: they stay where they are, linked from the page, never copied. Keep `--out` in the
 * private folder.
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { contactSheetHtml, draftTruthCsv, type DraftCard } from './contact-sheet.js';
import { decodePhoto, folderPhotos, loadCardType, photoReader } from './real-card-files.js';

const args = process.argv.slice(2);
const named = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const profileFile = named('profile');
const photos = named('photos');
if (!profileFile || !photos) {
  console.error(
    'Usage: npm run card:truth -- --profile <card.json | card.tscore-card> --photos <folder> [--out <folder>]',
  );
  process.exit(2);
}
const out = named('out') ?? photos;

const own = loadCardType(profileFile);
try {
  const { profile } = own;
  const reader = photoReader(profile, own.folder);
  const photo = folderPhotos(photos);
  const files = readdirSync(photos)
    .filter((f) => /\.jpe?g$/i.test(f))
    .sort();
  const cards: DraftCard[] = files.map((file, i) => {
    console.error(`${i + 1} of ${files.length}`);
    const bytes = photo(file);
    const r = bytes ? reader.read(decodePhoto(bytes)) : null;
    return { file, rows: r?.ok ? r.card.rows : null };
  });
  const href = (file: string) =>
    relative(out, join(photos, file)).split(/[\\/]/).map(encodeURIComponent).join('/');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'truth-draft.csv'), draftTruthCsv(cards, profile.id, profile.rows));
  writeFileSync(
    join(out, 'contact-sheet.html'),
    contactSheetHtml(cards, profile.id, profile.rows, href),
  );
  const unread = cards.filter((c) => !c.rows).length;
  console.log(
    `${cards.length} cards drafted (${unread} not found: another card type, or the card isn't clear on its photo). ` +
      `Open ${join(out, 'contact-sheet.html')}, check every card, then Save truth.csv.`,
  );
} finally {
  own.done();
}
