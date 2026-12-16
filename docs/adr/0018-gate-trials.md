# 0018. Gate trials: a section scores the sum of its gates

- **Status:** Accepted
- **Date:** 2026-12-16

## Context

In an Australian gate trial a section has gates worth 1, 2, 3 and 5, marked on the usual
0/1/2/3/5 card. The observer punches every gate the rider cleared, and the section scores their
sum, from 0 to 11. The highest total wins.

Until now, choosing "gate trial" only made the highest total win. Everything else assumed one score
per section, as the domain rules in `CLAUDE.md` describe: two or more holes in a row were
`MULTI_PUNCH`, and all holes but one were an `INVERSE` correction. On a gate card both readings are
wrong. 1 + 2 + 3 = 6 was auto-accepted as a 5. Typing allowed only 0/1/2/3/5, and ties were split
by most 0s.

The owner settled the rules in [#475](https://github.com/offdarecord/tScore/issues/475):

- Missed section: tScore offers 0 for a person to confirm, as it offers 5 in a normal trial. Telling
  "no gates" from "didn't ride it" matters little in gate trials.
- Corrections are out of scope. Gate trials are often self-scored.
- Ties: most 11s, then 10s, working down. This is the reverse of a normal trial.
- Cards: the same card types as normal trials, in every region.
- The whole event is one type. A weekend with a normal day and a gate day is run as two events
  joined in a series.

## Decision

- The event setup gains `scoring.section_rule`: `one_value` (the default) or `sum_of_gates`. Setup's
  "Gate trial" choice sets `sum_of_gates`, `high_wins` and the gate tie-breaks together.
- **Reading a gate card** supersedes the row-decoding rule for gate events only. A row scores the
  sum of its punched gates. The 0 cell alone is 0. Nothing punched is `NO_PUNCH`, and the 0 cell
  with a gate is `MULTI_PUNCH`; both go to a person. There's no inverse correction. A doubtful hole
  among clear ones goes to a person with no likely score: one cell's value isn't the likely sum.
  Pen-marked cards read one mark; more go to a person.
- **A gate card always waits for a person**, even with automatic saving on. One misread hole
  changes a sum without anything looking wrong, and a wrong auto-accept is the costly error.
- **A missed section** may be scored 0 by the desk (the key is 0, not 5), never by itself.
- **Typing:** each section is a number from 0 to 11, separated by `.`, a space or a comma. tScore
  puts in the `.` as the desk types, like an IP address box. After 0 or 2 to 9 the section is
  finished. After a 1, the next key decides: 0 or 1 makes 10 or 11, `.` keeps the 1, and another
  digit starts the next section. A `.` typed straight after one tScore added is ignored.
- **Results:** `tscore.results/1` gains an optional `scoring.section_rule`. For a gate trial its
  `score_values` lists every score a section can have (0 to 11), and the counts cover them all.
  The count columns on screen, in the PDF and in the CSV are the ones the tie-breaks use: 11s down
  to 1s.

## Consequences

- Normal trials don't change. A setup without `section_rule` reads exactly as before.
- An event saved as a gate trial before this change becomes a sum-of-gates event when its setup is
  next saved. Its cards stay valid, since every one-value score is also a sum.
- Penalties take points off the total in a gate trial, since the highest total wins (the owner's
  decision, 16 Dec 2026). They are still stored as positive points; `penaltyEffect` turns them
  into what they do to the total, and the desk and results show them as negative (−3).
