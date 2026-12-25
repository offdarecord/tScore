# Backups and restore

## What tScore does for you

- **Saving.** Every change is saved the moment it's made. There is no Save button, and nothing
  is lost if the laptop goes flat or tScore closes.
- **Automatic backups.** Within five minutes of a change, and when the event closes, tScore
  copies the event into the event's `backups` folder. The newest 20 are kept.
- **A copy off this laptop.** Every backup is also copied to a USB stick or another drive you
  choose, and to a synced cloud folder when this laptop has one (see below), so a dead or stolen
  laptop doesn't take the event with it. Either is enough; both is better.

**Copies of this event** on the **Event setup** screen answers one question: is this event safe?
Beside its title, **Copied off this laptop** means yes. **Needs a look** means nothing is off
the laptop yet, or a chosen USB stick isn't plugged in. **A copy failed** gives the reason, with
**Try again**. Below that is one line for each copy:

- **On this laptop**: the event, saved as you go, and how many backups there are.
- **Off this laptop**: each copy off the laptop, with the time it was last made. tScore names a
  cloud service (OneDrive, Dropbox, Google Drive or iCloud Drive) only when it finds one.

Rest the pointer on a line's name to see its folder. **Open folder** opens it in the file
manager; the **⋯** menu copies its path, and opens the backups folder. The **ⓘ** beside a name
explains it. **Back up now**, beside the title, makes a backup at once, everywhere, for example
just before you change something big.

## Add a USB stick or drive

1. Plug in a USB stick.
2. On **Event setup**, under **Copies of this event**, choose **Add USB or drive…** and pick a
   folder on the stick. tScore makes a backup there straight away.
3. Leave the stick in for the whole event.

The USB stick belongs to the laptop, not the event: it stays set for your next event. Its **⋯**
menu has **Use another USB stick or drive…** and **Stop copying to this drive**.

If the stick is taken out, the [Pre-event check](before-the-event.md#pre-event-check) and
**Copies of this event** say so. Scoring still works, but there's no copy on the stick until
it's back.

The **⚙** beside **Off this laptop** has **Copy card photos too**, for every copy off the
laptop. It's off at first: photos take the most space, and they show riders' names.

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
  Card photos aren't copied unless you tick **Copy card photos too** (the **⚙** beside **Off
  this laptop**): they take the most space and show riders' names.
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

## Where tScore keeps things

**About** (top right) lists each place below with its real path on this laptop and an
**Open folder** button. The paths here are examples for a Windows user called Sam.

- **Events**: one folder for each event, with its card photos and its `backups` folder. Series
  points are in the `Series` folder inside it. This is `C:\Users\Sam\tScore` when Documents is
  synced (OneDrive and so on), otherwise `Documents\tScore`.
- **Cloud backups**: a copy of every backup in **tScore backups** in Documents, for OneDrive or
  iCloud Drive to keep off this laptop. Only listed when Documents is synced.
- **This laptop's settings**: the language, camera, USB stick, taught card types and card setup
  photos. On Windows this is `C:\Users\Sam\AppData\Roaming\tScore`, which is hidden; on a Mac,
  `Library/Application Support/tScore` in your home folder.
- **Log**: what tScore did, and what happened to it (the camera, sleep, errors), for working out
  a problem, in `logs\main.log` in the settings folder. Older days are kept beside it as
  `main.1.log` to `main.3.log`. It has numbers only, never riders' names.

Downloaded updates go in a folder of their own (`AppData\Local\tscore-updater` on Windows).
tScore manages it and you never need to open it, so it isn't listed.

**Why events aren't in Documents.** On many laptops Documents is synced to the cloud, and a
live event in a synced folder can be damaged or overwritten (see
[Events and OneDrive and other synced folders](#events-and-onedrive-and-other-synced-folders)).
The backups still reach the cloud, one complete file at a time.

**Why settings stay on each laptop.** The camera and USB stick belong to the desk laptop, not
to an event. Restoring an event, or moving it to another laptop, never brings another laptop's
camera or USB stick with it. Card types are the exception: an event saved as one file carries the
card types it uses (see [Share or move this event](#share-or-move-this-event)). A restored
backup doesn't: to use a taught card type on another laptop that way, import its `.tscore-card`
file there (see [Import a card type](card-types.md#import-a-card-type)).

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

1. On **Event setup**, under **Share or move this event**, choose **Save as one file…**, read
   the note, and choose **Choose where to save…**. (On **Manage events**, **Save as one file…** does the same
   for any event, without opening it.) The suggested name has the date, code and event name,
   for example `2027-02-06 ECT Example Club Trial.tscore`. It holds the whole event, with its
   card photos, in one `.tscore` file, and tScore checks it once it's saved: a notice gives its
   name and size, with **Show in folder**. Send it by USB
   stick, email or a sharing link. If the event uses a card type that was taught or imported on
   this laptop, the file carries it too, and the notice says so.
2. **Moving to another laptop** (the desk laptop is failing, or another person is taking over):
   on the other laptop, choose **Open event file…** on Home and pick the `.tscore` file.
   tScore checks the copy is complete and undamaged, then opens it as a new event folder.
   Nothing already on that laptop is changed. Card types the file carries are added to that
   laptop, so its Scan desk reads the cards straight away; a note says which were added. If that
   laptop already has a card type with the same name set up differently, its own is kept, never
   overwritten, and the note says so.
   A `.tscore` file can hold up to 2 GB, enough for 250 riders over 3 days of 5 laps with a photo
   of every card. A bigger one is refused, and nothing is changed.
3. Carry on scoring **on that laptop only**. Cards entered on the first laptop after the copy
   was saved won't be in it.

**Sharing a copy** (for someone to look at, or as a spare) is fine, but only one laptop should
keep entering cards: copies can't be merged. The file holds riders' names and card photos, so
send it only to people who should have it.

Backups and saved results aren't in the file: the other laptop makes its own.
