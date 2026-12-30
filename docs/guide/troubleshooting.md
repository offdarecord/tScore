# Troubleshooting

When tScore shows a problem, the message ends with a code like **TS-DB-003**. Choose **What to
do** on the message, or look the code up on [Error codes](errors.md).

## Common problems

### A rider's number isn't found

Check the number on the card. If they entered on the day, add them with **Late entry…** on
**Riders**. If they ride a second class, they use their first number.

### A card won't save: "That card is already in"

That rider's lap is already entered: perhaps the wrong lap, or the card was typed twice. Choose
**Edit that card instead** to check it, or change the lap.

### The number of scores doesn't match

The class rides a different number of sections from the scores typed. Check every section is
typed, one score each. If the class's sections or laps are wrong, fix them in **Event setup**.

### The results look wrong

- Check the top of **Results** says **All cards are in**: provisional results can still move.
- Check penalties on **Manual entry** for the riders concerned.
- Check each rider's class and competition status on **Riders**.
- If results are final, nothing changes until you reopen them (see
  [Results](results.md#reopen-to-correct-something)).

### "Overdue" or lap times look wrong

They depend on the laptop's clock and the lap 1 start time. Check the laptop's date and time,
and the start time in **Event setup**.

### The entry list won't import

Use the export exactly as the entry system gives it: don't open and save it in Excel first. If
Excel has the file open, close Excel. The message names the problem; see
[Error codes](errors.md#importing-entries).

### Labels print in the wrong place

Print at **100% (actual size)** in Word, never "fit to page". Then set the printer alignment once
(see [Card labels](before-the-event.md#card-labels)).

### The camera's picture is breaking up

The scan desk says this when pictures keep arriving damaged from the camera: a card lying still
jumps sideways for a moment, or a line runs down the picture. tScore skips those pictures, but
cards read slowly while it happens. It's nearly always the connection: check the camera's cable
is pushed fully in at both ends, plug it straight into the laptop rather than through a hub or
extension, and try another USB port. Damaged pictures are counted in tScore's log, which goes in
a problem report.

### The scan desk slows down

Is the laptop on battery? Many laptops slow themselves down to save power, and each picture from the
camera then takes longer to read. Cards still read the same, so you can carry on. Closing tScore
and opening it again doesn't help with this. To speed it up:

- Plug the laptop in if you can.
- With no power at the venue, set Windows to **Best performance** (Settings, System, Power &
  battery, Power mode). It uses the battery faster.

If the laptop is plugged in and still slow, close other programs, then close tScore and open it
again between cards. Every saved card is kept.

### No power at the venue

Scanning uses more battery than typing, as the camera runs from the laptop too. To make it last:

- Arrive with the laptop fully charged, and try a long scanning session at home first to see how
  long yours lasts.
- Leave **Scan desk** when no cards are waiting: the camera stops, and starts again when you come
  back.
- Keep **Rest when nothing moves** on, in the scan desk's **Camera** section. With the mat empty, or
  a card read and not yet lifted off, tScore only glances at the picture until something moves.
  How cards are read doesn't change. If cards are slow to be noticed, switch it off: tScore then
  reads every picture, all the time. It's remembered on this laptop.
- Bring a spare source: a power bank made for laptops, a car charger made for laptops, or a
  generator. Charge in the quiet spells.

### Cards read slowly in the wind

Outdoors, wind can sway the document camera on its arm. tScore tells the whole picture swaying
from a hand over the card, so it doesn't keep saying "Waiting for the card to settle…", and it
leaves smeared pictures out of the reading: it reads the card in the still moments between
gusts. In strong wind that can take a few seconds. To help, tighten the camera's arm, lower it
closer to the mat, or shelter the desk from the wind. Windy spells are noted in tScore's log,
which goes in a problem report.

### The USB stick isn't available

Plug it back in. Scoring carries on regardless; the next backup goes to the stick again.

### The event won't open

If tScore says the event file is damaged or isn't an event, use **Restore from backup…** (see
[Backups and restore](backups.md)). Your backups are in the event's `backups` folder and on the
USB stick.

### tScore stops responding

Close it and open it again, then open the event from **Recent events**. Everything up to the last
change is saved. If that doesn't help, restart the laptop.

## Get help

tScore is free software looked after by volunteers. To report a problem or ask a question:

1. Note the error code, and what you were doing when it happened.
2. Choose **About → Report a problem…**, then **Save the report…**. It saves one file holding
   tScore's log (rider numbers, never names) and the versions of tScore and the computer. Your
   user name on the computer is taken out of the folder names in the log. Tick **Include card
   photos** only for a problem reading cards: it adds the photos read when setting up a card type
   from one photo, and the open event's cards the scan desk couldn't read, so open the event
   first. A photo can show a rider's name. (To see the log itself, **About → Open folder** beside **Log** opens
   its folder, or in File Explorer type `%APPDATA%\tScore\logs` in the address bar.)
3. Open an issue at <https://github.com/offdarecord/tScore/issues> with the code, what happened,
   and the report attached.

If the report has card photos in it, email it to `tscoreapp@outlook.com` instead of attaching it to
an issue, which anyone can see. If it's too big to email, put it in Dropbox, Google Drive or OneDrive and
email a link.

Never attach the event file or entry list to a public issue: they hold riders' names.
