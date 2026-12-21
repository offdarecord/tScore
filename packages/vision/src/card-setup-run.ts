/**
 * Set up a card type from one photo of its blank card, on the maintainer's computer (#515): the
 * command-line version of the app's "Add a card type from one photo", with the same vision code.
 *
 *     npm run card:setup -- <blank photo .jpg/.png> --id <id> --name "<name>"
 *       --scores 0,1,2,3,5 [--rule inverse-all-but-one|none] [--out <folder>]
 *
 * `--scores` are the scores printed across the card, left to right, as on the photo: the app
 * reads them from the print with the computer's fonts, which a command line doesn't have.
 * Writes, into `--out` (default `card-setup`):
 *
 * - `<id>.json`: the card type, `assisted` and untuned, as the app would make it;
 * - `<id>.blank.png`: the blank card straightened, which the reader compares cards with;
 * - `<id>.check.png`: the same with a red ring on every cell the reader looks at. Check every
 *   ring sits on a score before going on (`npm run tune:profiles -- --profile …`).
 *
 * Only the blank card is read: it has no rider's name.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkCardProfile, type CardProfile } from '@tscore/core';
import { cellMm, foundByPrint, howItsFound, setUpCard } from './card-setup.js';
import { profileFromBlank } from './layout.js';
import { encodePng } from './png-file.js';
import { decodePhoto } from './real-card-files.js';
import { drawLayout } from './setup-check.js';
import { decodePng } from './test-png.js';

const args = process.argv.slice(2);
const named = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const photo = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const id = named('id');
const name = named('name') ?? id;
const scores = named('scores')
  ?.split(',')
  .map((s) => Number(s.trim()));
const rule = (named('rule') ?? 'inverse-all-but-one') as CardProfile['correction_rules'];
const out = named('out') ?? 'card-setup';
if (
  !photo ||
  !id ||
  !/^[a-z0-9-]+$/.test(id) ||
  !scores?.length ||
  scores.some((s) => !Number.isInteger(s) || s < 0) ||
  !['inverse-all-but-one', 'none'].includes(rule)
) {
  console.error(
    'Usage: npm run card:setup -- <blank photo> --id <lower-case-id> --name "<name>" --scores 0,1,2,3,5 [--rule inverse-all-but-one|none] [--out <folder>]',
  );
  process.exit(2);
}

const bytes = readFileSync(photo);
const frame = /\.png$/i.test(photo) ? decodePng(bytes) : decodePhoto(bytes);
const result = setUpCard(frame);
const setup = result.setup;
if (!setup) {
  console.error(`The card wasn't found on that photo: ${result.retake ?? 'take it again'}.`);
  console.error('Lay the blank card flat on the dark mat, the whole card in the picture.');
  process.exit(1);
}
if (setup.columns.length !== scores.length) {
  console.error(
    `tScore found ${setup.columns.length} score columns, but --scores gives ${scores.length}. ` +
      'Set the card up in the app (Card types → Add from a photo) and drag the circles instead.',
  );
  process.exit(1);
}

// The columns as found, left to right, each given the score printed above it.
const columns = [...setup.columns]
  .sort((a, b) => a.x_mm - b.x_mm)
  .map((c, i) => ({ ...c, score: scores[i] as number }));
const placed = { rows: setup.rows, grid: setup.grid, columns };
const cell = cellMm(placed);
const at = howItsFound(result.frame, setup, placed);
const made = profileFromBlank(
  { card: setup.card, rows: placed.rows, grid: at.grid },
  { id, name: name ?? id, columns, correction_rules: rule, locator: at.locator, cell_mm: cell },
  { drawn: false, date: new Date().toISOString().slice(0, 10) },
);
const findable =
  made.locator !== 'card-edges' || foundByPrint(result.frame, setup.straight, made, setup.corners);
const profile = checkCardProfile({
  ...made,
  locator: findable ? made.locator : 'manual-corners',
  blank_image: `${id}.blank.png`,
});

mkdirSync(out, { recursive: true });
writeFileSync(join(out, `${id}.json`), `${JSON.stringify(profile, null, 2)}\n`);
writeFileSync(join(out, `${id}.blank.png`), encodePng(setup.straight));
writeFileSync(
  join(out, `${id}.check.png`),
  encodePng(
    drawLayout(setup.straight, { ...placed, grid: at.grid, card: setup.card, cell_mm: cell }),
  ),
);
console.log(
  [
    `${id}: ${setup.card.width_mm} × ${setup.card.height_mm} mm, ${setup.rows} rows, scores ${scores.join(' ')}.`,
    `Found by ${profile.locator}${result.turned ? ' (the photo was upside down)' : ''}${setup.start === 'guessed' ? '; the layout is only a guess' : ''}.`,
    `Written to ${out}. Open ${id}.check.png: every red ring must sit on a score.`,
    ...(profile.locator === 'manual-corners'
      ? ['It can only be found by clicking its corners: set it up in the app instead.']
      : []),
  ].join('\n'),
);
