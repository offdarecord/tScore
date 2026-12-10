# Importing riders

tScore imports the riders for an event from the entry list (**Riders → Import from entry
list…**). It recognises the file from its column headings, so there are no settings to choose.

| Entry system      | File                                    | How tScore recognises it                                     |
| ----------------- | --------------------------------------- | ------------------------------------------------------------ |
| **Entryplace**    | The `.xlsx` export (sheet `Entry List`) | Columns `Entry Form Reference`, `Entry Group`, `Competitive` |
| **Ridernet**      | The `eventRiders-….xls` export          | Columns `RidernetID`, `Event_Class_Name`, `Event_Role`       |
| **Anything else** | A tScore rider list (below)             | Columns `Given name`, `Family name`, `Class`                 |

The rules for each are data, in [`presets/import-mappings/`](../../presets/import-mappings/),
checked against [`tscore.import_mapping/1`](../../schemas/tscore.import_mapping.v1.schema.json).

## What is read, and what isn't

tScore reads **only** these columns: name, class, club, machine (make and model), licence or
member number, and the columns that say whether an entry is a rider and whether they're
competitive. Every other column (dates of birth, addresses, phone numbers, email, medical,
emergency contacts, VIN and engine numbers, payments) is dropped as the file is read. It is never saved in the event, written to
the log, or shown on screen.

Rows that aren't riders are skipped and counted: observers (Entryplace), crew, minders and
withdrawn entries (Ridernet). Numbers riders type into Ridernet's `Riding_Number` are ignored:
tScore numbers riders itself, in class order, then by surname, from the event's first rider
number.

## Machine

- **Entryplace:** the `Machine` column.
- **Ridernet:** `Bike_Make` and `Bike_Model` from the rider's profile, joined ("Beta" +
  "Evo 300"). Riders don't always keep their profile bike up to date, so the desk can change
  it on the Riders screen.
- **tScore rider list:** the optional `Machine` column.

The machine isn't printed on labels. The results PDF prints it under the rider's name, with the
club; it isn't in the results CSV or the results file sent to websites.

## Competition statuses

- **Entryplace:** `Competitive = N` → non-competitive (NC).
- **Ridernet:** a one-event recreational licence (`Licence_Type = OREC`) → NC. Every class is
  competitive, whatever its name; any other rider is marked NC or No award on the Riders
  screen.

## Class names

A class name in the entry list is matched to the event's classes by, in order: the same name;
a name saved for this event; the entry system's own names (`class_aliases` in its preset,
kept for names only that system uses, such as "TMTC SNR Non Comp"); the name tidied by the
class catalogue (below).

**Any other name becomes a new class in the event**, with its name tidied by the catalogue,
in results order, with the catalogue's settings (junior, not scored) and the sections and laps
of the event's other classes. On the import screen the desk can rename it, merge it into
another class, or leave its riders out. tScore proposes a merge only when:

