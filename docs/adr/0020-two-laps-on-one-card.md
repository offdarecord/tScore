# 0020. Two laps on one card: one card holds two laps, each still kept as its own lap

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Some clubs give each rider one card for two laps. The card has, say, 20 rows and a lap is 10
sections: observers punch lap 1 on rows 1 to 10, and lap 2, riding the same sections again, on
rows 11 to 20 of the same card. The card is handed in once, after lap 2.

Until now tScore assumed one card per rider, per day, per lap everywhere: one label per lap, a QR
code naming one lap (`L=<lap>`, architecture §7 and §8.1), and a scan desk that scored rows 1 to the
class's sections and treated any punch past them as a mistake to check. Lap 2 could not be
scored from the card at all.

The owner settled the rules in [#513](https://github.com/offdarecord/tScore/issues/513) (18 Dec
2026):

- It is one choice for the whole event, a toggle in Event setup that is off by default, so card
  reading at every other event is unchanged.
- Classes may ride different numbers of laps: Trial 1 may ride 3 while everyone else rides 4.
- When a lap is shorter than half the card (8 sections on 20 rows), Event setup asks whether
  lap 2's section 1 is punched straight after lap 1 (row 9) or on the card's second half
  (row 11). tScore never assumes.
- The card comes back only after lap 2, so a card is never read twice.

## Decision

- The event setup gains `event.laps_on_card` (1, the default, or 2) and `event.lap2_start`
  (`next_row` or `half_card`), schema first. Setup checks that two laps fit the card with the
  fewest rows, and asks for `lap2_start` when a lap is shorter than half the card.
- Laps are grouped onto cards two at a time from lap 1, per class and day: 4 laps are cards 1–2
  and 3–4; 3 laps are cards 1–2 and 3, the last card holding lap 3 alone on its first rows.
  `packages/core/src/card-laps.ts` holds these rules for labels, the desk and progress.
- **Storage doesn't change.** Each lap is still its own `card` row (`number`, `day`, `lap`) with
  its own `score_version`s, so results, series, the results file and the TRP export are as
  before. A card holding two laps is saved as both laps in one transaction: both or neither,
  even if tScore is stopped part way (`EventStore.together`, nested transactions join the
  outer one). Each lap keeps a copy of the card's photo with its own rows marked.
- **Labels:** one label per card, printed `LAPS 1–2`. Its QR code says `L=1-2` (first and last
  lap); a one-lap card keeps `L=3` (shorter since
  [ADR 0022](0022-shorter-label-qr-code.md)). Labels printed before still read, and any lap on a card is
  taken as that card.
- **Scan desk:** the reader is unchanged. The desk splits the card's rows into laps, reads them
  as one card of 2 × sections, and shows each lap apart. Automatic saving needs both laps
  clear. Two patterns are always left to a person, never fixed:
  - a row in lap 1 with two punches while the same section's row in lap 2 has none: lap 2's
    punch is probably on lap 1's row (`LAP2_ON_LAP1`). Both sections go to the Review queue.
    In a gate trial a row may hold several punches, so this doesn't apply.
  - lap 2 with no punch at all: only lap 1 is read, for a person to save; lap 2 stays due. It
    is never offered as missed.
- **Progress:** a card is due once the laps on it have had time.

## Consequences

- Results, rider sheets and series need no change; a rider sheet shows the card's photo with each
  lap it holds.
- Manual entry is unchanged: each lap is typed on its own.
- Undo at the desk takes back every lap saved from the card.
- A card's rows are numbered through both laps on the desk (1 to 20), matching the printed card
  when lap 2 starts straight after lap 1. With `half_card` and a short lap, the rows between
  the laps are left out of the count, and a punch there is a punch past the class's sections.
- More than two laps on a card, or cards printing laps side by side, would extend this: the
  schema allows only 1 or 2 now.

## Alternatives considered

- **A card per physical card in storage** (one row holding both laps): every report, the
  results file and the TRP export would need to learn it, for a rare case. Rejected.
- **Per-class choice:** clubs that do this use the same card stock for everyone; one choice keeps
  Event setup simple (owner's decision). Can be added later.
- **Fixing a lap 2 punch on lap 1's row automatically:** a wrong auto-accept is the costly
  error, so a person decides.
- **Supporting a card scanned after lap 1 and again after lap 2:** the card doesn't come back
  until both laps are done (owner's decision).
