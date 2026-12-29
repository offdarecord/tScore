# 0021. Removing a card entered by mistake

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

On Manual entry a scorer typing on autopilot can put a score in the rider box: they type `5`,
press Enter, and the next rider's scores are saved on rider 5. The owner found this risk while
testing in December 2026.

Until now there was no way to take out a saved card that isn't the rider's:

- Manual entry could only change a card's scores, never make its lap "not in" again.
- The scan desk's Undo only covers the last scanned card, while it is unchanged.
- The Review queue's Discard only works on a card still waiting in the queue.

So the wrong rider kept someone else's scores, and the lap counted as in.

## Decision

- **Manual entry, while editing a card, has "Remove this card…".** It has no keyboard shortcut, so
  it can't happen on autopilot. It isn't on the scan desk, which stays minimal.
- **The desk must choose a reason:** wrong rider, wrong lap or day, entered twice, or something
  else with a note. This is the friction. There is no "Are you sure?" (ADR 0009). The reason is
  required here, unlike edits, where ADR 0007's amendment never asks for one: a removal is rarer
  and bigger than an edit, and the reason explains the result later.
- **Nothing is deleted** (ADR 0007). Every section gets a new version with no score and the
  `DISCARDED` reason, from `manual`, so the lap is not in, exactly like a scan desk Undo. The
  audit log records `card.remove` with the old scores and sources, the reason, the photo and the
  penalties that went.
- **Penalties on that lap go with the card**, and the dialog says so before removing. The desk adds
  one again to another lap if it's still deserved (the owner's choice).
- **Undo (Ctrl+Z) and Put back** return the scores and those penalties as new versions, while the
  lap is still empty. The audit log records `card.restore`. Once a card for that lap is scanned or
  typed, the removed one stays out.
- **Amended 2026-12-29: a card just typed in can be undone** (the owner's choice). Until the next
  rider is chosen, **Undo (Ctrl+Z)** beside "Saved…" takes it back out, like the scan desk's Undo:
  no reason asked, penalties on that lap stay, and the audit log records `card.undo`. It isn't
  listed under Removed cards. Changing an earlier card has no Undo: it's edited again.
- The diagnostic log records the removal and any putting back, with numbers and ids only.

## Consequences

- A card on the wrong rider can be fixed in seconds, and the record shows who removed it, when
  and why.
- Removed cards are listed under the cards on Manual entry with Put back, so a mistake in the
  other direction is cheap too.
- Results, Progress, exports and series already treat a discarded lap as not in, so they need no
  change.

## Alternatives considered

- **Move the card to another rider:** fewer keystrokes, but a typed card is quick to type again,
  and a move needs its own checks (that rider's lap already in, a different class or card type).
  It can be added later.
- **Type the rider number to confirm:** more friction than the owner wants; choosing a reason is
  enough.
- **Keep the penalty by default, with a checkbox:** the owner preferred that it goes with the card,
  with a clear warning.
