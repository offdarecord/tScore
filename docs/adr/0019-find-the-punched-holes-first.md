# 0019. Find the punched holes first, then the number each is at

- **Status:** Proposed
- **Date:** 2026-12-16

## Context

The reader looks at each number's own small cell and compares it with a blank card: has this cell
gone dark? That is fast and has not been seen to score a real card wrongly. But it looks where the
hole should be. A hole punched off-centre, against the section column or over the card's edge
changes its cell less than it should, and each case has needed its own setting or check, measured
from real cards of that type (#206, #317, #442, #445). A new card type starts without them.

Reading can also fail the other way: a hole that misses its cell altogether looks like a section
the observer missed, and the desk then offers a 5.

## Decision

For punched cards, add a second way of reading, `packages/vision/src/hole-reader.ts`:

- **Find everything dark in the row first.** A hole shows the mat. The mat's level is measured
  beside each row, as light changes along a card, and the paper's level in each row.
- **Compare each dark patch with the card's own usual hole**, so a new card type needs no hole
  size. Patches run together are split. Each whole hole goes to the nearest number; one about
  halfway between two numbers goes to a person.
- **Then the usual rules for a row** decide: one hole, all but one, gate sums, several punches.
- **The cells' reading is the check.** Where both make a score, they must agree or a person
  decides. Where the holes make no sense but the cells read clearly, the cells' score stands.
- **"No punch" needs an empty row.** Anything dark in it sends the row to a person instead.
- **Part of a second hole** away from the first sends the row to a person.

Pen-marked cards are not changed: there is no hole to find.

It is **off unless the desk turns it on**, with a switch in the scan desk's Camera section that
each laptop remembers. Off, cards are read exactly as before. The diagnostic log records which
reader the desk was using. Making it the normal way of reading is a later decision, after trials at
the desk.

## Consequences

- The special cases for where a hole sits are no longer needed for a card to read, so a card type
  set up from one photo should read nearly as well as a tuned one.
- While on trial there are two ways of reading to keep working. One must go: remove this one if the
  trial fails, or the hole checks in `row-holes.ts` if it is adopted.
- It cannot see what the camera cannot: a second hole torn so that almost nothing is open gets past
  both readers.
- The printed numbers are still not read. Which number is which comes from the card type.

## Alternatives considered

- **Keep adding settings to the cells.** Works for the card types measured, and is how VIC 16 and
  Tas 15 read today. Every new card type starts again.
- **Replace the cells altogether.** The two readings fail in different ways, so using one to check
  the other is what keeps a wrong score out. It costs almost nothing.
- **Read the printed numbers (OCR).** The hole removes the number that matters, and the card type
  already says where the numbers are.
- **A trained model.** Needs many labelled photos per card type, and can't explain a wrong score.
