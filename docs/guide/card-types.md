# Card types

tScore reads observers' punched scorecards with the document camera. Each scorecard design is a
**card type**: its size, how many section rows it has, which column stands for which score, and
how tScore reads it. Open **Card types** on the home screen to see the ones this laptop knows.

- **Built into tScore**: card types that come with tScore: **VIC 16 sections** (the Victorian
  card), **TAS 15 sections** (the Tasmanian 15-row card) and **ACT 10 sections** (the Trials
  Club of Canberra's 10-row card, marked with a pen). VIC 16 sections has been tested on
  enough real cards to save clear cards by itself when the desk switches on
  [automatic saving](event-day.md#automatic-saving). TAS 15 sections is new, so a person
  confirms every card read with it until it has been tested on enough real cards. ACT 10
  sections is newer still, so a person confirms every card read with it too. If an earlier tScore imported the Tasmanian card
  on this laptop, the built-in one takes its place, and events set up with the imported copy open
  and read as before.
- **Add a card type from one photo** and **Teach a card**: set up your club's own card (see
  [Add a card type from one photo](#add-a-card-type-from-one-photo) and
  [Teach tScore your card](#teach-tscore-your-card)).
- **Imported on this laptop**: card types set up on this laptop or from a `.tscore-card` file.
  tScore suggests each card's scores and a person confirms every card, even with automatic
  saving on, whatever a file says. After a run of cards confirmed with no change, tScore offers to
  trust one on this laptop (see [Trusting a card type](#trusting-a-card-type)); it never does so
  by itself.

## Use a card type at an event

Every card type on this laptop is offered in [Event setup](before-the-event.md#event-setup)
under **Card types**. A new event accepts VIC 16 sections and every card type set up or
imported on this laptop to start with; tick **TAS 15 sections** or **ACT 10 sections** for an
event that uses it. An event can accept more
than one: the Scan desk reads each card as the type it fits (see
[Events with more than one card type](event-day.md#events-with-more-than-one-card-type)).

A taught or imported card type is read against its own blank card, and a person confirms every
card read with it until it's trusted on this laptop.

The Scan desk finds cards by their black column. A card type set up another way (for example
by marking its corners, as some taught card types were) is never tried by the
desk, so its cards may be read as a different type. Event setup and Card types say so beside
it: _"The camera can't find this card type by itself."_ Choose **Set it up again** and take one
photo of a blank card (see [Add a card type from one photo](#add-a-card-type-from-one-photo)).

The event file names its card types but doesn't hold them. If you move an event to another
laptop, import its taught or imported card types there too. Until you do, tScore says which one
is missing and its cards are typed in on Manual entry (see
[A card type that isn't on this laptop](event-day.md#a-card-type-that-isnt-on-this-laptop)).

## What happens when a card is read

The camera reads every card, whatever its card type. What differs is what happens next: by
default a person confirms every card, and [automatic saving](event-day.md#automatic-saving),
switched on at the Scan desk, lets a tested card type's clear cards save themselves.

| The card…                                                                                                                        | Automatic saving on, and a tested card type                                          | Automatic saving off, or a card type not tested yet                                                               |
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

**Which card types can save by themselves?** None does unless the desk switches on
[automatic saving](event-day.md#automatic-saving), and then only card types built into tScore that have been tested on
enough real cards without ever saving a wrong score: the Victorian card was tested on 464 section
rows with no wrong scores. A card type you set up or import starts by needing you to confirm every
card. After a run of confirmed cards that needed no change, tScore **offers** to trust it on this
laptop; until you accept, it keeps asking. A wrong score saved silently is the costliest mistake
the scanner can make.

[Card exceptions](card-exceptions.md) sets out, case by case, what tScore does with a correction,
a missed section, a torn hole, a label that won't read and more.

## Add a card type from one photo

If your club's card isn't built into tScore and no other club has sent you a `.tscore-card` file,
set it up from one photo of a blank card. Most of what tScore needs is printed on the card, so it
reads it from the print: the black section column, how many rows there are, where the score
boxes are on each row, and the card's shape. It takes a minute.

1. Open **Card types**, then choose **Add a card type from one photo…**. (The Scan desk also
   offers this, once, when it sees a card with a black column that the event's card types don't
   fit.)
2. Lay a blank card on the black mat, header at the top, and choose **Take a picture of the blank
   card**. If the area round the card isn't the dark mat, tScore says **Put the card on the black
   mat**; on a light table or paper it doesn't use the photo, as a light background spoils the
   blank card's picture.
3. tScore shows the card with what it found drawn on it (the rows in blue, a red circle on each
   score box, each box's score above it) and a line such as _15 sections · scores 0 1 | 2 3 5 ·
   punched. Is this right?_ Check it against the card:
   - **Card type name**: change it to your card's name.
   - **Scores, left to right**: tScore proposes the regional card's scores, 0 and 1 left of the
     column and 2, 3 and 5 right of it. If your card's boxes stand for other scores, type them
     in. tScore doesn't read the printed digits, so it says when the boxes don't match the
     regional card and its scores are a guess.
   - **How observers mark a score** (punched hole, hole made with a pen, or ink) and **How
     observers correct a mistake**: one click each.
4. Choose **Yes, save it**. The card type is listed under **Imported on this laptop**. Or choose
   **Not quite** to open [Teach a card](#teach-tscore-your-card) with everything found so far
   filled in, and change what isn't right there.

A photo can't measure millimetres, so tScore shows the card's shape (how many times as tall as it
is wide) rather than a size. It measures everything it reads in widths of the card's black
column, so the card's size never changes how cards are read. If you want the card type to hold
the card's real size, choose **Not quite** and type it in Teach a card, measured with a ruler.

tScore places the rows on the printed lines between them, so it copes with:

- **Section numbers that fill the column**, such as a two-digit 15 right across it.
- **A header row shorter or taller than a score row**, from about 0.4 to 1.2 rows high. At the
  Scan desk a rider's label can cover most of the header, as long as the top row's line shows.
- **A black column that prints dark grey** on camera.
- **A camera that isn't square to the card**: tScore allows for rows that look up to about a fifth
  shorter at one end of the card than the other (the card a little narrower at that end), as a
  document camera tilted about 15° from straight down shows them. Beyond that, set the camera
  square over the mat and take the picture again. The same allowance applies at the Scan desk.

A card type is read only with its own number of rows. A card with more or fewer rows (for example
a 15-row card under a 16-row card type) isn't read as that type at all: set up a card type for it
from a blank card.

If the picture shows no card, or the card is cut off, too small or turned too far, tScore says so:
take the picture again. If tScore can see the card but can't read its layout (it has no black
column, or the rows or score boxes can't be found), Teach a card opens with what it found. Nothing
is ever saved without you choosing to save it.

tScore keeps every photo it reads this way, whether the reading worked or not, so a problem can
be looked at without taking the photo again. It keeps the latest 20, in the `card-setup` folder
in tScore's data folder (beside the `logs` folder), each with a note of what was found. When a
reading fails, **Save this photo…** saves the photo where you choose, to send with a problem
report. To send them all, tick **Include card photos** in
[Report a problem](troubleshooting.md#get-help).

## Teach tScore your card

**Teach a card** is the step-by-step way, for a card that one photo can't describe (for example a
card without a black section column), or to change what the photo found. It takes about ten
minutes and needs a blank card, 5 to 10 marked cards (invented scores are fine), a ruler and the
document camera on its black mat, or photos of the cards (see [Teach from photos](#teach-from-photos)).

Open **Card types**, then choose **Teach a card…**. The wizard has nine short steps; **Previous step**
goes to an earlier one at any time.

1. **Blank card.** Lay a blank card on the mat, header at the top, and choose **Take a picture
   of the blank card**. Mark its four corners: click each in turn, starting top-left and going
   round clockwise, or move the cross with the arrow keys and press Enter at each corner.
2. **Size and rows.** Type a name for the card type, the card's width and height in millimetres
   (measured with a ruler) and how many section rows it has.
3. **Finding the card.** If the card has a solid black column down the middle, tScore finds each
   card by itself. Otherwise the scan desk can't read it, and its cards are typed in on Manual
   entry.
4. **Columns.** The blank card is shown straightened, with guides drawn on it: the rows in blue,
   each score's column in orange and the circle read in each cell in red. Change the numbers
   until the guides sit on your card's rows and score boxes, and set the score each column
   stands for. A card needs 3 to 10 score columns. Each red circle goes **on a printed score
   number**, where the punch lands, not in the gap between two numbers: the step shows a drawn
   example of what good looks like, and the mistake to avoid.
5. **Marking.** How observers mark a score: a punched hole, a hole made with a pen, or ink.
   Choose ink when observers scribble over the number, strike through it or draw a ring round
   it: tScore reads all three.
6. **Corrections.** How observers correct a mistake: by marking every score but the right one,
   not at all, or by crossing out the wrong mark.
7. **Marked cards.** Show tScore at least 3 marked cards, one at a time; 5 to 10 is better, with
   a corrected row or two. tScore reads each card and fills in what it read: check every row
   against the card and fix anything wrong, choosing **No mark** for an empty row.
8. **How it reads.** tScore proposes its reading settings (the **mark threshold** and the
   **confidence gap**) from your cards, then shows how many rows it read right, how many it left
   to a person and how many it read wrong, card by card. You can change the settings and see
   the results change; **Use tScore's proposal** puts them back.
9. **Save.** Choose **Save card type**. It's listed under **Imported on this laptop**, and
   offered in Event setup from then on.

A card type you teach is always read with help: tScore suggests each card's scores and a person
confirms every card. Only the blank card's picture is kept with it; the marked cards are never
saved or shared.

After saving, choose **Share with the maintainers…** to save a `.tscore-card` file and email it
to the tScore maintainers, as in [Share your club's card type](#share-your-clubs-card-type), so
a later release builds your card in for every club.

> [!TIP]
> To try the wizard without a camera, choose **Practise with a drawn card** and **Add a drawn
> marked card**: tScore draws the regional card (43 × 145 mm, 16 rows) for you to teach.

### Teach from photos

Every picture step also offers **Use a photo…**: open a JPEG or PNG of the card instead of
taking a picture with the camera. Use it to teach another region's card from the photos a club
emails, to try tScore with a phone or flatbed scanner before buying the camera, or to teach again
from the same pictures. It works with no camera connected, and photos and camera pictures can be
mixed. Mark the four corners as for a camera picture: this also straightens a photo taken at an
angle. Large photos are scaled down to the camera's working size. Photos stay on this laptop.

A phone photo has different light, sharpness and angle from the document camera on its stand.
The card's shape carries over well, but the reading settings may not. A card type taught only
from photos says **Taught from photos: check it with your camera** on Card types: before the
event, scan a few marked cards with it at the Scan desk, and teach it again with camera pictures
if many rows go to a person. It stays read with help either way, so a setting slightly off means
more cards to check, never a wrong score saved.

Card photos can show riders' names. Cover or blank the names before taking or sending a photo
where you can.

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

## Trusting a card type

A card type set up on this laptop, or imported, starts with a person confirming every card. At
the Scan desk, tScore counts the cards of that type confirmed in a row with no change, each with
every row read clearly. After 20, it asks **Trust …?**: choose **Trust it** to let its clearly
read cards save by themselves on this laptop when [automatic saving](event-day.md#automatic-saving)
is switched on, as VIC 16 sections can, or **Not now** to start
the count again. A card that needs a look, or that you read again, also starts the count again.

tScore never trusts a card type by itself. Card types marked with a pen or ink stay confirmed by
a person until they are tuned on real cards. Saving the card type again (taught again, or a newer
file) starts it over.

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
a GitHub account, you can use the **New card type** form instead.

> [!TIP]
> Until a release builds your card type in, pass the `.tscore-card` file straight to other clubs:
> they can import it the same way.
