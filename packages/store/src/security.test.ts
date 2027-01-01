import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { CARD_PROFILES, newEventSetup, withUsualClasses } from '@tscore/core';
import * as fc from 'fast-check';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { afterEach, describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { CardProfileShelf, packCardShare } from './card-profiles.js';
import { readEntryFile } from './entry-file.js';
import { EventStore } from './event-store.js';
import { EventLibrary } from './library.js';
import { SETUP, tempFolder, testContext } from './test-support.js';

// Which security standard each of these answers is in docs/maintainers/security-standards.md.
// Names here are attacks, not people.

const closing: { close(): void }[] = [];
afterEach(() => {
  while (closing.length) closing.pop()!.close();
});

/** A laptop with its own folders, and a `watched` folder above them that must stay as it was. */
function laptop() {
  const watched = mkdtempSync(join(tmpdir(), 'tscore-security-'));
  const root = join(watched, 'a', 'b', 'laptop');
  mkdirSync(root, { recursive: true });
  const shelf = new CardProfileShelf(join(root, 'settings'));
  const lib = new EventLibrary({
    settingsDir: join(root, 'settings'),
    cardShelf: shelf,
    eventsDir: join(root, 'Documents', 'tScore'),
    appVersion: '0.0.0-test',
  });
  closing.push(lib);
  return { watched, root, shelf, lib };
}

/** Every file under a folder, as paths from it. */
const filesIn = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) =>
      join(f.parentPath, f.name)
        .slice(folder.length + 1)
        .replaceAll('\\', '/'),
    )
    .sort();

const codeOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (err) {
    return (err as { code?: string }).code ?? `no code: ${String(err)}`;
  }
  return 'opened';
};

/** A `.tscore` file of a small event, made by tScore. */
function savedEvent() {
  const { lib, root } = laptop();
  const store = lib.create({
    ...withUsualClasses(newEventSetup('2027-02-06')),
    event: { name: 'Example Club Trial', code: 'SEC1' },
  });
  writeFileSync(join(store.folder, 'cards', '1-1-1.jpg'), 'photo');
  const file = join(root, 'event.tscore');
  lib.saveForMove(file);
  return new Uint8Array(readFileSync(file));
}

describe('text in the event file', () => {
  const HOSTILE = [
    "'); DROP TABLE entry; --",
    "' OR '1'='1",
    '"; DELETE FROM audit_event; --',
    "Robert'); UPDATE entry SET number = 1; --",
    '%_\\',
    '\u202Ereversed',
  ];

  it.each(HOSTILE)('is only ever text, never a command: %s', (text) => {
    const store = EventStore.create(tempFolder(), SETUP, testContext());
    closing.push(store);
    for (const number of [1, 2]) {
      store.addEntry({
        number,
        riders: [{ givenName: text, familyName: text }],
        club: text,
        competitionStatus: 'competitive',
        status: 'riding',
        classes: ['Trial 4'],
      });
    }
    expect(store.entries().map((e) => [e.number, e.riders[0]?.givenName, e.club])).toEqual([
      [1, text, text],
      [2, text, text],
    ]);
    expect(store.auditLog().filter((a) => a.kind === 'entry.add')).toHaveLength(2);
  });
});

describe('an event file from someone else (.tscore)', () => {
  const ESCAPES = [
    '../evil.txt',
    '../../../evil.txt',
    'cards/../../evil.txt',
    '/evil.txt',
    'C:/evil.txt',
    'C:evil.txt',
    '..\\evil.txt',
    'cards\\..\\..\\evil.txt',
    '//server/share/evil.txt',
    'cards/./evil.txt',
    'cards//evil.txt',
  ];

  /** A file holding one more photo, called `name`, and listed in its manifest as an attacker would. */
  function withPhotoAt(name: string): Uint8Array {
    const files = unzipSync(savedEvent());
    const manifest = JSON.parse(new TextDecoder().decode(files['manifest.json'])) as {
      files: { path: string }[];
    };
    const listed = manifest.files.find((f) => f.path === 'cards/1-1-1.jpg')!;
    manifest.files.push({ ...listed, path: name });
    return zipSync({
      ...files,
      'manifest.json': strToU8(JSON.stringify(manifest)),
      [name]: files['cards/1-1-1.jpg']!,
    });
  }

  it('opens with another photo in its cards folder, so the refusals below are about the path', () => {
    const { root, lib } = laptop();
    const file = join(root, 'good.tscore');
    writeFileSync(file, withPhotoAt('cards/1-1-2.jpg'));
    expect(filesIn(lib.openMoved(file).folder)).toContain('cards/1-1-2.jpg');
  });

  it.each(ESCAPES)('never writes outside its own folder: %s', (name) => {
    const { watched, root, lib } = laptop();
    const file = join(root, 'evil.tscore');
    writeFileSync(file, withPhotoAt(name));
    const before = filesIn(watched);
    expect(codeOf(() => lib.openMoved(file))).toMatch(/^STORE_/);
    expect(filesIn(watched)).toEqual(before);
  });

  it('is refused with a code when any part of it is damaged, leaving nothing behind', async () => {
    const good = savedEvent();
    await fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.nat(good.length - 1), fc.integer({ min: 1, max: 255 })), {
          minLength: 1,
          maxLength: 6,
        }),
        fc.option(fc.nat(good.length - 1)),
        (flips, cut) => {
          const bytes = good.slice();
          for (const [at, by] of flips) bytes[at] = bytes[at]! ^ by;
          // A laptop each: a file that does open leaves its event there.
          const { watched, root, lib } = laptop();
          const file = join(root, 'damaged.tscore');
          writeFileSync(file, cut === null ? bytes : bytes.slice(0, cut));
          const before = filesIn(watched);
          const code = codeOf(() => lib.openMoved(file));
          // A flip can land in a part of the zip that holds nothing (a date): then it opens.
          if (code === 'opened') return;
          expect(code).toMatch(/^STORE_/);
          expect(filesIn(watched)).toEqual(before);
        },
      ),
      { numRuns: 60 },
    );
  });
});

