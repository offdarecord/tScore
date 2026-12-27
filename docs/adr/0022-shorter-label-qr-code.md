# 0022. A shorter QR code on card labels

- **Status:** Accepted
- **Date:** 2026-12-27

## Context

On a borrowed laptop in strong daylight, about half of one event's labels didn't read. Their QR
codes were patchy (print missing from the dark squares) or washed out, though not covered or torn.

The code said `TS1;E=TT;R=14;D=1;L=3` in the QR standard's byte mode, at medium error correction: a
grid of 25 × 25 squares that still reads with about 15% of it damaged. The label has no room for a
larger code (13 mm).

## Decision

- **New labels say `T2/<event code>/<number>/<day>/<lap>`,** such as `T2/TT/14/1/3`, or
  `T2/TT/14/1/1-2` on a card holding two laps. Those characters all fit the QR standard's shorter
  alphanumeric mode.
- **The grid stays 25 × 25 or smaller, with the strongest error correction that fits:** high (about
  30% damaged) for up to 20 characters, then quartile, then medium. The longest event code (16
  characters) fits at medium, so no label is worse off than before.
- **The scan desk reads both.** Labels already printed keep working, and old and new can be mixed in one
  event.
- **No check on the rider's name or class is added:** it would use the room the correction needs.

A coarser 21 × 21 grid was tried. Its squares are larger, but it only has room for less correction.
With the wear of 125 real labels carried across to each design, these read:

| Design                    | As worn | With noise added | With more noise |
| ------------------------- | ------- | ---------------- | --------------- |
| Before: 25 × 25, medium   | 28      | 26               | 8               |
| 21 × 21, quartile         | 32      | 18               | 10              |
| 25 × 25, quartile         | 36      | 26               | 13              |
| **Chosen:** 25 × 25, high | 51      | 36               | 17              |

Carrying the wear across makes every design harder to read than a real label, so only compare the
rows with each other.

## Reading a damaged code

Riders carry cards in boots, pockets and bulldog clips. Mud or a crease over one of a code's three
corner squares stopped the reader finding it, although the rest still held enough to read. When every
other look has failed, the desk now looks for the three squares together, lines the whole grid up,
and draws the code afresh for the reader (`label-grid.ts`). The code's own error correction and the
whole label text still have to agree, so a damaged code reads right or not at all.

## Consequences

- **tScore 0.9.17 and earlier can't read the new labels.** Every laptop that scans an event must be
  updated before its labels are printed.
- Labels already printed don't need printing again.
