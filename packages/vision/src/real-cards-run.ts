/**
 * Read every real card in the private test folder and compare with its true scores:
 *
 *     npm run test:real-cards -- [folder] [--update-baseline]
 *
 * The folder (or TSCORE_REAL_CARDS) is described in docs/maintainers/real-cards.md. Fails on any
 * row read wrong, on a card type reading worse than real-cards-baseline.json, or on a missing
 * photo. The photos have riders' names: they are only read, and only counts are kept.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import {
  canonicalCardType,
  cardProfile,
  checkCardProfile,
  isRetiredCardType,
  readByCamera,
  type CardProfile,
} from '@tscore/core';
import {
  BUILT_IN_CARDS,
  decodePhoto,
  eventFileName,
  eventPhotos,
  findEvents,
  folderPhotos,
  photoReader,
  type PhotoReader,
} from './real-card-files.js';
import {
  addTallies,
  baselineOf,
  checkCard,
  NO_CARDS,
  parseTruth,
  problemsWith,
  realCardReport,
  type Baseline,
  type RealCardTally,
} from './real-cards.js';

const BASELINE = new URL('../real-cards-baseline.json', import.meta.url);

const args = process.argv.slice(2);
const update = args.includes('--update-baseline');
const folder = args.find((a) => !a.startsWith('--')) ?? process.env['TSCORE_REAL_CARDS'] ?? '';
const unknown = args.find((a) => a.startsWith('--') && a !== '--update-baseline');
if (unknown || !folder || !existsSync(join(folder, 'truth'))) {
  console.error(
    unknown
      ? `Unknown option ${unknown}.`
      : folder
        ? 'That folder has no truth folder of score files.'
        : 'Give the real cards folder, or set TSCORE_REAL_CARDS to it.',
  );
  console.error('Usage: npm run test:real-cards -- [folder] [--update-baseline]');
  process.exit(2);
}

/** The card types added on the laptop the cards came from, kept with them. */
const taughtFolder = join(folder, 'card-profiles');
const taught = existsSync(taughtFolder)
  ? readdirSync(taughtFolder)
      .filter((name) => name.endsWith('.json'))
      .map((name) => checkCardProfile(JSON.parse(readFileSync(join(taughtFolder, name), 'utf8'))))
  : [];

const readers = new Map<string, PhotoReader>();
function readerOf(profile: CardProfile): PhotoReader {
  const got =
    readers.get(profile.id) ??
    photoReader(profile, cardProfile(profile.id) ? BUILT_IN_CARDS : taughtFolder);
  readers.set(profile.id, got);
  return got;
}

const events = findEvents(folder).map((path) => ({
  name: eventFileName(path),
  photo: eventPhotos(path),
}));
const loose = folderPhotos(join(folder, 'cards'));

/** A photo by its name: with the event its score file is named after, then anywhere else. */
function photoOf(event: string, name: string): Uint8Array | null {
  const own = events.filter((e) => e.name === event);
  for (const { photo } of [...own, ...events]) {
    const bytes = photo(name);
    if (bytes) return bytes;
  }
  return loose(name);
}

const results = new Map<string, RealCardTally>();
const seen = new Map<string, string>();
const failed: string[] = [];
const skipped = new Map<string, number>();

for (const file of readdirSync(join(folder, 'truth')).filter((name) => name.endsWith('.csv'))) {
  const event = basename(file, '.csv');
  for (const card of parseTruth(readFileSync(join(folder, 'truth', file), 'utf8'))) {
    // A photo can be in two copies of one event: it counts once, and its scores must agree.
    const says = JSON.stringify([card.cardType, card.scores]);
    const before = seen.get(card.file);
    if (before !== undefined) {
      if (before !== says) failed.push(`${card.file}: two score files disagree`);
      continue;
    }
    seen.set(card.file, says);
    const type = canonicalCardType(card.cardType);
    const profile = cardProfile(type) ?? taught.find((p) => p.id === type);
    if (!profile) {
      failed.push(`${card.file}: no card type ${type}`);
      continue;
    }
    if (isRetiredCardType(type) || !readByCamera(profile)) {
      skipped.set(type, (skipped.get(type) ?? 0) + 1);
      continue;
    }
    const bytes = photoOf(event, card.file);
    if (!bytes) {
      failed.push(`${card.file}: photo not found`);
      continue;
    }
    const read = readerOf(profile).read(decodePhoto(bytes));
    const checked = checkCard(read.ok ? read.card.rows : null, card.scores, profile.rows);
    results.set(type, addTallies(results.get(type) ?? NO_CARDS, checked.tally));
    if (checked.wrongSections.length > 0) {
      console.error(`WRONG  ${event}  ${card.file}  sections ${checked.wrongSections.join(', ')}`);
    }
  }
}

const baseline = (JSON.parse(readFileSync(BASELINE, 'utf8')) as { card_types: Baseline })
  .card_types;
console.log(realCardReport(results, baseline));
for (const [type, cards] of skipped) console.log(`Not read by the camera: ${type}, ${cards} cards`);
for (const why of failed) console.error(why);

const wrong = [...results.values()].some((t) => t.wrong > 0);
if (failed.length > 0 || results.size === 0) {
  console.error('FAILED: the folder is incomplete. Let OneDrive finish syncing, or fix it.');
  process.exit(1);
}
if (update && !wrong) {
  const note =
    'Set by npm run test:real-cards -- --update-baseline. Counts and rates only: never names, photos or paths.';
  writeFileSync(
    BASELINE,
    JSON.stringify({ $comment: note, card_types: baselineOf(results) }, null, 2) + '\n',
  );
  console.log('Baseline updated: commit packages/vision/real-cards-baseline.json and say why.');
} else {
  const problems = problemsWith(results, baseline);
  for (const p of problems) console.error(`FAILED: ${p}`);
  if (update) console.error('The baseline was not changed: no card may be read wrong.');
  if (problems.length > 0) process.exit(1);
  console.log('Passed: none read wrong, and no card type reads worse than the baseline.');
}
