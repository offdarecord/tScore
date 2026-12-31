<!-- Generated from packages/core/src/errors.ts by `npm run gen:errors`. Do not edit. -->

# Error codes

When tScore shows a problem, the message ends with a code like **TS-DB-003**. Find the code
below to see what it means and what to do. In tScore, choose **What to do** on the message to
come straight here.

If a problem keeps happening, see [Troubleshooting](troubleshooting.md).

## General

### TS-APP-001

**Something went wrong.** tScore hit a problem it doesn't have a plain message for. Everything saved before it happened is still saved.

**What to do:** Try again. If it happens again, close tScore and open it again. If it keeps happening, tell the maintainers at <https://github.com/offdarecord/tScore/issues>: say what you were doing, give the code, and attach the log file: About → Open folder beside Log opens its folder (it holds rider numbers, never names).

### TS-APP-002

**Something on the form is missing.** A box was left empty or a choice wasn't made, so nothing was saved.

**What to do:** The message says which box. Fill it in and try again.

### TS-APP-003

**No event is open.** The screen needed an open event, but none is open, or the event file doesn't hold one.

**What to do:** Choose **All events** and open the event again. If the event file itself has no event in it, it is damaged: restore it from a backup (see [Backups and restore](backups.md)).

### TS-APP-004

**That event isn't in the recent list.** The event was removed from the list on the home screen, or moved.

**What to do:** Choose **Open event file…** and find the event file (`event.sqlite`) in its folder.

### TS-APP-005

**Couldn't open the file.** Windows couldn't open the saved file (for example a results PDF) in its usual program.

**What to do:** The file is saved. Open it from its folder, or install a program for that kind of file (a PDF reader for PDFs).

### TS-APP-006

**Couldn't save the file.** Windows wouldn't let tScore write the file there (the folder may be read-only, full or gone).

**What to do:** Choose another folder, such as Documents, and save again.

### TS-APP-007

**That isn't a Test trial answer key.** Check a test trial needs the `answer-key.json` file from the Test trial kit, and the file chosen isn't one.

**What to do:** Choose `answer-key.json` from the unzipped Test trial kit (download it from the latest release).

## Event files

### TS-DB-001

**No tScore event in this folder.** The folder or file chosen isn't a tScore event.

**What to do:** Each event has its own folder with an `event.sqlite` file in it. Choose that file. Events are kept in `Documents\tScore` unless they were saved somewhere else.

### TS-DB-002

**Saved by a newer tScore.** The event was saved by a newer version of tScore. Opening it in this version could lose data, so tScore won't.

**What to do:** Update tScore on this laptop (see [Getting started](getting-started.md)), then open the event.

### TS-DB-003

**The event file is damaged.** The event file failed its check when it was opened, so tScore stopped before using it.

**What to do:** Restore the event from its latest backup (see [Backups and restore](backups.md)).

### TS-DB-004

**The folder for a new event must be empty.** A new event needs a folder of its own, and the one chosen already has files in it.

**What to do:** Choose a new, empty folder, or let tScore make one in its events folder (shown at the foot of the home screen).

### TS-DB-005

**That copy of the event can't be opened.** The file saved to move an event to another laptop isn't complete or has been damaged (for example the USB stick was pulled out while it was saving), or it isn't a tScore event file.

