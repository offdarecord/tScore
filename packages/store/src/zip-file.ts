/**
 * Reading and writing a zip on disk one file at a time (#550's `.tscore` files can hold thousands
 * of card photos), so memory stays at about the size of the biggest file in it, not the whole
 * event. Only what tScore's own files need: stored or deflated entries, no encryption, no ZIP64
 * (nothing tScore opens is near 4 GB).
 *
 * Reading trusts nothing: `list` comes from the zip's directory, so the caller can refuse a file
 * by its sizes before anything is unpacked, and `read` never unpacks more than the size listed.
 */
import { closeSync, fstatSync, openSync, readSync, writeSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';

/** The file isn't a zip tScore can read, or it's damaged. */
export class ZipFileError extends Error {}

export interface ZipEntry {
  readonly name: string;
  /** Its size once unpacked, as the zip's directory says. */
  readonly size: number;
  readonly packedSize: number;
  readonly deflated: boolean;
  /** Where its local header starts. */
  readonly offset: number;
}

const END_SIGNATURE = 0x06054b50;
const END_BYTES = 22;
const ENTRY_SIGNATURE = 0x02014b50;
const ENTRY_BYTES = 46;
const LOCAL_SIGNATURE = 0x04034b50;
const LOCAL_BYTES = 30;
/** The end record can have a comment of up to 64 KB after it. */
const COMMENT_MAX = 0xffff;
const UTF8_NAMES = 0x0800;
const ENCRYPTED = 0x0001;

export class ZipReader {
  readonly #fd: number;
  readonly #size: number;

  constructor(path: string) {
    this.#fd = openSync(path, 'r');
    this.#size = fstatSync(this.#fd).size;
  }

  close(): void {
    closeSync(this.#fd);
  }

  /**
   * Every file in the zip, from its directory: nothing is unpacked. `maxEntries` is the most the
   * caller will take; `tooMany` is called (and must throw) when the zip says it has more.
   */
  list(maxEntries: number, tooMany: () => never): ZipEntry[] {
    const tail = this.#bytes(
      Math.max(0, this.#size - END_BYTES - COMMENT_MAX),
      Math.min(this.#size, END_BYTES + COMMENT_MAX),
    );
    let end = tail.length - END_BYTES;
    while (end >= 0 && tail.readUInt32LE(end) !== END_SIGNATURE) end--;
    if (end < 0) throw new ZipFileError('no zip directory');
    const count = tail.readUInt16LE(end + 10);
    if (count > maxEntries) tooMany();
    const directory = this.#bytes(tail.readUInt32LE(end + 16), tail.readUInt32LE(end + 12));

    const entries: ZipEntry[] = [];
    let at = 0;
    for (let n = 0; n < count; n++) {
      if (at + ENTRY_BYTES > directory.length || directory.readUInt32LE(at) !== ENTRY_SIGNATURE) {
        throw new ZipFileError('damaged zip directory');
      }
      const flags = directory.readUInt16LE(at + 8);
      const method = directory.readUInt16LE(at + 10);
      if (flags & ENCRYPTED || (method !== 0 && method !== 8)) {
        throw new ZipFileError('a kind of zip tScore never makes');
      }
      const nameEnd = at + ENTRY_BYTES + directory.readUInt16LE(at + 28);
      entries.push({
        name: directory.toString(flags & UTF8_NAMES ? 'utf8' : 'latin1', at + ENTRY_BYTES, nameEnd),
        size: directory.readUInt32LE(at + 24),
        packedSize: directory.readUInt32LE(at + 20),
        deflated: method === 8,
        offset: directory.readUInt32LE(at + 42),
      });
      at = nameEnd + directory.readUInt16LE(at + 30) + directory.readUInt16LE(at + 32);
    }
    return entries;
  }

  /** One file's bytes, exactly the size its entry says. */
  read(entry: ZipEntry): Uint8Array {
    const header = this.#bytes(entry.offset, LOCAL_BYTES);
    if (header.readUInt32LE(0) !== LOCAL_SIGNATURE) throw new ZipFileError('damaged zip');
    const start = entry.offset + LOCAL_BYTES + header.readUInt16LE(26) + header.readUInt16LE(28);
    const packed = this.#bytes(start, entry.packedSize);
    let data: Uint8Array = packed;
    if (entry.deflated) {
      try {
        // Stops as soon as it passes the size listed, however much more there is.
        data = inflateRawSync(packed, { maxOutputLength: Math.max(1, entry.size) });
      } catch {
        throw new ZipFileError('damaged zip');
      }
    }
    if (data.length !== entry.size) throw new ZipFileError('damaged zip');
    return data;
  }

  #bytes(start: number, length: number): Buffer {
    // Checked against the file's real size first, so a made-up length never reserves memory.
    if (start < 0 || start + length > this.#size) throw new ZipFileError('damaged zip');
    const out = Buffer.allocUnsafe(length);
    let got = 0;
    while (got < length) {
      const n = readSync(this.#fd, out, got, length - got, start + got);
      if (n === 0) throw new ZipFileError('damaged zip');
      got += n;
    }
    return out;
  }
}

/** Writes a new zip at a path, each file going to disk as it's added. */
export class ZipWriter {
  readonly #fd: number;
  readonly #zip: Zip;

  constructor(path: string) {
    this.#fd = openSync(path, 'w');
    this.#zip = new Zip((err, chunk) => {
      if (err) throw err;
      let done = 0;
      while (done < chunk.length) done += writeSync(this.#fd, chunk, done);
    });
  }

  /** `store` for what's compressed already (photos): kept as it is. */
  add(name: string, data: Uint8Array, how: 'store' | 'deflate'): void {
    const file = how === 'store' ? new ZipPassThrough(name) : new ZipDeflate(name, { level: 6 });
    this.#zip.add(file);
    file.push(data, true);
  }

  finish(): void {
    this.#zip.end();
  }

  close(): void {
    closeSync(this.#fd);
  }
}
