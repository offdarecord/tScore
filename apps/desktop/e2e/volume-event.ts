/**
 * A large synthetic event for the volume tests (#289): 250 invented riders in five classes, two
 * days of four laps of 12 sections, about 2,000 cards, each with a photo of a drawn card. About
 * 50 cards wait in the Review queue (a section not read). Invented riders and drawn cards only.
 *
 * Built straight into the event's store, as the scan desk saves cards: a photo in `cards\`, then
 * the card. Shared by the Node volume test (src/main/volume.test.ts) and the app's end-to-end
 * volume test (volume.spec.ts).
 */
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { EventStore, type RecordCard, type StoreContext } from '@tscore/store';
import { syntheticCard } from '@tscore/vision';
import { encode } from 'jpeg-js';

export const VOLUME = {
  riders: 250,
  classes: ['Expert', 'Intermediate', 'Clubman', 'Sportsman', 'Junior'],
  days: 2,
  laps: 4,
  sections: 12,
  /** Every this-many-th card has a section the desk couldn't read: about 50 in review. */
  reviewEvery: 40,
} as const;

/** The cards the event expects: every rider, day and lap. */
export const VOLUME_CARDS = VOLUME.riders * VOLUME.days * VOLUME.laps;

const SETUP = {
  schema: 'tscore.event_setup/1',
  event: { name: 'Volume Test Trial', code: 'VOLUME' },
  days: Array.from({ length: VOLUME.days }, (_, i) => ({
    day: i + 1,
    date: `2027-03-0${6 + i}`,
  })),
  classes: VOLUME.classes.map((name, i) => ({
    name,
    order: 10 * (i + 1),
    days: Object.fromEntries(
      Array.from({ length: VOLUME.days }, (_, d) => [
        String(d + 1),
        { sections: VOLUME.sections, laps: VOLUME.laps },
      ]),
    ),
  })),
};

/** A store context with a clock that moves a second each call. */
export function volumeContext(): StoreContext {
  let t = Date.parse('2027-03-06T08:00:00Z');
  return {
    stationId: '00000000-0000-4000-8000-00000000b289',
    appVersion: '0.0.0-test',
    operator: 'Desk 1',
    now: () => new Date((t += 1000)),
  };
}

/** A small repeatable random number generator. */
function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
}

/**
 * A card photo as the desk keeps one: a drawn card at the desk's 1280 × 960, JPEG quality 85
 * (as the desk saves it), with some camera noise so it's about the size a real one is.
 */
export function cardPhoto(): Uint8Array {
  const frame = syntheticCard({
    punches: Array.from({ length: 16 }, (_, i) => [[0, 1, 2, 3, 5][i % 5] ?? 0]),
    width: 1280,
    height: 960,
    columnWidth: 40,
    angle: 3,
    mat: 4,
    columnInk: 30,
    paper: 232,
    noise: 8,
    seed: 289,
  });
  const out = encode(
    { width: frame.width, height: frame.height, data: Buffer.from(frame.data) },
    85,
  );
  return new Uint8Array(out.data);
}

/** One card of the event: rider `number`, `day`, `lap`. */
export function volumeCard(number: number, day: number, lap: number, k: number): RecordCard {
  const next = random(number * 7919 + day * 31 + lap);
  const values = [0, 0, 0, 1, 1, 2, 3, 5] as const;
  const scores: (number | null)[] = Array.from(
    { length: VOLUME.sections },
    () => values[Math.floor(next() * values.length)] ?? 0,
  );
  const review = k % VOLUME.reviewEvery === VOLUME.reviewEvery - 1;
  if (review) scores[k % VOLUME.sections] = null;
  return {
    number,
    day,
    lap,
    scores,
    source: 'scan',
    confidence: scores.map((s) => (s === null ? 0.1 : 0.9)),
    reasons: scores.map((s) => (s === null ? 'NO_PUNCH' : null)),
    imagePath: `cards/${number}-${day}-${lap}.jpg`,
    cardProfile: 'regional-16',
  };
}

/** The event's cards in the order they come in: each lap's cards, rider by rider. */
export function volumeCards(): RecordCard[] {
  const out: RecordCard[] = [];
  let k = 0;
  for (let day = 1; day <= VOLUME.days; day++) {
    for (let lap = 1; lap <= VOLUME.laps; lap++) {
      for (let n = 1; n <= VOLUME.riders; n++) out.push(volumeCard(n, day, lap, k++));
    }
  }
  return out;
}

/**
 * Make the event in `folder`, with every card but the last `leaveOut` (to be saved later, as
 * the card a recalculation follows). Returns the store, open, and how long the cards took.
 */
export function buildVolumeEvent(
  folder: string,
  options: { photos: boolean; leaveOut?: number },
): { store: EventStore; saveMs: number; left: RecordCard[] } {
  const store = EventStore.create(folder, SETUP, volumeContext());
  VOLUME.classes.forEach((cls, c) => {
    const per = VOLUME.riders / VOLUME.classes.length;
    for (let i = 0; i < per; i++) {
      const number = c * per + i + 1;
      store.addEntry({
        number,
        riders: [{ givenName: 'Test', familyName: `Rider ${number}` }],
        competitionStatus: 'competitive',
        status: 'riding',
        classes: [cls],
      });
    }
  });
  const cards = volumeCards();
  const left = cards.splice(cards.length - (options.leaveOut ?? 0));
  const photo = options.photos ? cardPhoto() : null;
  mkdirSync(join(folder, 'cards'), { recursive: true });
  const started = performance.now();
  for (const card of cards) {
    if (photo && card.imagePath) writeFileSync(join(folder, card.imagePath), photo);
    store.recordCard(card);
  }
  return { store, saveMs: performance.now() - started, left };
}

/** A folder's size in bytes, everything in it. */
export function folderBytes(folder: string): number {
  let total = 0;
  for (const name of readdirSync(folder)) {
    const path = join(folder, name);
    const s = statSync(path);
    total += s.isDirectory() ? folderBytes(path) : s.size;
  }
  return total;
}

/** Bytes as megabytes, one decimal place. */
export const mb = (bytes: number) => Math.round(bytes / 100_000) / 10;