**What to do:** On the first laptop, choose **Save as one file…** under **Share or move this event** again, wait for "Saved and checked", then open the new copy (see [Share or move this event](backups.md#share-or-move-this-event)).

### TS-DB-006

**Type the event code to delete it.** Deleting an event needs its code typed in, so nobody deletes the wrong one by accident. What was typed doesn't match.

**What to do:** Type the code shown in the message (for example `ECT`), then choose **Delete** again.

### TS-DB-007

**That event can't be tidied while it's open.** Card scans can't be removed, and an event can't be deleted, while it's the open event.

**What to do:** Close the event (**← All events**), then use **Manage events** on the home screen.

### TS-DB-008

**That folder isn't one of this laptop's events.** Manage events only tidies event folders it lists: ones in tScore's events folder or on the recent list. The folder may have been moved or deleted since the list was shown.

**What to do:** Close **Manage events** and open it again to refresh the list.

### TS-DB-009

**Events can't be moved while one is open.** Moving events out of a synced folder (such as OneDrive) copies and checks each event file, so no event may be open while it happens.

**What to do:** Close the event (**← All events**), then choose **Move events** on **Manage events**.

### TS-DB-010

**The events weren't moved.** An event couldn't be copied out of the synced folder, or its copy didn't pass its check (the message says which). Every copy made was removed again, so all the events are still where they were and nothing was lost.

**What to do:** Keep scoring as you are: the events still open from where they were. Try **Move events** on **Manage events** again later (if the synced folder keeps files only online, let them download first). If it keeps failing, send the log to the maintainers (see [Saving and backup](backups.md)).

### TS-DB-011

**That file is too big to be a tScore event.** An event saved as one file (`.tscore`) can hold up to 2 GB, enough for 250 riders over 3 days of 5 laps with a photo of every card. This one holds more than that, or a single file inside it is far bigger than any card photo, so tScore refused it before opening it. Nothing on this laptop was changed.

**What to do:** Check it's the right file. If it is, ask for a new copy, saved with **Save as one file…** on the laptop it came from (see [Share or move this event](backups.md#share-or-move-this-event)).

### TS-DB-012

**This event is too big to save as one file.** One file can hold up to 2 GB and 10,000 files, with no photo or other file over 25 MB, so that any laptop can open it. This event has more. The event itself is fine: keep scoring, and its backups still work.

**What to do:** If the message names a file, something that isn't tScore's was probably put in the event's folder: move it out and try again. Otherwise the card photos take the space: close the event, choose **Remove card scans…** for it on **Manage events** (a small copy of each card is kept), then save it as one file from there.

## Event setup

### TS-SET-001

**The event setup isn't valid.** Something in Event setup is missing or contradicts something else, so it wasn't saved.

**What to do:** Each problem is marked on the Event setup screen. Fix those, then save again.

### TS-SET-002

**That class has riders.** A class can't be removed or renamed while riders are entered in it.

**What to do:** On **Riders**, move its riders to another class first, then change the class.

### TS-SET-003

**Cards already use that section.** A section can't be taken away from a class while a card already in has scores for it. (Laps can be lowered after cards are in: see Calling an event early, in Event day.)

**What to do:** Check the setup is right. If the card is wrong, correct it on **Manual entry** first, then change the setup.

### TS-SET-004

**A day has no date.** Every day of the event needs a date before results can be worked out.

**What to do:** Set the date for each day in **Event setup**.

### TS-SET-005

**That picture can't be a logo.** Logos must be PNG or JPEG pictures.

**What to do:** Save the logo as a PNG or JPEG (most image programs can), then choose it again.

### TS-SET-006

**That logo is too big.** Logos can be up to 1 MB each, so backups and the results PDF stay small.

**What to do:** Save a smaller copy (about 1000 pixels wide is plenty for print), then choose it again.

### TS-SET-007

**Too many sponsor logos.** The results have room for up to 8 sponsor logos.

**What to do:** Remove one before adding another.

### TS-SET-008

**Say why the laps are changing.** Cards are already in for laps this change takes away, so tScore needs to know whether the event was called early or the setup was wrong.

**What to do:** Save **Event setup** again and answer the question about the laps.

### TS-SET-009

**The type of trial can't change now.** Cards are already in. The same holes in a card mean different scores in a normal trial and a gate trial, so changing the type would change every result.

**What to do:** Put **Type of trial** back as it was, then save. If the type really is wrong, make a new event with the right one and enter the cards again.

## Riders

### TS-RID-001

**That rider number is taken.** Each number belongs to one rider for the whole event, and this one is already in use.

**What to do:** Use another number. **Late entry…** shows the next free one.

### TS-RID-002

**No rider with that number.** There's no rider entered with the number given.

**What to do:** Check the number on the card or list. If they are new, add them on **Riders** with **Late entry…**.

### TS-RID-003

**A rider detail is missing or too long.** A rider needs a first name or a surname, and names, clubs and machines have a length limit.

**What to do:** The message says which detail. Shorten or fill it in, then save again.

### TS-RID-004

**No class with that name.** The class given isn't one of the event's classes.

**What to do:** Choose a class from the list, or add the class in **Event setup** first.

### TS-RID-005

**A rider must be in one or two classes.** Each rider rides one class, and can also enter a second class with the same number.

**What to do:** Choose one class, or two at most.

### TS-RID-006

**Choose the days they didn't finish.** On an event of more than one day, a rider marked Did not finish needs at least one of the event's days they didn't finish.

**What to do:** On **Riders**, choose **Change**, tick each day they didn't finish under **Riding status**, then save.

## Importing entries

### TS-IMP-001

**Not a spreadsheet.** An entry list must be an Excel workbook (.xlsx or .xls) or a CSV file.

**What to do:** Download the entry list again from the entry system as Excel or CSV, and choose that file.

### TS-IMP-002

**That file couldn't be found.** The file was moved, renamed or deleted after it was chosen, or is on a USB stick that was taken out.

**What to do:** Choose the file again from where it is now.

### TS-IMP-003

**That file is too big to be an entry list.** The file is far bigger than any entry list, so it is probably the wrong file.

**What to do:** Check you chose the entry list export, not another file.

### TS-IMP-004

**That file couldn't be read.** tScore couldn't read the file as a spreadsheet. Often it is still open in Excel.

**What to do:** If the file is open in Excel, save it, close Excel and try again. Otherwise download it again.

### TS-IMP-005

**tScore doesn't recognise this file.** The spreadsheet isn't an Entryplace or Ridernet export, or a list in the tScore rider-list format.

**What to do:** Download the riders export from the entry system again, unchanged. For any other list, copy it into the tScore rider-list format (see [tScore rider list](before-the-event.md#tscore-rider-list)).

### TS-IMP-006

**That is a different export.** tScore recognised the file, but it is another report from the entry system, not the riders export.

**What to do:** The message names the file to choose instead. Download that one and import it.

### TS-IMP-007

**A column is missing.** The entry list is missing a column tScore needs: first name, surname or class.

**What to do:** Download the export again without removing columns. Don't edit it in Excel before importing.

### TS-IMP-008

**Some choices still need a decision.** Someone in the list is entered in more than one class, and which class they ride hasn't been decided yet.

**What to do:** Work through the items marked on the import screen, then choose **Import** again.

### TS-IMP-009

**Choose the entry list again.** tScore no longer has the list that was being imported, for example after switching events.

**What to do:** On **Riders**, choose **Import from entry list…** and pick the file again.

### TS-IMP-010

**That isn't a results file.** **Import a results file…** reads results saved in the Trial Result Protocol (a JSON file whose protocol is `trials-result/0.1`). This file isn't one, or couldn't be read.

**What to do:** Choose the results file again. Results sheets saved as PDF or spreadsheets need converting to the protocol first.

### TS-IMP-011

**That results file can't be imported.** The results file holds something tScore can't keep as an event, such as totals without each section's score, timed tests, teams, or a missed section for a finisher. The message lists each problem.

**What to do:** Nothing was saved. If the file can be corrected, correct it and import it again. See [Import a results file](results.md#import-a-results-file).

### TS-IMP-012

**This copy of tScore can't connect to Entry Place.** Importing from Entry Place needs a copy of tScore downloaded from its releases page. Copies built from the source code, and copies made by other people, leave it out.

**What to do:** Install tScore from its [releases page](https://github.com/offdarecord/tScore/releases), or download the riders export from Entry Place and choose **Import from entry list…**.

### TS-IMP-013

**Signing in to Entry Place didn't finish.** The browser didn't come back to tScore with a sign-in: it was closed, the sign-in was refused, or it took longer than 5 minutes.

**What to do:** Choose **Sign in to Entry Place** again and finish signing in in the browser. If another program is using the same connection, close it and try again.

### TS-IMP-014

**Sign in to Entry Place again.** Entry Place no longer accepts this laptop's sign-in, for example after a long time unused or a sign-out elsewhere.

**What to do:** Choose **Sign in to Entry Place** and sign in again. Nothing in the event has changed.

### TS-IMP-015

**Can't reach Entry Place.** tScore couldn't connect to Entry Place. This laptop may have no internet.

**What to do:** Connect to the internet and try again. Without one, download the riders export from Entry Place on another device and choose **Import from entry list…**.

### TS-IMP-016

**Entry Place isn't answering.** Entry Place is busy or down for the moment.

**What to do:** Try again in a few minutes, or download the riders export and choose **Import from entry list…**.

### TS-IMP-017

**This sign-in can't see that event.** The person signed in to Entry Place doesn't run that club's events, or Entry Place no longer has the event.

**What to do:** Sign out, then sign in as someone who runs the club's events in Entry Place. Or ask them for the riders export.

### TS-IMP-018

**Entry Place sent something tScore doesn't understand.** Entry Place's answer wasn't in the form tScore expects, so nothing was imported.

**What to do:** Use the riders export and **Import from entry list…** for now, and tell the maintainers at <https://github.com/offdarecord/tScore/issues> with the code.

## Cards and scores

### TS-CARD-001

**That card is already in.** A card for this rider, day and lap has already been entered.

**What to do:** Check the rider number and lap on the card. To change the scores, open the card and edit it instead.

### TS-CARD-002

**No card yet.** There's no card in for this rider, day and lap, so there is nothing to change.

**What to do:** Enter the card first.

### TS-CARD-003

**The number of scores doesn't match.** The card has a different number of scores from the sections the rider's class rides.

**What to do:** Check every section has a score. If the class's sections are wrong, fix them in **Event setup**.

### TS-CARD-004

**That isn't a score.** A section has a value the event's scoring doesn't allow.

**What to do:** The message lists the scores allowed. Correct that section.

### TS-CARD-005

**The rider's class doesn't ride that day.** The day given isn't one the rider's class rides.

**What to do:** Check the day on the card, and the class's days in **Event setup**.

### TS-CARD-006

**No such lap.** The lap given is more than the rider's class rides that day.

**What to do:** Check the lap on the card, and the class's laps in **Event setup**.

### TS-CARD-007

**That section isn't on this card.** The section given is more than the rider's class rides.

**What to do:** Check the section number.

### TS-CARD-008

**That isn't a time.** A time couldn't be understood.

**What to do:** Type the time as hours and minutes, for example 09:30.

### TS-CARD-009

**That isn't a card profile tScore can use.** The file chosen isn't a `.tscore-card` file, or it's damaged or incomplete, or it was changed after it was saved. The message says what's wrong with it. Nothing was imported.

**What to do:** Ask whoever sent it to share the card type again from tScore (**Card types**, then **Share…** on its menu) and send the new file. Open it straight from the email or USB stick, without changing it.

### TS-CARD-010

**That card type is built into tScore.** The file is for a card type that already comes with tScore. A built-in card type is never replaced by a file, so nothing was imported.

**What to do:** Nothing to do: choose the built-in card type. If its readings look wrong, tell the maintainers.

### TS-CARD-011

**The card type isn't finished.** Something the card type needs is missing, so it was not saved. The message says what is missing.

**What to do:** Go back to the step the message names, fill it in, then save again.

### TS-CARD-012

**The blank card's picture couldn't be kept.** tScore couldn't turn the blank card's picture into a file to keep with the card type, so the card type was not saved.

**What to do:** Choose save again. If it happens again, take the picture of the blank card again, or close tScore, open it again and start the card type again.

### TS-CARD-013

**That lap was cancelled.** The event was shortened in **Event setup**, so this lap no longer counts for the rider's class. The card wasn't saved.

**What to do:** Keep the paper card for the clerk. If the lap should count, set the laps back in **Event setup**.

### TS-CARD-014

**That card isn't waiting in the Review queue.** Only a card with a section still to decide can be discarded and scanned again. This one has every score, so it is settled.

**What to do:** To change a settled card, open it on **Manual entry** and edit it.

### TS-CARD-015

**That card was changed since it was scanned.** The scan desk's **Undo** only takes back a card as the desk saved it. This card has been changed since, on **Manual entry**, in the **Review queue** or by a correction, so it wasn't undone.

**What to do:** Open the card on **Manual entry** and change it there.

### TS-CARD-017

**That card was changed since the Review queue saved it.** The Review queue's **Undo** only takes back a card as the queue left it. This card has been changed since, on **Manual entry**, by a correction or by scanning it again, so it wasn't undone.

**What to do:** Open the card on **Manual entry** and change it there.

### TS-CARD-019

**Say why the card is coming out.** Removing a card on **Manual entry** needs a reason (wrong rider, wrong lap or day, entered twice, or something else), so the record shows why it went. With "Something else", say what.

**What to do:** Choose a reason, then choose **Remove card** again.

### TS-CARD-020

**That card can't be put back.** **Put back** only returns a removed card while its lap is still empty. A card for that lap has been scanned or typed since, so the removed one stays out.

**What to do:** Compare the two on **Manual entry** and edit the card that is in, if it needs it.

### TS-CARD-021

**That card was changed since it was typed in.** **Undo** straight after a save on **Manual entry** only takes back a card as it was typed. This card has been changed since, so it wasn't undone.

**What to do:** Find the card under **Earlier cards** on **Manual entry**, then edit it or choose **Remove this card…**.

### TS-CARD-016

**Automatic saving couldn't be changed.** Automatic saving at the scan desk is either on or off, with a delay of 0 to 10 whole seconds. The setting asked for was outside that, so it was left as it was.

**What to do:** Choose a delay from 0 to 10 seconds under **Automatic saving** on the Scan desk.

### TS-CARD-018

**tScore reads punched cards only.** The card type is marked with a pen (a hole made with a pen, or an ink mark). The scan desk can't read pen marks reliably, so tScore no longer adds such card types. Nothing was imported.

**What to do:** Type these cards in on **Manual entry**. If the club's observers can punch their cards instead, set the card type up again from a blank card.

## Results and penalties

### TS-RES-001

**Results are final.** Results have been marked final, so nothing that changes them can be saved.

**What to do:** To correct something, reopen the results on **Results** with a reason, make the change, then mark them final again (see [Results](results.md#reopen-to-correct-something)).

### TS-RES-002

**The results aren't final.** This needs final results, and they are still provisional.

**What to do:** Mark the results final on **Results** first.

### TS-RES-003

**No results yet.** There are no results to mark final, because no cards are in.

**What to do:** Enter the cards first.

### TS-RES-004

**Say why.** Reopening final results needs a reason, so the record shows why they changed.

**What to do:** Type the reason, then choose **Reopen results** again.

### TS-RES-005

**The results changed.** Something changed the results while this was being done, for example on another screen.

**What to do:** Look at the results again, then try again.

### TS-RES-006

**No such revision.** That version of the final results doesn't exist.

**What to do:** Choose a revision from the list on **Results**.

### TS-RES-007

**That penalty is not in force.** The penalty was already removed.

**What to do:** Nothing to do. The list of penalties shows the ones in force.

### TS-RES-008

**Say what the penalty is for.** A penalty with the reason "Other" needs a note, so the results can say what it was for.

**What to do:** Type a short note, then add the penalty again.

### TS-RES-009

**That note is too long.** A note on the results can be up to 500 characters.

**What to do:** Shorten the note, then save it again.

### TS-RES-010

**No rider score sheets to print.** With the choices made, there's no rider to print a score sheet for: no rider in the class has a card in yet, or the rider is in no scored class.

**What to do:** Check the class or the rider number, and that their cards are in (see [Results](results.md#rider-score-sheets)).

### TS-RES-011

**A ride-off is needed.** Riders on a podium place (1st to 3rd) are still level after every count-back: the same total and the same number of 0s, 1s, 2s, 3s and 5s. Results wait until the place is decided.

**What to do:** Hold the ride-off, then choose **Record ride-off** in the red box on **Results**. If the club decides not to hold one, choose **Leave place shared** and say why (see [Results](results.md#ride-offs)).

### TS-RES-012

**Say how the ride-off was decided.** A ride-off result, or a place left shared, needs a reason, so the record shows how the place was decided.

**What to do:** Type how the ride-off was decided (or why the place is shared), then save again.

### TS-RES-013

**Those riders aren't level any more.** The ride-off was for riders who are no longer level on a podium place, for example because a score was corrected while the box was open.

**What to do:** Look at the results again. The red box on **Results** lists the ride-offs still needed.

### TS-RES-014

**Couldn't save results to that folder.** tScore couldn't make the results folder, or write a file in it: the folder may be read-only, on a USB stick that was taken out, or a file in it may be open in another program (such as a PDF viewer).

**What to do:** Close any results file that is open, then save again. If it still fails, choose **Change…** and save to another folder, such as Documents.

### TS-RES-015

**The disk filled up while saving results.** The laptop or USB stick ran out of space part-way through. The files written before it filled up are kept; the rest are not saved.

**What to do:** Free some space (empty the Recycle Bin or Trash, or remove old card scans on **Manage events**), or choose **Change…** and save to a drive with more room, then save again.

### TS-RES-016

**Couldn't draw the class pictures.** The laptop's graphics couldn't draw the class pictures (PNG) for sharing in chats. The files saved before the pictures are kept; the ones after them were not saved.

**What to do:** Choose **Choose what to save**, untick **Pictures**, then save again: everything else is saved. Updating the laptop's graphics driver may let the pictures work too. Tell the maintainers, with the log file, so it can be fixed.

### TS-RES-017

**That message is too long for the big screen.** A message on the live big screen can be up to 90 characters, so it can be read from across the room.

**What to do:** Shorten the message, then choose **Show message** again.

### TS-RES-018

**tScore is still saving results.** Results are saved one folder at a time, and the last **Save results…** is still going.

**What to do:** Wait for it to finish, or choose **Stop**, then save again. What it has written is kept.

## Card labels

### TS-LBL-001

**No labels to print.** With the settings chosen, there are no riders to print labels for.

**What to do:** Check the riders are entered and the classes or numbers chosen include them.

## Series points

### TS-SER-001

**The series needs a name.** A series is saved under its name, so it needs one.

**What to do:** Type a name, for example "Winter Series 2027", then save again.

### TS-SER-002

**That series isn't on this laptop any more.** The series file was deleted or moved while the screen was open.

**What to do:** Go back to **Series points** and choose it again, or make it again.

### TS-SER-003

**Those two classes can't be counted as one.** One round ran both classes side by side, so each has its own places and its own winner. Counted as one class, that round would have two winners.

**What to do:** Leave the two classes apart in the series. If a round's class name was simply wrong, the club can correct it in that round and send it again.
