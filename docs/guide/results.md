# Results

[▶ Watch: Check and share the results](https://youtu.be/cGECzBAWNVk)
(under 2 minutes, on YouTube, so it needs the internet).

**Results** shows each class on its own tab, worked out from every card in so far. It updates
as cards are saved, so you can watch it fill in during the day.

## Provisional and final

While any card is missing or any score is undecided, results are **provisional**. The top of
the screen says what's missing (for example "2 cards still missing. Positions may change."):
choose **See what's missing** for the list. Riders waiting for a lap say so in their row.

When every card is in, it says **All cards are in**. Check the results, then
[mark them final](#mark-results-final) before you save them to share.

## Ranking and ties

Within each class:

1. **Competitive** riders are placed first, then **No award** (NA) riders ranked among
   themselves, then **Non-competitive** (NC) riders, who are listed with their counts only.
2. The lowest total wins (the highest, for a gate trial). Penalties are included in the total.
3. Equal totals are split by the most cleans (0s), then the most 1s, 2s and 3s, then the fewest
   5s. In a gate trial they're split by the most 11s, then 10s, and so on down to 1s. The line
   under each table says the rule for this event.
4. Riders still level after all of that share the place, unless it's a podium place: then a
   ride-off decides it (see [Ride-offs](#ride-offs)).

A place decided on count-back (riders on the same total, split by step 3) is marked with an asterisk, such as **2nd\***, on the PDF and on the live scores. Under each class
table the PDF says how each count-back was decided, for example "2nd and 3rd were level on 14:
2nd had more 0s (9 to 7)." This shows as soon as every rider in the tie has every card in, so
you don't need to mark results final first. Riders who share a place keep the **=** and get no
asterisk.

While results are provisional, riders with every card in come first. Riders with some cards in
follow, ranked by laps in (more laps ahead), then by total and the same tie-breaks. Riders with
no card in yet take no place: they're listed by number after everyone with scores, marked
**No card in yet**. Then DNF riders: those who rode at least one lap come before those with no
card in, and each group is ranked by the most cleans, then 1s, 2s and 3s, then the fewest 5s (not
by total, since they didn't ride every lap). DNS riders come last. On a multi-day event, a rider who didn't finish any
one day is listed with the DNF riders and isn't placed overall, but their scores for every day
still show (see [DNF and DNS](event-day.md#dnf-and-dns)); the table notes which days, e.g. "DNF
day 1".

A rider in a second class appears in both, marked "Also in".

## Saving results to share

Choose **Save results… (Ctrl+S)** (**Cmd+S** on a Mac). It saves everything for sharing the
results into one folder, in one go: press **Enter** (**Save all**).

```text
DEMO1 results 2027-02-06\
  DEMO1 results 2027-02-06.pdf            full results, to print, email or pin up
  DEMO1 summary results 2027-02-06.pdf    one line per rider
  DEMO1 rider sheets 2027-02-06.pdf       every rider's score sheet, to print in one go
  Rider sheets\                           one PDF per rider: "004 Sam Example.pdf"
  HTML\                                   the full and summary results as pages for phones
  Pictures\                               one picture per class, for chats
  CSV\                                    the CSV files and the results file
```

The folder is in the event's `exports` folder; **Change…** saves somewhere else, such as a USB
stick. The dialog lists what will be saved and how many rider sheets. Saving again replaces the
files tScore wrote there last time, so a withdrawn rider's old sheet doesn't linger; files you put
there yourself are left alone. A big event takes a while: **Save all** turns into a bar that shows how
far it has got and about how long is left, and **Stop** keeps what's already written. Then the same
button is **Open folder**: press **Enter** again to see the files, or **Esc** to close the box.

Provisional results print **PROVISIONAL** at the top with what's missing; final ones say
**FINAL** and go to a folder of their own ("DEMO1 results FINAL 2027-02-06", then "… FINAL rev 2 …"
after a correction), so a provisional save never overwrites a final one.

**Choose what to save** shows a tick for each file. Untick what you don't need, then **Save
chosen**; tScore remembers the choice for this event, and **Tick all** puts everything back.

The PDF shows every section's score. Each rider gets a block, one line per lap (**L1**, **L2**…,
or **D1 L1**… for a multi-day event), with the lap total in bold and the day's total beside a
multi-day rider's laps (**DNF** on a day they didn't finish). A clean (0) is grey and a 5 is bold. A section cancelled for the class
shows "-", with a note under the class, and a lap whose card isn't in yet says **No card in
yet**. The rider's machine is printed under their name. Their rider number isn't, and nor is their
club, on the results or
the Results screen (a rider's own score sheet keeps it): an entry list gives each rider one club, often not the one they ride
for. The CSV and the results file still have it. A
rider's block is never split across two pages, so expect more pages than a totals-only sheet.

Under each class name, a line counts its riders: how many **entered**, **started** (handed in a
card, or marked DNF), **did not finish**, **finished** every lap and were **placed**, with the No
award and non-competitive riders who finished but weren't placed in brackets, e.g. "12 entered ·
11 started · 1 did not finish · 10 finished · 9 placed (1 No award)". On provisional results it
also says how many are **still riding** (a card in, but not every lap yet).

There are two results PDFs. The **full results** print every section's score, as above. The
**summary** prints one line per rider: each lap's total, penalties, the total and the count of
each score, with the same class headings, places and notes. A class takes far less paper, which
suits the noticeboard and the presentation.

The **CSV** folder has two CSV files: the summary (one row per rider, with lap totals, and on a
multi-day event the days a DNF rider didn't finish, e.g. "DNF day 1"), and a "… sections.csv"
with one row per rider per lap and every section's score. Neither has rider numbers.

Beside them, the **results file** (`.json`) holds the results in the
[Trial Result Protocol](https://github.com/entry-place/trials-result-protocol) (a `.json` file),
the open format results websites read: Entry Place's **Results** page takes it as it is. It holds
the same results as the PDF, with every section's score, penalties and why level riders were
split. Like the PDF, it never holds licence numbers, and a non-competitive rider has only their
counts. Each final revision is numbered in the file, so a website replaces the earlier one.

The **HTML** folder has the full and summary results as one page each, to send by WhatsApp,
Facebook or email. Each is a single file that opens in any phone's browser with no internet: the
logos are inside it, it loads and runs nothing, and a wide class scrolls sideways rather than
shrinking. Links at the top jump to each class.

The **Pictures** folder has one picture per class ("DEMO1 results 2027-02-06 Trial 2.png"), in
the summary layout, big enough to read on a phone, with the event's name, date and PROVISIONAL or
FINAL. A picture shows straight in a chat, with no PDF to open. A class with more than 20 riders
takes two or more pictures ("… Trial 2 (2 of 2).png").

The pages and pictures hold exactly what the PDF holds: a non-competitive rider has counts only,
and junior surnames follow the switch below.

Turn on **Show junior riders' surnames as an initial** to print "Riley M." for riders in junior
classes. It only changes saved files: results on this laptop always show full names.

Each class's heading starts with a small square in the colour of its line, and names it ("Trial 1
· Green line · …"), so the colour still reads on a black-and-white printer. Change a class's line,
or turn colours off, in Event setup (see [Event setup](before-the-event.md#event-setup)). The
big screen shows the same square.

The PDF ends with a thank-you to the observers and officials when their names are entered in
Event setup (see [Sections and officials](before-the-event.md#sections-and-officials)).

## Rider score sheets

A rider who wants to keep track of their own riding can have a **score sheet**: an A4 page with
their scores at the top and the scan desk's photo of each of their cards below.

- **One rider:** choose **Sheet** on the rider's row. The dialog shows who it is, their place
  and how many cards are in; type another number to change rider. **Save PDF…** (Enter) saves
  it, then **Open** to print it.
- **Every rider:** **Save results…** saves every rider's sheet, one PDF each in the **Rider
  sheets** folder, plus all of them in one PDF (each rider on a new page) to print in one go.
  Riders with no card in are left out.

The sheet shows every lap's section scores with day totals, the rider's place in their class
(and how many riders were placed), total and cleans. The card photos follow, straightened, and
never printed bigger than life size. One or two days fit on one page: up to 3 laps a day the
days sit side by side, from 4 laps each day has its own row. A three-day event takes two pages.

- Where a score differs from what the card photo shows, it's outlined, with a line underneath
  saying why, so the photo and the sheet never seem to disagree: the camera read one score and
  the desk changed it, a section with no punch was scored (a missed section scored 5), more than
  one punch was settled on one score, or on a card holding two laps a punch was on the other
  lap's row.
- Fixing your own typing is never listed: a lap typed in on Manual entry, or a card the camera
  couldn't read, shows only its final scores. Every change is still kept in the event's history.
- A lap entered by hand on Manual entry has no photo, so its place is a dashed box.
- A non-competitive rider's sheet has their counts only, with no scores or photos, as on the
  results.
- A junior's surname is an initial ("Riley M.") when **Show junior riders' surnames as an
  initial** is on, the same as on the saved results.
- The class name has its line colour square and "Green line", as on the results PDF, unless
  line colours are turned off in Event setup.
- The club and event logos sit above the event's name, and the sponsors' logos along the foot of
  the rider's last page, with tScore's credit, as on the results PDF.

> [!TIP]
> Print sheets after you mark results final, or a rider's place may differ from the board.

## Notes on the results

To say something about a class's results, choose **Add a note…** above them (**Change the note…**
once there is one). The note shows under the class on this screen. It's printed in
grey under the class heading on the PDF, and on a **Notes** line in the CSV. Leave it empty for no
note. It isn't shown on the big screen.

When a class was [called early](event-day.md#calling-an-event-early), tScore fills the note in,
for example "Day 1 shortened from 4 laps to 3. The event was called at the end of lap 3 (weather,
Sun 29 Nov, 1:42 pm). Results use laps 1–3 for day 1." Until you edit it, it keeps itself up to
date. Once edited, tScore keeps your wording; if the details change later it tells you, and
**Use suggested text** brings tScore's wording back.

**Change the note…** has these choices too:

- Untick **Show "(shortened from 4)" in the heading** to leave the marker off.
- **Not a shortened event (setup mistake)** takes the marker, the note and the "shortened" details
  off the results. **Mark as called early** puts them back.

Notes are saved with the event and its backups, and every change is logged. Final results keep
the note as it was when they were marked final; reopen them to change it.

## Live scores on a big screen

For a TV or monitor plugged into the desk laptop (HDMI), so riders and spectators can watch the
scores come in.

1. Plug in the TV and turn it on.
2. On **Results**, choose **Show live scores**. It opens full screen on the TV; the desk keeps
   working on the laptop screen. If tScore doesn't find the TV, it opens a window: drag it onto
   the TV and press **F11** for full screen.
3. Leave it. It updates as cards are saved and moves through the classes by itself, a page at a
   time if a class doesn't fit.

It shows each class's place, number and name, a total for each lap (**L1**, **L2**… up to as
many laps as the class rides), and the total so far, marked **PROVISIONAL** until results are
final. A lap whose card isn't in yet is blank. On day 2 or 3 of a multi-day event, each earlier
day shows as one total (**D1**, **D2**), then a line, then the day's laps. It follows the same
rules as the PDF: junior surnames as an initial, and non-competitive riders with counts only,
never a lap total or a total. No Award and non-competitive riders show **(No Award)** or
**(Non Comp.)** beside their name, and DNF in place of a placing for a rider who didn't finish. On a multi-day event, an earlier
day a rider didn't finish says DNF in its column.
A place decided on count-back gets an asterisk (**1\***) once every rider in the tie is in, and the class
heading says "\* placed on count-back".

To switch the big screen between full screen and a window, click it and press **F11**, or
double-click it. A reminder shows in its corner when it opens and whenever the mouse moves over
it, then fades. **Close live scores** on Results closes it, or the big screen's ✕ when it isn't
full screen. **Esc** does nothing on the big screen, so a stray key can't close it.

### A message on the big screen

Use this for announcements, such as "Presentation at 3:30 pm at the club rooms. Thanks to all our
observers!"

1. On **Results**, with the big screen open, choose **Big screen message** beside **Close live
   scores**. A box drops down.
2. Type the message under **Message on the big screen**: one line, up to 90 characters.
3. Choose **Show message** (or press **Enter**). Within a few seconds it's in a coloured band at
   the foot of the big screen, and it stays there while the pages turn. The box says
   **Showing now** and the message.
4. Choose **Clear message** to take it down. The words stay in the box until you leave Results, so
   **Show message** puts them back.

To change the message, type over it and choose **Show message** again. It's kept with the event, so
it comes back if you close the big screen or restart tScore: clear it when it's out of date. It
isn't part of the results, so it's never on the PDF or in the saved files, and you can change it
after results are final.

## Ride-offs

When every card is in and riders on a podium place (1st, 2nd or 3rd) are still level after every
count-back (the same total and the same number of 0s, 1s, 2s, 3s and 5s), Results shows a red
**RIDE-OFF NEEDED** box. Their rows are marked **Ride-off**, and so is the class's tab. Riders on
the same total but split by count-back don't need one: they're placed as usual, with an asterisk.
Riders level on 4th or lower simply share the place, such as "5th=".

Hold the ride-off, then choose **Record ride-off…** (or press **R**):

1. For two riders, choose who won (press **1** or **2**). For three or more, put them in the
   order they finished with **Up** and **Down**.
2. Under **How was it decided?**, type what happened, for example "Ride-off on section 3: 21
   cleaned it, 24 took a 2". It's kept with the change in the event's history.
3. Choose **Save ride-off result** (or press **Enter**).

The riders then take their places with an asterisk, such as **2nd\*** and **3rd\***, and the PDF
says "2nd and 3rd were level on 17: 2nd placed higher in the ride-off." The ride-off and its
reason show under the class's table, with **Change…** and **Undo**.

If the club decides not to hold one, choose **Leave place shared…** and say why. The riders keep
the shared place ("2nd=").

Results can't be marked final until each ride-off is recorded or the place is left shared. If a
score is corrected and the riders are no longer level, the ride-off no longer applies; if
different riders end up level, the red box asks again.

> [!TIP]
> Results that are already final can't change. To record a ride-off after that, reopen them with
> a reason first (see [Reopen to correct something](#reopen-to-correct-something)).

## Mark results final

If any cards went through the Review queue, the **All cards are in** box says how many. **Look over
them** opens [the cards already reviewed](event-day.md#review-queue), if someone wants to check them first.

When the results are checked, choose **Mark results final…**, then **Mark final**. This makes a
numbered revision (revision 1, then 2 if they're corrected later). While results are final,
cards, penalties, riders and the setup can't change, so nothing can move a place by accident.
Save the PDF again afterwards: it now says FINAL.

Final results can still be shared: [save the event as one file](backups.md#share-or-move-this-event)
for the series keeper or another club, with no need to reopen them.

## Reopen to correct something

If a mistake turns up after results are final:

1. Choose **Reopen…**, say what needs correcting, and choose **Reopen results**. The reason is
   logged, and printed on the next revision.
2. Make the correction (for example on [Manual entry](event-day.md#correct-a-card)). tScore
   shows which places have changed since the last revision.
3. Mark the results final again. They become the next revision.

## Import a results file

A past event's results, saved in the
[Trial Result Protocol](https://github.com/entry-place/trials-result-protocol) (a `.json` file
whose protocol is `trials-result/0.1`), can become a tScore event, so its results can be kept,
checked and printed the tScore way. (Not sure whether to open, restore or import? See
[Open, restore or import?](getting-started.md#open-restore-or-import).)

1. On the start screen, choose **Import a results file…** and pick the file.
2. tScore makes a new event from it: its days, classes, laps and sections, riders, every
   section's score and any penalties. The cards are marked as imported.
3. If every score is in, the results are marked final. tScore then lists anything it left out
   (for example route colours, times or championship points) and any rider whose place or
   total in tScore differs from the file, such as when the event used a tie-break tScore doesn't
   have.

A file that holds only totals or placings, timed tests, teams, or a finisher with a section left
unscored can't be imported: tScore says why, and nothing is saved.

## Closing the event

When [Still on course](event-day.md#still-on-course) shows everyone accounted for and the
results are final, the event is done. Go back with **← All events**: if anything changed since the
last backup, tScore makes one more as the event closes. Take the USB stick with the second copy home with you.
