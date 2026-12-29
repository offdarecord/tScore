import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CARD_PROFILES, newEventSetup, withUsualClasses, type CardProfile } from '@tscore/core';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { afterEach, describe, expect, it } from 'vitest';
import { CardProfileShelf, type BroughtCardTypes } from './card-profiles.js';
import { EventLibrary } from './library.js';
import { checkCanPack, MOVE_LIMITS, unpackEvent } from './move.js';

// Invented riders only.

const libraries: EventLibrary[] = [];
afterEach(() => {
  while (libraries.length) libraries.pop()!.close();
});

function laptop() {
  const root = mkdtempSync(join(tmpdir(), 'tscore-move-'));
  let t = Date.parse('2027-02-01T09:00:00Z');
  const shelf = new CardProfileShelf(join(root, 'settings'));
  const lib = new EventLibrary({
    settingsDir: join(root, 'settings'),
    cardShelf: shelf,
    eventsDir: join(root, 'Documents', 'tScore'),
    appVersion: '0.0.0-test',
    now: () => new Date((t += 60_000)),
  });
  libraries.push(lib);
  return { lib, root, shelf };
}

/** An invented club card type, set up on one laptop (a built-in's reading, its own id). */
const CLUB_CARD: CardProfile = {
  ...(CARD_PROFILES.find((p) => p.id === 'tas-15') as CardProfile),
  id: 'example-club-15',
  name: 'Example club card',
  trust: 'assisted',
};
const PNG = {
  type: 'png' as const,
  bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]),
};

function eventWithARider(lib: EventLibrary) {
  const store = lib.create({
    ...withUsualClasses(newEventSetup('2027-02-06')),
    event: { name: 'Club Trial', code: 'MV1' },
  });
  store.addEntry({
    number: 7,
    riders: [{ givenName: 'Avery', familyName: 'Stone' }],
    competitionStatus: 'competitive',
    status: 'riding',
    classes: ['Trial 1'],
  });
  return store;
}

