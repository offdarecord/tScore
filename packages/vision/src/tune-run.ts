/**
 * Tune the built-in card profiles' thresholds from real event photos (#286), on the maintainer's
 * laptop:
 *
 *     npm run tune:profiles -- <event files or folders…> [--photos <folder>] [--out tune-report]
 *
 * Finds every event (`.tscore` file, or a folder with `event.sqlite`) under the paths given,
 * takes each card's scores as finally kept, finds its photo (with the event, or in a `--photos`
 * folder), re-reads it with tScore's reader and tries every pair of thresholds on the
 * rows (see tune.ts). A card type that isn't built in is read from the `.tscore` file, which
 * carries it since 0.9.15 (#550). Writes tune-report.md and tune-report.json to `--out`: counts and
 * thresholds only. The photos and scores have riders' names: they are only read, never copied
 * or written anywhere.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { cardProfile, type CardProfile } from '@tscore/core';
import {
  BUILT_IN_CARDS,
  decodePhoto,
  eventCardTypes,
  eventPhotos,
  findEvents,
  folderPhotos,
  openEvent,
  photoReader,
  type PhotoReader,
} from './real-card-files.js';
import { readerProfile } from './reader.js';
import { tuneProfile, tuneReport, type TuneCard } from './tune.js';

/** Each built-in card type's reader, with the blank card it reads against, as the scan desk has. */
const readers = new Map<string, PhotoReader>();
function deskReaderFor(profile: CardProfile, folder: string | URL = BUILT_IN_CARDS): PhotoReader {
  let got = readers.get(profile.id);
  if (!got) {
    got = photoReader(profile, folder);
    readers.set(profile.id, got);
  }
  return got;
}
/** Every card type tuned, built in or carried in an event file (#550), by id. */
const profiles = new Map<string, CardProfile>();

const args = process.argv.slice(2);
const named = (name: string) =>
  args.flatMap((a, i) => (a === `--${name}` && args[i + 1] ? [args[i + 1] as string] : []));
const out = named('out')[0] ?? 'tune-report';
const photoDirs = named('photos').map(folderPhotos);
const inputs = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (inputs.length === 0) {
  console.error(
    'Usage: npm run tune:profiles -- <event files or folders…> [--photos <folder>] [--out <folder>]',
  );
  process.exit(2);
}

const skipped: Record<string, number> = {};
const skip = (why: string) => (skipped[why] = (skipped[why] ?? 0) + 1);
const byProfile = new Map<string, TuneCard[]>();
const seen = new Set<string>();
const events = inputs.flatMap((p) => findEvents(p));
let eventsUsed = 0;
let photos = 0;

for (const path of events) {
  let ev: ReturnType<typeof openEvent>;
  try {
    ev = openEvent(path);
  } catch (e) {
    console.error(`An event couldn't be opened (${(e as Error).message}).`);
    continue;
  }
  const sources = [eventPhotos(path), ...photoDirs];
  const carried = eventCardTypes(path);
  try {
    const setup = JSON.parse(
      String(
        (ev.db.prepare('SELECT setup_json FROM event').get() as { setup_json: string }).setup_json,
      ),
    ) as { card_profile?: string };
    const hasProfile =
      ev.db.prepare("SELECT 1 FROM pragma_table_info('card') WHERE name = 'card_profile'").get() !==
      undefined;
    const cards = ev.db
      .prepare(
        `SELECT id, image_path${hasProfile ? ', card_profile' : ''} FROM card WHERE image_path IS NOT NULL`,
      )
      .all() as { id: string; image_path: string; card_profile?: string | null }[];
    const scores = ev.db.prepare(
      'SELECT section, value, source, reason FROM score_version WHERE card_id = ? AND superseded_by IS NULL ORDER BY section',
    );
    let used = false;
    for (const card of cards) {
      const photo = basename(card.image_path);
      if (seen.has(photo)) continue;
      const current = scores.all(card.id) as {
        section: number;
        value: number | null;
        source: string;
        reason: string | null;
      }[];
      if (current.some((s) => s.reason === 'DISCARDED')) {
        skip('discarded, to be scanned again');
        continue;
      }
      if (current.length === 0) {
        skip('no scores yet');
        continue;
      }
      if (current.some((s, i) => s.section !== i + 1 || s.value === null)) {
        skip('scores not all decided');
        continue;
      }
      let bytes: Uint8Array | null = null;
      for (const source of sources) bytes ??= source(photo);
      if (!bytes) {
        skip('photo not found');
        continue;
      }
      const id = card.card_profile ?? setup.card_profile;
      const builtIn = cardProfile(id);
      const fromFile = id === undefined ? undefined : carried.cardTypes.get(id);
      const profile = builtIn ?? fromFile?.profile;
      if (!profile) {
        skip('card type not built in, and not in the event file');
        continue;
      }
      profiles.set(profile.id, profile);
      seen.add(photo);
      photos++;
      const reader = builtIn ? deskReaderFor(builtIn) : deskReaderFor(profile, fromFile?.folder);
      const r = reader.read(decodePhoto(bytes));
      if (!r.ok) {
        skip(`not read again (${r.reason})`);
        continue;
      }
      const profileId = profile.id;
      const list = byProfile.get(profileId) ?? [];
      list.push({
        darkness: r.card.rows.map((row) => row.darkness),
        truth: current.map((s) => s.value as number),
        byPerson: current.map((s) => s.source !== 'scan'),
      });
      byProfile.set(profileId, list);
      used = true;
    }
    if (used) eventsUsed++;
  } finally {
    ev.done();
    carried.done();
  }
}

const results = [...byProfile.entries()].map(([profile, cards]) => {
  const p = profiles.get(profile);
  if (!p) throw new Error(profile);
  const reader = readerProfile(p);
  console.error(`${profile}: tuning on ${cards.length} cards…`);
  return { profile, result: tuneProfile(cards, reader, p.thresholds, p.thresholds.adaptive ?? {}) };
});
const date = new Date().toISOString().slice(0, 10);
const report = tuneReport(results, { date, events: eventsUsed, photos, skipped });
console.log(report);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'tune-report.md'), report + '\n');
writeFileSync(
  join(out, 'tune-report.json'),
  JSON.stringify({ date, events: eventsUsed, photos, skipped, results }, null, 2) + '\n',
);
console.error(`Written to ${join(out, 'tune-report.md')} and tune-report.json`);
