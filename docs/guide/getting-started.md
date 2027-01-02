# Getting started

## Install tScore

1. Download `tScore-Setup-<version>.exe` from the
   [latest release](https://github.com/offdarecord/tScore/releases/latest).
2. Run it. tScore installs for you only (no administrator needed) and starts.
3. If Windows shows **Windows protected your PC**, choose **More info**, then **Run anyway**.
   Windows says this because tScore's installer isn't code-signed, so Windows can't name its
   publisher.

### On a Mac (beta)

tScore for Mac is a beta: it's tested on Macs, but less used than the Windows version. It isn't
signed by Apple yet, so macOS asks you to confirm it the first time.

1. Download from the [latest release](https://github.com/offdarecord/tScore/releases/latest):
   `tScore-<version>-mac-arm64.dmg` for a Mac with Apple silicon (M1 or later), or
   `tScore-<version>-mac-x64.dmg` for an older Intel Mac. (Apple menu → **About This Mac** says which.)
2. Open the `.dmg` and drag **tScore** into **Applications**.
3. Open tScore from Applications. macOS says it can't check it for malicious software: choose
   **Done** (not Move to Bin).
4. Open **System Settings → Privacy & Security**, scroll down to **Security**, and choose
   **Open Anyway** next to "tScore was blocked". Confirm with your password or Touch ID, then
   **Open Anyway** again. (Right-click → Open no longer does this on macOS 15 and later.)
5. The first time you scan cards, allow tScore to use the camera.

macOS remembers your choice, so this is only the first time. The Mac version doesn't update
itself yet: download each new version and drag it into Applications again. Your events are
kept, in the **tScore** folder (see [Where your events are kept](#where-your-events-are-kept)).

### Check your download (optional)

tScore's installers are built by GitHub from the public source code and attached to the
[release page](https://github.com/offdarecord/tScore/releases/latest). Download them only from
there, or from the [tScore website](https://offdarecord.github.io/tScore/). To check that a file
is exactly the one GitHub built, compare its SHA-256 code with the one shown next to the file
on the release page (it starts `sha256:`):

- **Windows:** open **PowerShell** and run `Get-FileHash $HOME\Downloads\tScore-Setup-<version>.exe`.
- **Mac:** open **Terminal** and run `shasum -a 256 ~/Downloads/tScore-<version>-mac-arm64.dmg`
  (or `-mac-x64.dmg`).

The two codes must match (capital or small letters don't matter). If they don't, delete the file
and download it again from the release page.

Install and try tScore at home, with internet, well before the event. On the day it needs no
internet at all.

## What you need

| Item            | What                                                                                                                                                                 | Approx. cost (Nov 2026)   |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Laptop          | Windows 10 or 11, 64-bit. Or a Mac (beta) with a recent macOS.                                                                                                       | The club's own            |
| Document camera | A USB document camera on a rigid stand, looking straight down at the desk (see below).                                                                               | A$140–200                 |
| Card labels     | Avery **L7651** / J8651 (Officeworks PPS78651): A4, 65 per sheet, 38.1 × 21.2 mm. Printed at 100% (actual size).                                                     | One pack does many events |
| Printer         | Any A4 printer that takes label sheets.                                                                                                                              | The club's own            |
| Black mat       | An A4 sheet of **matte** black EVA foam or black card, under the camera. Punched holes show black against it, so tScore can read them. Not shiny: glare hides holes. | A$5–10                    |

The scan desk comes to about **A$150–220** on top of the laptop. The camera is only for the
**Scan desk**: without one, type cards in on **Manual entry**.

### Choosing a document camera

Two cameras are tested and recommended (below). Any other camera that meets these needs should
work:

- **Plug and play over USB:** it shows up in the Windows Camera app with no driver, app, account
  or internet.
- **On a rigid stand**, looking straight down from about 25–40 cm, seeing at least one whole card
  plus a margin (about 10 × 18 cm). Handheld and clip-on cameras wobble and don't work, and so does a thin neck that sways; a sturdy neck that holds its place is fine.
- **Full HD (1920 × 1080) video or better**, at 15 frames per second or more. 8 MP models give
  extra margin.
- **A built-in adjustable LED light**, or a small USB LED bar beside it: tents are dim or patchy.
- **Focus that settles** quickly and doesn't keep hunting between cards.
- **Powered from the laptop's USB**, with no mains adapter.

Avoid sheet-feed scanners (wet, muddy, punched cards jam them), Wi-Fi or phone-app cameras, and
HDMI-only presenters.

Tested and reading cards with tScore 0.9.3: **Gawervan KB-700** and **INSWAN INS-1** (both have a
brightness button on top to turn the picture down when you plug them in, and a built-in light with
its own button). See
[Cameras, mat and light](cameras.md) for the cameras tried so far, the mat and light to use, and
what to look for when buying. Where to buy them, the labels and the mat:
[Recommended hardware](https://offdarecord.github.io/tScore/hardware.html) on the tScore website.

### When the camera arrives: a 15-minute check

1. Plug it in. It appears in the Windows **Camera** app with nothing to install.
2. Put a card on the black mat. The whole card is in view, with a margin, and the label's QR code
   is sharp.
3. Punched holes look clearly black, with no glare from the light. A shadow over part of the
   card is fine (tScore reads each part against the paper around it), and so is a camera that
   shows the black column as grey: tScore reads the card relative to its own paper.
4. Swap cards a few times. Focus settles within about a second.
5. Then rehearse a whole event with the [Test trial kit](test-trial.md): it checks what tScore
   reads against what you punched.

The first time tScore opens on a laptop, it suggests the test trial (**Start the test trial**
opens its guide; **Skip** never shows it again). Until a test trial passes **Check a test
trial…** on that laptop, **Event setup** of a real event shows a short reminder; **Don't remind
me** turns it off. **About** → **Run a test trial** opens the guide any time.

## Updates

When the laptop is online and no event is open, tScore checks for a new version as it starts,
and every few hours while it's open. It downloads it in the background, then installs it the
next time tScore closes. It never checks or downloads during an event, and never restarts by
itself.

- **Home** says "Downloading tScore …" with how far it's got, then that the new version is ready.
  Choose **Restart and update** to install it now, or carry on: it installs the next time you close
  tScore. The first time tScore opens after that, Home says which version it is now;
  **×** closes the message.
- **About** shows the version, when tScore last checked, and **Check for updates**. Once a new version is
  ready, the button is **Restart** (close the event first if one is open). If the download hasn't
  finished when you close tScore, it starts again next time.
- **Get updates by email**, in About and beside Home's message after an update, opens the tScore
  website in your web browser, where you can sign up for an email about each bigger release: once a
  month at most. It needs the internet, and tScore itself never asks for your address.

On a Mac, About says updates are by hand for now, with a link to the latest release.

## Find your way around

- **Home** lists your recent events, with **New event** and **Open event file…** (see
  [Open an event file](#open-an-event-file)) above them. The occasional jobs are below, in groups:
  **After the event** (series points, a results file), **This laptop** (card types, camera setup)
  and **Event files** (tidying up, and restoring from a backup).
- With an event open, the list on the left has the screens in the order you need them: **Before
  the event** (Event setup, Riders, Card labels, Pre-event check), then **On the day** (Scan
  desk, Manual entry, Review queue, Progress, Still on course, Results). **← All events** goes back to Home.
  Before the event, a tick marks each step that's done, and **Card labels** says how many are left to
  print. If your club doesn't use labels, leave that one.
- **Help** (or **F1**) at the top opens this guide beside the screen you're on.
  **Search help** at the top of the guide finds key words in every page: type a word such as
  "backup" or "F11" and choose a page or heading from the list. **Ctrl+F** (**Cmd+F** on a Mac)
  in the guide puts the cursor there. Words on the open page are highlighted; **Enter** and
  **Shift+Enter** step through them, and **Esc** clears the search (a second **Esc** closes help).
- **Display** at the top has the three things you set once on a laptop. They stay on this laptop.
  - **Language** sets the language of the screens, and takes effect at once. **Match Windows**
    (**Match System** on a Mac) uses the laptop's own language when tScore has it, and English when
    it doesn't. Printed results follow the event's **Results language** and **Printing region**
    instead (see [Event setup](before-the-event.md)). Dates and times on the screens follow the
    laptop's region setting.
  - **Size** is how large the screens are drawn. **Fit screen** suits most laptops: on a small screen it
    draws everything a little smaller, so what you need for each card is in view. Choose **Larger** if
    the words are hard to read, or **Smaller** to see more at once. **Ctrl** and **+**, **-** or **0**
    (**Cmd** on a Mac) do the same.
  - **Colour scheme** is **Light**, **Dark** or **Match Windows**. Light is clearest in daylight;
    Dark is easier on the eyes in a dim clubroom or trailer.
    Printouts, PDFs and labels are always light.
- **About → Suggest a feature** asks a few questions about an idea, then lets you email, copy
  or save it. It works without internet.
- **About → Open-source licences** opens the licences of the libraries tScore is built with.

## Your first event

1. On Home, choose **New event**, and fill in the event (see
   [Event setup](before-the-event.md#event-setup)).
2. With an entry list, choose **Start from the entry list…** and pick it: the event's classes
   come from it (see [Import the entry list](before-the-event.md#import-the-entry-list)). Then
   set each class's sections and laps on **Event setup**.

   With no entry list, choose **Add the usual classes** (or add classes one at a time), set
   the laps, choose **Create event**, and add riders on
   **Riders**.

3. Print the card labels (see [Card labels](before-the-event.md#card-labels)).

## Where your events are kept

Each event has its own folder in a **tScore** folder, named with its date and event code. The
event is one file in it, `event.sqlite`, saved as each change is made: there is no **Save**
button, and nothing is lost if the laptop goes flat.

The **tScore** folder is in **Documents**, unless Documents is synced to the cloud (OneDrive,
iCloud Drive and the like): then it's in your home folder, beside Documents. The foot of the
home screen shows where. See
[Events and OneDrive](backups.md#events-and-onedrive-and-other-synced-folders) for why.

Backups go in the event's `backups` folder, and to a USB stick if you choose one. See
[Backups and restore](backups.md).

To share an event or move it to another laptop, see
[Share or move this event](backups.md#share-or-move-this-event).

## Open an event file

**Open event file…** on Home opens an event that isn't in **Recent events**. Pick one of two
kinds of file:

- **`event.sqlite`, in an event's folder.** tScore opens the event where it is, copies nothing,
  and puts it back in **Recent events**. Use this for an event you took off the list with
  **Remove from list**, one whose folder you moved or renamed (Home says **Can't find its
  folder**), or one kept on a USB stick or in another folder.
- **A `.tscore` file, saved on another laptop** with **Save as one file…**. tScore
  checks the file is complete and undamaged, then opens it as a new event folder on this laptop,
  with its card photos and the card types it uses (a note says which were added). Nothing
  already on this laptop is changed. Use this to carry on scoring
  on this laptop (see [Share or move this event](backups.md#share-or-move-this-event)), or, as
  the series keeper, to bring in a club's round (see
  [On the series keeper's laptop](series-across-clubs.md#on-the-series-keepers-laptop)).

A `.tscore` file always opens as a separate copy: it never joins up with an event already on
this laptop.

### Open, restore or import?

Home has three ways to bring in an event. They differ in what you start with:

| Button                     | You pick                                                                                   | What you get                                                                                                                                                           | Use it when                                                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Open event file…**       | An event's `event.sqlite`, or a `.tscore` file made with **Save as one file…**             | The event as it is now. `event.sqlite` opens where it is; a `.tscore` file opens as a new event folder, with its card photos.                                          | The event is fine but isn't in Recent events, or **you're moving it to another laptop** on purpose.                                   |
| **Restore from backup…**   | One of the event's backups, from its `backups` folder or the USB stick                     | The event as it was when that backup was made, in a new folder named "… restored …". Nothing existing is changed. Cards entered after that backup need entering again. | Something went wrong: the event file is damaged, the laptop has died, or **you need to go back to an earlier point**.                 |
| **Import a results file…** | A past event's results, saved as a Trial Result Protocol `.json` file (not a tScore event) | A new tScore event built from the results, with its cards marked as imported. tScore lists anything it left out, and any placing that differs from the file.           | Bringing results from outside tScore in, so they can be kept, checked and printed the tScore way, for example for **a series tally**. |

In short: **Open** is the event as it is now, **Restore** is the event as it was at a backup,
and **Import** turns results from outside tScore into a new event. See
[Restore an event from a backup](backups.md#restore-an-event-from-a-backup) and
[Import a results file](results.md#import-a-results-file) for the steps.

## Manage events: tidy up old events

Card photos take most of the space. After a season, **Manage events** on the home screen
lists every event on this laptop with the space its card photos and everything else use, whether
its results are final, and when it last reached the second backup place (USB). Tick events, then:

- **Remove card scans…** shrinks each card photo to a small copy, and removes the photos of cards
  the scan desk couldn't read. Riders, every score, the audit
  log, results and backups stay, and results can still be reopened. If a result is questioned
  later, you'll only have the small copy to look at, so mark results final first.
- **Delete event…** moves the whole event folder to the Windows **Recycle Bin**, where it can be
  put back until the bin is emptied. Type the event's code to confirm. **Save a copy first…**
  keeps the whole event as one file. Backups on a USB stick aren't touched.
- **Keep** stops tScore offering that event for tidying.

The event that's open can't be tidied until it's closed. When events are over a month old,
a line below **Recent events** says so: **Tidy up** opens Manage events with them ticked, and
**Remind me in 30 days** hides the line until then. It never shows on an event day. Each recent event's **⋯** menu also has **Show in folder** and the same tidy-up
choices.
