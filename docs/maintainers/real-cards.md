# Testing the reader on real cards

`npm run test:real-cards` reads every card photo in a private folder of real events and compares
each row with its true score. Run it after any change to the reader or to a card type, and before
a release. CI can't run it: the photos show riders' names, so they never go into the repository.

```sh
npm run test:real-cards -- "<real cards folder>"
```

Set `TSCORE_REAL_CARDS` to the folder to leave it out. It works on any computer that has the
folder, and takes a few minutes. Only counts are printed, plus the photo name and section of any
row read wrong.

## What fails

- **Any row read wrong:** a score the desk would take without a person that isn't the true one, or
  any score taken where a person had to decide.
- **A card type reading worse** than `packages/vision/real-cards-baseline.json`.
- **A missing photo, or fewer cards than the baseline:** let the folder finish syncing.

Rows sent to a person aren't failures by themselves. Each photo is read once with its card type's
shipped thresholds. The scan desk also waits for several frames to agree.

## The baseline

It holds counts and rates per card type, never names, photos or paths. After a change that reads
more rows, or after adding cards, set it again and say why in the pull request:

```sh
npm run test:real-cards -- --update-baseline
```

It won't record a run with a row read wrong or a photo missing. Never lower it to get a change in.

## The folder

| Part             | What it holds                                                                  |
| ---------------- | ------------------------------------------------------------------------------ |
| `events/`        | Event folders, each with `event.sqlite` and `cards/`                           |
| `packed/`        | Packed events (`.tscore`)                                                      |
| `cards/`         | Loose card photos, looked in last                                              |
| `card-profiles/` | Card types added on the laptop, each with its blank card's picture             |
| `truth/`         | One score file per event, named after the event's folder or its `.tscore` file |

## Score files

A score file has the columns of
[card-truth-example.csv](../regions/examples/card-truth-example.csv), and one more, `checked`:

- `file`: the photo's name. `card_profile`: the type of card in the photo, even if the event saved
  another.
- `rows_used`: how many sections were ridden. `s1`, `s2`…: each one's true score.
- `X` for a section not punched, and `M` for more than one punch or a hole between two scores.
  Both must go to a person, whatever the desk decided.
- `checked`: the sections checked by eye against the photo (`s3 s7`), or `all`.

Numbers only, never names. To add an event, start from the scores the desk kept, then look at the
photo for every row the reader sends to a person or reads differently. The picture wins.

Most rows are not checked by eye: there, the kept score and a fresh reading agree. If the desk
kept a wrong reading and the reader still makes the same mistake, this test won't see it.
