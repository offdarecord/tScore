# Backups and restore

## What tScore does for you

- **Saving.** Every change is saved the moment it's made. There is no Save button, and nothing
  is lost if the laptop goes flat or tScore closes.
- **Automatic backups.** Within five minutes of a change, and when the event closes, tScore
  copies the event into the event's `backups` folder. The newest 20 are kept.
- **A second copy.** If you choose a USB stick or another drive, every backup is copied there
  too, so a dead or stolen laptop doesn't take the event with it.

You can see all of this in **Saving and backup** on the **Event setup** screen. **Open folder**
beside each place opens it in the file manager, for example to find card photos or backups.

## Choose a second copy

1. Plug in a USB stick.
2. On **Event setup**, under **Saving and backup**, choose **Choose second copy…** and pick a
   folder on the stick. tScore makes a backup there straight away.
3. Leave the stick in for the whole event.

The second copy belongs to the laptop, not the event: it stays set for your next event.
**Change second copy…** picks another place, and **No second copy** turns it off.

If the stick is taken out, the [Pre-event check](before-the-event.md#pre-event-check) and the
**Saving and backup** box say so. Scoring still works, but there's no second copy until it's
back.

**Back up now** makes a backup at once, for example just before you change something big.

## Events and OneDrive and other synced folders

An open event is a database that is three files working together: `event.sqlite`, and while
it's open `event.sqlite-wal` (the newest cards) and `event.sqlite-shm`. A sync service such as
OneDrive, Dropbox, Google Drive or iCloud Drive uploads each file on its own timing, so:

- the copy in the cloud can be a mix of two moments, and may not open;
- two laptops signed in to one account (a shared club login) can overwrite each other's cards;
- an upload can hold a file just as tScore saves a card;
- riders' names and card photos go to whichever account the laptop is signed in to.

So tScore keeps live events out of synced folders:

- **Where events are saved.** On many new Windows laptops, OneDrive's "back up your folders"
  puts Documents in OneDrive. When Documents is synced, tScore saves events in a **tScore**
  folder in your home folder instead (for example `C:\Users\Sam\tScore`), which OneDrive
  doesn't touch. When Documents isn't synced, events stay in Documents, as before.
- **Backups still reach the cloud.** Each backup is one complete, consistent file, so it's safe
  to sync. When events are kept out of Documents, every backup is also copied to
  **tScore backups** in Documents, where OneDrive (or iCloud Drive) keeps an off-laptop copy.
  Card photos aren't copied unless you tick **Copy card photos too** under
  **Saving and backup**: they take the most space and show riders' names.
- **Moving events you already have.** The first time tScore starts with events still in
  Documents, it asks to move them. Choose **Move events** (no event can be open). Each event
  is copied, the copy is checked, and only then is the old one removed (to the Recycle Bin, or
  the Bin on a Mac). The recent list and your series follow them. If anything goes wrong,
  nothing is moved and tScore says so: your events stay exactly where they were. **Not now** is
  remembered; **Manage events** still offers **Move events** whenever you're ready.
- **An event in a synced folder still opens**, with a warning, and the
  [Pre-event check](before-the-event.md#pre-event-check) flags it. To keep it on this laptop,
  close it, move its folder into tScore's events folder (shown at the foot of the home screen),
  and open it from there with **Open event file…**.

## Restore an event from a backup

Use this if the event file is damaged, the laptop has died, or you need to go back to an
earlier point. (Not sure whether to open, restore or import? See
[Open, restore or import?](getting-started.md#open-restore-or-import).)

1. On Home, choose **Restore from backup…**.
2. Pick a backup: from the event's `backups` folder, or from the USB stick. Backups are named by
   the time they were made.
3. tScore opens it as a **new event folder** named "… restored …". Nothing existing is changed
   or overwritten.

Check the restored event (Riders, Progress and Results), then carry on scoring in it. Any cards
entered after that backup was made need entering again.

> [!TIP]
> On a new laptop: install tScore, plug in the USB stick, and use **Restore from backup…** with
> the newest backup on the stick.

## Share or move this event

To send an event to someone else (another club, the series keeper, a helper with a spare
laptop) or to carry on scoring on another laptop, save it as one file. Don't copy the files in
the event's folder: they're tScore's working files, and the newest cards may not be in them yet.

1. On **Event setup**, under **Saving and backup** → **Share or move this event**, choose
   **Save the event as one file…**. (On **Manage events**, **Save as one file…** does the same
   for any event, without opening it.) The suggested name has the date, code and event name,
   for example `2027-02-06 ECT Example Club Trial.tscore`. It holds the whole event, with its
   card photos, in one `.tscore` file, and tScore checks it once it's saved. Send it by USB
   stick, email or a sharing link.
2. **Moving to another laptop** (the desk laptop is failing, or another person is taking over):
   on the other laptop, choose **Open event file…** on Home and pick the `.tscore` file.
   tScore checks the copy is complete and undamaged, then opens it as a new event folder.
   Nothing already on that laptop is changed.
3. Carry on scoring **on that laptop only**. Cards entered on the first laptop after the copy
   was saved won't be in it.

**Sharing a copy** (for someone to look at, or as a spare) is fine, but only one laptop should
keep entering cards: copies can't be merged. The file holds riders' names and card photos, so
send it only to people who should have it.

Backups and saved results aren't in the file: the other laptop makes its own.