describe('moving an event to another laptop', () => {
  it('carries the event and its card photos, but not backups or exports', () => {
    const a = laptop();
    const store = eventWithARider(a.lib);
    writeFileSync(join(store.folder, 'cards', '7-1-1.jpg'), 'photo');
    mkdirSync(join(store.folder, 'cards', 'day2'));
    writeFileSync(join(store.folder, 'cards', 'day2', '7-1-2.jpg'), 'photo 2');
    writeFileSync(join(store.folder, 'exports', 'results.pdf'), 'pdf');
    store.backup('manual');
    const file = join(a.root, 'Club Trial.tscore');
    const saved = a.lib.saveForMove(file);
    expect(saved.files).toBe(3);

    const names = Object.keys(unzipSync(readFileSync(file))).sort();
    expect(names).toEqual([
      'cards/7-1-1.jpg',
      'cards/day2/7-1-2.jpg',
      'event.sqlite',
      'manifest.json',
    ]);
    expect(store.auditLog().at(-1)).toMatchObject({
      kind: 'event.move_out',
      detail: { file: 'Club Trial.tscore' },
    });

    const b = laptop();
    const moved = b.lib.openMoved(file);
    expect(moved.folder).toBe(join(b.lib.eventsDir, '2027-02-06 MV1'));
    expect(moved.eventId).toBe(store.eventId);
    expect(moved.entries().map((e) => e.number)).toEqual([7]);
    expect(readFileSync(join(moved.folder, 'cards', 'day2', '7-1-2.jpg'), 'utf8')).toBe('photo 2');
    expect(moved.auditLog().at(-1)).toMatchObject({ kind: 'event.move_in' });
    expect(b.lib.recent()[0]?.folder).toBe(moved.folder);
  });

  it('saves an event whose results are final, open or closed, and it stays final', () => {
    const a = laptop();
    const store = eventWithARider(a.lib);
    store.markFinal(1, { revision: 1 });
    const open = join(a.root, 'open.tscore');
    a.lib.saveForMove(open);
    // Closed, as Manage events saves it.
    const { folder } = store;
    a.lib.close();
    const closed = join(a.root, 'closed.tscore');
    a.lib.saveCopyOf(folder, closed);

    for (const file of [open, closed]) {
      const moved = laptop().lib.openMoved(file);
      expect(moved.finalState()).toMatchObject({ revision: 1, reopened: false });
      expect(moved.finalResults(1)).toEqual({ revision: 1 });
    }
  });

  it("never overwrites an event that's already on the laptop", () => {
    const a = laptop();
    eventWithARider(a.lib);
    const file = join(a.root, 'copy.tscore');
    a.lib.saveForMove(file);
    const first = a.lib.current!.folder;
    const again = a.lib.openMoved(file);
    expect(again.folder).toBe(`${first} (2)`);
  });

  it('refuses a damaged or incomplete copy, and leaves no folder behind', () => {
    const a = laptop();
    eventWithARider(a.lib);
    const file = join(a.root, 'copy.tscore');
    a.lib.saveForMove(file);
    const entries = unzipSync(readFileSync(file));
    const b = laptop();
    const tryOpen = (zip: Record<string, Uint8Array>) => {
      const bad = join(b.root, 'bad.tscore');
      writeFileSync(bad, zipSync(zip));
      return () => b.lib.openMoved(bad);
    };
    const damaged = expect.objectContaining({ code: 'STORE_MOVE_FILE' });

    // A changed byte.
    const sqlite = entries['event.sqlite']!.slice();
    sqlite[200] = sqlite[200]! ^ 0xff;
    expect(tryOpen({ ...entries, 'event.sqlite': sqlite })).toThrow(damaged);
    // A missing file.
    const missing = { ...entries };
    delete missing['event.sqlite'];
    expect(tryOpen(missing)).toThrow(damaged);
    // A path that would escape the event folder.
    const manifest = JSON.parse(strFromU8(entries['manifest.json']!)) as {
      files: { path: string }[];
    };
    manifest.files[0]!.path = '../evil.sqlite';
    expect(tryOpen({ ...entries, 'manifest.json': strToU8(JSON.stringify(manifest)) })).toThrow(
      damaged,
    );
    // Not a zip at all.
    const junk = join(b.root, 'junk.tscore');
    writeFileSync(junk, 'not a zip');
    expect(() => b.lib.openMoved(junk)).toThrow(damaged);

    expect(existsSync(b.lib.eventsDir) ? readdirSync(b.lib.eventsDir) : []).toEqual([]);
  });

  describe('how big a file may be', () => {
    const tooBig = expect.objectContaining({ code: 'STORE_MOVE_TOO_BIG' });

    /** A saved event with one photo, and the file's bytes. */
    function saved() {
      const a = laptop();
      const store = eventWithARider(a.lib);
      writeFileSync(join(store.folder, 'cards', '7-1-1.jpg'), new Uint8Array(5000));
      const file = join(a.root, 'copy.tscore');
      a.lib.saveForMove(file);
      return { a, store, file, bytes: readFileSync(file) };
    }

    /** Where `name`'s entry is in the zip's directory. */
    function directoryEntry(zip: Buffer, name: string): number {
      const at = zip.lastIndexOf(name) - 46;
      expect(zip.readUInt32LE(at)).toBe(0x02014b50);
      return at;
    }

    it('has room for 250 riders over 3 days of 5 laps', () => {
      const cards = 250 * 3 * 5;
      const unread = 200;
      const bytes = cards * 200_000 + unread * 2_400_000;
      expect(MOVE_LIMITS.totalBytes).toBeGreaterThan(bytes * 1.5);
      // Each unread frame can have a full-size picture and a JSON beside it.
      expect(MOVE_LIMITS.files).toBeGreaterThan((cards + unread * 3) * 2);
    });

    it('refuses a file that says it unpacks to more, without unpacking it', () => {
      const { file, bytes } = saved();
      // 30 MB claimed for a photo; 1 GB for the event; 4 GB, as a ZIP64 file says.
      for (const [name, size] of [
        ['cards/7-1-1.jpg', 30 * 1024 * 1024],
        ['event.sqlite', 1024 ** 3],
        ['event.sqlite', 0xffffffff],
      ] as const) {
        const bad = Buffer.from(bytes);
        bad.writeUInt32LE(size, directoryEntry(bad, name) + 24);
        writeFileSync(file, bad);
        const b = laptop();
        expect(() => b.lib.openMoved(file)).toThrow(tooBig);
        expect(existsSync(b.lib.eventsDir)).toBe(false);
      }
    });

    it('refuses too much altogether, or too many files', () => {
      const { file } = saved();
      expect(() => unpackEvent(file, undefined, { ...MOVE_LIMITS, totalBytes: 5000 })).toThrow(
        tooBig,
      );
      expect(() => unpackEvent(file, undefined, { ...MOVE_LIMITS, files: 2 })).toThrow(tooBig);
      expect(unpackEvent(file, undefined, { ...MOVE_LIMITS, files: 3 }).files).toBe(2);
    });

    it('never unpacks more than the file says it holds', () => {
      const { file, bytes } = saved();
      const bad = Buffer.from(bytes);
      // The event really unpacks to far more than these 100 bytes.
      bad.writeUInt32LE(100, directoryEntry(bad, 'event.sqlite') + 24);
      writeFileSync(file, bad);
      const b = laptop();
      expect(() => b.lib.openMoved(file)).toThrow(
        expect.objectContaining({ code: 'STORE_MOVE_FILE' }),
      );
      expect(readdirSync(b.lib.eventsDir)).toEqual([]);
    });

    it('refuses a file cut short, and one that lists a file twice', () => {
      const { file, bytes } = saved();
      const damaged = expect.objectContaining({ code: 'STORE_MOVE_FILE' });
      const b = laptop();
      for (const keep of [0, 10, 3000, bytes.length - 30]) {
        writeFileSync(file, bytes.subarray(0, keep));
        expect(() => b.lib.openMoved(file)).toThrow(damaged);
      }
      const entries = unzipSync(bytes);
      const manifest = JSON.parse(strFromU8(entries['manifest.json']!)) as { files: unknown[] };
      manifest.files.push(manifest.files[0]);
      writeFileSync(
        file,
        zipSync({ ...entries, 'manifest.json': strToU8(JSON.stringify(manifest)) }),
      );
      expect(() => b.lib.openMoved(file)).toThrow(damaged);
    });

    it("won't save what couldn't be opened, and leaves the last good copy alone", () => {
      const { a, store, file, bytes } = saved();
      const log = store.auditLog().length;
      writeFileSync(join(store.folder, 'cards', 'holiday.mp4'), new Uint8Array(26 * 1024 * 1024));
      expect(() => a.lib.saveForMove(file)).toThrow(
        expect.objectContaining({
          code: 'STORE_MOVE_TOO_BIG_TO_SAVE',
          words: {
            key: 'errors.STORE_MOVE_TOO_BIG_TO_SAVE_2',
            values: { file: 'cards/holiday.mp4', size: 26, max: 25 },
          },
        }),
      );
      expect(readFileSync(file).equals(bytes)).toBe(true);
      expect(readdirSync(a.root).filter((n) => n.endsWith('.tmp'))).toEqual([]);
      expect(store.auditLog()).toHaveLength(log);

      rmSync(join(store.folder, 'cards', 'holiday.mp4'));
      for (const limits of [
        { ...MOVE_LIMITS, totalBytes: 5000 },
        { ...MOVE_LIMITS, files: 2 },
      ]) {
        expect(() => checkCanPack(store, [], limits)).toThrow(
          expect.objectContaining({
            code: 'STORE_MOVE_TOO_BIG_TO_SAVE',
            words: expect.objectContaining({ key: 'errors.STORE_MOVE_TOO_BIG_TO_SAVE' }),
          }),
        );
      }
    });
  });

  describe("the event's own card types (#550)", () => {
    function clubEvent() {
      const a = laptop();
      a.shelf.save(CLUB_CARD, PNG);
      const store = a.lib.create({
        ...withUsualClasses(newEventSetup('2027-02-06')),
        event: { name: 'Club Trial', code: 'MV1', card_profile: CLUB_CARD.id },
      });
      const file = join(a.root, 'Club Trial.tscore');
      const saved = a.lib.saveForMove(file);
      return { a, store, file, saved };
    }

    it('carries a card type that is not built in, and the other laptop keeps it', () => {
      const { file, saved } = clubEvent();
      expect(saved.cardTypes).toBe(1);
      const names = Object.keys(unzipSync(readFileSync(file)));
      expect(names).toContain('card-types/example-club-15.tscore-card');
      // Built-in card types are on every laptop: never carried.
      expect(names.filter((n) => n.startsWith('card-types/'))).toHaveLength(1);

      const b = laptop();
      let brought: BroughtCardTypes | undefined;
      const moved = b.lib.openMoved(file, (cards) => (brought = b.shelf.bringIn(cards)));
      expect(brought?.imported.map((p) => p.id)).toEqual([CLUB_CARD.id]);
      expect(brought?.kept).toEqual([]);
      expect(b.shelf.get(CLUB_CARD.id)?.profile.name).toBe('Example club card');
      expect(b.shelf.blankImage(CLUB_CARD.id)?.bytes).toEqual(PNG.bytes);
      // Not written into the event folder.
      expect(existsSync(join(moved.folder, 'card-types'))).toBe(false);
    });

    it("keeps the laptop's own copy when it differs, and says so", () => {
      const { file } = clubEvent();
      const b = laptop();
      b.shelf.save({ ...CLUB_CARD, name: 'Our name for it', rows: 12 }, PNG);
      let brought: BroughtCardTypes | undefined;
      b.lib.openMoved(file, (cards) => (brought = b.shelf.bringIn(cards)));
      expect(brought?.imported).toEqual([]);
      expect(brought?.kept.map((p) => p.name)).toEqual(['Our name for it']);
      expect(b.shelf.get(CLUB_CARD.id)?.profile.rows).toBe(12);

      // The same card type under another name here is the same card type: nothing to say.
      const c = laptop();
      c.shelf.save({ ...CLUB_CARD, name: 'Renamed here' }, PNG);
      c.lib.openMoved(file, (cards) => (brought = c.shelf.bringIn(cards)));
      expect(brought?.kept).toEqual([]);
    });

    it('refuses a file whose card type was changed after saving', () => {
      const { file } = clubEvent();
      const entries = unzipSync(readFileSync(file));
      const path = 'card-types/example-club-15.tscore-card';
      const changed = entries[path]!.slice();
      changed[40] = changed[40]! ^ 0xff;
      const b = laptop();
      const bad = join(b.root, 'bad.tscore');
      writeFileSync(bad, zipSync({ ...entries, [path]: changed }));
      expect(() => b.lib.openMoved(bad)).toThrow(
        expect.objectContaining({ code: 'STORE_MOVE_FILE' }),
      );
    });

    it('opens a file saved before 0.9.15, with no card types in it', () => {
      const { file } = clubEvent();
      const entries = unzipSync(readFileSync(file));
      const path = 'card-types/example-club-15.tscore-card';
      const manifest = JSON.parse(strFromU8(entries['manifest.json']!)) as {
        files: { path: string }[];
      };
      manifest.files = manifest.files.filter((f) => f.path !== path);
      const old = Object.fromEntries(
        Object.entries({ ...entries, 'manifest.json': strToU8(JSON.stringify(manifest)) }).filter(
          ([name]) => name !== path,
        ),
      );
      const b = laptop();
      const oldFile = join(b.root, 'old.tscore');
      writeFileSync(oldFile, zipSync(old));
      let called = false;
      const moved = b.lib.openMoved(oldFile, () => (called = true));
      expect(moved.setup.event.card_profile).toBe(CLUB_CARD.id);
      expect(called).toBe(false);
      expect(b.shelf.get(CLUB_CARD.id)).toBeUndefined();
    });
  });
});
