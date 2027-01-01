# Card exceptions

Most cards are simple: one hole in each section, and a label whose QR code reads. This page sets
out what tScore does with every other kind of card: a correction, a missed section, a torn hole,
a label that won't read, a card scanned twice. It's a good page to show a club committee.

tScore works to one rule: **a wrong score saved without anyone looking is the worst mistake it
can make, and a card that needs a look costs a few seconds.** So whenever tScore isn't sure, a
person decides. It never guesses.

## Who saves a card

By default a person saves every card: tScore shows what it read, and nothing is saved until
someone presses **Save this reading** (Enter).

A card saves itself only when all of these are true:

- the desk has switched on [automatic saving](event-day.md#automatic-saving) for the event (it's
  off for every new event);
- every section the rider rides is read clearly, with nothing punched past the last one;
- the card has as many rows as its card type;
- the rider was found from the label's QR code, or typed in;
- the event isn't a [gate trial](event-day.md#gate-trials), where a person confirms every card.

This is the same for every card type: built in, taught or imported.
Anything else waits for a person, whatever the setting.

## Reading a row

Each row of the card is read on its own. The picture shows synthetic rows of a VIC 16 card
(scores 0, 1, 2, 3 and 5, either side of the black section column) and what tScore makes of each:

![Eleven synthetic card rows, A to K, each with an arrow to a badge: a green tick with the score read, an amber dashed box with a probable score, or a red question mark for a person to decide](images/card-row-exceptions.svg)

- **Green tick**: read clearly.
- **Amber box with a triangle**: probable. The likely score is filled in, in amber, for a person
  to check against the card and confirm with Enter. It never saves by itself. If another section on the card is a red question
  mark, the amber score still shows, but Enter sends the card to the Review queue, where a person
  picks both.
- **Red question mark**: a person decides. Press Enter to send the card to the
  [Review queue](event-day.md#review-queue) with its photo.

|     | On the card                                                                                            | What tScore does                                                                                                                                                                                                                                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A   | One hole                                                                                               | Reads that score.                                                                                                                                                                                                                                                                                                                                                                                |
| B   | Every hole but one: the observer's way of correcting a mistake                                         | Reads the one score left unpunched. A card type whose observers don't correct this way reads it as more than one mark; every built-in card type does.                                                                                                                                                                                                                                            |
| C   | Two or three holes                                                                                     | **More than one mark**: a person decides. tScore never picks one of them.                                                                                                                                                                                                                                                                                                                        |
| D   | Every hole punched                                                                                     | **More than one mark**: a person decides.                                                                                                                                                                                                                                                                                                                                                        |
| E   | No hole at all, usually a missed section                                                               | **No mark**: a person decides. On a punched card, a hole anywhere in the row makes it **Not clear** instead, or reads as that score when it's one whole hole plainly at one number. A missed section is never scored by itself. When every unclear section on the card has no mark, the desk offers **Score sections … as missed: 5** (key **5**), and a person chooses it or sends the card on. |
| F   | A torn or half-made hole, or one too far off its number to be sure of, with the rest of the row blank  | **Probable**: the likely score, for a person to confirm. Offered only when one score stands out clearly and the rest of the row is blank.                                                                                                                                                                                                                                                        |
| G   | A hole between two scores                                                                              | **Not clear**: a person decides.                                                                                                                                                                                                                                                                                                                                                                 |
| H   | A hole, and a faint or part-made mark beside it                                                        | **Not clear**: a person decides. A very light smudge is ignored, because each box is compared with how the card looks blank.                                                                                                                                                                                                                                                                     |
| I   | A half-moon punched over the card's edge (0 on the left, 5 on the right), and no other mark in the row | **Probable**: a person confirms it. The desk also says **Read from a half-moon on the card's edge**.                                                                                                                                                                                                                                                                                             |
| J   | The card's edge torn, chewed or folded beside a row                                                    | **Card edge damaged**: a person decides. Damage is never read as a score.                                                                                                                                                                                                                                                                                                                        |

At an event with [two laps on one card](event-day.md#two-laps-on-one-card), a row in lap 1
with two punches and the same section's row in lap 2 with none is read as lap 2's punch on lap
1's row: a person decides both, from the card.

On a VIC 16 card, observers often punch a 1 or a 2 hard against the black section column
(row K in the picture). tScore looks for the hole there too, so it reads as that score when it's the
only hole in the row. A row with another hole as well still goes to a person, and so does a hole
that is mostly over the column.

The camera takes several pictures of each card as it lies still. If they disagree about a
section (the card moved, or the light flickered), that section goes to a person.

## Finding the rider

| Situation                                                                                   | What tScore does                                                                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The label's QR code reads                                                                   | The rider, day and lap come from the QR code.                                                                                                                                                                                                                               |
| The QR code doesn't read (glare, or too much mud or damage)                                 | tScore reads the large number printed on the label, and the lap after it, and asks **Is this card 26 · Alex Marsh, lap 2?** The card never saves by itself. It only suggests a rider in this event, and only when every digit is clear and it reads the same twice running. |
| The number reads but the printed lap doesn't                                                | No lap is chosen, and nothing is saved until you choose one: press the lap's number, or **L** for the next lap not in yet.                                                                                                                                                  |
| No label, nothing on the label reads, or a label from another event                         | The scores show, with **Whose card is this?** Type the rider's number or name, then choose the lap.                                                                                                                                                                         |
| The rider isn't on the entry list, is marked DNS, or the class doesn't ride that day or lap | Not saved. The desk says why. Use Manual entry if the card is right.                                                                                                                                                                                                        |
| That lap is already saved                                                                   | **Already saved**, with a different beep. Nothing is saved. If the reading matches, lift the card off; if it doesn't, the sections that differ are marked. Enter never replaces a saved card: that is a separate choice, kept in the card's history.                        |

## When the card itself is a problem

| Situation                                                         | What tScore does                                                                                                                                                                                            |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Two cards, or two labels, in view                                 | **One card at a time**. Neither card is read, so a card is never saved under another card's label.                                                                                                          |
| The card is tilted, cut off, too small in the picture, or blurred | The desk says what to fix. After a couple of seconds the photo is kept. If the label read, the card goes to the Review queue as **Couldn't read: enter by hand**; if not, type the rider and send it there. |
| A card type this event doesn't accept                             | **A card tScore doesn't recognise**. Set the card type up, or type the card in on Manual entry.                                                                                                             |
| A card of two ticked types that look alike to the camera          | **Could also be…**: it waits for you, even with automatic saving on. Check every score against the card. See [Card types that look alike](event-day.md#card-types-that-look-alike).                         |
| A punch past the class's last section                             | The card goes to a person: **Punched past the class's sections**. Check the card and the rider's class.                                                                                                     |
| The card has fewer rows than the class rides                      | The sections it hasn't got are left for a person, never scored.                                                                                                                                             |

Every card saved from the Scan desk keeps its photo, whichever way it was saved, and every
change a person makes later is kept in the card's history and the audit log.
