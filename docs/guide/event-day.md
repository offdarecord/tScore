# Event day

Run the [Pre-event check](before-the-event.md#pre-event-check) when you arrive. Then, as riders
hand in their cards, enter each one. The screens under **On the day** are for this.

## Scan desk

[▶ Watch: Scan cards at the scan desk](https://youtu.be/euJlGKdN6Wo)
(under 3 minutes, on YouTube, so it needs the internet).

Read cards with a USB document camera pointing down at a matte black mat. tScore reads a hole as
the mat showing through, so the area round each card must be the dark mat: on a light, coloured or
patterned surface, the desk says **Put the card on the black mat**. When only part of the picture
is off the mat (a 4:3 picture can show the table below a small mat), it says which side instead,
for example **The bottom of the picture isn't on the mat**, and only while no card is being read:
use a larger mat, or move the camera so the mat fills the picture. The mat is judged against the
card's own white, so a camera that brightens the picture by itself and shows the mat grey is fine;
a light table still isn't.

The first time you open **Scan desk** each time tScore is opened, a pop-up reminds you to shade the
mat, then turn the camera's brightness down: press the small sun on top of the camera until the
print is clear and the holes are dark. **Esc** or **Start scanning** closes it. Nothing is read
while it's open.

Light the mat evenly, with the camera's own light off to start with: it can shine back as glare. If
it's too dark, use a lamp low to one side, or the camera's light, not one light straight overhead, which puts the camera head's shadow on the cards. When a card is read with a shadow on
its paper, the desk says **There's a shadow on the card** with the reading (and under **Last card
saved**). Holes in the shadow can read less surely, so even out the light before the next card.

As the light changes through the day, the desk keeps the camera right for it: with **Adjust the
camera for the light** on (in the Camera section, on by default), it steps the camera's
brightness a little between cards when cards keep coming out too bright or too dark, and says
so under the camera. If the camera can't go further, it asks you to press the camera's own
brightness button. See [Cameras, mat and light](cameras.md#when-the-light-changes-during-the-day).

1. On **Scan desk**, choose the camera under **Camera**, below the camera view and the reading.
   tScore remembers it on this laptop.
2. Put a card on the mat, upright, roughly in the middle. Hold still for a moment. Keep other
   cards out of the camera's view: with two cards, or two labels, in view, tScore says **One card
   at a time** and reads neither, so a card is never saved under another card's label.
3. tScore reads the card. A card with a printed label is matched to the rider by the label's
   QR code. For a card with no label, find the rider first: type their number or part of their
   name, as on the Riders screen, and pick them from the list. Then choose the lap: tScore says which is the next one not in yet, but
   never saves a lap you haven't chosen.
   **When the QR code doesn't read** (glare, a crease, a smudge), tScore reads the large number
   printed beside it, and the lap printed after it (**LAP 2**), and asks: **Is this card 26 · Alex
   Marsh, lap 2?** It never saves such a card by itself, however clear its punches. While it
   asks, it keeps looking for the QR code, and uses it as soon as it reads. Press
   **Enter** to save it for that rider, or find the right rider in the box below and the card is
   read again for them. It only suggests a number that is a rider's in this event, and only when
   every digit is clear: otherwise it shows the scores it read and asks **Whose card is this?**, with a low beep and the
   cursor ready in the rider box. Type the number and press **Enter**. The digits are matched against this laptop's own Arial, the font the labels are
   printed in.
   The lap is smaller print and doesn't always read. When it doesn't, no lap is chosen and tScore asks
   in amber: **Choose the lap: it didn't read.** Look at the label and press the lap's number, or
   **L** for the next lap not in yet. Nothing is saved until you do. **L** also changes a lap
   already chosen, stepping to the next. If the lap
   is already in, tScore shows the amber **Already saved** box instead of saving the card as
   another lap: the card was probably scanned before.
4. **A clear card shows what tScore read**: check it against the card and press **Save this
   reading** (Enter), or **Esc** to read it again. It saves with a high beep, and the grey box
   under the camera view and the reading says **Last card saved: 31 · Alex Marsh · Lap 1** (with the day, on an
   event of more than one day), and its scores underneath. With
   [automatic saving](#automatic-saving) switched on, a clear card saves itself after a short
   countdown.
   **A card that needs a look** (a missed hole, two holes in a row, or a torn one) gets a low
   beep. Press **Enter** to send it to the Review queue with its photo, or **Esc** to read it
   again (for example after straightening it).
   **A card with a hole punched off-centre** (over the edge of its circle, or half torn) may show
   that section's likely score in **amber, with a dashed box**, and say **Check section 2 against
   the card: its score is probable, not clear**, beside a warning triangle. The drawn card shows
   the same section in amber, with a dashed score box and a triangle.
   Look at the card: if the score is right, press **Enter** to save it; if not, press **Esc** to
   read it again, or save and change it in Manual entry. With riders queuing, press **R** (**Send to Review queue**) to check it later: the card goes to the Review queue with its photo, the probable sections left for a person to pick there. tScore only offers a probable score when
   one cell stands out clearly and the rest of the row is blank; two marks, or a hole between two
   cells, still need a look. A card with a probable section never saves by itself, and the grey
   box says **S2 probable, confirmed** once it's saved. **Show stats** counts probable readings,
   and how many a person changed later.
   **A 0 or a 5 punched over the card's edge** (a half-moon bitten out of the left edge for 0,
   or the right edge for 5) is offered the same way, as a probable score, and the reading also
   says **Read from a half-moon on the card's edge: section 2**. It's offered only when it's the
   row's only mark. A torn, chewed or folded edge is never read as a score: its rows go to the
   Review queue as **Card edge damaged**.
   **A card whose only unread sections have no punch at all** (usually a missed section) also
   offers **Score sections 6 and 7 as missed: 5**, in amber, or press **5**. The empty sections
   show **5?** in amber until you choose. tScore never scores a miss by itself: choosing it saves
   the card with 5 in those sections, the audit log records each as missed at the scan desk, and
   the grey box says **S6, S7 missed (5)** with an amber edge until the next card. If any section
   is unclear (a faint mark, two punches), only Enter and Esc are offered.
   **Undo (Ctrl+Z)**, in the grey box, takes back the desk's last action, and says exactly what
   it will undo, for example **Undo: rider 12, lap 1 saved 14:32**. A saved card is taken out, as
   if it was never scanned: scan it again or enter it by hand. A card sent to the Review queue
   comes back out, and one with sections scored as missed loses its 5s; both come back as the
   reading, to choose again. Press it again to step back through the desk's last 10 actions (in
   the last 10 minutes). Nothing is deleted: the card's history and the audit log keep both the
   save and the undo. Undo stops at a card changed since on another screen (Manual entry, the
   Review queue, a correction): change that one on Manual entry.
5. Lift the card off, and put the next one on. If you put it straight down on the last one's place,
   tScore knows it's another card by its QR code. If its QR code can't be read, lift it off for a
   moment first.

A reading waiting for **Enter** can be shown as the **Row** of score boxes, the **Card** drawn as
it's printed (only the sections the rider rides, each score where its punch should be, unclear
rows in red), or **Both**. On a laptop screen or larger, the drawn card stands right beside the
camera's picture, as tall as it, with every section in view: look from the punches in the
picture to the drawing without scrolling. In a narrow window, or with Help open, it moves under
the reading's buttons. The switch is beside the rider's number, and this laptop
remembers the choice. A wide screen starts with both; a narrow one with the row. The box for a
card with no label is under the reading.

