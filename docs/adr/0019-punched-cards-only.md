# 0019. The scan desk reads punched cards only

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Card profiles have always had a `marking_style`: `punch`, `pen-hole` or `ink`. Pen and ink marks
were tuned on drawn cards (#104, #129), then worked on against real cards from the Trials Club of
Canberra, whose observers mark with a pen (#398). Each round improved the reader, but real
observers mark in many ways: a blob on the number, a ring, a stroke, a cross, a correction, two
numbers marked, or a ring round a whole column, in pen or pencil, on coloured stock.

On 18 Dec 2026 the owner rescanned 72 real Canberra cards with 0.9.12 and every reading was checked
by eye. About two sections in three were read right, almost all as suggestions for a person to
confirm. The rest went to a person, and one suggestion was wrong. Cards marked with one solid blob
on the number reached 90 to 95%; strokes, crosses and corrections were 35 to 55%.

The owner set the bar: unless pen marks can be read right about 95% of the time, confirming
suggestions in the Review queue is more work than typing the card in, and volunteers will type it in.
No change to the reader would tell a crossed-out or corrected mark from a real one reliably, so pen
marks can't reach that bar.

## Decision

- **The scan desk reads punched cards only.** A card type marked with a pen (`pen-hole` or `ink`)
  is never read with the camera: `readerProfile` refuses it, the desk has no reader for it, and its
  cards are typed in on Manual entry. `readByCamera` in `@tscore/core` is the one rule.
- **Card setup makes punched card types only.** The wizard no longer asks how observers mark a
  score, and a card type file marked with a pen is refused on import (`TS-CARD-018`).
- **Nothing is lost.** The schema still allows `pen-hole` and `ink`, so a card type kept from an
  earlier version still loads, and an event set up with it still opens. Such a card type is listed
  on Card types with a note that its cards are typed in, isn't offered for new events, and can't be
  trusted. The built-in Canberra card (`cbr-v1`) stays retired.
- **The pen reading code is removed** (ink rows, rings and strokes, the second look in green), so
  nobody maintains a reader that is never used.

## Consequences

- Clubs whose observers mark with a pen use Manual entry. tScore still does the rest: entries,
  labels, results and series points.
- If a club ever adopts one fixed way of marking with a pen, it can be measured again on a batch of
  real cards marked that way. Bringing pen marks back would need a new ADR, with the 95% bar met on
  real cards.
- The pale-column check (a person confirms each score on a card whose column is barely darker than
  its paper) stays: it guards punched cards on coloured stock too.
