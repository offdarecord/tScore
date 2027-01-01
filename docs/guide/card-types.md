# Card types

tScore reads observers' punched scorecards with the document camera. Each scorecard design is a
**card type**: its size, how many section rows it has, which column stands for which score, and
how tScore reads it. Open **Card types** on the home screen to see the ones this laptop knows.

- **Built into tScore**: card types that come with tScore: **VIC 16 sections** (the Victorian
  card), **TAS 15 sections** (the Tasmanian 15-row card), **TAS small 15 sections** (Tasmania's
  smaller 15-row card, with shorter rows) and **NZ South Island 15 sections** (a punched card with
  no black column, found by its shape and printing). If an earlier tScore imported the Tasmanian
  card, or you set up the small Tasmanian card or the NZ card from one photo, on this laptop, the
  built-in one takes its place, and events set up with your copy open and read as before.
- **Add a card type from one photo**: set up your club's own card, whatever its design (see
  [Add a card type from one photo](#add-a-card-type-from-one-photo)).
- **Imported on this laptop**: card types set up on this laptop or from a `.tscore-card` file.

> [!IMPORTANT]
> **tScore reads punched cards only.** Cards marked with a pen (a hole made with a pen, ink over a
> number, a ring round it or a stroke across it) aren't read with the camera: type them in on
> **Manual entry**. A card type set up for pen marks in an earlier version, such as **ACT 10
> sections**, stays on the laptop so an event already set up with it still opens. It isn't offered
> for new events, it can't be imported again, and the Scan desk says to use Manual entry.

Every card type, built in or added on this laptop, is saved the same way at the Scan desk: a
person confirms each card unless the desk switches on
[automatic saving](event-day.md#automatic-saving). The desk decides, not the card type.

## Use a card type at an event

Every card type on this laptop is offered in [Event setup](before-the-event.md#event-setup)
under **Card types**. A new event starts with the card types its club uses ticked, when tScore
knows the club (or VIC 16 sections when it doesn't), and every card type set up or imported on
this laptop. tScore remembers what you change for that club's next event. For any other club, tick **TAS 15 sections**, **TAS small 15 sections** or **NZ
South Island 15 sections** for an event that uses it. An event can accept more than one, for
example both Tasmanian cards when a club uses up two card stocks: the Scan desk reads each card as
the type it fits (see
[Events with more than one card type](event-day.md#events-with-more-than-one-card-type)).

A taught or imported card type is read against its own blank card.

The Scan desk finds a card by its black section column or, when its card type has none, by its shape
and its printing. A card type the camera can't find either way says so in Event setup and Card types:
_"The camera can't find this card type by itself."_ Its cards are typed in on Manual entry. To try
again, choose **Set it up again** and take a new photo of a blank card (see
[Add a card type from one photo](#add-a-card-type-from-one-photo)).

An event moved with **Save as one file…** takes its taught or imported card types with it (see
[Share or move this event](backups.md#share-or-move-this-event)). A restored backup, or an event
folder copied by hand, only names them: import them on the other laptop too. Until you do, tScore
says which one is missing and its cards are typed in on Manual entry (see
[A card type that isn't on this laptop](event-day.md#a-card-type-that-isnt-on-this-laptop)).

## What happens when a card is read

The camera reads every card, whatever its card type. What differs is what happens next: by
default a person confirms every card, and [automatic saving](event-day.md#automatic-saving),
switched on at the Scan desk, lets clear cards of every card type save themselves.

| The card…                                                                                                                        | Automatic saving on                                                                  | Automatic saving off                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| is clear: every section the rider rides is read, and nothing is punched past them                                                | **Saved after the delay.** It counts down; Enter saves now, Esc stops it.            | **Shown with what tScore read.** Check it and press **Save this reading** (Enter). Nothing is saved until you do. |
| has a section tScore can't read for sure (no punch, two punches, a faint or torn hole), or punches past the rider's last section | **Shown on the Scan desk.** Press **Send to Review queue** (Enter).                  | The same.                                                                                                         |
| can't be matched (rider not in the event, lap already in, wrong day or lap)                                                      | **Not saved.** The Scan desk says why; fix the label or the entry and read it again. | The same.                                                                                                         |

**Sending a card to the Review queue saves it.** The card and its **photo** are saved there and
then. The sections tScore read clearly are kept; the unclear ones are left blank. In the Review
queue a person looks at the photo and fills in the blanks, and the rider's lap is complete once
they do. Nothing is thrown away, and you don't need to keep the paper card in a separate pile.

**Every saved card keeps its photo**, whichever way it was saved: automatically, confirmed with
Enter, or sent to the Review queue. Photos are in the event's `cards` folder and can be opened
from the rider's cards later, for protests or checking. Cards typed in on Manual entry have no
photo.

**Esc** on the Scan desk throws away the current reading without saving anything, so you can read
the card again.

**Which card types can save by themselves?** Every card type, once the desk switches on
[automatic saving](event-day.md#automatic-saving): the desk decides, not the card type. It's off
for every new event, so a person confirms every card until the desk turns it on. Even with it on,
a card with an unclear section, a card read with a different number of rows than its card type
has, a rider suggested from the label's printed number, and a card of two ticked types that
[look alike to the camera](event-day.md#card-types-that-look-alike) always wait for a person. A
wrong score saved silently is the costliest mistake the scanner can make.

[Card exceptions](card-exceptions.md) sets out, case by case, what tScore does with a correction,
a missed section, a torn hole, a label that won't read and more.

## Add a card type from one photo

If your club's card isn't built into tScore and no other club has sent you a `.tscore-card` file,
set it up from one photo of a blank card. tScore finds the card in the photo and puts a circle on
each printed score. You drag any circle that's off. There are no corners to mark and nothing to
measure with a ruler.

1. Open **Card types**, then choose **Add a card type from one photo…**. (The Scan desk also
   offers this, once, when it sees a card with a black column that the event's card types don't
   fit.)
2. Lay a blank card on the black mat, header at the top, and choose **Take a picture of the blank
   card**. Keep the whole card in the picture. If the area round the card isn't the dark mat,
   tScore says **Put the card on the black mat**; on a light table or paper it doesn't use the
   photo, as a light background spoils the blank card's picture.
3. Check that each red circle sits **on a printed score**, where the mark goes, not in a gap
   between two. Each row's section number is shown beside it, so a row that starts in the wrong
   place is easy to see. If the circles are off:
   - **Orange numbers**, above the columns: drag each one sideways onto its printed score. Its
     whole column follows. Dragging a number up or down moves the top row.
   - **Blue Sect 1 handle**, beside the top row: drag the top row onto section 1.
   - **Blue handle of the last section**, beside the bottom row: drag the bottom row onto the last
     section. tScore spreads the rows between evenly.

   A handle lights up the row or column it moves when you point at it. You can also drag any red
   circle: sideways moves its column, up or down in the top or bottom row moves that row, and in
   any other row all the rows move together.

   **How to place the circles** opens by itself the first time you set up a card on a laptop: a
   short animation of a hand doing these steps. **Show me how** plays it again. **Zoom in** makes
   the picture larger. With the keyboard, press Tab to reach a column's number or a row's handle,
   then use the arrow keys (with Shift for bigger steps).

4. Check the rest beside the picture:
   - **Card type name**: change it to your card's name.
   - **Sections**: how many rows of scores the card has.
   - **Scores, left to right**: what each column stands for. tScore reads the
     printed numbers, whatever their order. If it can't read one, it says which column and suggests a
     score: check it against the card. Numbers with a ring printed round them often can't be read. **Remove** takes a column out and **Add a column** puts one in; a card
     needs 3 to 10.
   - **How observers correct a mistake**. A faint hole, or a row with two holes, goes to a person,
     and so does the whole card when three or more rows have two holes.
5. Choose **Save card type**. It's listed under **Imported on this laptop** and offered in Event
   setup from then on.

When tScore finds the card but not its scores, it says **Drag the circles onto the scores** and
starts with them spread evenly over the card. If tScore can read that the card was
upside down, it turns the picture for you and says so. If it's still upside down or on its side, choose
**Turn the card a quarter** until it's upright. tScore needs one row for each section, with the
scores in columns.

**A card without a black section column** is set up the same way. At the Scan desk the camera finds it
by its shape and its printing, so keep the whole card in the picture, on the black mat, with no edge
cut off or covered. When you save the card type, tScore checks that it can find the blank card this
way. If it can't, it says so, and that card type's cards are typed in on Manual entry.

A photo can't measure millimetres, and tScore doesn't need them: it measures everything against the
card's own print, so the card's size never changes how it's read.

On a card with a black section column, tScore places the rows on the printed lines between them, so
it copes with:

- **Section numbers that fill the column**, such as a two-digit 15 right across it.
- **A header row shorter or taller than a score row**, from about 0.4 to 1.2 rows high. At the
  Scan desk a rider's label can cover most of the header, as long as the top row's line shows.
- **A black column that prints dark grey** on camera.
- **A pale grey column on coloured card**. tScore shows the scores it
  reads on these as probable, and you confirm each one.
- **A section column at the side of the card**, as long as a strip of card shows on both sides of
  it. Check the scores against the card.
- **A column with no header cell** above section 1.
- **A camera that isn't square to the card**: tScore allows for rows that look up to about a fifth
  shorter at one end of the card than the other (the card a little narrower at that end), as a
  document camera tilted about 15° from straight down shows them. Beyond that, set the camera
  square over the mat and take the picture again. The same allowance applies at the Scan desk.

A card type is read only with its own number of rows. A card with more or fewer rows (for example
a 15-row card under a 16-row card type) isn't read as that type at all: set up a card type for it
from a blank card.

If glare hides part of the section column, tScore says so rather than count only some of the rows:
move the light or the card until the whole column looks dark, and take the picture again.

If the picture shows no card, or the card is cut off, too small or turned too far, tScore says so:
take the picture again. Nothing is ever saved without you choosing to save it.

tScore keeps every photo it reads this way, whether the reading worked or not, so a problem can
be looked at without taking the photo again. It keeps the latest 20, in the `card-setup` folder
in tScore's data folder (beside the `logs` folder), each with a note of what was found. When a
reading fails, **Save this photo…** saves the photo where you choose, to send with a problem
report. To send them all, tick **Include card photos** in
[Report a problem](troubleshooting.md#get-help).

## Try it on marked cards

You can skip this. Before saving a new card type, choose **Try it on marked cards…** to see how
well tScore reads it, and to fit its reading settings to your own marks. You need at least 3 marked
cards; 5 to 10 is better, with a corrected row or two (invented scores are fine).

1. Show tScore the marked cards one at a time. It fills in what it read: check every row against the
   card and fix anything wrong, choosing **No mark** for an empty row.
2. Choose **Next step** to see how many rows it read right, how many it left to a person and how
   many it read wrong, card by card. If few rows read right, the circles probably aren't on the
   scores: choose **Back to the circles** to move them. Your cards and answers are kept.
3. Choose **Use these settings**, then **Save card type**.

Only the blank card's picture is kept with the card type; the marked cards are never saved or
shared.

> [!TIP]
> To try all this without a camera, choose **Practise with a drawn card** and **Add a drawn marked
> card**: tScore draws the regional card (16 rows) for you.

## Use photos instead of the camera

Every picture step also offers **Use a photo…**: open a JPEG or PNG of the card instead of taking a
picture with the camera. Use it to set up another region's card from the photos a club emails, or to
try tScore with a phone or flatbed scanner before buying the camera. It works with no camera
connected, and photos and camera pictures can be mixed. Photograph the card on something dark, with
the whole card in the picture. Large photos are scaled down to the camera's working size. Photos
stay on this laptop.

A phone photo has different light, sharpness and angle from the document camera on its stand. A card
type set up only from photos says **Taught from photos: check it with your camera before an event**
on Card types: scan a few marked cards with it at the Scan desk, and set it up again with a camera
picture if many rows go to a person.

For how to take good photos, see [Your club's card](https://offdarecord.github.io/tScore/cards.html)
on the tScore website: a one-page sheet you can print or pass on, with a good photo beside the
common mistakes.

Card photos can show riders' names. Photos emailed to the tScore maintainers stay private and are
never shared or published. Don't post them anywhere public, such as a GitHub issue.

## Import a card type

When another club sends you a `.tscore-card` file (by email or on a USB stick):

1. Open **Card types**, then choose **Import card type…**.
2. Choose the file. tScore checks it, then lists it under **Imported on this laptop**.

Importing a newer file for the same card type replaces the old one. A file that isn't a card
type, or that has been damaged or changed, is refused and nothing changes (see
[TS-CARD-009](errors.md#ts-card-009)). A card type built into tScore can't be replaced by a file
([TS-CARD-010](errors.md#ts-card-010)).

Imported card types are kept in tScore's settings on this laptop, so import the file on each
laptop that reads cards.

## Rename a card type

Choose **Rename…** next to a card type under **Imported on this laptop** and type its new name.
Only the name changes: how tScore reads the card, and every event that uses it, stay as they are.
Names can't be empty, and each card type on this laptop needs its own. Card types built into
tScore keep the names they come with.

A shared file carries the card type's name as it is when you share it. Importing a newer file for
a card type you already have keeps the name you gave it here.

## Share your club's card type

If your club's card type isn't built into tScore yet, share it with the tScore maintainers so a
later release builds it in for every club.

1. Open **Card types**, then choose **Share…** next to the card type.
2. Check **What the file holds**: the card type's settings and a picture of a blank card, and
   nothing else. No riders, scores or event details are ever in the file.
3. Optionally type your **Club** and **State**, so the maintainers can credit you.
4. Choose **Save file…** and pick where to save it.
5. Choose **Email it…**. Your own mail app opens with an email to the maintainers already filled
   in. **Attach the saved file yourself**, then send. **Show the file** opens the folder it's in.

tScore never sends anything itself, so you can save the file at the venue and email it later
from home. If you use webmail, choose **Copy address** and paste it into a new email. If you have
a GitHub account, you can use the **New card type** form instead. No tScore or camera to hand? Send
photos of the card instead (see [Your club's card](https://offdarecord.github.io/tScore/cards.html)).

> [!TIP]
> Until a release builds your card type in, pass the `.tscore-card` file straight to other clubs:
> they can import it the same way.