If the cards keep coming out small in the picture, the Scan desk suggests making them bigger. A
tall card in a wide picture uses only a narrow strip of it: choose **Rotate**, **90° right** (or
**90° left**) under **Camera** so the card runs along the picture's long side, or lower the camera
or zoom in. tScore remembers each camera's rotation on this laptop, and uses it when you set up a card type too.
tScore reads a small card again from the camera's full picture, but a card that fills more of the
picture reads its holes more surely.

Under **Camera**, tScore shows the size of picture the camera sends (for example
**3264 × 2448 · turned 90°**). Use tScore's Rotate rather than the camera's or the computer's own
rotation setting: Windows' **Video rotation** (Settings, Bluetooth & devices, Cameras) cuts the top
and bottom off the picture, and tScore warns when it sees the picture turned.

If the camera sends a picture of another shape, such as a widescreen **2560 × 1440** from a camera
whose full frame is 4:3, the ends of the card may be cut off. That usually means another app has
the camera open in its own format (such as the camera page in Windows Settings, Teams or the Camera
app). tScore asks the camera again by itself once; if the shape is still wrong it says so, with
**Try again**: close the other app, then press it.

tScore asks the camera for its largest picture. If a camera opens at that size but sends no
picture (a black view, and a tiny size such as **2 × 2**), tScore tries smaller sizes in turn:
2592 × 1944, then 1920 × 1080, then whatever the camera gives by itself. The size shown under
**Camera** is the one that worked. If none gives a picture, tScore says **This camera opened but isn't
sending a picture**: close other apps using the camera (such as the Windows Camera app or a video
call), or plug it into another USB port, then choose the camera again.