describe('a card type from someone else (.tscore-card)', () => {
  const builtIn = structuredClone(CARD_PROFILES.find((p) => p.id === 'tas-15')!);
  // This file holds no picture of the card, so its profile names none.
  delete (builtIn as { blank_image?: string }).blank_image;
  const card = { ...builtIn, name: 'Example card' };

  it('can never choose where it is saved', () => {
    const fine = laptop();
    const ok = join(fine.root, 'ok.tscore-card');
    writeFileSync(
      ok,
      zipSync({ 'profile.json': strToU8(JSON.stringify({ ...card, id: 'example-security-15' })) }),
    );
    expect(codeOf(() => fine.shelf.importFile(ok))).toBe('opened');
    for (const id of ['../evil', '..\\evil', '/evil', 'C:\\evil', 'a/b', '.', '..', 'con/../x']) {
      const { watched, root, shelf } = laptop();
      const file = join(root, 'evil.tscore-card');
      writeFileSync(file, zipSync({ 'profile.json': strToU8(JSON.stringify({ ...card, id })) }));
      const before = filesIn(watched);
      expect(
        codeOf(() => shelf.importFile(file)),
        id,
      ).toBe('CARD_SHARE_BAD_FILE');
      expect(filesIn(watched), id).toEqual(before);
    }
  });

  it('is refused with a code when damaged', async () => {
    const good = packCardShare({ ...card, id: 'example-security-15' }, null);
    const { root, shelf } = laptop();
    const file = join(root, 'damaged.tscore-card');
    await fc.assert(
      fc.property(fc.nat(good.length - 1), fc.integer({ min: 1, max: 255 }), (at, by) => {
        const bytes = good.slice();
        bytes[at] = bytes[at]! ^ by;
        writeFileSync(file, bytes);
        expect(codeOf(() => shelf.importFile(file))).toMatch(/^CARD_SHARE_|^opened$/);
      }),
      { numRuns: 100 },
    );
  });
});

describe('an entry list from someone else', () => {
  const folder = () => mkdtempSync(join(tmpdir(), 'tscore-security-list-'));

  it('shows what a formula last showed, and never works one out', () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ['First Name', 'Last Name'],
      ['Avery', 'x'],
    ]);
    sheet['B2'] = { t: 's', v: 'Stone', f: 'HYPERLINK("https://example.invalid","Stone")' };
    sheet['A3'] = { t: 'n', f: '1+1' };
    sheet['!ref'] = 'A1:B3';
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Entries');
    const file = join(folder(), 'formulas.xlsx');
    writeFileSync(file, XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer);
    const text = JSON.stringify(readEntryFile(file));
    expect(text).toContain('Stone');
    expect(text).not.toContain('HYPERLINK');
    expect(text).not.toContain('example.invalid');
    expect(text).not.toContain('"2"');
  });

  it('never reads another file through an XML entity', () => {
    const at = folder();
    const secret = join(at, 'secret.txt');
    writeFileSync(secret, 'SECRET-WORDS');
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([['MARK', 'B']]), 'Entries');
    const files = unzipSync(
      new Uint8Array(XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }) as Buffer),
    );
    const entity = `<!DOCTYPE x [<!ENTITY e SYSTEM "file://${secret.replaceAll('\\', '/')}">]>`;
    for (const [name, data] of Object.entries(files)) {
      const xml = new TextDecoder().decode(data);
      if (!xml.includes('MARK')) continue;
      files[name] = strToU8(xml.replace('?>', `?>${entity}`).replace('MARK', '&e;'));
    }
    const file = join(at, 'xxe.xlsx');
    writeFileSync(file, zipSync(files));
    let text = '';
    try {
      text = JSON.stringify(readEntryFile(file));
    } catch (err) {
      expect((err as { code?: string }).code).toMatch(/^STORE_ENTRY_FILE_/);
    }
    expect(text).not.toContain('SECRET-WORDS');
  });

  it('is read or refused with a code, whatever its bytes are', async () => {
    const at = folder();
    await fc.assert(
      fc.property(
        fc.uint8Array({ maxLength: 400 }),
        fc.constantFrom('.xlsx', '.xls', '.csv'),
        fc.constantFrom([], [0x50, 0x4b, 3, 4], [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
        (bytes, ext, start) => {
          const file = join(at, `junk${ext}`);
          writeFileSync(file, new Uint8Array([...start, ...bytes]));
          expect(codeOf(() => readEntryFile(file))).toMatch(/^STORE_ENTRY_FILE_|^opened$/);
        },
      ),
      { numRuns: 200 },
    );
    expect(readdirSync(at).every((f) => f.startsWith('junk'))).toBe(true);
    expect(existsSync(dirname(at))).toBe(true);
  });
});
