/**
 * Tune the built-in card profiles' thresholds from real event photos (#286), on the maintainer's
 * laptop:
 *
 *     npm run tune:profiles -- <event files or folders…> [--photos <folder>] [--out tune-report]
 *
 * Finds every event (`.tscore` file, or a folder with `event.sqlite`) under the paths given,
 * takes each card's scores as finally kept, finds its photo (in the event's `cards` folder, or a
 * `--photos` folder), re-reads it with tScore's reader and tries every pair of thresholds on the
 * rows (see tune.ts). Writes tune-report.md and tune-report.json to `--out`: counts and
 * thresholds only. The photos and scores have riders' names: they are only read, never copied
 * or written anywhere.
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { cardProfile, type CardProfile } from '@tscore/core';
import { unzipSync } from 'fflate';
import jpeg from 'jpeg-js';
import { blankReferenceFor, type BlankReference } from './blank-reference.js';
import { toGrey } from './image.js';
import { readCard, readerProfile, type ReaderProfile } from './reader.js';
import { blankReferenceFromStraight } from './teach.js';
import { decodePng } from './test-png.js';
import { tuneProfile, tuneReport, type TuneCard } from './tune.js';

/**
 * Each built-in card type's reader and the blank card it reads against, as the scan desk has
 * them: its blank card's picture when it ships one (tas-15), else the drawn or plain one.
 */
const readers = new Map<string, { reader: ReaderProfile; reference: BlankReference }>();
function deskReaderFor(profile: CardProfile) {
  let got = readers.get(profile.id);
  if (!got) {
    const reader = readerProfile(profile);
    let reference = blankReferenceFor(reader);
    if (profile.blank_image && profile.grid.on_card) {
      const file = new URL(
        `../../../presets/card-profiles/${profile.blank_image}`,
        import.meta.url,
      );
      reference = blankReferenceFromStraight(
        toGrey(decodePng(readFileSync(file)), 'luma'),
        profile,
        reader,
      );
    }
    got = { reader, reference };
    readers.set(profile.id, got);
  }
  return got;
}

const args = process.argv.slice(2);
const named = (name: string) =>
  args.flatMap((a, i) => (a === `--${name}` && args[i + 1] ? [args[i + 1] as string] : []));
const out = named('out')[0] ?? 'tune-report';
const photoDirs = named('photos');
const inputs = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (inputs.length === 0) {
  console.error(
    'Usage: npm run tune:profiles -- <event files or folders…> [--photos <folder>] [--out <folder>]',
  );
  process.exit(2);
}

/** Every event under the paths: `.tscore` files, and folders holding `event.sqlite`. */
function findEvents(path: string, found: string[] = []): string[] {
  const s = statSync(path);
  if (s.isFile()) {
    if (path.endsWith('.tscore') || basename(path) === 'event.sqlite') found.push(path);
    return found;
  }
  for (const name of readdirSync(path)) {
    if (name === 'cards' || name === 'backups' || name === 'exports') continue;
    findEvents(join(path, name), found);
  }
  return found;
}

/** A private copy of the event's database to read (unzipped from a `.tscore`), and its photos' folder. */
function openEvent(path: string): { db: DatabaseSync; cards: string | null; done: () => void } {
  const tmp = mkdtempSync(join(tmpdir(), 'tscore-tune-'));
  const file = join(tmp, 'event.sqlite');
  if (path.endsWith('.tscore')) {
    const entries = unzipSync(readFileSync(path), {
      filter: (f) => f.name.endsWith('event.sqlite'),
    });
    const bytes = Object.values(entries)[0];
    if (!bytes) throw new Error('no event.sqlite inside');
    writeFileSync(file, bytes);
  } else {
    // With its write-ahead log, so the latest scores are read; the event itself is never opened.
    copyFileSync(path, file);
    for (const end of ['-wal', '-shm'])
      if (existsSync(path + end)) copyFileSync(path + end, file + end);
  }
  const db = new DatabaseSync(file);
  const cards = path.endsWith('.tscore') ? null : join(dirname(path), 'cards');
  return {
    db,
    cards,
    done: () => {
      db.close();
      rmSync(tmp, { recursive: true, force: true });
    },
  };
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
      const where = [ev.cards, ...photoDirs].flatMap((d) =>
        d && existsSync(join(d, photo)) ? [join(d, photo)] : [],
      )[0];
      if (!where) {
        skip('photo not found');
        continue;
      }
      const profile = cardProfile(card.card_profile ?? setup.card_profile);
      if (!profile) {
        skip('card type not built in');
        continue;
      }
      seen.add(photo);
      photos++;
      const decoded = jpeg.decode(readFileSync(where), {
        useTArray: true,
        maxMemoryUsageInMB: 1024,
      });
      const { reader, reference } = deskReaderFor(profile);
      const r = readCard(
        { width: decoded.width, height: decoded.height, data: decoded.data },
        reader,
        reference,
      );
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
  }
}

const results = [...byProfile.entries()].map(([profile, cards]) => {
  const p = cardProfile(profile);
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
