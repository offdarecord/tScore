/**
 * The events on this laptop, as the app sees them: where new events go, the recent-events list,
 * this station's id, and the one event that's open (one event at a time, ADR 0005).
 *
 * Kept free of Electron so it can be tested with plain Node; the app passes in its folders.
 */
import { randomUUID } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  type ClubCardChoice,
  acceptedCardTypes,
  CARD_PROFILES,
  validateEventSetup,
  type CardInput,
  type EntryInput,
  type EventSetup,
} from '@tscore/core';
import { DamagedFileError, SetupError, StoreError } from './errors.js';
import { EVENT_FILE, EventStore, type ShortenDecision, type StoreContext } from './event-store.js';
import { fullSizeCardPhotos, readManagedEvent, type ManagedEvent } from './manage.js';
import type { CardProfileShelf } from './card-profiles.js';
import { checkCanPack, packEvent, unpackEvent } from './move.js';
import { copyEventFolder, eventFoldersIn } from './relocate.js';
import { SERIES_DIR } from './series.js';
import { UnreadCards } from './unread-cards.js';

/** An event read from a results file (`importResultsFile` in core), ready to save. */
export interface ImportedResults {
  readonly setup: EventSetup;
  /** Riders, with their penalties. */
  readonly entries: readonly EntryInput[];
  readonly cards: readonly CardInput[];
}

export interface LibraryOptions {
  /** App settings folder (Electron's userData): the station id and recent-events list live here. */
  readonly settingsDir: string;
  /** Where new events are made, one folder each (Documents\tScore by default). */
  readonly eventsDir: string;
  readonly appVersion: string;
  /** For tests. */
  readonly now?: () => Date;
  /** Called just before an open event closes (e.g. to back it up). */
  readonly beforeClose?: (store: EventStore) => void;
  /**
   * Where events used to be made, still listed by Manage events until they're moved here
   * (Documents\tScore, when Documents is synced: #168).
   */
  readonly oldEventsDir?: string | null;
  /**
   * This laptop's card types (#550): an event saved as one file carries the ones it uses that
   * aren't built in. None: the file carries none.
   */
  readonly cardShelf?: Pick<CardProfileShelf, 'carry'>;
}

/** What the one-time move of events did (#168). */
export interface MovedEvents {
  /** Each event moved, from its old folder to its new one. */
  readonly moved: readonly { readonly from: string; readonly to: string }[];
  /** Series files moved. */
  readonly series: number;
  /**
   * Old folders that couldn't be removed after their copy was checked. The copy is the one in
   * use; the old folder is safe to delete by hand.
   */
  readonly leftBehind: readonly string[];
}

/** An event in the recent list, with enough to show it without opening its file. */
export interface RecentEvent {
  readonly folder: string;
  readonly name: string;
  readonly code: string;
  /** Day 1's date (YYYY-MM-DD), if set. */
  readonly date?: string;
  readonly days: number;
  readonly lastOpened: string;
  /** The folder or its event file is gone (moved, deleted, or a USB stick not plugged in). */
  readonly missing: boolean;
}

const RECENT_FILE = 'recent-events.json';
const TIDY_FILE = 'tidy-up.json';
const CLUB_LOGOS_FILE = 'club-logos.json';
const CLUB_CARD_TYPES_FILE = 'club-card-types.json';
const STATION_FILE = 'station.json';
const RECENT_MAX = 20;

type StoredRecent = Omit<RecentEvent, 'missing'>;

/** Manage events' settings on this laptop: events to keep as they are, and when to ask again. */
export interface TidyPrefs {
  /** Folders the desk chose to keep: never offered for tidying again. */
  readonly keep: readonly string[];
  /** Don't offer old events again before this (ISO), after "Remind me later". */
  readonly remindAfter?: string;
}

export class EventLibrary {
  readonly eventsDir: string;
  readonly oldEventsDir: string | null;
  readonly #settingsDir: string;
  readonly #appVersion: string;
  readonly #now: () => Date;
  readonly #beforeClose: ((store: EventStore) => void) | undefined;
  #current: EventStore | null = null;
  readonly #cardShelf: Pick<CardProfileShelf, 'carry'> | null;
  #stationId: string | null = null;

  constructor(options: LibraryOptions) {
    this.eventsDir = options.eventsDir;
    this.oldEventsDir = options.oldEventsDir ?? null;
    this.#settingsDir = options.settingsDir;
    this.#appVersion = options.appVersion;
    this.#now = options.now ?? (() => new Date());
    this.#beforeClose = options.beforeClose;
    this.#cardShelf = options.cardShelf ?? null;
  }

