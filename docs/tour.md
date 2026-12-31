# A tour of tScore

What tScore looks like at each step of a club trial. The pictures use an invented event: the
riders, clubs and scores are made up. They're made by `npm run screenshots` from the real app,
so they show the current version.

## Before the event

### Event setup

Name, date and the classes with their sections and laps. Help sits under each box. Choose **Save changes** to keep a change.

![Event setup: the table of classes, with an All classes row first that sets every class at once, then each class with its sections per lap, laps, whether it's a junior class, and its line colour](media/event-setup.png)

### Import the entry list

Export the entry list from Ridernet or Entryplace and import it. tScore recognises the file,
shows what it found and asks only about anything unclear. It keeps only what scoring needs.

![Import review: thirteen riders found in four classes, each class matched to an event class with a choice to merge it into another](media/import-review.png)

### Riders

Everyone entered, by class and number, with late entries and name or machine changes at the desk.
Import straight from Entry Place, or from an entry list file.

![The rider list for the demo event, by class, with numbers and clubs, buttons to import from Entry Place or from an entry list, and a message that 13 riders were imported with a button to go on to Card labels](media/riders.png)

### Card labels

Print a label for every rider's card for every lap, with a QR code the scanner reads, on standard
label sheets (Word document, so any printer works).

![Card labels: a label sheet preview with rider name, class, lap and a QR code on each label](media/card-labels.png)

### Pre-event check

One screen that says whether the event is ready: classes, riders, labels, the laptop's clock,
backups, and that the event isn't in a folder that syncs to the cloud.

![Pre-event check: a list of checks marked OK or Look at this](media/pre-event-check.png)

## On the day

### Scan desk

Put each card on the black mat under a webcam. tScore finds the rider from the label's QR code
and reads the punched holes. Check the reading against the card and press Enter to save it.

![Scan desk: a punched card on the black mat, read as rider 3, Casey Hill, lap 2, with the ten section scores and a drawing of the card to check against it](media/scan-desk.png)

### Manual entry

Type a card in with the keyboard alone: number, Enter, the scores as one string of digits,
Enter. Press L to change the lap. The card drawing fills in as you type, to hold against the card
in your hand.

![Manual entry: rider 3 on lap 2, with five scores typed, the lap box marked L for its key, and a drawing of the card filling in beside it](media/manual-entry.png)

### Review queue

A card the reader isn't sure of goes here with its photo, the doubtful section ringed and shown
close up. Press the score's number and then Enter to save, or discard the card and scan it again.

![Review queue: rider 11's card photo with section 3 ringed because it has more than one hole, a close-up of that row, and large 0, 1, 2, 3 and 5 buttons to pick its score](media/review-queue.png)

### When a card isn't simple

Observers are human: a missed section, a corrected punch, a hole between two scores, a label in
the sun's glare. tScore treats them all by one rule: **a wrong score saved without anyone looking
is the worst mistake it can make, and a card that needs a look costs a few seconds.** So whenever
it isn't sure, a person decides. It never guesses.

![Eleven synthetic card rows, A to K, each with an arrow to a badge: a green tick with the score read, an amber dashed box with a score for a person to confirm, or a red question mark for a person to decide](guide/images/card-row-exceptions.svg)

- **Reads it**: read clearly.
- **Checks with you**: the likely answer is filled in, in amber, for a person to confirm.
- **A person decides**: the card goes to the Review queue with its photo.
- **Not saved**: nothing is saved, and the desk says why.

**Reading a row**

| If this happens on a card                                 | Row | tScore           | What it does                                                                                                                       |
| --------------------------------------------------------- | --- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| One clear hole                                            | A   | Reads it         | Reads that score.                                                                                                                  |
| Every hole but one: the observer's correction             | B   | Reads it         | Reads the one score left unpunched.                                                                                                |
| A hole hard against the section column                    | K   | Reads it         | Reads it as that score when it's the only hole in the row. If most of the hole is over the column, a person decides.               |
| A torn, half-made or off-centre hole                      | F   | Checks with you  | Fills in the likely score for a person to confirm. Never saves by itself.                                                          |
| A half-moon punched over the card's edge                  | I   | Checks with you  | Fills in the likely score and says it was read from the edge, for a person to confirm.                                             |
| No hole at all: usually a missed section                  | E   | Checks with you  | **No mark.** The desk proposes 5: press **5** to score it as missed, or send the card to the Review queue. Never scored by itself. |
| Two or three holes                                        | C   | A person decides | **More than one mark.** tScore never picks one of them.                                                                            |
| Every hole punched                                        | D   | A person decides | **More than one mark.**                                                                                                            |
| A hole between two scores                                 | G   | A person decides | **Not clear.**                                                                                                                     |
| A hole, and a faint mark beside it                        | H   | A person decides | **Not clear.** A very light smudge is ignored.                                                                                     |
| The card's edge torn, chewed or folded                    | J   | A person decides | **Card edge damaged.** Damage is never read as a score.                                                                            |
| The card moved, or the light flickered, while it was read |     | A person decides | Any section the pictures disagree on goes to a person.                                                                             |

**Finding the rider**

| If this happens on a card                             | tScore           | What it does                                                                               |
| ----------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------ |
| The QR code won't read (glare, a crease, a smudge)    | Checks with you  | Reads the big printed number and asks **Is this card 26, lap 2?** Never saves by itself.   |
| The printed lap won't read                            | Checks with you  | No lap is chosen, and nothing saves until you choose. **L** takes the next lap not in yet. |
| No label, or a label from another event               | A person decides | Shows the scores and asks **Whose card is this?** Type the number or name, then the lap.   |
| The same lap scanned twice                            | Not saved        | **Already saved**, with a different beep. Enter never replaces a saved card.               |
| Rider not entered, marked DNS, or not riding that lap | Not saved        | The desk says why.                                                                         |

**The card itself**

| If this happens on a card                              | tScore           | What it does                                                                                  |
| ------------------------------------------------------ | ---------------- | --------------------------------------------------------------------------------------------- |
| Two cards in view                                      | Not saved        | **One card at a time.** Neither is read, so a card is never saved under another card's label. |
| Tilted, cut off, too small or blurred                  | A person decides | Says what to fix. After a couple of seconds it keeps the photo for the Review queue.          |
| A punch past the class's last section                  | A person decides | **Punched past the class's sections.** Check the card and the class.                          |
| Fewer rows than the class rides, or than its card type | A person decides | The missing sections are left for a person, never scored.                                     |
| A card type this event doesn't use                     | Not saved        | **Not recognised.** Set the card type up, or type the card in.                                |

Even a clear card saves itself only when the desk has switched on automatic saving, every section
is clear, the card has the right number of rows and the rider came from the QR code or was typed in. A gate
trial's cards always wait for a person. Every saved
card keeps its photo, and every later change is kept in the card's history. The full detail is in the
user guide's [Card exceptions](guide/card-exceptions.md) page.

### Progress

Which cards are in for every rider and lap, and who is overdue.

![Progress: cards in, overdue riders and those still on course, a bar showing 18 of 26 cards in, and a grid of riders and laps with a Mark DNF button for each rider still out](media/progress.png)

### Still on course

Who hasn't brought their last card in, for the Clerk of Course at the end of the day.

![Still on course: riders out on the course with their last card in](media/still-on-course.png)

## Results

Results build up as cards come in, marked provisional until every card is in. Save them as a PDF
to print or post, or CSV for a spreadsheet. Mark them final when they're checked; a correction
afterwards is a new numbered revision.

![Results: Trial 1 ranked, with lap totals, totals and counts of 0s to 5s, marked provisional with 8 cards still missing](media/results.png)

### Live scores

Plug a TV or a second monitor into the laptop (HDMI) and choose **Show live scores** on Results.
It opens full screen on that screen by itself, and riders and spectators see each class's places
and lap totals as cards are saved, a class at a time. The desk carries on working on the laptop's
own screen.

![Live scores on a TV or second monitor: Trial 3 with each rider's place, number, name, lap totals and total, marked provisional with 8 cards to come](media/live-scores.png)

### The results PDF

The results as they print or go on the club's website: every class with each rider's section
scores lap by lap, totals and counts of 0s to 5s, the class's line colour, how many riders
entered, started and finished, and how ties are split. While cards are missing it says so across
the top. **Save results…** saves a **summary** too, with one line per rider, that takes far less
paper, and every rider's score sheet, all in one folder.

![The results PDF on an A4 page: the Hilltop Club Trial, each class with its line colour and a line of rider counts, riders' section scores for each lap, totals and counts of 0s to 5s, marked provisional with 8 cards still missing](media/results-pdf.png)

### Rider score sheets

A rider who wants to check their scores gets their own A4 page: place, total and every section,
with the scan desk's photo of each of their cards beneath. A card typed in by hand is marked as
such. Print one from the rider's row on Results, or every rider's at once.

![A rider's score sheet: rider 3, Casey Hill, 3rd of 3 in Trial 1, with their lap scores and totals, the photo of their lap 2 card, and a box saying lap 1 was entered by hand](media/rider-sheet.png)

## Events are kept on the laptop

![Home: the recent events list first, with Open event file and New event above it, and buttons below for series points, card types, camera setup, managing events and restoring from a backup](media/home.png)

tScore needs no internet at the venue. Each event is one folder in a **tScore** folder, in
Documents or beside it, saved as each change is made, with automatic backups and an optional second copy on a USB stick.
