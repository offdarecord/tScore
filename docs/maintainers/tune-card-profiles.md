# Tuning the built-in card types from real cards

The built-in card types (`presets/card-profiles/`) say how dark a cell must be to count as
punched (`mark`) and how clear a row must be to be read without a person (`confidence_gap`).
`npm run tune:profiles` checks those numbers against real event cards (#286).

## Running it

On the maintainer's laptop, with events scored in tScore:

```sh
npm run tune:profiles -- <event files or folders…> [--photos <folder>] [--out tune-report]
```

- An event is a `.tscore` file or a folder holding `event.sqlite` (whose card photos are in its
  `cards` folder). A folder given is searched for both.
- Photos not with their event (a `.tscore` file can be packed without them): give the folder they
  are in with `--photos`.
- Events are only read: each is copied to a temporary folder first, which is deleted after.

For each card with a photo and all its scores decided, the photo is read again with the card
type's reader and blank card, as the scan desk reads it. Then every `mark` from 0.20 to 0.85 and
every `confidence_gap` from 0.05 to 0.40 is tried on its rows, against the scores as finally
kept. Cards are grouped by the card type's current id, so an old id counts as its card type.

The report (`tune-report/tune-report.md` and `.json`, not committed) gives counts and
thresholds only.

## A new card design, from photos (#515)

For a card that isn't in any event yet, tune from loose photos and an eye-checked truth file
(the columns of `docs/regions/examples/card-truth-example.csv`):

```sh
npm run card:setup -- <blank photo> --id <id> --name "<name>" --scores 0,1,2,3,5 --out <folder>
npm run card:truth -- --profile <folder>/<id>.json --photos <used photos>
npm run tune:profiles -- --profile <folder>/<id>.json --photos <used photos> --truth <truth.csv>
```

`card:setup` sets the card type up from its blank card, as the app does, and writes a picture
with a ring on every cell read, to check. `card:truth` drafts every used card's scores into a
truth file and a contact sheet to correct them in. In this mode `tune:profiles` fails (exit 1)
when every pair of thresholds reads a row wrong: the card type doesn't ship. A row marked X or
M must go to a person; reading any score there counts as wrong. The `/onboard-card` skill runs
the whole pipeline. Photos stay in the private folder: only counts and thresholds come out.

## What it chooses

- Never a pair that reads any row wrong.
- Then as many rows read as the best pair, to within half a percent.
- The thresholds as shipped are kept when they do that and `mark` can move at least 0.10 either
  way before a row reads wrong. Otherwise the pair with the widest room on `mark`, then on
  `confidence_gap`.

Most kept scores are the scanner's own reading. A re-read of the same photo nearly always agrees
with those, so the report counts apart the rows a person decided (in Review, by amending, or
typed): those are the rows that test the reader.

## Recording it

When the report is used, put its counts in the card type's `thresholds.tuned_from`: `source`
`real`, `cards`, `rows`, `rows_read` (the share read with a score), `wrong_auto_accepts`,
`pictures` (`camera` for desk photos) and `date`. Change `mark` or `confidence_gap` only when
the report chooses other values.

Riders' names, photos and scores never leave the laptop: only the counts go into the repo.

After changing a threshold, run [the real-card test](real-cards.md).

## Results so far

| Card type   | Date       | Cards | Rows | Person-decided rows | Read  | Wrong | Thresholds                    |
| ----------- | ---------- | ----- | ---- | ------------------- | ----- | ----- | ----------------------------- |
| tas-15      | 2026-12-07 | 56    | 392  | 23                  | 96.4% | 0     | kept (0.55, 0.20)             |
| tas-15      | 2026-12-08 | 123   | 861  | 31                  | 96.3% | 0     | kept (0.55, 0.20)             |
| regional-16 | 2026-12-07 | 4     | 40   | 1                   | 97.5% | 0     | kept; too few cards to record |

On these cards the pairs tried read nearly the same rows (on 123 tas-15 cards, at best 96.5%
against 96.3% as shipped, so the shipped pair stays): punched cells measure near 1 and open ones
near 0, so the rows left to a person were partly punched or punched twice, not near a
threshold. regional-16 keeps its synthetic record until more of its real cards have every row
decided.