  /** The open event, if any. */
  get current(): EventStore | null {
    return this.#current;
  }

  /** This laptop's id, made once and kept in the settings folder. */
  stationId(): string {
    if (this.#stationId) return this.#stationId;
    const file = join(this.#settingsDir, STATION_FILE);
    const saved = readJson<{ stationId?: unknown }>(file);
    if (typeof saved?.stationId === 'string' && saved.stationId) {
      this.#stationId = saved.stationId;
    } else {
      this.#stationId = randomUUID();
      writeJson(file, { stationId: this.#stationId });
    }
    return this.#stationId;
  }

  context(): StoreContext {
    return { stationId: this.stationId(), appVersion: this.#appVersion, now: this.#now };
  }

  /** Recent events, most recently opened first. */
  recent(): RecentEvent[] {
    return this.#readRecent().map((r) => ({
      ...r,
      missing: !existsSync(join(r.folder, EVENT_FILE)),
    }));
  }

  /** Take an event off the recent list. Its folder is left alone. */
  forget(folder: string): void {
    const key = folderKey(folder);
    this.#writeRecent(this.#readRecent().filter((r) => folderKey(r.folder) !== key));
  }

  /** True if `folder` is on the recent list. */
  isRecent(folder: string): boolean {
    const key = folderKey(folder);
    return this.#readRecent().some((r) => folderKey(r.folder) === key);
  }

  /**
   * The folder a new event goes in: "<date> <code>" under the events folder, so Explorer sorts
   * events by date. A number is added if that folder is already used.
   */
  folderFor(setup: EventSetup): string {
    return this.#freeFolder(setup.days[0]?.date, setup.event.code);
  }

  #freeFolder(date: string | undefined, code: string): string {
    const base = join(this.eventsDir, `${date ?? this.#now().toISOString().slice(0, 10)} ${code}`);
    let folder = base;
    for (let n = 2; existsSync(folder); n++) folder = `${base} (${n})`;
    return folder;
  }

  /**
   * Save the open event as one file to carry to another laptop, then read the file back to
   * check it. Backups and exports are left out (see move.ts); the event's card types that
   * aren't built in go with it (#550).
   */
  saveForMove(file: string): { bytes: number; files: number; cardTypes: number } {
    const store = this.#current;
    if (!store)
      throw new StoreError('STORE_NO_EVENT', 'No event is open.', {
        key: 'errors.STORE_NO_EVENT_2',
      });
    return this.#pack(store, file);
  }

  /**
   * Open an event saved on another laptop with saveForMove: checked, then unpacked into a new
   * folder beside the others ("<date> <code>", numbered if that's taken). Nothing existing is
   * touched, and the new folder is removed again if the event can't be opened. The card types
   * carried with it (#550) go to `withCardTypes` once the event is open, for the laptop to keep.
   */
  openMoved(
    file: string,
    withCardTypes?: (cardTypes: ReadonlyMap<string, Uint8Array>) => void,
  ): EventStore {
    let folder: string | undefined;
    let cardTypes: ReadonlyMap<string, Uint8Array>;
    let store: EventStore;
    try {
      ({ cardTypes } = unpackEvent(file, ({ event }) => {
        folder = this.#freeFolder(event.date, safeName(event.code));
        mkdirSync(folder, { recursive: true });
        return folder;
      }));
      store = EventStore.open(folder as string, this.context());
    } catch (err) {
      if (folder !== undefined) rmSync(folder, { recursive: true, force: true });
      throw err;
    }
    store.noteMovedIn(basename(file));
    const opened = this.#use(store);
    if (cardTypes.size > 0) withCardTypes?.(cardTypes);
    return opened;
  }

  // ---- Manage events ----

  /**
   * Every event folder in the events folder, plus recent events kept elsewhere that are still
   * there. Newest first by date.
   */
  manageList(): ManagedEvent[] {
    const seen = new Set<string>();
    const out: ManagedEvent[] = [];
    const add = (folder: string) => {
      const key = folderKey(folder);
      if (seen.has(key)) return;
      seen.add(key);
      const info = readManagedEvent(resolve(folder));
      if (info) out.push(info);
    };
    for (const dir of [this.eventsDir, ...(this.oldEventsDir ? [this.oldEventsDir] : [])]) {
      let names: string[] = [];
      try {
        names = readdirSync(dir);
      } catch {
        // No events folder yet.
      }
      for (const n of names) {
        const folder = join(dir, n);
        if (statSync(folder, { throwIfNoEntry: false })?.isDirectory()) add(folder);
      }
    }
    for (const r of this.#readRecent()) add(r.folder);
    return out.sort((a, b) => (b.firstDate ?? '').localeCompare(a.firstDate ?? ''));
  }

  /** True if `folder` is the open event. */
  isOpen(folder: string): boolean {
    return this.#current !== null && folderKey(this.#current.folder) === folderKey(folder);
  }

  /**
   * Shrink an event's card photos to small copies (`shrink` makes one from a full-size photo),
   * and remove the frames the scan desk couldn't read, keeping the event file, results and
   * backups. Recorded in the event's audit log.
   */
  removeCardScans(
    folder: string,
    shrink: (photo: Uint8Array) => Uint8Array,
  ): { images: number; bytesFreed: number } {
    const info = this.#managed(folder);
    let images = 0;
    let bytesFreed = 0;
    for (const file of fullSizeCardPhotos(info.folder)) {
      const before = statSync(file).size;
      const small = shrink(readFileSync(file));
      if (small.length === 0 || small.length >= before) continue;
      const tmp = `${file}.tmp`;
      writeFileSync(tmp, small);
      renameSync(tmp, file);
      images++;
      bytesFreed += before - small.length;
    }
    // The frames the scan desk couldn't read (#203) go altogether.
    const unread = new UnreadCards(info.folder).removeAll();
    bytesFreed += unread.bytes;
    const store = EventStore.open(info.folder, this.context());
    try {
      store.noteScansRemoved(images, bytesFreed, unread.files);
    } finally {
      store.close();
    }
    return { images, bytesFreed };
  }

  /**
   * Check an event may be deleted: it's a known event folder, not open, and `typedCode` is its
   * code. The app then moves the folder to the Recycle Bin and calls `forget`.
   */
  checkDelete(folder: string, typedCode: string): ManagedEvent {
    const info = this.#managed(folder);
    if (
      typeof typedCode !== 'string' ||
      typedCode.trim().toUpperCase() !== info.code.toUpperCase()
    ) {
      throw new StoreError(
        'STORE_CONFIRM_CODE',
        `Type the event's code, ${info.code}, to delete it.`,
        { key: 'errors.STORE_CONFIRM_CODE', values: { code: info.code } },
      );
    }
    return info;
  }

  /** Save a closed event as one file to carry elsewhere (as saveForMove), before deleting it. */
  saveCopyOf(folder: string, file: string): { bytes: number; files: number; cardTypes: number } {
    const info = this.#managed(folder);
    const store = EventStore.open(info.folder, this.context());
    try {
      return this.#pack(store, file);
    } finally {
      store.close();
    }
  }

  /** Manage events' settings on this laptop. */
  tidyPrefs(): TidyPrefs {
    const data = readJson<{ keep?: unknown; remindAfter?: unknown }>(
      join(this.#settingsDir, TIDY_FILE),
    );
    const keep = Array.isArray(data?.keep)
      ? data.keep.filter((k): k is string => typeof k === 'string')
      : [];
    return {
      keep,
      ...(typeof data?.remindAfter === 'string' && { remindAfter: data.remindAfter }),
    };
  }

  /** Never offer this event for tidying again. */
  keepEvent(folder: string): void {
    const prefs = this.tidyPrefs();
    const key = folderKey(folder);
    if (prefs.keep.some((k) => folderKey(k) === key)) return;
    writeJson(join(this.#settingsDir, TIDY_FILE), {
      ...prefs,
      keep: [...prefs.keep, resolve(folder)],
    });
  }

  /** Don't offer old events again for `days` days. */
  remindLater(days = 30): void {
    const at = new Date(this.#now().getTime() + days * 86_400_000).toISOString();
    writeJson(join(this.#settingsDir, TIDY_FILE), { ...this.tidyPrefs(), remindAfter: at });
  }

  // ---- Moving events out of a synced folder (#168) ----

  /** What's waiting in the old events folder: event folders and series files. */
  eventsToMove(): { events: number; series: number } {
    const from = this.oldEventsDir;
    if (!from || folderKey(from) === folderKey(this.eventsDir)) return { events: 0, series: 0 };
    return { events: eventFoldersIn(from).length, series: seriesFilesIn(from).length };
  }

  /**
   * Move every event and series in the old events folder to the events folder, with no event
   * open. Each event is copied and its copy checked (see relocate.ts) before anything is
   * removed; the recent list, series rounds and Manage events' "keep" list then point at the
   * copies; and only then are the old folders removed, with `remove` (the app's Recycle Bin).
   *
   * If any copy or check fails, every copy made is removed again, the lists are put back, and
   * the events stay exactly where they were: the error says so. An old folder that can't be
   * removed once its copy is in use is reported in `leftBehind`, not treated as a failure.
   */
  async moveOldEvents(remove: (path: string) => Promise<void>): Promise<MovedEvents> {
    if (this.#current) {
      throw new StoreError(
        'STORE_MOVE_WHILE_OPEN',
        'Close the event first, then move the events.',
        { key: 'errors.STORE_MOVE_WHILE_OPEN' },
      );
    }
    const from = this.oldEventsDir;
    const to = this.eventsDir;
    const nothing: MovedEvents = { moved: [], series: 0, leftBehind: [] };
    if (!from || folderKey(from) === folderKey(to)) return nothing;
    const folders = eventFoldersIn(from);
    const seriesFiles = seriesFilesIn(from);
    if (folders.length === 0 && seriesFiles.length === 0) return nothing;

    const undo: (() => void)[] = [];
    const moved: { from: string; to: string }[] = [];
    const movedSeries: string[] = [];
    let step = '';
    try {
      mkdirSync(to, { recursive: true });
      // 1. Copy and check every event. Nothing old is touched.
      for (const folder of folders) {
        step = basename(folder);
        const target = freeName(join(to, basename(folder)));
        undo.push(() => rmSync(target, { recursive: true, force: true }));
        copyEventFolder(folder, target);
        moved.push({ from: folder, to: target });
      }
      const remap = (f: string) => moved.find((m) => folderKey(m.from) === folderKey(f))?.to ?? f;

      // 2. Series: copied with their rounds pointing at the copies, and any series already in
      // the new place pointed at them too.
      step = SERIES_DIR;
      for (const file of seriesFilesIn(to)) {
        const before = readFileSync(file, 'utf8');
        const after = remapSeries(before, remap);
        if (after === before) continue;
        undo.push(() => writeFileSync(file, before));
        writeText(file, after);
      }
      for (const file of seriesFiles) {
        step = `${SERIES_DIR}/${basename(file)}`;
        mkdirSync(join(to, SERIES_DIR), { recursive: true });
        const target = freeName(join(to, SERIES_DIR, basename(file)), '.json');
        undo.push(() => rmSync(target, { force: true }));
        const text = remapSeries(readFileSync(file, 'utf8'), remap);
        writeText(target, text);
        if (readFileSync(target, 'utf8') !== text) throw new Error("the copy doesn't match");
        movedSeries.push(file);
      }

      // 3. The recent list and the "keep" list point at the copies.
      step = 'settings';
      for (const name of [RECENT_FILE, TIDY_FILE]) {
        const file = join(this.#settingsDir, name);
        const before = existsSync(file) ? readFileSync(file, 'utf8') : null;
        undo.push(() =>
          before === null ? rmSync(file, { force: true }) : writeFileSync(file, before),
        );
      }
      this.#writeRecent(this.#readRecent().map((r) => ({ ...r, folder: remap(r.folder) })));
      const prefs = this.tidyPrefs();
      if (prefs.keep.length) {
        writeJson(join(this.#settingsDir, TIDY_FILE), {
          ...prefs,
          keep: prefs.keep.map((k) => resolve(remap(k))),
        });
      }
    } catch (err) {
      for (const fn of undo.reverse()) {
        try {
          fn();
        } catch {
          // Put back as much as can be; the originals were never touched.
        }
      }
      const detail = `${step}: ${(err as Error).message}`;
      throw new StoreError(
        'STORE_EVENTS_NOT_MOVED',
        `The events weren't moved (${detail}). Nothing was changed: they're all still in ${from}.`,
        { key: 'errors.STORE_EVENTS_NOT_MOVED', values: { detail, from } },
      );
    }

    // 4. Every copy is checked and in use: now the old ones go.
    const leftBehind: string[] = [];
    for (const old of [...moved.map((m) => m.from), ...movedSeries]) {
      try {
        await remove(old);
      } catch {
        leftBehind.push(old);
      }
    }
    for (const dir of [join(from, SERIES_DIR), from]) {
      try {
        rmdirSync(dir); // Only if empty: anything else in there is left alone.
      } catch {
        // Not empty, or already gone.
      }
    }
    return { moved, series: movedSeries.length, leftBehind };
  }

  /** A folder Manage events lists, and not the open event: anything else is refused. */
  #managed(folder: string): ManagedEvent {
    if (typeof folder !== 'string')
      throw new StoreError('APP_BAD_REQUEST', 'No event chosen.', {
        key: 'errors.APP_BAD_REQUEST',
      });
    const key = folderKey(folder);
    const info = this.manageList().find((e) => folderKey(e.folder) === key);
    if (!info) {
      throw new StoreError('STORE_NOT_MANAGED', "That folder isn't one of this laptop's events.", {
        key: 'errors.STORE_NOT_MANAGED',
      });
    }
    if (this.isOpen(info.folder)) {
      throw new StoreError('STORE_EVENT_OPEN', 'Close the event first, then tidy it up.', {
        key: 'errors.STORE_EVENT_OPEN',
      });
    }
    return info;
  }

  #pack(store: EventStore, file: string): { bytes: number; files: number; cardTypes: number } {
    // The card types it accepts and any a saved card was read as (#550).
    const used = [...acceptedCardTypes(store.setup.event), ...store.cardTypesUsed()];
    const cardTypes = this.#cardShelf?.carry(used) ?? [];
    checkCanPack(store, cardTypes);
    store.noteMovedOut(basename(file));
    const tmp = `${file}.tmp`;
    try {
      packEvent(store, tmp, this.#appVersion, this.#now(), cardTypes);
      // Read back and checked before it takes the name, so a bad copy never replaces a good one.
      const checked = unpackEvent(tmp);
      const bytes = statSync(tmp).size;
      renameSync(tmp, file);
      return { bytes, files: checked.files, cardTypes: checked.cardTypes.size };
    } catch (err) {
      rmSync(tmp, { force: true });
      throw err;
    }
  }

  /** Make a new event and open it (closing any open event). */
  create(setup: unknown): EventStore {
    // Card types taught or imported on a laptop are allowed (#150), as when it's opened.
    const r = validateEventSetup(setup, CARD_PROFILES);
    if (!r.ok) throw new SetupError(r.issues);
    mkdirSync(this.eventsDir, { recursive: true });
    const store = this.#use(EventStore.create(this.folderFor(r.value), r.value, this.context()));
    this.#addClubLogo(store);
    return store;
  }

  /** The organising club's logo, as last chosen on this laptop (#111). */
  #addClubLogo(store: EventStore): void {
    const club = store.setup.event.club;
    const logo = club ? this.clubLogo(club) : null;
    if (logo) {
      try {
        store.addLogo('club', logo);
      } catch {
        // A remembered logo that is no longer valid is simply not used.
      }
    }
  }

  /**
   * Make a new event from an entry list (#379) and open it: the classes the list brings
   * (already in `setup`), its riders, and the class names the desk merged, saved as aliases.
   * All of it goes in, or the new folder is removed again.
   */
  createFromEntryList(
    setup: unknown,
    entries: readonly EntryInput[],
    aliases: readonly { readonly className: string; readonly alias: string }[],
    source: string,
  ): EventStore {
    const r = validateEventSetup(setup, CARD_PROFILES);
    if (!r.ok) throw new SetupError(r.issues);
    mkdirSync(this.eventsDir, { recursive: true });
    const store = EventStore.create(this.folderFor(r.value), r.value, this.context());
    try {
      store.importEntries(entries, aliases, source);
    } catch (err) {
      store.close();
      rmSync(store.folder, { recursive: true, force: true });
      throw err;
    }
    this.#use(store);
    this.#addClubLogo(store);
    return store;
  }

  /**
   * Make a new event from an imported results file (#146) and open it: its riders, every card
   * (as source `import`) and penalties. All of it goes in, or the new folder is removed again.
   */
  createFromResults(imported: ImportedResults, source: string): EventStore {
    const r = validateEventSetup(imported.setup, CARD_PROFILES);
    if (!r.ok) throw new SetupError(r.issues);
    mkdirSync(this.eventsDir, { recursive: true });
    const store = EventStore.create(this.folderFor(r.value), r.value, this.context());
    try {
      // Penalties go in with addPenalty, each with its own id and audit entry.
      store.importEntries(imported.entries, [], source);
      for (const card of imported.cards) store.recordCard({ ...card, source: 'import' });
      for (const e of imported.entries) {
        for (const p of e.penalties ?? []) store.addPenalty(e.number, p);
      }
    } catch (err) {
      store.close();
      rmSync(store.folder, { recursive: true, force: true });
      throw err;
    }
    return this.#use(store);
  }

  /** The logo last chosen for this club on this laptop, if any (#111). */
  clubLogo(club: string): Uint8Array | null {
    const data = readJson<{ clubs?: Record<string, { data?: unknown }> }>(
      join(this.#settingsDir, CLUB_LOGOS_FILE),
    );
    const saved = data?.clubs?.[clubKey(club)]?.data;
    return typeof saved === 'string' ? Buffer.from(saved, 'base64') : null;
  }

  /** Remember a club's logo for its next events on this laptop. */
  rememberClubLogo(club: string, logo: Uint8Array): void {
    const key = clubKey(club);
    if (!key) return;
    const file = join(this.#settingsDir, CLUB_LOGOS_FILE);
    const clubs = readJson<{ clubs?: Record<string, unknown> }>(file)?.clubs ?? {};
    writeJson(file, {
      clubs: { ...clubs, [key]: { name: club.trim(), data: Buffer.from(logo).toString('base64') } },
    });
  }

  /** The card types the desk last chose for this club on this laptop, if any (#347). */
  clubCardTypes(club: string): ClubCardChoice | null {
    const saved = readJson<{ clubs?: Record<string, Partial<ClubCardChoice>> }>(
      join(this.#settingsDir, CLUB_CARD_TYPES_FILE),
    )?.clubs?.[clubKey(club)];
    return saved &&
      isTextList(saved.cardTypes) &&
      isTextList(saved.known) &&
      typeof saved.defaultCardType === 'string'
      ? {
          cardTypes: saved.cardTypes,
          known: saved.known,
          defaultCardType: saved.defaultCardType,
        }
      : null;
  }

  /** Remember a club's card types for its next events on this laptop; null forgets them. */
  rememberClubCardTypes(club: string, choice: ClubCardChoice | null): void {
    const key = clubKey(club);
    if (!key) return;
    const file = join(this.#settingsDir, CLUB_CARD_TYPES_FILE);
    const clubs = new Map(
      Object.entries(readJson<{ clubs?: Record<string, unknown> }>(file)?.clubs ?? {}),
    );
    if (choice) clubs.set(key, choice);
    else if (!clubs.delete(key)) return;
    writeJson(file, { clubs: Object.fromEntries(clubs) });
  }

  /** Open an event folder (closing any open event). */
  open(folder: string): EventStore {
    if (this.#current && folderKey(this.#current.folder) === folderKey(folder)) {
      return this.#current;
    }
    return this.#use(EventStore.open(folder, this.context()));
  }

  /** Save a changed setup for the open event, and refresh its recent-list entry. */
  updateSetup(setup: unknown, shorten?: ShortenDecision): EventStore {
    const store = this.#current;
    if (!store)
      throw new StoreError('STORE_NO_EVENT', 'No event is open.', {
        key: 'errors.STORE_NO_EVENT_2',
      });
    store.updateSetup(setup, shorten);
    this.#remember(store);
    return store;
  }

  close(): void {
    if (this.#current) {
      try {
        this.#beforeClose?.(this.#current);
      } finally {
        this.#current.close();
        this.#current = null;
      }
    }
  }

  /**
   * Open a backup as a new event folder, "<date> <code> restored <when>", beside the others.
   * Nothing existing is touched. The file is checked (integrity, version) as it's opened, and
   * the new folder is removed again if it can't be.
   */
  restore(backupFile: string): EventStore {
    let setup: EventSetup;
    try {
      const db = new DatabaseSync(backupFile, { readOnly: true });
      try {
        const row = db.prepare('SELECT setup_json FROM event').get() as
          { setup_json: string } | undefined;
        if (!row) throw new Error('no event');
        setup = JSON.parse(row.setup_json) as EventSetup;
      } finally {
        db.close();
      }
    } catch {
      throw new DamagedFileError("this isn't a tScore event backup");
    }
    const when = this.#now().toISOString().slice(0, 16).replace('T', ' ').replace(':', '');
    const date = setup.days[0]?.date ?? this.#now().toISOString().slice(0, 10);
    const base = join(this.eventsDir, `${date} ${setup.event.code} restored ${when}`);
    let folder = base;
    for (let n = 2; existsSync(folder); n++) folder = `${base} (${n})`;
    mkdirSync(folder, { recursive: true });
    let store: EventStore;
    try {
      copyFileSync(backupFile, join(folder, EVENT_FILE));
      store = EventStore.open(folder, this.context());
    } catch (err) {
      rmSync(folder, { recursive: true, force: true });
      throw err;
    }
    store.noteRestored(basename(backupFile));
    return this.#use(store);
  }

  #use(store: EventStore): EventStore {
    this.close();
    this.#current = store;
    this.#remember(store);
    return store;
  }

  #remember(store: EventStore): void {
    const { event, days } = store.setup;
    const entry: StoredRecent = {
      folder: resolve(store.folder),
      name: event.name,
      code: event.code,
      ...(days[0]?.date !== undefined && { date: days[0].date }),
      days: days.length,
      lastOpened: this.#now().toISOString(),
    };
    const key = folderKey(entry.folder);
    const rest = this.#readRecent().filter((r) => folderKey(r.folder) !== key);
    this.#writeRecent([entry, ...rest].slice(0, RECENT_MAX));
  }

  #readRecent(): StoredRecent[] {
    const data = readJson<{ events?: unknown }>(join(this.#settingsDir, RECENT_FILE));
    if (!Array.isArray(data?.events)) return [];
    return data.events.filter(isStoredRecent);
  }

  #writeRecent(events: StoredRecent[]): void {
    writeJson(join(this.#settingsDir, RECENT_FILE), { events });
  }
}

/** `path`, or `path (2)`, `path (3)`… if it's taken (before `ext`, for files). */
function freeName(path: string, ext = ''): string {
  const base = ext && path.endsWith(ext) ? path.slice(0, -ext.length) : path;
  let free = path;
  for (let n = 2; existsSync(free); n++) free = `${base} (${n})${ext}`;
  return free;
}

/** The series files in an events folder's Series folder. */
function seriesFilesIn(eventsDir: string): string[] {
  const dir = join(eventsDir, SERIES_DIR);
  try {
    return readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => join(dir, f));
  } catch {
    return [];
  }
}

/** A series file's text with each round's folder passed through `remap`. Unreadable: as is. */
function remapSeries(text: string, remap: (folder: string) => string): string {
  try {
    const data = JSON.parse(text) as { rounds?: unknown };
    const old = data.rounds;
    if (!Array.isArray(old)) return text;
    const rounds = old.map((r: unknown) => (typeof r === 'string' ? remap(r) : r));
    if (rounds.every((r, i) => r === old[i])) return text;
    return JSON.stringify({ ...data, rounds }, null, 2);
  } catch {
    return text;
  }
}

/** Write via a temporary file and rename. */
function writeText(file: string, text: string): void {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, text);
  renameSync(tmp, file);
}

/** An event code as part of a folder name: no characters Windows refuses. */
function safeName(code: string): string {
  // eslint-disable-next-line no-control-regex -- control characters are what's being removed
  return code.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim() || 'event';
}

/** Windows paths are case-insensitive. */
function folderKey(folder: string): string {
  const p = resolve(folder);
  return process.platform === 'win32' ? p.toLowerCase() : p;
}

function isStoredRecent(x: unknown): x is StoredRecent {
  if (typeof x !== 'object' || x === null) return false;
  const r = x as Record<string, unknown>;
  return (
    typeof r['folder'] === 'string' &&
    typeof r['name'] === 'string' &&
    typeof r['code'] === 'string' &&
    typeof r['days'] === 'number' &&
    typeof r['lastOpened'] === 'string' &&
    (r['date'] === undefined || typeof r['date'] === 'string')
  );
}

/** Club names match whatever their case and spacing: "Example MCC" is "example  mcc". */
function clubKey(club: string): string {
  return club.trim().replace(/\s+/g, ' ').toLowerCase();
}

const isTextList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === 'string');

/** A settings file, or undefined if it's missing or unreadable (settings are never critical). */
function readJson<T>(file: string): T | undefined {
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  } catch {
    return undefined;
  }
}

/** Write via a temporary file and rename, so a crash never leaves half a settings file. */
function writeJson(file: string, data: unknown): void {
  mkdirSync(resolve(file, '..'), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, file);
}
