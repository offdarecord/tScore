/**
 * The event file's schema, as an ordered list of migrations (ADR 0005).
 *
 * `PRAGMA user_version` holds the number of migrations applied. Never edit a migration that has
 * shipped in a release: add a new one. Every release's files must still open and migrate
 * forward, which the migration tests check.
 */
export const MIGRATIONS: readonly string[] = [
  // 1: first schema.
  `
  -- Key/value facts about the file itself (app versions that created and last opened it).
  CREATE TABLE meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  ) STRICT;

  -- Exactly one row: the event and its setup (a tscore.event_setup/1 document).
  CREATE TABLE event (
    id         TEXT PRIMARY KEY,
    setup_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  ) STRICT;

  -- Riders (or sidecar crews). Current state; every change is also in audit_event.
  CREATE TABLE entry (
    id           TEXT PRIMARY KEY,
    number       INTEGER NOT NULL UNIQUE CHECK (number >= 1),
    riders_json  TEXT NOT NULL,
    club         TEXT,
    tier         TEXT NOT NULL CHECK (tier IN ('competitive', 'no_award', 'non_competitive')),
    status       TEXT NOT NULL CHECK (status IN ('riding', 'dnf', 'dns')),
    classes_json TEXT NOT NULL,
    ride_off_json TEXT,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
  ) STRICT;

  -- One card per rider, day and lap. Its scores are in score_version.
  CREATE TABLE card (
    id         TEXT PRIMARY KEY,
    number     INTEGER NOT NULL,
    day        INTEGER NOT NULL CHECK (day >= 1),
    lap        INTEGER NOT NULL CHECK (lap >= 1),
    image_path TEXT,
    station_id TEXT NOT NULL,
    operator   TEXT,
    created_at TEXT NOT NULL,
    UNIQUE (number, day, lap)
  ) STRICT;

  -- Section scores, append-only (ADR 0007). A correction inserts a new version and points the
  -- old one at it; nothing is updated in place or deleted. value NULL = not decided yet.
  CREATE TABLE score_version (
    id            TEXT PRIMARY KEY,
    card_id       TEXT NOT NULL REFERENCES card (id),
    section       INTEGER NOT NULL CHECK (section >= 1),
    value         INTEGER,
    source        TEXT NOT NULL CHECK (source IN ('scan', 'review', 'manual', 'amend', 'import')),
    confidence    REAL,
    reason        TEXT,
    station_id    TEXT NOT NULL,
    operator      TEXT,
    created_at    TEXT NOT NULL,
    superseded_by TEXT REFERENCES score_version (id) DEFERRABLE INITIALLY DEFERRED
  ) STRICT;
  CREATE UNIQUE INDEX score_version_current
    ON score_version (card_id, section) WHERE superseded_by IS NULL;

  CREATE TRIGGER score_version_no_delete BEFORE DELETE ON score_version
  BEGIN SELECT RAISE(ABORT, 'score versions are append-only'); END;
  CREATE TRIGGER score_version_only_supersede BEFORE UPDATE ON score_version
  WHEN OLD.superseded_by IS NOT NULL
    OR NEW.id IS NOT OLD.id OR NEW.card_id IS NOT OLD.card_id OR NEW.section IS NOT OLD.section
    OR NEW.value IS NOT OLD.value OR NEW.source IS NOT OLD.source
    OR NEW.confidence IS NOT OLD.confidence OR NEW.reason IS NOT OLD.reason
    OR NEW.station_id IS NOT OLD.station_id OR NEW.operator IS NOT OLD.operator
    OR NEW.created_at IS NOT OLD.created_at
  BEGIN SELECT RAISE(ABORT, 'score versions are append-only'); END;

  -- Penalties are records, never silent. Removing one sets removed_at (and is audited).
  CREATE TABLE penalty (
    id           TEXT PRIMARY KEY,
    number       INTEGER NOT NULL REFERENCES entry (number),
    points       INTEGER NOT NULL,
    reason       TEXT NOT NULL,
    note         TEXT,
    day          INTEGER,
    lap          INTEGER,
    classes_json TEXT,
    station_id   TEXT NOT NULL,
    operator     TEXT,
    created_at   TEXT NOT NULL,
    removed_at   TEXT
  ) STRICT;

  -- Every data change, append-only (ADR 0007).
  CREATE TABLE audit_event (
    seq         INTEGER PRIMARY KEY AUTOINCREMENT,
    id          TEXT NOT NULL UNIQUE,
    at          TEXT NOT NULL,
    station_id  TEXT NOT NULL,
    operator    TEXT,
    kind        TEXT NOT NULL,
    subject     TEXT,
    detail_json TEXT NOT NULL
  ) STRICT;
  CREATE TRIGGER audit_event_no_update BEFORE UPDATE ON audit_event
  BEGIN SELECT RAISE(ABORT, 'the audit log is append-only'); END;
  CREATE TRIGGER audit_event_no_delete BEFORE DELETE ON audit_event
  BEGIN SELECT RAISE(ABORT, 'the audit log is append-only'); END;
  `,
  // 2: when the desk received each card (architecture §9). Defaults to when it was saved;
  // cards saved before this migration keep NULL and are read as their created_at.
  `
  ALTER TABLE card ADD COLUMN received_at TEXT;
  `,
  // 3: which card labels have been saved for printing (architecture §8.1), so late entries
  // and added laps can be printed on their own. One row per label each time it's printed.
  `
  CREATE TABLE label_print (
    number      INTEGER NOT NULL,
    day         INTEGER NOT NULL,
    lap         INTEGER NOT NULL,
    printed_at  TEXT NOT NULL,
    station_id  TEXT NOT NULL
  ) STRICT;
  CREATE INDEX label_print_label ON label_print (number, day, lap);
  `,
  // 4: "tier" is called "competition status" everywhere, including the event file.
  `
  ALTER TABLE entry RENAME COLUMN tier TO competition_status;
  `,
  // 5: the rider's machine (make and model), from the entry list or typed by the desk.
  `
  ALTER TABLE entry ADD COLUMN machine TEXT;
  `,
  // 6: results marked final, one row per revision, with the results exactly as declared.
  // Reopening (to correct something) keeps the row and says why; marking final again adds the
  // next revision.
  `
  CREATE TABLE results_final (
    revision      INTEGER PRIMARY KEY,
    marked_at     TEXT NOT NULL,
    station_id    TEXT NOT NULL,
    operator      TEXT,
    results_json  TEXT NOT NULL,
    reopened_at   TEXT,
    reopen_reason TEXT
  ) STRICT;
  `,
  // 7: the event logo and sponsor logos for the results PDF and the big screen. Kept in the
  // event file, so backups and a copy moved to another laptop carry them.
  `
  CREATE TABLE logo (
    id        TEXT PRIMARY KEY,
    role      TEXT NOT NULL CHECK (role IN ('event', 'sponsor')),
    position  INTEGER NOT NULL,
    mime      TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg')),
    data      BLOB NOT NULL,
    added_at  TEXT NOT NULL
  ) STRICT;
  `,
  // 8: the organising club's logo (#111), beside the event logo. SQLite can't change a CHECK, so
  // the table is rebuilt with the same rows.
  `
  CREATE TABLE logo_new (
    id        TEXT PRIMARY KEY,
    role      TEXT NOT NULL CHECK (role IN ('event', 'club', 'sponsor')),
    position  INTEGER NOT NULL,
    mime      TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg')),
    data      BLOB NOT NULL,
    added_at  TEXT NOT NULL
  ) STRICT;
  INSERT INTO logo_new SELECT id, role, position, mime, data, added_at FROM logo;
  DROP TABLE logo;
  ALTER TABLE logo_new RENAME TO logo;
  `,
  // 9: the card type a scanned card was read as (#150), when an event accepts more than one.
  // NULL for typed cards and cards saved before this migration: the event's default card type.
  `
  ALTER TABLE card ADD COLUMN card_profile TEXT;
  `,
  // 10: calling an event early (#164) and class notes on the results (#165). A class and day
  // whose laps were lowered after its first card was in, and the desk's edits to each class's
  // note. Cards for the cancelled laps stay in the card table, not counted.
  `
  CREATE TABLE class_shortening (
    class_name   TEXT NOT NULL,
    day          INTEGER NOT NULL CHECK (day >= 1),
    from_laps    INTEGER NOT NULL,
    to_laps      INTEGER NOT NULL,
    called_early INTEGER NOT NULL CHECK (called_early IN (0, 1)),
    reason       TEXT,
    at           TEXT NOT NULL,
    PRIMARY KEY (class_name, day)
  ) STRICT;

  CREATE TABLE class_note (
    class_name TEXT PRIMARY KEY,
    text       TEXT,
    basis      TEXT,
    marker     INTEGER NOT NULL DEFAULT 1 CHECK (marker IN (0, 1)),
    updated_at TEXT NOT NULL
  ) STRICT;
  `,
  // 11: the days a DNF rider didn't finish (#416), as a JSON list of day numbers. On a
  // multi-day event a rider who retires on day 1 can still ride day 2. NULL for riders who
  // aren't DNF, and for DNF riders saved before this migration (the results then go by the cards).
  `
  ALTER TABLE entry ADD COLUMN dnf_days_json TEXT;
  `,
  // 12: ride-offs (#437). The desk's decision for a podium place still level after every
  // count-back: the ride-off's finishing order (winner first), or NULL when the place was left
  // shared. Keyed by class and the tied riders' numbers (a JSON list, lowest first). The reason
  // is required: it is how the ride-off was decided, or why the place was left shared.
  `
  CREATE TABLE ride_off (
    class_name   TEXT NOT NULL,
    numbers_json TEXT NOT NULL,
    order_json   TEXT,
    reason       TEXT NOT NULL,
    at           TEXT NOT NULL,
    PRIMARY KEY (class_name, numbers_json)
  ) STRICT;
  `,
];

/** The schema version a fresh event file gets, and the newest this build can open. */
export const SCHEMA_VERSION = MIGRATIONS.length;