- the name is one or two letters from another class (a typo): merged, shown so the desk can
  undo it. Never between names with different numbers ("Trial 4", "Trial 5"), a different grade
  letter ("Twinshock A", "Twinshock B") or two different catalogue classes ("B Grade", "C
  Grade");
- the entry system says the class is often run with another (`class_suggestions` in its
  preset, e.g. Ridernet's "Mini Trial Small Wheel (Non-Comp)" → Juniors), or the name without
  its `(…)` is another class ("Veterans (55 Plus)" → Veterans): offered, not done.

A class with one rider is flagged, not merged. Merges and renames are saved in the event's
setup as aliases, so the next import of the same list matches without asking. The new classes,
the aliases and the riders are saved in one transaction.

### The class catalogue

tScore keeps a list of the classes clubs run, built from the class names in 23 published
results (2015–2026): [`presets/classes/au.json`](../../presets/classes/au.json), in the
format [`tscore.classes/1`](../../schemas/tscore.classes.v1.schema.json). For each class it
records:

- **the name tScore shows**, e.g. `Trial 4 Plus`;
- **decorated forms** of that name seen in entry lists (`also_called`), e.g. `T4+ (C+ Grade)`
  or `Trial 4+ (C+ Grade)`. These are tidied to the name;
- **regional names** for the same level (`regional_names`), e.g. `C+ Grade`. These are
  **never renamed**: they only take the class's place in results order and its settings;
- its place in **results order**, starting from the Victorian list in
  [regions](../regions/README.md) (D1) with the other states' classes added;
- its **settings**: junior, sidecar, or not scored (Minder);
- whether it's **common**: most events run it.

The catalogue never puts one class into another:

- regional names stay as the club wrote them: "A Grade" isn't renamed "Trial 2";
- age-qualified names stay as written: "Veterans 55 Plus" and "Veterans 60+" have different
  rules, so they're different classes;
- graded classes stay apart: "Twinshock A", "Twinshock B" and "Twinshock C" are three
  classes. A name that starts with a catalogue class's name comes straight after it in
  results order;
- a name the catalogue doesn't know is kept as written, after the catalogue's classes.

Putting two classes together is the desk's choice at import (above). To add a class or a form clubs
use, change the catalogue and its tests (`packages/core/src/import/catalogue.test.ts`).

### The class catalogue

tScore keeps a list of the classes clubs run, built from the class names in 23 published
results (2015–2026): [`presets/classes/au.json`](../../presets/classes/au.json), in the
format [`tscore.classes/1`](../../schemas/tscore.classes.v1.schema.json). For each class it
records:

- **the name tScore shows**, e.g. `Trial 4 Plus`;
- **decorated forms** of that name seen in entry lists (`also_called`), e.g. `T4+ (C+ Grade)`
  or `Trial 4+ (C+ Grade)`. These are tidied to the name;
- **regional names** for the same level (`regional_names`), e.g. `C+ Grade`. These are
  **never renamed**: they only take the class's place in results order and its settings;
- its place in **results order**, starting from the Victorian list in
  [regions](../regions/README.md) (D1) with the other states' classes added;
- its **settings**: junior, sidecar, or not scored (Minder);
- whether it's **common**: most events run it.

The catalogue never puts one class into another:

- regional names stay as the club wrote them: "A Grade" isn't renamed "Trial 2";
- age-qualified names stay as written: "Veterans 55 Plus" and "Veterans 60+" have different
  rules, so they're different classes;
- graded classes stay apart: "Twinshock A", "Twinshock B" and "Twinshock C" are three
  classes. A name that starts with a catalogue class's name comes straight after it in
  results order;
- a name the catalogue doesn't know is kept as written, after the catalogue's classes.

Putting two classes together is the desk's choice at import. To add a class or a form clubs
use, change the catalogue and its tests (`packages/core/src/import/catalogue.test.ts`).

## The tScore rider list (CSV)

For entry systems tScore doesn't know, save the list as **CSV UTF-8** with these headings
(any order; the first three are required):

| Heading              | Example      | Notes                                                   |
| -------------------- | ------------ | ------------------------------------------------------- |
| `Given name`         | Avery        |                                                         |
| `Family name`        | Stone        |                                                         |
| `Class`              | Trial 4 Plus | The event's class name                                  |
| `Club`               | Example MCC  | Optional                                                |
| `Licence`            | 123456       | Optional. Spots a rider entered twice, and on re-import |
| `Number`             | 42           | Optional. Kept when every rider has a different number  |
| `Competition status` | NC           | Optional. `NC` = non-competitive, `NA` = No award       |
| `Machine`            | Beta Evo 300 | Optional. Make and model; the desk can change it later  |

[Download a sample rider list](https://offdarecord.github.io/tScore/tscore-rider-list-sample.csv)
(or, with no internet, **Riders → Save a sample rider list…** in tScore) with ten invented
riders in the default classes: open it in Excel, replace the riders with
yours, and save it as **CSV UTF-8**. In short:

```csv
Number,Given name,Family name,Class,Club,Licence,Competition status,Machine
1,Avery,Stone,Trial 1,Example MCC,123456,,Beta Evo 300
2,Blake,River,Trial 4 Plus,Example MCC,234567,NC,
```

## Importing again

Importing a later copy of the entry list adds only the people who aren't in the event yet
(matched by licence number, or by name). Riders already entered keep their number, class and
competition status.