A correction punched as every value except the right one is read as that value. tScore never
guesses: anything unclear goes to a person. An unknown rider or a lap the class doesn't ride is
refused with the reason; use **Manual entry** for those.

A card that's already saved, scanned again, shows an amber box with a warning sign: **Already
saved: rider 32, lap 1**, and a different double beep. Nothing is saved. If the reading matches
what's saved, it says so: lift the card off. If it doesn't, the saved scores and this reading
are shown one above the other, with the sections that differ marked. To keep this reading,
choose **Replace the saved scores with this reading…** and confirm: it's saved as a change,
and the old scores stay in the card's history, the same as changing it on Manual entry.
**Enter** never replaces a saved card. **Read again** (Esc) reads it again, and **Open in Manual
entry** opens the card there.

When a card lies on the mat and tScore can't read it, the desk says **A card is there but it
can't be read** (it says **Place a card on the mat** only when the mat is empty): hold the card
still, flat and square to the camera. tScore only takes something for a card when it's
card-shaped (a light, long, narrow shape, wholly in the picture) and has lain still for a moment,
so the empty mat (with a shadow on it, or a mesh mat's pattern), a card being slid in or lifted
off, and a hand over the card never count. While a hand is over the card, the desk says **Take
your hand away**. After a couple of seconds of a card lying still, the photo is kept in the
event folder, under `cards/unread`, with a note of why (the latest 200) and what the camera showed
(how dark the mat and the column were against the paper, the card's size and how sharp the
picture was), so the problem can be looked at later. The card isn't lost either: if its label reads, it goes to the Review queue
as **Couldn't read: enter by hand**, with its photo, and Progress shows it as in but not
scored. If the label doesn't read either, the desk offers **Type the rider number**, then
**Send to the review queue**. A card sent this way and then scanned again and read replaces the
item. Cards sent to the Review queue this way are what **Cards not read at all** counts in the
desk stats.

The desk keeps calm while a card is being placed: a message only changes once it has held for
about a second, and while a hand or a sliding card is in view it just says **Waiting for the card
to settle**. The outline round the picture shows the same from across the desk: grey while
looking for a card, amber while the card steadies, green once it's read. While a reading waits
for **Enter** or **Esc**, nothing else is said until it's dealt with.

### Automatic saving

By default a person confirms every card, as above: nothing is saved until you press **Save this
reading** (Enter). **Automatic saving**, below the camera view on the Scan desk, changes that for
this event:

- **Save clear cards automatically**: off for every new event.
- **After a delay of (seconds)**: 3 to start with, anything from 0 to 10. While it counts down,
  the reading says **Saving in 3… (Enter to save now, Esc to stop)** above a bar. **Enter** saves
  straight away, **Esc** stops it so the card waits for you as with saving off, and lifting the
  card off the mat stops it too, with nothing saved.

The setting is kept with the event, and each change is in its audit log. A card with an unclear
section always goes to the Review queue, whatever the setting.

Once the switch is on, every card type can save by itself: the desk decides, not the card type.
Even then, a card read with a different number of rows than its card type has, and a rider
suggested from the label's printed number, always wait for Enter. So do cards of two types that
[look alike to the camera](#card-types-that-look-alike).
[What happens when a card is read](card-types.md#what-happens-when-a-card-is-read) sets it out in
a table.

tScore compares each box with how the card looks blank, so the printed number is never taken
for a mark. It reads punched cards only: an event whose card type is marked with a pen is typed
in on **Manual entry**, and the Scan desk says so (see [Card types](card-types.md)).

### Events with more than one card type

An event can accept more than one card type, for example when a club has two card stocks, one
with 15 rows and one with 16 (see [Event setup](before-the-event.md#event-setup)). Put any of
them on the mat: tScore reads each card as the type it fits (its rows, where its score boxes
are, and its size) and shows **Read as** with the card type's name, on the card and under
**Last card**. If a card fits two types equally, the event's default card type is used. If it
fits none, it isn't read: type it in on **Manual entry**.

Each card saves by itself or waits for Enter by the desk's automatic saving setting, whatever
type it was read as.

#### Card types that look alike

Some clubs' cards are so alike that the camera could read one as the other: the same rows, with the
score boxes in slightly different places. A hole would then be read as the wrong score, with every
section looking clear. When two such card types are ticked for an event, cards of those two types
never save by themselves, even with automatic saving on. Other card types at the event still do.

- **Event setup** says **Automatic saving is off for…** under **Card types**, naming them. If your
  observers use only one of them, choose **Use only…** with its name, then save. Keep the one your
  observers really use.
- **Scan desk** says the same under **Automatic saving**, with **Go to Event setup**. Each of these
  cards also shows **Could also be…** with the other card type's name: check every score against the
  card before you press **Enter**. If tScore read it as the wrong type, type the card in on
  **Manual entry**.

A card type you set up or imported is read against the blank card kept with it.

### A card type that isn't on this laptop

An event set up on one laptop may accept a card type that was taught or imported there. An
event moved with **Save as one file…** brings its card types with it (since tScore 0.9.15), so
this happens with a restored backup, an event folder copied by hand, or a file saved by an older
version. When the event is opened on a laptop that doesn't have it, Event setup, Pre-event check, Scan desk,
Manual entry and Review queue all say so, naming the card type. Until it's imported, its cards
can't be read with the camera: type them in on **Manual entry** (**Go to Manual entry**), which
works as usual. To fix it, get the card type's `.tscore-card` file from whoever set up the
event (they can save one with **Share…** on **Card types**), then choose **Import card type…**
on the notice.

To practise, use the [test trial kit](test-trial.md): punch its scores on your club's own cards, or
on the practice cards it has to print, and scan them under the real camera.

At the top right of the desk, **Sound** turns the desk's beep on or off (the screen still says
what happened), and **Show stats** shows how the desk is doing for this event: cards scanned,
how many were read without help, the share from the scan desk and from Manual entry, why
sections went to review, how many readings a person changed, how many cards had a shadow on
them, and how each card's rider was found: from the label's QR code, from the printed number on
the label (confirmed at the desk), or typed. Both are remembered on this laptop.

Each scanned card keeps how its rider was found, so you can check it later: the Review queue and
the cards list on Manual entry say **Rider from the QR code**, **Rider from the printed number
(confirmed)** or **Rider typed**. Cards scanned before tScore 0.9.4 don't say.

The top of the desk keeps to what you use on every card: the camera view, and beside it the rider
box, the reading and its buttons. **Last card saved**, with **Undo** and the Review queue count, is
under both, full width; on a small laptop screen you may need to scroll a little to see it. The
camera's settings (the camera, **Rotate**, the picture's size and its Camera setup
result) are in the **Camera** section below. When the camera needs something, a short line says so
above the camera view, with a **Camera settings** button: no camera found, the desk's camera
unplugged (tScore picks it up again when it's plugged back in), a camera not chosen yet, or one
sending no picture. A camera not yet checked shows the offer to check it there too.

tScore remembers the desk's camera by its name and USB id as well as Windows' own id for it, so
a camera that comes back from a moment off USB with a new id (cheap cameras can, after their
settings change) is picked up again without asking. The line names the camera when it isn't
plugged in, and if two cameras of the same model are plugged in it asks which one. **Camera
settings** takes you to the Camera section, outlines it in red for a moment, and puts you in
the Camera list. Camera setup also notices a camera plugged in or out while it's open.

### A card the camera can't find

If the camera can't find or read a card, the desk says so, with **Can't find the card? Move it
into the middle of the mat, or type it in.** and a **Manual entry** button beside it. With the
rider's number typed in the rider box, Manual entry opens ready for that rider's next lap. The line
appears and goes with the message above it, and keeps its room while hidden, so nothing below
it moves. On an empty mat the desk says **Place a card on the mat**, even on a light mat with
a shadow or a dark strip at the edge of the view.

Some card types have no feature tScore can find by itself. The desk can't read those; type them
in on Manual entry.

## Review queue

[▶ Watch: Settle cards in the Review queue](https://youtu.be/-WuCOvIQuhc)
(under 2 minutes, on YouTube, so it needs the internet).

Scanned cards with a score the reader couldn't decide wait here with their photo. While any
are waiting, a red count shows on **Review queue** in the side menu and beside the scan desk's
last message, so you can see them piling up without leaving the desk. For each:

1. Look at the row in doubt, shown large beside the photo with the rows above and below it (or at
   the card itself).
2. Press the score's number (**0**, **1**, **2**, **3** or **5**), or click it. Pressing another
   number changes it.
3. When more than one section is in doubt, they come up one at a time: scoring one shows the next.
   The scores you've chosen stay in view above. Choose one to change it, or press **Backspace** to
   go back one.
4. Press **Enter**, or choose **Save scores**. Nothing is saved until every section in doubt has a
   score.

With several cards waiting, the keys score the first card, or the one you last clicked. A card
scanned before tScore 0.9.0 has no close-up, and in a [gate trial](#gate-trials) you click the score,
as it can be 10 or 11. Only the scores the card's type can hold are offered; at an event with more
than one card type, each card says which type it was read as. Results stay provisional until the queue is empty.
[Card exceptions](card-exceptions.md) lists each kind of card that comes here, and why.
The photo shows the card itself, straightened, with the sections to decide ringed in amber
and numbered. Click it to see it large; **Show the whole photo** there shows the camera's whole
picture. (Cards scanned before tScore 0.9.0 show the whole photo.)
A card that can't be read at all is quicker typed in: **Go to Manual entry**, at the bottom of
the queue, takes you there. A card whose sections to decide all have no punch also offers
**Score sections … as missed: 5**, the same choice as on the Scan desk.
A card the scan desk couldn't read shows its photo and **Enter by
hand**, which opens that card on Manual entry; saving its scores there clears it from the queue.

A card that read badly (moved, curled, poorly lit, or read as the wrong card type) is often
quickest scanned again: choose **Discard and re-scan**, then **Discard it**. What was read is
set aside (kept in the card's history, and the audit log records the discard), the card leaves
the queue, and its photo is kept. Then scan it again on the Scan desk, which takes it as a new
card. Only cards still in the queue can be discarded; a settled card is changed on Manual entry.

If you change how many **Sections per lap** a class rides after cards are in, the queue never asks
for a section the class no longer rides, or about a card for a lap or day that no longer counts. Put
the lap or day back and it asks again. For a section you add, choose **Edit** beside the card on
Manual entry and type all its scores again; until then Progress shows **…** for that lap.

**Already reviewed**, folded away at the bottom, holds every card that has been through the queue.
Choose **Show** to see them: whose card, what was in doubt, the score it was given and when. The
scorer who decided it, or an official, can look over any of them again:

- **Look again** opens one card, with its photo and the score it has. **Enter** keeps it. To
  change it, press another number, then **Enter**. **Esc** goes back to the list.
- **Go through them all** shows them one after another.

A changed score counts in the results straight away, and the card's history keeps the old one.
Once every card is in, Results also says how many cards went through the queue, with a button to
[look over them](results.md#mark-results-final). It's there for clubs that want it: nothing waits for
it, and results can be marked final without it.

**Undo (Ctrl+Z)**, beside the last message, takes back the queue's last save, missed score or
discard, and says exactly what it will undo, for example **Undo: rider 19, lap 3 saved 14:32**.
The card comes back to the queue as it was read, to decide again; press it again for the one
before (up to 10, from the last 10 minutes). A changed score goes back to the one before it. The card's history and the audit log keep the
choice and the undo. Undo stops at a card changed since on another screen (Manual entry, a
correction, or scanned again): change that one on Manual entry. Ctrl+Z in a box you're typing
in undoes the typing, as usual.

## Manual entry

[▶ Watch: Type cards in by hand](https://youtu.be/38kvxLbUa8g)
(2½ minutes, on YouTube, so it needs the internet).

Type a card in by hand. It's quick with the keyboard alone:

1. Type the rider's **number** (or part of their name) and press **Enter**. Their name, class
   and lap show, with the next lap they haven't handed in.
2. Check the **Day** and **Lap**. If a rider's cards come in out of order, press **L** to step
   to the next lap (after the last lap it goes back to lap 1); the cursor stays in the scores box,
   and the letter isn't typed. On a number pad, **+** does the same and **−** steps back a lap.
   **Card in at** is the laptop's time: change it only for a card that came in earlier.
   If that lap is already in, the scores box is shut and the cursor goes to **Edit that card
   instead**: press **Enter** to change that card, or **L** (or **+** and **−**) to go to another
   lap. This is what happens when all of a rider's cards are in.
3. Type the **scores**, section 1 onwards. With single-digit scores, type one digit per section
   (`0010352000`); spaces are ignored. The lap total and the **Card preview** fill in as you
   type: hold the preview against the card in your hand, and the punches should sit in the same
   places.
4. Press **Enter** (**Save card**). tScore says "Saved rider 12 lap 2: total 7. Next card." and
   is ready for the next one.
5. Saved it on the wrong rider? Press **Ctrl+Z** straight away, or choose **Undo** beside that
   message. The card comes back out, and you can type it again for the right rider. Undo is there
   until you choose the next rider; after that, [remove the
   card](#remove-a-card-entered-by-mistake) instead.

**Esc** (**Clear**) empties the form without saving.

At an event with more than one card type, choose the **Card type** in your hand before typing
the scores: the Card preview shows its rows, and only the scores its boxes hold are accepted.
Editing a scanned card uses the type it was read as.

If that lap is already in, tScore says so, and the **Card preview** shows that card as saved
(marked **View only**, with when it was scanned or typed; sections still waiting for a person
show **?** in amber). Choose **Edit that card instead** to change it.

### Correct a card

Earlier cards are listed beside the form (all of the rider's laps once a rider is chosen). **Edit**
loads a card into the form; change the scores and press **Enter** (**Save change**), or **Esc** to
leave it unchanged. Either way the cursor goes back to the rider box, ready for the next card. A
card that still has sections waiting for a person (**?**) opens with an empty scores box, ready for
the whole card, and what the camera read shown under it. The old scores, who changed them and when
are kept in the audit log. If results are already final, reopen them first (see
[Results](results.md#reopen-to-correct-something)).

### Remove a card entered by mistake

Typing on autopilot, it's easy to put a score in the rider box: type `5`, press **Enter**, and
the next rider's scores go onto rider 5. If you notice straight after saving, press **Ctrl+Z**. Later,
when a card is on the wrong rider, lap or day, or is in
twice, take it out:

1. **Edit** the card, then choose **Remove this card…**.
2. Choose why it's coming out: **Entered against the wrong rider**, **Entered against the wrong
   lap or day**, **Entered twice**, or **Something else** (say what). **Remove card** stays
   greyed out until you choose.
3. If that lap has a penalty, the dialog says it goes too. If the rider still deserves it, add
   it again to another lap with **Add penalty…**.

That lap is then not in: Progress shows it as missing until the right card is scanned or typed.
Then type the scores you removed against the right rider. **Undo (Ctrl+Z)** puts the card back
straight away. Later, **Removed cards** under the cards list shows each one with when and why,
and **Put back** returns its scores and penalties while that lap is still empty.

Nothing is deleted: the scores stay in the card's history, and the audit log records who
removed it, when and why, and any putting back.

### Penalties

A 90-second section-time breach is just a 5 on the card. For anything else, pick the rider and
choose **Add penalty…**: the **Points**, the **Reason** (time, dissent, outside assistance,
course cutting, or other with a note saying what for), and the lap if it belongs to one.
Penalties are added to the rider's total on the results (taken off, in a
[gate trial](#gate-trials)). Remove one from **Penalties for this
rider**; adding and removing are both logged.

## Gate trials

In a gate trial each section has gates worth 1, 2, 3 and 5, marked on the usual card. The
observer punches every gate the rider cleared, and the section scores their sum, from 0 to 11.
The highest total wins. Choose **Gate trial** as the **Type of trial**,
under **More settings** in [Event setup](before-the-event.md#event-setup). The whole event is one type: for a weekend with a
normal day and a gate day, run two events and join them in a [series](series.md).

- **Scan desk:** each row reads as the sum of its punched gates, such as 1 + 3 + 5 = 9. A gate
  card always waits for you to check it and press **Enter**, even with automatic saving on, because
  one misread hole changes the sum without anything looking wrong. A row with nothing punched
  offers **0** for a missed section (press **0**), never 5.
- **Manual entry:** type each section's sum. tScore puts in the `.` between sections as you
  type, like an IP address: after 0 or 2 to 9 the section is done. After a **1**, type **0** or
  **1** for 10 or 11, or `.` to keep the 1. For example, typing 6, 0, 1 1, 3 shows `6.0.11.3`. A
  number pad is all you need.
- **Review queue:** each section offers every score from 0 to 11.
- **Results:** ties are split by the most 11s, then the most 10s, and so on down to 1s, then a
  ride-off. The count columns show 11s down to 1s.
- **Penalties:** taken off the rider's total, since the highest total wins. They show as −3 on
  Manual entry and in the results' **Pen.** column.

> [!TIP]
> Observers don't correct a wrong punch on a gate card: every punched gate counts. If a card is
> wrong, fix the section in the Review queue or on Manual entry.

## Two laps on one card

Some clubs give each rider one card for two laps: lap 1 is punched on the card's first rows,
and lap 2, riding the same sections again, on the rows after them. On a 20-row card with
10-section laps, lap 2's section 3 is row 13. Tick **Two laps on one card** in
[Event setup](before-the-event.md#event-setup); with it unticked, tScore reads cards as it
always has.

- **Labels:** one per card, saying **LAPS 1–2**. A class riding 3 laps while the others ride 4
  gets a second card for lap 3 alone, punched on its first rows.
- **Scan desk:** one scan reads both laps and saves them together, or not at all. The reading
  shows **Lap 1** and **Lap 2** apart, and the last card line says **Lap 1–2**, with each lap's
  scores either side of a **|**. Automatic saving saves a card only when both laps are clear.
  Undo takes back both laps.
- **Lap 2's punch on lap 1's row:** when a section's row in lap 1 has two punches and the same
  section's row in lap 2 has none, the observer probably punched lap 2 on lap 1's row. The desk
  says so, and Enter sends the card to the [Review queue](#review-queue), where you decide both
  laps' scores for that section from the card. tScore never fixes it by itself.
- **Lap 2 not punched at all**, such as a rider who retired after lap 1: only lap 1 is read.
  Check it and press **Enter** to save lap 1 alone; lap 2 stays due. tScore never scores lap 2
  as missed by itself.
- The card comes in once, after both laps. Scanned again, it shows as already in. To change a
  score, use Manual entry or the Review queue, as for any card.
- **Manual entry:** type each lap as usual.
- **Progress:** a rider's first card is due after two laps' time, not one.
- **Rider score sheets:** the card's photo shows with each lap it holds.

## Late entries

[▶ Watch: Late entries and riders who don't finish](https://youtu.be/LzfZW37Uk4U)
(under 2 minutes, on YouTube, so it needs the internet).

Add a rider who turns up on the day with **Late entry…** on **Riders** (see
[Riders](before-the-event.md#riders)), then print their labels: on **Card labels**, choose
**Only labels not printed yet**.

## DNF and DNS

[▶ Watch: Late entries and riders who don't finish](https://youtu.be/LzfZW37Uk4U)
(under 2 minutes, on YouTube, so it needs the internet).

On **Riders**, choose **Change** and set **Riding status** to **Did not finish** (DNF) or **Did
not start** (DNS). You can also mark a rider DNF from **Progress** or **Still on course**, with
**Undo** straight after. While a rider has no card in on any day, those screens offer **Mark
DNS…** as well: a rider who never handed in a card may not have started. A DNS is for the whole
event, and the scan desk won't take a card for a DNS rider. Every change is logged.

On an event of more than one day, a DNF is for a day: a rider who retires on day 1 can still ride
day 2. Under **Riding status**, tick each day they didn't finish (**Mark DNF** on Progress or
Still on course marks the day shown). Their scores for every day still count and show in the
results, and each day they didn't finish says **DNF** where that day's total goes. They aren't
placed overall: they're listed with the DNF riders, after everyone who finished every day. On a
day they're still riding, their cards are due as normal and Still on course watches for them.

DNF and DNS riders stand out wherever riders are listed (Riders, Progress and Still on course):
the row is tinted, with a bar down its left edge and the status in a badge. **Amber** is Did not
finish; **slate** is Did not start. Above the rider list, Riders counts them, e.g. "2 did not
start, 1 did not finish."

## Calling an event early

If the clerk of the course ends the trial early (bad weather, an incident), lower the laps for
the classes affected in **Event setup** and save. The scoring desk has the final say: results use
only the laps Event setup says.

- If cards are already in for the laps you take away, tScore names the riders and asks first.
  Those cards are **kept but not counted**, with their photos, for protests and the clerk. Manual
  entry lists them as "Not counted: lap cancelled". Set the laps back and they count again.
- Once a class has a card in for that day, tScore also asks **why the laps are changing**:
  - **The event was called early**: the results PDF says "(shortened from 4)" in the class
    heading, with a note under it. Add a reason (e.g. "weather") if you like; it goes in the note.
  - **Fixing a setup mistake**: the results read as if the new laps had always been set.
- A card scanned for a cancelled lap isn't saved: the desk is told the lap was cancelled. Keep the
  paper card for the clerk.
- Taking a whole day away works the same way: that day's cards are kept but not counted.
- A penalty given on a lap you take away still counts. tScore lists them and offers to **move them
  for you** to the last lap left that day, or choose **I'll do it myself** and change them on
  Manual entry, which marks each one until it's moved. With the whole day gone, only you can.

You can change the note, or switch between "called early" and "setup mistake", on
[Results](results.md#notes-on-the-results). Every change is in the event log.

## Progress

Which cards are in, for every rider and lap, updated as cards are saved and every 30 seconds.

- The counts across the top: **Cards in**, **Overdue**, **Still on course**, and **DNF / DNS**.
  **Cards in** says how many are still to come. **Overdue** turns solid red when anyone is.
- Show **All riders**, only **Missing laps**, or only **Overdue** riders.
- Each lap shows its total once the card is in, or **…** while any of its scores are missing. **Late** means overdue: the rider is later than
  their class's average lap by more than the margin set in Event setup. Overdue riders are
  also listed above the laps.
- Every rider still out has **Mark DNF…** on their row, and **Mark DNS…** too while they have no
  card in on any day. Click it, then press **Enter** to mark them, or **Esc** to cancel. tScore never marks anyone
  DNF or DNS by itself: the desk decides.

## Still on course

Who is still out, to close the event down safely. A rider is on course from the start until
every lap's card for the day is in, or they're marked DNF or DNS. Cards can come in any order:
a rider whose last lap is in but who has an earlier lap missing stays on course, and the
missing lap is the one watched for overdue. It's worked out only from the cards in and those
marks.

- Riders still on course are listed first, with their last card in and how long since. Overdue
  riders are at the top in solid red, the one out longest first. Everyone else still out has a red
  outline.
- When **Everyone is accounted for**, choose **Close the event: check and mark results final**
  to go to [Results](results.md).

> [!IMPORTANT]
> Before closing, make sure every rider shown on course really is back. Ask the clerk of the
> course about anyone you can't account for.
