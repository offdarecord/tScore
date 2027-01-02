# Changelog

## [0.9.24](https://github.com/offdarecord/tScore/compare/v0.9.23...v0.9.24) (2027-01-02)


### Added

* cards of look-alike card types always wait for a person ([8aede0b](https://github.com/offdarecord/tScore/commit/8aede0b4c9248e3d74a7cf7f4f0b2a3e80d0bc7e))
* choose one card type in event setup, filled in from the club ([57bc45a](https://github.com/offdarecord/tScore/commit/57bc45a8fba48b9fbd1540ad1cf348adab2ef2f9))
* link to email updates from About and Home ([#663](https://github.com/offdarecord/tScore/issues/663)) ([68ac6c2](https://github.com/offdarecord/tScore/commit/68ac6c27099fd30656d48ae612cc44d1844c0d85))


### Fixed

* move the old events reminder below Recent events and slim it down ([#654](https://github.com/offdarecord/tScore/issues/654)) ([9688769](https://github.com/offdarecord/tScore/commit/9688769f30a8f593a3f770d0c5952cd8baea6348))

## [0.9.23](https://github.com/offdarecord/tScore/compare/v0.9.22...v0.9.23) (2027-01-01)


### Fixed

* **Security and privacy improvements inside tScore.** Nothing changes on any screen, and there's nothing you need to do ([#652](https://github.com/offdarecord/tScore/issues/652), [#653](https://github.com/offdarecord/tScore/issues/653))

## [0.9.22](https://github.com/offdarecord/tScore/compare/v0.9.21...v0.9.22) (2026-12-31)


### Added

* **More how-to videos in Help.** New short videos cover the pre-event check, the Review queue, late entries and riders who don't finish, and checking and sharing results. The card labels video now shows how to set the print quality. They open in your web browser, so they need the internet ([#639](https://github.com/offdarecord/tScore/issues/639), [#641](https://github.com/offdarecord/tScore/issues/641), [#646](https://github.com/offdarecord/tScore/issues/646))


### Fixed

* **Corrections to the guide in Help**, in all four languages. It now says how to install an update straight away, and that an event saved as one file takes its card types with it ([#645](https://github.com/offdarecord/tScore/issues/645))
* Updated a library with a known security problem ([#646](https://github.com/offdarecord/tScore/issues/646))

## [0.9.21](https://github.com/offdarecord/tScore/compare/v0.9.20...v0.9.21) (2026-12-29)


### Added

* **Look back over cards already reviewed.** The Review queue has an **Already reviewed** list, folded away at the bottom. Look again at one card or go through them all, and change a score if it needs it. Undo puts the old score back. Once every card is in, Results has a button to look over them too ([#635](https://github.com/offdarecord/tScore/issues/635))
* **How-to videos in Help.** Before the event and Event day link to short videos showing how to do the job. They open in your web browser, so they need the internet ([#637](https://github.com/offdarecord/tScore/issues/637))


### Fixed

* **An event with final results saves as one file.** You no longer have to reopen the results first to send the event to your series keeper ([#633](https://github.com/offdarecord/tScore/issues/633))

## [0.9.20](https://github.com/offdarecord/tScore/compare/v0.9.19...v0.9.20) (2026-12-29)


### Added

* **Undo a card you've just typed in.** On Manual entry, press Ctrl+Z or choose **Undo** beside the "Saved" message, and the card comes straight back out. Undo is there until you choose the next rider. Penalties already on that lap stay ([#631](https://github.com/offdarecord/tScore/issues/631))


### Fixed

* **Manual entry keeps the cursor in the box you're typing in.** On a slow laptop, it could jump to another box as you typed ([#628](https://github.com/offdarecord/tScore/issues/628))

## [0.9.19](https://github.com/offdarecord/tScore/compare/v0.9.18...v0.9.19) (2026-12-28)


### Added

* **Set sections and laps for every class at once.** The Classes table on New event and Event setup starts with an **All classes** row. Change any class that differs in its own row. Undo puts back what was there ([#613](https://github.com/offdarecord/tScore/issues/613))
* **Mark DNF from any row on Progress.** Riders still out also have **Mark DNS…** until their first card is in. Press Enter to confirm, or Esc to cancel ([#612](https://github.com/offdarecord/tScore/issues/612))
* **The Scan desk reads more worn labels.** When the QR code won't read, it reads the printed rider number and lap more often. It only suggests the rider: you still press Enter ([#608](https://github.com/offdarecord/tScore/issues/608))
* **Camera setup shows how to turn the brightness down**, with a moving picture, and a progress bar while it tunes ([#610](https://github.com/offdarecord/tScore/issues/610))


### Changed

* **Riders: Entry Place comes first**, and the entry list button has a spreadsheet picture ([#607](https://github.com/offdarecord/tScore/issues/607))
* Shortcuts are drawn as keys on buttons and boxes ([#617](https://github.com/offdarecord/tScore/issues/617))


### Fixed

* **The Scan desk asks you when a hole sits between two scores**, even if only one of its pictures shows it ([#614](https://github.com/offdarecord/tScore/issues/614))
* **The Scan desk notices sooner when a card is lifted off**, or swapped for the next one ([#616](https://github.com/offdarecord/tScore/issues/616))
* The Scan desk no longer warns of a shadow on small Tasmanian cards in even light ([#615](https://github.com/offdarecord/tScore/issues/615))
* The camera you choose in Camera setup is used on every screen ([#611](https://github.com/offdarecord/tScore/issues/611))
* **Save results… works again after a save fails.** Some failures used to block every later save until tScore was restarted ([#618](https://github.com/offdarecord/tScore/issues/618))
* **A card decided in the Review queue, or a rider's changes, saves completely or not at all** ([#618](https://github.com/offdarecord/tScore/issues/618))
* The log says why a backup copy failed ([#618](https://github.com/offdarecord/tScore/issues/618))
* In German, Spanish and French, key names, suggested file names and the page after signing in to Entry Place are translated ([#621](https://github.com/offdarecord/tScore/issues/621))

## [0.9.18](https://github.com/offdarecord/tScore/compare/v0.9.17...v0.9.18) (2026-12-27)

**Update every laptop that scans before you print labels with this version.** tScore 0.9.17 and earlier can't read the new labels. This version reads both the old labels and the new ones.


### Added

* **Card labels have a tougher QR code.** It's the same size, but can lose about twice as much to dirt or patchy printing and still be read ([#592](https://github.com/offdarecord/tScore/issues/592))
* **A reminder to print labels at best quality.** After you save card labels, a pop-up shows where to choose it in Word ([#593](https://github.com/offdarecord/tScore/issues/593))
* **A reminder to set up the camera's light.** The first time you open the Scan desk after starting tScore, a pop-up says to shade the mat, then turn the brightness down. Esc closes it ([#593](https://github.com/offdarecord/tScore/issues/593))
* **tScore fits smaller laptop screens.** Where there's less room, everything is drawn a little smaller. **Display** also has a **Size** choice: Smaller, Fit screen or Larger ([#591](https://github.com/offdarecord/tScore/issues/591))


### Changed

* **Event setup is shorter.** Settings you rarely change are folded under **More settings** ([#587](https://github.com/offdarecord/tScore/issues/587))
* **The side menu shows what's done.** Steps before the event are in working order, with ticks, and a count of labels still to print ([#587](https://github.com/offdarecord/tScore/issues/587))
* **Results: Mark results final… is the main button once every card is in** ([#587](https://github.com/offdarecord/tScore/issues/587))
* Buttons that go to Entry Place show its logo ([#588](https://github.com/offdarecord/tScore/issues/588))


### Fixed

* **The Scan desk never guesses the lap.** If it can't read the label, it asks whose card it is, and you choose the lap before anything is saved ([#589](https://github.com/offdarecord/tScore/issues/589))
* **More damaged, patchy and washed-out labels are read**, including ones with a crease or some mud ([#590](https://github.com/offdarecord/tScore/issues/590), [#597](https://github.com/offdarecord/tScore/issues/597))
* Everything on screen changes when you switch language ([#582](https://github.com/offdarecord/tScore/issues/582))
* **Problem reports hide the computer's user name**, and are smaller ([#583](https://github.com/offdarecord/tScore/issues/583))
* The log records more about the camera's light and each label, to help find scanning problems ([#596](https://github.com/offdarecord/tScore/issues/596))
* About has the licences of the open-source libraries tScore uses ([#586](https://github.com/offdarecord/tScore/issues/586))

## [0.9.17](https://github.com/offdarecord/tScore/compare/v0.9.16...v0.9.17) (2026-12-26)


### Added

* **Fill in a new event from Entry Place.** On New event, **Fill in from Entry Place…** signs you in, lets you pick the event, and fills in its name, code, club and dates. You can change any of them, then get the riders on the next screen. Clubs that aren't on Entry Place type the event in as before ([#573](https://github.com/offdarecord/tScore/issues/573))
* **A new event starts with its club's card types ticked.** tScore knows the cards some Australian clubs use, and remembers what you change for that club's next event ([#573](https://github.com/offdarecord/tScore/issues/573))
* **Put an announcement on the live big screen.** While the big screen is open, **Big screen message** on Results shows one line at the foot of every page, such as "Presentation at 3:30 pm at the club rooms" ([#572](https://github.com/offdarecord/tScore/issues/572), [#567](https://github.com/offdarecord/tScore/issues/567))


### Changed

* **Review queue: doubtful rows one at a time, by keyboard.** The row in doubt is shown large beside big score buttons. Press 0, 1, 2, 3 or 5 to score it, Backspace to go back a row, and Enter to save once every row has a score. Gate trial scores are clicked ([#578](https://github.com/offdarecord/tScore/issues/578))
* **Results: more riders on the screen.** The provisional notice is one line, and the class note is behind **Add a note…** ([#578](https://github.com/offdarecord/tScore/issues/578))
* **Still on course: overdue riders come first, in solid red.** Everyone else still out is outlined in red ([#578](https://github.com/offdarecord/tScore/issues/578))
* **Home shows recent events first**, with the occasional jobs grouped below. The language and Light or Dark are now together under **Display** in the top bar ([#578](https://github.com/offdarecord/tScore/issues/578), [#566](https://github.com/offdarecord/tScore/issues/566))
* **Save all turns into its progress bar, then into Open folder.** Press Enter to open the folder, or Esc to close ([#576](https://github.com/offdarecord/tScore/issues/576))
* Small animations show where things went. If the laptop is set to reduce motion, tScore now follows that ([#576](https://github.com/offdarecord/tScore/issues/576))
* Event setup: the Remove buttons are grey until you point at them ([#578](https://github.com/offdarecord/tScore/issues/578))


### Fixed

* **Big events open and save as one file with far less memory**, which matters on a small club laptop. A file too big to be a real event is refused with a clear message, and a failed save no longer replaces your last good copy ([#577](https://github.com/offdarecord/tScore/issues/577))
* Clearer Spanish for hiding a big screen message and loading riders ([#574](https://github.com/offdarecord/tScore/issues/574))

## [0.9.16](https://github.com/offdarecord/tScore/compare/v0.9.15...v0.9.16) (2026-12-21)


### Fixed

* **Save results… works on laptops with a high-DPI screen.** On some laptops (for example a screen at 250 % scaling), Save results… stopped with "Something went wrong (TS-APP-001)" when it reached the class pictures, after saving the PDFs and web pages. The pictures are now drawn in a way that works on any screen, and they look the same as before. If a laptop still can't draw them, a clear message (TS-RES-016) says to untick **Pictures** and save again ([#561](https://github.com/offdarecord/tScore/issues/561))

## [0.9.15](https://github.com/offdarecord/tScore/compare/v0.9.14...v0.9.15) (2026-12-21)


### Added

* **Save results… saves everything in one go.** The Results screen has one **Save results… (Ctrl+S)** button. It makes a folder for the event's results and saves the full and summary PDFs, every rider's sheet in one PDF to print, and these subfolders: a sheet per rider, pages for phones, a picture per class and the CSV files. Press Enter to save the lot, or **Choose what to save** to tick only some (tScore remembers your choice for the event). Final results get their own folder. One rider's sheet is still saved from that rider's row ([#557](https://github.com/offdarecord/tScore/issues/557), [#551](https://github.com/offdarecord/tScore/issues/551))
* **Results pages for phones.** Saved as plain web pages that open on any phone, with a link to each class. Ready to post or email ([#96](https://github.com/offdarecord/tScore/issues/96))
* **A picture per class for social media.** Pictures 1080 pixels wide, up to 20 riders each, marked PROVISIONAL until results are final ([#547](https://github.com/offdarecord/tScore/issues/547))
* **An event's own card types travel with it.** **Save as one file…** now packs the card types the event uses that aren't built in, so the event's cards read on another laptop too. A note says which card types came with the event ([#556](https://github.com/offdarecord/tScore/issues/556), [#550](https://github.com/offdarecord/tScore/issues/550))
* **Dates and times follow the laptop's region** on screen. Printouts (results, rider sheets) follow the region the event was set up in, so they look the same on any laptop ([#554](https://github.com/offdarecord/tScore/issues/554), [#65](https://github.com/offdarecord/tScore/issues/65))


### Changed

* Tidier, more even spacing on several screens ([#552](https://github.com/offdarecord/tScore/issues/552), [#342](https://github.com/offdarecord/tScore/issues/342))
* Maintainers have new tools to add a club's card design from photos, which only pass when no row is read wrong ([#558](https://github.com/offdarecord/tScore/issues/558), [#515](https://github.com/offdarecord/tScore/issues/515))


### Fixed

* In a dialog that scrolls, a tick box can no longer end up half hidden under the dialog's title ([#557](https://github.com/offdarecord/tScore/issues/557))


### Event files

* Update every laptop at the desk to 0.9.15 first. Earlier versions can open an event set up in 0.9.15, but can't save changes to its Event setup or bring in its results file.

## [0.9.14](https://github.com/offdarecord/tScore/compare/v0.9.13...v0.9.14) (2026-12-19)


### Added

* **Rider counts and a Summary PDF.** Under each class, the results PDF now says how many riders entered, started, did not finish, finished and were placed, and while results are provisional, how many are still riding. **Save PDF…** also offers a **Summary**: one line per rider with lap totals and score counts, which takes far less paper for the noticeboard ([#541](https://github.com/offdarecord/tScore/issues/541), [#546](https://github.com/offdarecord/tScore/issues/546))
* **The scan desk rests when nothing moves, to save the laptop's battery.** With the mat empty, or a card read and not yet lifted off, tScore only glances at the picture until something moves. Cards read the same. If cards seem slow to be noticed, switch off **Rest when nothing moves** in the scan desk's Camera section ([#539](https://github.com/offdarecord/tScore/issues/539))
* **Press R to send a card to the Review queue.** When the scan desk offers a probable reading and riders are queuing, R puts the card in the Review queue with its photo, to check later ([#531](https://github.com/offdarecord/tScore/issues/531))
* **Mark DNS from Progress and Still on course.** A rider with no card in on any day can be marked DNS there, with Undo straight after ([#527](https://github.com/offdarecord/tScore/issues/527))
* **Built-in TAS small 15 sections card**, Tasmania's smaller 15-row card. An event can accept both Tasmanian cards at once ([#530](https://github.com/offdarecord/tScore/issues/530))
* **Rider sheets only point out differences from the card photo**: a score the desk changed, a missed section scored, or a double punch settled. Fixing your own typing isn't listed ([#529](https://github.com/offdarecord/tScore/issues/529))


### Fixed

* Glare from the camera's own light no longer sends clearly punched rows to the Review queue as often. The guide also suggests trying the camera's light off, and how to scan with no power at the venue ([#534](https://github.com/offdarecord/tScore/issues/534), [#537](https://github.com/offdarecord/tScore/issues/537))
* A hole that clips the next number goes to a person again, rather than being read as a score ([#540](https://github.com/offdarecord/tScore/issues/540))
* A count-back asterisk shows as soon as every rider in the tie has every card in, without marking results final first ([#528](https://github.com/offdarecord/tScore/issues/528))

## [0.9.13](https://github.com/offdarecord/tScore/compare/v0.9.12...v0.9.13) (2026-12-18)

### Added

* **Two laps on one card.** For clubs whose riders punch both laps on one 20-row card. Tick "Two laps on one card" in Event setup (it's off by default). Card labels print one label per card, and the scan desk reads both laps and saves them together. A lap 2 punch on lap 1's rows, or an empty lap 2, always goes to a person ([#522](https://github.com/offdarecord/tScore/issues/522), [#524](https://github.com/offdarecord/tScore/issues/524))
* **Remove a card typed against the wrong rider.** Manual entry has a "Remove this card…" button. It asks for a reason, opens that lap again, and Undo puts the card back ([#521](https://github.com/offdarecord/tScore/issues/521), [#525](https://github.com/offdarecord/tScore/issues/525))

### Changed

* **The scan desk reads punched cards only.** Type in cards marked with a pen or ink on Manual entry. You can't add a pen-marked card type any more, but events already set up with one still open ([#518](https://github.com/offdarecord/tScore/issues/518))

### Fixed

* Manual entry: changing a card that has a ? opens an empty scores box, with what the camera read shown under it, and the cursor stays in the box, so you never need the mouse ([#517](https://github.com/offdarecord/tScore/issues/517))
* Results: a DNF rider who rode a lap now ranks above a rider who handed in no card ([#519](https://github.com/offdarecord/tScore/issues/519))

### Event files

* Turned on Two laps on one card? Update every laptop at the desk to 0.9.13 first. Earlier versions can't open an event with it turned on.

## [0.9.12](https://github.com/offdarecord/tScore/compare/v0.9.11...v0.9.12) (2026-12-17)

### Added

* **NZ South Island 15 sections** is a built-in card type. It's the first built-in card with no black section column: the camera finds it by its outline and printed scores. New events offer it, but it isn't ticked until you choose it ([#508](https://github.com/offdarecord/tScore/issues/508))
* When cutting laps in Event setup would leave a penalty on a lap that no longer counts, tScore offers to move it to the last lap left that day, keeping the rider's total the same. Or choose to move it yourself, and Manual entry marks it until you do. Changing a rider to a class with fewer laps offers the same choice ([#500](https://github.com/offdarecord/tScore/issues/500), [#505](https://github.com/offdarecord/tScore/issues/505))
* Setting up a card type from one photo shows what to drag: section numbers beside every row, big handles for the first and last rows, and a short animation that shows how. It plays the first time you set up a card, and **Show me how** plays it again ([#509](https://github.com/offdarecord/tScore/issues/509))

### Fixed

* Changing how many sections a class rides after cards are in no longer loses or asks for scores. A card typed again writes every section the class rides now, editing a card adds the new sections, and the Review queue and Progress ignore sections past the last one. Nothing is deleted: put the sections back and their scores count again ([#499](https://github.com/offdarecord/tScore/issues/499))
* Changing things after cards are in keeps every screen in step. Changing a rider's class says first which laps and scores will stop counting. The type of trial can't be changed once a card is in. The Review queue leaves out laps and days that no longer count, and Progress shows "…" for a lap whose class gained sections after its card came in ([#505](https://github.com/offdarecord/tScore/issues/505))
* The promo video on the tScore website starts with captions off ([#506](https://github.com/offdarecord/tScore/issues/506))

## [0.9.11](https://github.com/offdarecord/tScore/compare/v0.9.10...v0.9.11) (2026-12-17)

### Fixed

* Pen-marked cards get more suggested scores. Where one mark clearly stands out, tScore now suggests that score in amber for you to confirm. It still can't read every pen-marked card, so plan to type some in on Manual entry. Punched cards read as before ([#493](https://github.com/offdarecord/tScore/issues/493))
* On Manual entry, when the rider's lap is already in, L, + and − change the lap again instead of being typed into the rider box. Enter then Enter again opens that card to edit ([#492](https://github.com/offdarecord/tScore/issues/492))

## [0.9.10](https://github.com/offdarecord/tScore/compare/v0.9.9...v0.9.10) (2026-12-17)

### Changed

* The pen-marked Canberra card (ACT 10 sections) is no longer offered, because tScore can't read pen marks reliably. Type these cards in on Manual entry. An event already set up with this card still opens and works ([#488](https://github.com/offdarecord/tScore/issues/488))

### Fixed

* Setting up a card type from one photo measures the card's width correctly when the mat has a visible weave. If you set up a card type in 0.9.9 and its cards aren't found, set it up again ([#488](https://github.com/offdarecord/tScore/issues/488))
* Cards with a pale grey section column on coloured card are found more often. Scores read from them wait for a person to confirm ([#488](https://github.com/offdarecord/tScore/issues/488))

## [0.9.9](https://github.com/offdarecord/tScore/compare/v0.9.8...v0.9.9) (2026-12-16)

### Added

* **Gate trials.** Choose Gate trial in Event setup and each section scores the sum of its gates, from 0 to 11. The highest total wins, ties go to the most 11s, then 10s and so on, and penalties take points off. A gate card always waits for a person to confirm it, even with automatic saving on ([#479](https://github.com/offdarecord/tScore/issues/479))
* **Set up your club's card from one photo.** Photograph a blank card and tScore finds the printed scores and reads them, in any order. Drag any circle that's off, check the scores and save. This replaces the nine-step Teach a card wizard ([#472](https://github.com/offdarecord/tScore/issues/472), [#485](https://github.com/offdarecord/tScore/issues/485), [#471](https://github.com/offdarecord/tScore/issues/471))
* **Scan cards that have no black section column.** The scan desk now finds them by their outline and printed scores. When you save the card type, tScore tells you if its cards can't be found this way and need typing in. Earlier versions of tScore can't scan these cards ([#473](https://github.com/offdarecord/tScore/issues/473))
* Manual entry works from a number pad alone: + goes to the next lap and − goes back one ([#476](https://github.com/offdarecord/tScore/issues/476))

### Changed

* The scan desk reads cards in the background, so typing, buttons and the camera picture no longer wait while a hard card is read ([#469](https://github.com/offdarecord/tScore/issues/469))
* More cards read without a person: a hole that misses its printed number, but is plainly nearest to it, now reads as that score ([#466](https://github.com/offdarecord/tScore/issues/466))
* Thin pen marks read more often on pen-marked cards, such as the Canberra card. Anything doubtful still goes to a person ([#470](https://github.com/offdarecord/tScore/issues/470))

### Fixed

* A section with a hole anywhere in its row is never offered as missed ([#459](https://github.com/offdarecord/tScore/issues/459))
* Cards are found when glare hides part of the black section column ([#464](https://github.com/offdarecord/tScore/issues/464))
* The camera turns itself down within seconds when cards are burnt out to white ([#468](https://github.com/offdarecord/tScore/issues/468))
* Probable scores stay visible in amber when another section on the card is unclear ([#458](https://github.com/offdarecord/tScore/issues/458))
* Updated libraries with known security problems ([#486](https://github.com/offdarecord/tScore/issues/486))

### Event files

* Running a gate trial? Update every laptop at the desk to 0.9.9 first. Earlier versions don't add up the gates, so they would score the cards wrongly. Other events are not affected.

### Results format

* The results JSON gains an optional `scoring.section_rule`, set to `sum_of_gates` for a gate trial. Its `score_values` then lists 0 to 11. It's left out for a normal trial; nothing that reads normal results needs to change.

## [0.9.8](https://github.com/offdarecord/tScore/compare/v0.9.7...v0.9.8) (2026-12-15)

### Added

* **Rider score sheets.** On Results, press Sheet on a rider's row, or Rider sheets… (S) for one rider or every rider. Each is an A4 PDF with the rider's scores and the scan desk's photo of each of their cards, plus the event's logos, sponsors and the tScore credit ([#433](https://github.com/offdarecord/tScore/issues/433), [#436](https://github.com/offdarecord/tScore/issues/436))
* **Ride-offs.** When riders are still level on a podium place after every count-back, Results shows a red "Ride-off needed" box. Record who won (R), or leave the place shared with a reason. Results can't be marked final until each one is settled ([#441](https://github.com/offdarecord/tScore/issues/441))
* **The scan desk draws the card it read** beside the camera picture, so you can check the reading against the real card at a glance ([#446](https://github.com/offdarecord/tScore/issues/446))
* **Save results file…** on Results saves a Trial Result Protocol file, the open format results websites read. Entry Place's Results page takes it as it is ([#430](https://github.com/offdarecord/tScore/issues/430))
* **Line colours on results.** Each class shows the colour of the line it rode (green for Trial 1 and so on) on screen and on the PDF ([#431](https://github.com/offdarecord/tScore/issues/431))
* **Series points: "Same rider?"** The series screen suggests lines that may be one rider entered two ways (Sam and Samuel Stone), for the series keeper to join or keep apart ([#440](https://github.com/offdarecord/tScore/issues/440))

### Changed

* Results no longer show the rider's club, on screen or printed ([#439](https://github.com/offdarecord/tScore/issues/439))
* The scan desk finds cards quicker: it remembers how it last found each card type and tries that first. VIC 16 cards gain the most, at about twice as fast ([#444](https://github.com/offdarecord/tScore/issues/444))

### Fixed

* VIC 16 cards go to a person about half as often: holes punched hard against the section column now read, and glare on the card type's blank picture no longer sends good rows to Review ([#442](https://github.com/offdarecord/tScore/issues/442))
* Teach a card finishes with Done, like Card from a photo ([#438](https://github.com/offdarecord/tScore/issues/438))
* The QR code on card labels sits further in from the left edge, so a sheet fed in slightly crooked doesn't print it off the label ([#434](https://github.com/offdarecord/tScore/issues/434))

### Results format

* The results JSON gains an optional `line` for each class (its line colour). It's absent when colours are off; nothing that reads the file needs to change.

## [0.9.7](https://github.com/offdarecord/tScore/compare/v0.9.6...v0.9.7) (2026-12-13)

### Added

* **Import riders from Entry Place.** On Riders, choose Import from Entry Place…, sign in to Entry Place in your browser, and pick your event. Its riders go to the usual Import riders screen, with no file to download. Only name, class, club, machine, competition status and licence number are kept ([#425](https://github.com/offdarecord/tScore/issues/425))
* **Count-back placings are marked.** Once results are final, a place decided on count-back shows an asterisk on the live scores, and the results PDF says how the tie was broken, such as "1st had more 0s (2 to 1)" ([#418](https://github.com/offdarecord/tScore/issues/418))
* **DNF for one day.** On a multi-day event, a rider who doesn't finish one day can ride the other days. Their days' scores still show, the day they didn't finish says DNF, and they're unplaced overall ([#420](https://github.com/offdarecord/tScore/issues/420))
* Live scores show each lap's total as well as the grand total ([#419](https://github.com/offdarecord/tScore/issues/419))
* **Automatic saving works for every card type.** Turn it on at the Scan desk and clear cards save themselves, whatever the card. It's off for every new event, and any card with something unclear still waits for a person ([#423](https://github.com/offdarecord/tScore/issues/423))
* When a label's QR code doesn't read, the Scan desk now reads the lap from the label's printed text instead of guessing it. Press L to change the lap, on the Scan desk and in Manual entry ([#408](https://github.com/offdarecord/tScore/issues/408), [#424](https://github.com/offdarecord/tScore/issues/424))
* Undo in the Review queue, with Ctrl+Z ([#410](https://github.com/offdarecord/tScore/issues/410))
* Right-click a text box for spelling suggestions and cut, copy and paste ([#409](https://github.com/offdarecord/tScore/issues/409))
* A new guide page, "Card exceptions", explains what tScore does with every awkward card: torn or faint holes, inverse corrections, missing labels and more ([#421](https://github.com/offdarecord/tScore/issues/421))
* Card labels printed without a QR code are centred on the label ([#414](https://github.com/offdarecord/tScore/issues/414))
* The diagnostic log records more, so a problem at a venue can be worked out without repeating it: screen errors, the laptop's details, sleep and power, the camera, scanning pace and memory. It still never holds rider names ([#413](https://github.com/offdarecord/tScore/issues/413))

### Fixed

* A faint or part-made mark, or a hole between two scores, is now read as unclear instead of "no mark", so it can't be scored as a missed section by mistake ([#421](https://github.com/offdarecord/tScore/issues/421))
* VIC 16 cards read with glare on the section column ([#422](https://github.com/offdarecord/tScore/issues/422))
* ACT 10 sections cards are found again: every card was "not recognised" because the section column has no header cell ([#412](https://github.com/offdarecord/tScore/issues/412))
* Probable readings stand out in amber with a warning triangle ([#407](https://github.com/offdarecord/tScore/issues/407))
* The About screen's update button just says "Restart" ([#406](https://github.com/offdarecord/tScore/issues/406))

### Event files

* Events opened in 0.9.7 can't be opened by earlier versions (they gain the DNF-by-day setting). Update every laptop at the desk together.

### Results format

* Results JSON gains an optional `days[].dnf` (true when the rider didn't finish that day). Nothing else changed; existing readers don't need to act.

## [0.9.6](https://github.com/offdarecord/tScore/compare/v0.9.5...v0.9.6) (2026-12-12)

### Added

* **ACT 10 sections card.** The Trials Club of Canberra's pen-marked card is built in. Choose it in Card types. It is set up from a white card, so coloured cards may need more checks by hand for now ([#400](https://github.com/offdarecord/tScore/issues/400))
* Pen-marked cards: a ring drawn round a score, or a thin stroke across it, is now read as a mark instead of "No mark" ([#404](https://github.com/offdarecord/tScore/issues/404))
* **Scanning outdoors in the wind.** When wind sways the camera, tScore reads cards from the steady moments between gusts instead of waiting for the card to settle. Camera setup now prefers a shorter exposure, which blurs less. The guide has a new section, "Cards read slowly in the wind" ([#402](https://github.com/offdarecord/tScore/issues/402))

### Changed

* Updated Electron, the part of tScore that runs its window, to 45.7.0. Some status colours are a little clearer, and Series notices and flagged sections in the Review queue now follow dark mode ([#399](https://github.com/offdarecord/tScore/issues/399))

### Fixed

* In Copies of this event, the Open folder buttons and the other buttons line up ([#401](https://github.com/offdarecord/tScore/issues/401))

## [0.9.5](https://github.com/offdarecord/tScore/compare/v0.9.4...v0.9.5) (2026-12-10)

### Added

* **Spanish, French and German.** Choose the language from the top bar. The screens, the guide, dates and the installer all follow it. The translations were drafted by machine and are being checked by native speakers, so some wording will change. A translator's guide explains how to help ([#361](https://github.com/offdarecord/tScore/issues/361), [#366](https://github.com/offdarecord/tScore/issues/366), [#367](https://github.com/offdarecord/tScore/issues/367), [#369](https://github.com/offdarecord/tScore/issues/369), [#381](https://github.com/offdarecord/tScore/issues/381))
* Each event can publish in its own language: the results PDF and CSV, the card labels and the live scores screen. Set it in Event setup → Results language ([#361](https://github.com/offdarecord/tScore/issues/361))
* **Classes come from the entry list.** Importing an entry list creates the event's classes, named as the entry list has them. Each one can be kept as its own class or merged into another. Near-misses are offered as merges, and a class with only one rider is pointed out. Nothing is saved until the whole import is ([#382](https://github.com/offdarecord/tScore/issues/382), [#385](https://github.com/offdarecord/tScore/issues/385))
* Start a new event straight from the entry list ([#386](https://github.com/offdarecord/tScore/issues/386))
* Series: count one class name as another, such as "Masters 35+ counts as Masters", without editing the rounds. tScore refuses if one round ran both classes ([#384](https://github.com/offdarecord/tScore/issues/384))
* Help → About lists where tScore keeps its files on this laptop, each with an Open folder button ([#389](https://github.com/offdarecord/tScore/issues/389))
* The camera setup test card now has a rider label on it, and tScore says whether it could read the label ([#360](https://github.com/offdarecord/tScore/issues/360))
* Search the help: press Ctrl+F in the help panel ([#352](https://github.com/offdarecord/tScore/issues/352))
* Restart tScore, or install a waiting update, from Home or Help → About ([#343](https://github.com/offdarecord/tScore/issues/343))
* The live scores screen says how to switch between full screen and a window ([#344](https://github.com/offdarecord/tScore/issues/344))

### Changed

* **Events entered by hand start with no classes.** One button, "Add the usual classes", adds Trial 1–5, 4 Plus, Masters, Veterans, Twinshock, Classic, Juniors and Sub Junior ([#387](https://github.com/offdarecord/tScore/issues/387))
* The saving and backup card now answers one question: is this event safe? ([#346](https://github.com/offdarecord/tScore/issues/346))
* Event logos show as a row of tiles: drag a logo in, or use a tile's menu ([#362](https://github.com/offdarecord/tScore/issues/362))
* Every step-by-step screen has the same step buttons in the same place ([#345](https://github.com/offdarecord/tScore/issues/345))

### Fixed

* The black mat check compares the mat with the card's own paper, so a mat the camera shows as grey still passes, and the warning no longer flickers on and off ([#394](https://github.com/offdarecord/tScore/issues/394))
* A single damaged camera frame, or the camera adjusting its brightness, no longer restarts the wait for a card to settle. Damaged frames are counted in the log, so a faulty cable shows up there ([#395](https://github.com/offdarecord/tScore/issues/395))
* A large event's card list opens in a fraction of a second instead of up to a minute ([#364](https://github.com/offdarecord/tScore/issues/364))
* A label printed right at the edge of a card is read instead of refused ([#368](https://github.com/offdarecord/tScore/issues/368))
* The TAS 15 card (44.2 × 150 mm) and the VIC 16 card (43 × 145 mm) are the right sizes, measured from real cards, and TAS 15 cards can save without a check by hand ([#370](https://github.com/offdarecord/tScore/issues/370), [#363](https://github.com/offdarecord/tScore/issues/363), [#341](https://github.com/offdarecord/tScore/issues/341))
* The scan desk no longer scrolls sideways in a 1024-wide window, and its message changes language straight away ([#373](https://github.com/offdarecord/tScore/issues/373), [#374](https://github.com/offdarecord/tScore/issues/374))
* Updated libraries with known security problems, and fixed issues found by automatic code checks ([#356](https://github.com/offdarecord/tScore/issues/356), [#354](https://github.com/offdarecord/tScore/issues/354))

### Event files

* An event with a Results language set can't be opened by tScore 0.9.4 or earlier. Update every laptop at the event to 0.9.5 before you set one.
* Series files with a "counts as" class still open in 0.9.4; the classes just show unmerged there.

## [0.9.4](https://github.com/offdarecord/tScore/compare/v0.9.3...v0.9.4) (2026-12-08)


### Changed

* **Every card is now confirmed before it's saved.** The scan desk shows what it read and waits for you to press **Save this reading** (or Enter). To have clear cards save themselves after a short countdown, turn on **Save clear cards automatically** under **Automatic saving** on the scan desk; the setting is kept with the event ([#320](https://github.com/offdarecord/tScore/issues/320))

### Added

* When a hole is punched off-centre, or half over the card's edge, the desk offers its best guess (for example "probably 0") for you to confirm, instead of giving up on the row ([#321](https://github.com/offdarecord/tScore/issues/321), [#327](https://github.com/offdarecord/tScore/issues/327))
* When a label's QR code won't read, the desk reads the rider number printed on the label and suggests that rider for you to confirm ([#335](https://github.com/offdarecord/tScore/issues/335))
* Each saved card records how its rider was found: QR code, printed number or typed in ([#322](https://github.com/offdarecord/tScore/issues/322))
* The desk adjusts the camera's brightness between cards as the light changes through the day, and says when it has. If the camera can't go any further, it asks you to press the camera's own brightness button ([#331](https://github.com/offdarecord/tScore/issues/331))
* Camera setup keeps the blank-card tuning when only the printed test card fails, so you don't have to start again ([#329](https://github.com/offdarecord/tScore/issues/329))

### Fixed

* The scan desk no longer jumps about or says "card cut off" on an empty light mat with a shadow across it ([#332](https://github.com/offdarecord/tScore/issues/332))
* A camera with a colour tint no longer fails the mat check, and tuning leaves the camera's automatic settings on ([#333](https://github.com/offdarecord/tScore/issues/333))
* The desk finds its camera again after Windows gives it a new id, for example when it's plugged into a different USB port ([#334](https://github.com/offdarecord/tScore/issues/334))
* The last saved card now sits below the card picture and reading, so the card in front of you stays at the top ([#319](https://github.com/offdarecord/tScore/issues/319))

## [0.9.3](https://github.com/offdarecord/tScore/compare/v0.9.2...v0.9.3) (2026-12-07)


### Added

* dismiss the scan desk's camera setup line until the camera is checked again ([#303](https://github.com/offdarecord/tScore/issues/303)) ([5c15f37](https://github.com/offdarecord/tScore/commit/5c15f374d90fd7e94444a9ba96b1b79727c5e733))
* hide mark the corners on the scan desk; point to manual entry instead ([#306](https://github.com/offdarecord/tScore/issues/306)) ([7d9db27](https://github.com/offdarecord/tScore/commit/7d9db278b3ff78ab3a6becf3b97a48b8005fb3cf))
* move the scan desk's camera settings below the camera view ([#312](https://github.com/offdarecord/tScore/issues/312)) ([be8e491](https://github.com/offdarecord/tScore/commit/be8e491fb30e12d523ae2995fe2c29d59db60808))
* retry the label QR at full size before saying no label ([#304](https://github.com/offdarecord/tScore/issues/304)) ([89706b9](https://github.com/offdarecord/tScore/commit/89706b9d873e4645c256548b999c3eed15092cdf))
* scan desk choice to score missed (unpunched) sections as 5 ([#293](https://github.com/offdarecord/tScore/issues/293)) ([72bc67a](https://github.com/offdarecord/tScore/commit/72bc67a00b8fe7092f677aff9867e6dde897b0cf))
* tune built-in card types' thresholds from real event cards ([#309](https://github.com/offdarecord/tScore/issues/309)) ([ef5106b](https://github.com/offdarecord/tScore/commit/ef5106be8a3d19cbeb48bc6eb9ff349f30f86d05))
* undo on the scan desk for the last saved card or choice ([#294](https://github.com/offdarecord/tScore/issues/294)) ([7374081](https://github.com/offdarecord/tScore/commit/737408195d044c41b9041018569896238b8cd36d))


### Fixed

* camera setup keeps autofocus, and a failed check changes nothing ([#301](https://github.com/offdarecord/tScore/issues/301)) ([e1dfa9b](https://github.com/offdarecord/tScore/commit/e1dfa9b4576ae82da78c7e9bc4bc88f212427171))
* don't blame Windows rotation when the camera sends a different-shaped picture ([#302](https://github.com/offdarecord/tScore/issues/302)) ([1fde78b](https://github.com/offdarecord/tScore/commit/1fde78bee4fe2ad330a0d84632791bb5c871696e))

## [0.9.2](https://github.com/offdarecord/tScore/compare/v0.9.1...v0.9.2) (2026-12-05)


### Added

* set the punch threshold for each row from its own cells, with a card-wide fallback ([#285](https://github.com/offdarecord/tScore/issues/285)) ([#287](https://github.com/offdarecord/tScore/issues/287)) ([dba7b8e](https://github.com/offdarecord/tScore/commit/dba7b8e4890530c46e844fa6436b3266d1a7981e))

## [0.9.1](https://github.com/offdarecord/tScore/compare/v0.9.0...v0.9.1) (2026-12-05)


### Added

* camera setup check that tests and tunes each camera once ([#277](https://github.com/offdarecord/tScore/issues/277)) ([#283](https://github.com/offdarecord/tScore/issues/283)) ([60664bf](https://github.com/offdarecord/tScore/commit/60664bfddb740aa7306814808fbb1680283c6169))
* camera-variety test bench, a slot for no-name real captures, and a tested-camera list ([#276](https://github.com/offdarecord/tScore/issues/276)) ([#281](https://github.com/offdarecord/tScore/issues/281)) ([e434681](https://github.com/offdarecord/tScore/commit/e43468131bbee1b754814b48a347d4aa8cd34f13))
* read cards relative to the card's own paper, whatever the camera's tones ([#275](https://github.com/offdarecord/tScore/issues/275)) ([#282](https://github.com/offdarecord/tScore/issues/282)) ([4fbda63](https://github.com/offdarecord/tScore/commit/4fbda638727508ed4afbe3fde009419ac9999a5a))
* warn about shadows and uneven light on the mat and the card ([#271](https://github.com/offdarecord/tScore/issues/271)) ([#280](https://github.com/offdarecord/tScore/issues/280)) ([81dba08](https://github.com/offdarecord/tScore/commit/81dba08607493c6d2a882fad9532961d1990eedb))


### Fixed

* no card-not-read record for an empty mat, a moving card or a hand ([#272](https://github.com/offdarecord/tScore/issues/272)) ([#279](https://github.com/offdarecord/tScore/issues/279)) ([bbb922f](https://github.com/offdarecord/tScore/commit/bbb922f7de5714026636a8ea6fce64a8a0b80d44))
* step down to a smaller camera size when the largest gives no picture ([#273](https://github.com/offdarecord/tScore/issues/273)) ([#274](https://github.com/offdarecord/tScore/issues/274)) ([c382742](https://github.com/offdarecord/tScore/commit/c382742f7e92c853453f1bcbbbc5e96829958c46))

## [0.9.0](https://github.com/offdarecord/tScore/compare/v0.8.4...v0.9.0) (2026-12-05)


### Added

* a bigger, zoomable card photo on the review queue ([#255](https://github.com/offdarecord/tScore/issues/255)) ([9538572](https://github.com/offdarecord/tScore/commit/9538572df8094e4684570ee9179aef1aaec61a40))
* call an event early by lowering laps, with editable class notes ([#266](https://github.com/offdarecord/tScore/issues/266)) ([541b1ee](https://github.com/offdarecord/tScore/commit/541b1ee18c85d65cec5aacfd1d685c3e1fb2eb4c))
* camera rotation and full-resolution capture ([#261](https://github.com/offdarecord/tScore/issues/261)) ([afd2ad9](https://github.com/offdarecord/tScore/commit/afd2ad9b20c774f226e7229b9b31fa237baf21a5))
* card preview of a scan desk reading, with a row / card / both switch ([#258](https://github.com/offdarecord/tScore/issues/258)) ([76f14e1](https://github.com/offdarecord/tScore/commit/76f14e10c1eac3b847f76120f60477f3b8612458))
* clearer last-card-saved line on the scan desk ([#251](https://github.com/offdarecord/tScore/issues/251)) ([a122f38](https://github.com/offdarecord/tScore/commit/a122f389578fb164b528c8fb8bde3ea18d8d0cf2))
* discard a review-queue card so it can be scanned again ([#262](https://github.com/offdarecord/tScore/issues/262)) ([d5c4c9e](https://github.com/offdarecord/tScore/commit/d5c4c9ec05de40741d7dcca422e31c7103a37df0))
* first-run welcome and test-trial reminder before the first real event ([#254](https://github.com/offdarecord/tScore/issues/254)) ([b7ac6fb](https://github.com/offdarecord/tScore/commit/b7ac6fb1a87a083df278856394d06f6abe3879a6))
* import trial result protocol results files as past events ([#257](https://github.com/offdarecord/tScore/issues/257)) ([124f366](https://github.com/offdarecord/tScore/commit/124f3669d0f01591541a20488fe5183800c8a340))
* make already-saved cards stand out on the scan desk, and allow replacing from there ([#253](https://github.com/offdarecord/tScore/issues/253)) ([a68cf40](https://github.com/offdarecord/tScore/commit/a68cf40b22dd61b4ac8911e62b9cb3e1dabb708e))
* manual entry shows a saved card in the card preview when the lap is already in ([#263](https://github.com/offdarecord/tScore/issues/263)) ([8ebed3d](https://github.com/offdarecord/tScore/commit/8ebed3d6bae568d2a001c5e5c292f6ff9fcda8b3))
* open folder button beside the event's saved location in event setup ([#245](https://github.com/offdarecord/tScore/issues/245)) ([ea61088](https://github.com/offdarecord/tScore/commit/ea61088e9d1c0040fef1a40566274862d92d7ca6))
* rename card types, clearer reading labels, and set-up before import on card types ([#259](https://github.com/offdarecord/tScore/issues/259)) ([8ffe1a4](https://github.com/offdarecord/tScore/commit/8ffe1a411e34c3f5b6e072e970ab1e64355bb060))
* scan desk sound switch and stats toggle; practice-card buttons only under test ([#252](https://github.com/offdarecord/tScore/issues/252)) ([a819557](https://github.com/offdarecord/tScore/commit/a819557cd2d137576b1be78733dac9f829338503))
* share or move this event, saved as one file ([#249](https://github.com/offdarecord/tScore/issues/249)) ([d0d31cc](https://github.com/offdarecord/tScore/commit/d0d31ccb72f428dd56d93434b8071fb78628fc0c))
* ship TAS 15 sections built in and call the regional card VIC 16 sections ([#256](https://github.com/offdarecord/tScore/issues/256)) ([be59e8b](https://github.com/offdarecord/tScore/commit/be59e8b272030b60d2eee2b867086a90077d0944))
* show every section's score on results pdfs, csv and exports ([#246](https://github.com/offdarecord/tScore/issues/246)) ([6f825e1](https://github.com/offdarecord/tScore/commit/6f825e12813d69f9d04df0fce934f25edf42225f))
* show what good looks like on teach a card's columns step ([#265](https://github.com/offdarecord/tScore/issues/265)) ([3fff137](https://github.com/offdarecord/tScore/commit/3fff1375656f7d0b021793b7d3ba89ed09c53255))
* teach a card from photo files as well as the live camera ([#267](https://github.com/offdarecord/tScore/issues/267)) ([f8d5ded](https://github.com/offdarecord/tScore/commit/f8d5ded4ee4ff0a8ea74527219e7e5e4ee3c38f5))


### Fixed

* a calmer scan desk: messages hold before they change, steady layout, one state at a time ([#248](https://github.com/offdarecord/tScore/issues/248)) ([8b3389c](https://github.com/offdarecord/tScore/commit/8b3389c615ed3945dd29d8c8eaf5cb39250839b2))
* a rider is in only when every lap's card is in ([#244](https://github.com/offdarecord/tScore/issues/244)) ([5f1b723](https://github.com/offdarecord/tScore/commit/5f1b7234affed1e87fcf87cb65b34a288499641a))
* clear the card type imported note on changing pages, and let it be closed ([#260](https://github.com/offdarecord/tScore/issues/260)) ([e9ed9ea](https://github.com/offdarecord/tScore/commit/e9ed9ea13ce24b5937558728184211d64bfc731f))
* provisional results rank riders with scores first, by laps in ([#247](https://github.com/offdarecord/tScore/issues/247)) ([e32aa31](https://github.com/offdarecord/tScore/commit/e32aa31fb99ce2ad6d7de5e107caf6904062ecce))

## [0.8.4](https://github.com/offdarecord/tScore/compare/v0.8.3...v0.8.4) (2026-12-03)


### Added

* a camera and mat step in the pre-event check ([#219](https://github.com/offdarecord/tScore/issues/219)) ([2408cbf](https://github.com/offdarecord/tScore/commit/2408cbf2e8fec7deb8a982a890704bfa67eff788))
* ask to save event setup changes before leaving the page ([#221](https://github.com/offdarecord/tScore/issues/221)) ([b043477](https://github.com/offdarecord/tScore/commit/b04347784370ba192ae598f37dc7539e2c18318b))
* keep the photos the scan desk couldn't read ([#215](https://github.com/offdarecord/tScore/issues/215)) ([b68ed54](https://github.com/offdarecord/tScore/commit/b68ed5417584675274b0ded84b5c117ffc6e43c6))
* send a card the desk can't read to the review queue, and say when one is there ([#220](https://github.com/offdarecord/tScore/issues/220)) ([567d779](https://github.com/offdarecord/tScore/commit/567d779bb0ab7104f0fa1dba1298e0307aa1a8d2))
* warn when the card isn't on the black mat ([#218](https://github.com/offdarecord/tScore/issues/218)) ([18a06a1](https://github.com/offdarecord/tScore/commit/18a06a1b0edfd801f419d62d6414e5b85fd2a5c2))


### Fixed

* find grey columns, read only a card type's own rows, and read small cards at full resolution ([#223](https://github.com/offdarecord/tScore/issues/223)) ([fe77fd6](https://github.com/offdarecord/tScore/commit/fe77fd6694a0783aae5d82b8a009b58a88e813e6))
* refuse a scan with two cards in view, or a label that isn't on the card read ([#216](https://github.com/offdarecord/tScore/issues/216)) ([412a9e9](https://github.com/offdarecord/tScore/commit/412a9e99ac04dd84d16b59e403caf493a1dbb88b))
* save a still card when one row flickers, by combining frames row by row ([#212](https://github.com/offdarecord/tScore/issues/212)) ([7524d31](https://github.com/offdarecord/tScore/commit/7524d31f5a370b67501f145dc894c9cf9946b5f0))
* show how many cards are waiting in the review queue ([#214](https://github.com/offdarecord/tScore/issues/214)) ([22c8460](https://github.com/offdarecord/tScore/commit/22c8460a7c13e23e87a1842d19ce9c86368d05a6))
* warn when the camera can't find a card type by itself ([#217](https://github.com/offdarecord/tScore/issues/217)) ([c96c10d](https://github.com/offdarecord/tScore/commit/c96c10dfdd2c8b4ee533b8510d989d9dc70970e8))

## [0.8.3](https://github.com/offdarecord/tScore/compare/v0.8.2...v0.8.3) (2026-12-02)


### Added

* keep the photos read when setting up a card type ([#195](https://github.com/offdarecord/tScore/issues/195)) ([26a5c84](https://github.com/offdarecord/tScore/commit/26a5c84ede5895bedff58c5d05d481bba514c918))


### Fixed

* card setup counts the rows of a 15-row tasmanian card ([#197](https://github.com/offdarecord/tScore/issues/197)) ([68b2b89](https://github.com/offdarecord/tScore/commit/68b2b89dd3f5d3eb3a08857436dfe35cb2de9831))

## [0.8.2](https://github.com/offdarecord/tScore/compare/v0.8.1...v0.8.2) (2026-12-01)


### Added

* a magnifier when clicking a card's corners ([#182](https://github.com/offdarecord/tScore/issues/182)) ([1f3a0e3](https://github.com/offdarecord/tScore/commit/1f3a0e3c2343d868bd1428580832d2d92f31f309))
* make DNF and DNS riders stand out on the Riders screen ([#172](https://github.com/offdarecord/tScore/issues/172)) ([de382ad](https://github.com/offdarecord/tScore/commit/de382ad638008d3bb25c9fe030e1ccd00dd2370b))
* pick a rider from the match list with the arrow keys ([#171](https://github.com/offdarecord/tScore/issues/171)) ([d5a4fea](https://github.com/offdarecord/tScore/commit/d5a4fea8ff0d8e193517ca77b8b24b00c1cfb551))
* set up a new card type from one photo of a blank card ([#190](https://github.com/offdarecord/tScore/issues/190)) ([f08fba7](https://github.com/offdarecord/tScore/commit/f08fba726c1bd86617a5d2abca4d81ff9023059d))
* taught and imported card types can be used at the scan desk, several per event ([#188](https://github.com/offdarecord/tScore/issues/188)) ([4504e51](https://github.com/offdarecord/tScore/commit/4504e514f6ff0d5f99fa7db858302bfca52c916b))
* the Test trial kit comes with observers and officials filled in ([#170](https://github.com/offdarecord/tScore/issues/170)) ([7183f5a](https://github.com/offdarecord/tScore/commit/7183f5a4c9074a62302a55fd86cba2289b786523))


### Fixed

* find a black column whose section numbers are large ([#184](https://github.com/offdarecord/tScore/issues/184)) ([ada659d](https://github.com/offdarecord/tScore/commit/ada659d49a37becb6b8fc01ff67f07000c6ee584))
* keep live event files out of OneDrive and other synced folders ([#176](https://github.com/offdarecord/tScore/issues/176)) ([23f6bed](https://github.com/offdarecord/tScore/commit/23f6bedb7b66a9dff6e98c76619cd6fb4aa7a63b))
* line the teach-a-card guides up on the card, and warn when they don't ([#185](https://github.com/offdarecord/tScore/issues/185)) ([6941a38](https://github.com/offdarecord/tScore/commit/6941a384393e5634b30ccc515168253f5b27a9c2))
* live scores class tabs switch class, and every page fits the screen ([#175](https://github.com/offdarecord/tScore/issues/175)) ([19a21d3](https://github.com/offdarecord/tScore/commit/19a21d3621e66ffc35bd4526fe044378044eb8c8))
* make adding marked cards a straight path, and keep taking one out on step 7 ([#183](https://github.com/offdarecord/tScore/issues/183)) ([bcc552c](https://github.com/offdarecord/tScore/commit/bcc552cd65a8d5b860f89da1ad95a17facd4386e))
* make the All events back button look and sit the same on every screen ([#173](https://github.com/offdarecord/tScore/issues/173)) ([89407f2](https://github.com/offdarecord/tScore/commit/89407f21ad986530dff2133ce066cc14ec7efd54))

## [0.8.1](https://github.com/offdarecord/tScore/compare/v0.8.0...v0.8.1) (2026-11-27)


### Added

* show update progress in the app, and a Check for updates button ([#140](https://github.com/offdarecord/tScore/issues/140)) ([5903899](https://github.com/offdarecord/tScore/commit/5903899df66c7dfff9bc2c506793f7c5dad37a27))
* the rider-list format and a sample CSV, available offline ([#143](https://github.com/offdarecord/tScore/issues/143)) ([9210c1d](https://github.com/offdarecord/tScore/commit/9210c1d90afb4bdcaf35e0d2a30e5b77dc0168b9))


### Fixed

* the log can't go missing, and About can show the log folder ([#141](https://github.com/offdarecord/tScore/issues/141)) ([fbbb9fa](https://github.com/offdarecord/tScore/commit/fbbb9fa59e4c389557197ba38d8b2cb2d271e4d3))

## [0.8.0](https://github.com/offdarecord/tScore/compare/v0.7.1...v0.8.0) (2026-11-26)


### Added

* "results brought to you by tScore" credit on results PDFs and the big screen ([#119](https://github.com/offdarecord/tScore/issues/119)) ([43cd68d](https://github.com/offdarecord/tScore/commit/43cd68dc97a4b1983cb6e6ea7aee8e4fb8ad9922))
* a downloadable test trial kit, and a check against its answer key ([#102](https://github.com/offdarecord/tScore/issues/102)) ([34797d1](https://github.com/offdarecord/tScore/commit/34797d1e1405f821248a190dcb1a23014acf9994))
* a Teach a card wizard so a club can describe its own scorecard ([#136](https://github.com/offdarecord/tScore/issues/136)) ([f09ac42](https://github.com/offdarecord/tScore/commit/f09ac4215aeccc052a7254b455e185ad6a33abc4))
* card profiles describe marking style, correction rules, locator and trust level ([#128](https://github.com/offdarecord/tScore/issues/128)) ([e3915ec](https://github.com/offdarecord/tScore/commit/e3915ecebcc75b222cf20cd44b0df9889738e4bc))
* card reader reads marks as change from a blank card ([#133](https://github.com/offdarecord/tScore/issues/133)) ([e868e02](https://github.com/offdarecord/tScore/commit/e868e028c67c92d5fae589b38422c78517a460af))
* error messages and the rest of core's wording from the message file ([#118](https://github.com/offdarecord/tScore/issues/118)) ([a841e91](https://github.com/offdarecord/tScore/commit/a841e91a8a0572cb18e27bcf7ee4ee244df2ad94))
* event setup and riders wording from the message file ([#113](https://github.com/offdarecord/tScore/issues/113)) ([29baa0c](https://github.com/offdarecord/tScore/commit/29baa0cbce4a7a8e39361272440ce28a473f4809))
* event-day screens' wording from the message file ([#114](https://github.com/offdarecord/tScore/issues/114)) ([94ef887](https://github.com/offdarecord/tScore/commit/94ef887cb2a96aefb6c68a03473c47a81bcbfb1b))
* macOS beta: an unsigned Mac app for Apple silicon and Intel ([#127](https://github.com/offdarecord/tScore/issues/127)) ([61a9258](https://github.com/offdarecord/tScore/commit/61a9258a6495823f0a1ac9aa0aa85ba0d3e00529))
* main-process wording and core results phrases from the message file ([#117](https://github.com/offdarecord/tScore/issues/117)) ([5f77366](https://github.com/offdarecord/tScore/commit/5f77366ea0e1bc4111d7057d731f5532f7ccacfe))
* manage events, and tidy up old ones: remove card scans or delete the event ([#100](https://github.com/offdarecord/tScore/issues/100)) ([dfbbfb9](https://github.com/offdarecord/tScore/commit/dfbbfb9473b48c3545edb1e33e7b2858e7361b9d))
* observer and section names, and a thank-you block on the results PDF ([#103](https://github.com/offdarecord/tScore/issues/103)) ([10328bf](https://github.com/offdarecord/tScore/commit/10328bff73c39f41069e34ce97eef71b21377ebc))
* organising club's logo in event setup, results PDF and big screen ([#120](https://github.com/offdarecord/tScore/issues/120)) ([50083cd](https://github.com/offdarecord/tScore/commit/50083cd4e82985da37fa685cf9f5838a82c20e52))
* results, series, labels, manage events and the rest from the message file ([#115](https://github.com/offdarecord/tScore/issues/115)) ([7977ccc](https://github.com/offdarecord/tScore/commit/7977ccc7ad3275e5cc02c6a3d6b81d0a5098eb1a))
* screens' wording from one message file, starting with home, navigation and help ([#112](https://github.com/offdarecord/tScore/issues/112)) ([5251e72](https://github.com/offdarecord/tScore/commit/5251e7263c7ba27ddbc24cba68f7bf4345f848cd))
* series matches riders by licence number, then by name ([#132](https://github.com/offdarecord/tScore/issues/132)) ([95b4104](https://github.com/offdarecord/tScore/commit/95b41042bc308245798c7bfe6f5bb5415747dbb4))
* share and import card profiles as .tscore-card files ([#134](https://github.com/offdarecord/tScore/issues/134)) ([6ac3c8b](https://github.com/offdarecord/tScore/commit/6ac3c8bcea6e9b275153686d1b6153774b4c2a93))
* tScore icon for the website's browser tab and bookmarks ([#121](https://github.com/offdarecord/tScore/issues/121)) ([e951276](https://github.com/offdarecord/tScore/commit/e9512760fa25248be4f76f1e59771ec300c80625))

## [0.7.1](https://github.com/offdarecord/tScore/compare/v0.7.0...v0.7.1) (2026-11-25)


### Added

* a bit of humour on the About screen ([#86](https://github.com/offdarecord/tScore/issues/86)) ([3252e5a](https://github.com/offdarecord/tScore/commit/3252e5aa98f05b06bcf04d5f8f83a007a8a0294d))
* find the rider by number or name on the scan desk ([#89](https://github.com/offdarecord/tScore/issues/89)) ([189d0b8](https://github.com/offdarecord/tScore/commit/189d0b8f4ecded1347f3ba4a1f6022e8cf9a3f5b))
* link to manual entry from the bottom of the review queue ([#85](https://github.com/offdarecord/tScore/issues/85)) ([655700c](https://github.com/offdarecord/tScore/commit/655700cf53afc9f1926243a6c07849821bc998f4))
* mark required fields with a red asterisk, and hide the session column ([#90](https://github.com/offdarecord/tScore/issues/90)) ([8450a4f](https://github.com/offdarecord/tScore/commit/8450a4f090740b2ce0459439523902ffe1fb1a68))


### Fixed

* esc closes help from its button, and no longer closes live scores ([#82](https://github.com/offdarecord/tScore/issues/82)) ([5d00ad6](https://github.com/offdarecord/tScore/commit/5d00ad6b01024f9b0b512a1b16e03dfe52e31610))
* label the riders' status column DNS / DNF ([#84](https://github.com/offdarecord/tScore/issues/84)) ([311bf16](https://github.com/offdarecord/tScore/commit/311bf16ddc13d3170acc6cc8641fc9bab32b9c61))
* the scan desk saves each card once ([#91](https://github.com/offdarecord/tScore/issues/91)) ([2d935d8](https://github.com/offdarecord/tScore/commit/2d935d894e9a71831d6e8f81c95dd3b61caf6b73))

## [0.7.0](https://github.com/offdarecord/tScore/compare/v0.6.0...v0.7.0) (2026-11-25)

### Added

* **Card scanning (first version: please try it, and tell us how it goes).** Put each card on a black mat under a USB document camera. Clear cards are saved by themselves, with a photo. Anything unclear (a missed hole, two holes, a torn hole) goes to the new **Review queue** with its photo, where you pick the score. A card with a printed label is matched by its QR code; for others, type the rider number. No camera yet? **Practice card** shows how it works. ([#72](https://github.com/offdarecord/tScore/issues/72), [#73](https://github.com/offdarecord/tScore/issues/73))
* **Live scores on a big screen.** Results → **Show live scores** opens a full-screen page on a TV or monitor plugged into the laptop. It updates as cards come in and moves through the classes by itself. ([#68](https://github.com/offdarecord/tScore/issues/68))
* **Event and sponsor logos** on the results PDF and the big screen, chosen on Event setup. ([#69](https://github.com/offdarecord/tScore/issues/69))
* **Series points.** Home → **Series points** adds up a series from each round's final results, with your club's points scale, best-rounds rule and tie rule. Save it as a PDF or CSV. ([#71](https://github.com/offdarecord/tScore/issues/71))
* **Move an event to another laptop.** Event setup → **Save a copy for another laptop…** saves the whole event, card photos included, as one file; **Open event file…** on the other laptop checks it and opens it. ([#67](https://github.com/offdarecord/tScore/issues/67))
* **Dark mode.** Light / Dark / Match Windows at the top of the screen, for dim clubrooms and early starts. Printouts stay light. ([#66](https://github.com/offdarecord/tScore/issues/66))
* **Suggest a feature** on the About screen: a few questions, then email, copy or save your idea. No GitHub account needed, and it works offline. ([#70](https://github.com/offdarecord/tScore/issues/70))

### Fixed

* A card typed in for an earlier event day now gets a hand-in time on that day, not today. ([#77](https://github.com/offdarecord/tScore/issues/77))
* Shorter, clearer help under **Leave out minders** and **Lap 1 starts**. ([#51](https://github.com/offdarecord/tScore/issues/51), [#63](https://github.com/offdarecord/tScore/issues/63))

### Event files

Events opened or created with 0.7.0 can't be opened by earlier versions (they can now hold logos). Update every laptop you use for an event to 0.7.0.

### Good to know

The installer isn't signed yet, so Windows may still say **Windows protected your PC**: choose **More info**, then **Run anyway**.

## [0.6.0](https://github.com/offdarecord/tScore/compare/v0.5.0...v0.6.0) (2026-11-24)


### Added

* automatic backups, a second copy on a USB stick, and restore from backup ([#46](https://github.com/offdarecord/tScore/issues/46)) ([7f4caaa](https://github.com/offdarecord/tScore/commit/7f4caaac1f40ff101e5bf1cb14f6b64545102b71))
* correct a rider's name, club and machine on the Riders screen ([#38](https://github.com/offdarecord/tScore/issues/38)) ([9aff1b4](https://github.com/offdarecord/tScore/commit/9aff1b47df1e95515d91f945260f682597d810d0))
* late entry on the Riders screen ([#44](https://github.com/offdarecord/tScore/issues/44)) ([622a2af](https://github.com/offdarecord/tScore/commit/622a2af0f1310b6381849ebb0d29ed006a71fc65))
* mark results final, reopen with a reason, and revise; close the event ([#45](https://github.com/offdarecord/tScore/issues/45)) ([4e2fd9d](https://github.com/offdarecord/tScore/commit/4e2fd9d6fe604cf0f8f9cf9ff039eaea64084544))
* pre-event check, for arrival at the venue ([#47](https://github.com/offdarecord/tScore/issues/47)) ([ac31685](https://github.com/offdarecord/tScore/commit/ac31685c7f62dd8a645529ab1cc809b35e849ee0))
* progress and still-on-course screens, with overdue riders and Mark DNF ([#42](https://github.com/offdarecord/tScore/issues/42)) ([4977dcb](https://github.com/offdarecord/tScore/commit/4977dcbfa27dadcf67eb3a4d9db816b685afd636))


### Fixed

* help text under every field, rider count after a late entry, and leave out minders ([#50](https://github.com/offdarecord/tScore/issues/50)) ([703180c](https://github.com/offdarecord/tScore/commit/703180c68b171ec8e6f4bf91544851f0bf6ae9dd))
* make the sidebar's section headings read as structure, not pages ([#41](https://github.com/offdarecord/tScore/issues/41)) ([f5ebeb3](https://github.com/offdarecord/tScore/commit/f5ebeb3a69b615903574e3906bf2a45c251ef16e))
* no commas in the Manual entry score hint, and line up the time box ([#40](https://github.com/offdarecord/tScore/issues/40)) ([ee0e5c8](https://github.com/offdarecord/tScore/commit/ee0e5c87d0f0360b6c823823c51954cca012476d))

## [0.5.0](https://github.com/offdarecord/tScore/compare/v0.4.0...v0.5.0) (2026-11-24)


### Added

* card labels, saved as a Word document with QR codes ([#33](https://github.com/offdarecord/tScore/issues/33)) ([826509b](https://github.com/offdarecord/tScore/commit/826509bd6f09e3cac274a41626a6ecad26be3ea3))
* results screen, with PDF and CSV ([#30](https://github.com/offdarecord/tScore/issues/30)) ([557bb1f](https://github.com/offdarecord/tScore/commit/557bb1f30e15a6879f3dc3124e85da31f4808e12))
* type cards in by hand on Manual entry, with edits and penalties ([#28](https://github.com/offdarecord/tScore/issues/28)) ([07fcfd2](https://github.com/offdarecord/tScore/commit/07fcfd2d6da8d0aef2b020aa2857a82ba9e85b1e))


### Fixed

* keep the diagnostic log working, and name the wrong entry file ([#36](https://github.com/offdarecord/tScore/issues/36)) ([d1c6270](https://github.com/offdarecord/tScore/commit/d1c62700faf67563d52af52a28f11910025abcc7))
* line up the event setup boxes when a field has help text ([#34](https://github.com/offdarecord/tScore/issues/34)) ([43c09e6](https://github.com/offdarecord/tScore/commit/43c09e68dccb67e98f87feaad215c10f01406d92))
* say "competition status" instead of "tier" everywhere ([#35](https://github.com/offdarecord/tScore/issues/35)) ([b310173](https://github.com/offdarecord/tScore/commit/b310173fc9f48c2481d9d00c9cc7d17305b49f40))

## [0.4.0](https://github.com/offdarecord/tScore/compare/v0.3.0...v0.4.0) (2026-11-23)


### Added

* give tScore its own app icon ([#23](https://github.com/offdarecord/tScore/issues/23)) ([dcf866c](https://github.com/offdarecord/tScore/commit/dcf866c82926108df2b34a10c60622667214e819))
* import riders from Entryplace, Ridernet and tScore rider lists ([#21](https://github.com/offdarecord/tScore/issues/21)) ([a016f71](https://github.com/offdarecord/tScore/commit/a016f71258e0ad38f68717a8347e5d8bef432be7))

## [0.3.0](https://github.com/offdarecord/tScore/compare/v0.2.0...v0.3.0) (2026-11-23)


### Added

* create, open and set up events in the app ([#19](https://github.com/offdarecord/tScore/issues/19)) ([07919c0](https://github.com/offdarecord/tScore/commit/07919c04ec61835c62097fc5841bdfa425b694ac))
* event store, one SQLite file per event with append-only scores ([#17](https://github.com/offdarecord/tScore/issues/17)) ([0d97f0a](https://github.com/offdarecord/tScore/commit/0d97f0a2aac948a954abc07b968f88d954cfbf77))


### Fixed

* explain why New event and Open event can't be used yet ([#11](https://github.com/offdarecord/tScore/issues/11)) ([08c63f0](https://github.com/offdarecord/tScore/commit/08c63f0663524a3b5e610e37bdd7ba5928e02ea0))
* never publish non-competitive scores, and list non-starters with their group ([#16](https://github.com/offdarecord/tScore/issues/16)) ([c1baecc](https://github.com/offdarecord/tScore/commit/c1baeccc202a9f4aaaa096303a691e83af61b0d0))
* order DNF riders by cleans, as past club results do ([#13](https://github.com/offdarecord/tScore/issues/13)) ([06c5440](https://github.com/offdarecord/tScore/commit/06c5440b2543764b6efa0651372d2f1f32e8c1ea))

## [0.2.0](https://github.com/offdarecord/tScore/compare/v0.1.0...v0.2.0) (2026-11-22)

> tScore is still in early development and not ready for events. This release adds the scoring rules behind the scenes; there are no new screens yet.

### Added

* **Results are worked out automatically.** tScore now adds up lap, day and event totals and places riders in each class. Ties are split by most cleans, then most 1s, 2s and 3s, then fewest 5s, then a ride-off. It also handles:
  * gate trials;
  * No award and Non-competitive riders;
  * DNF and DNS;
  * penalties;
  * sections dropped part-way through an event;
  * riders entered in two classes;
  * sidecars.

  Results stay "provisional" until every card is in and checked. ([#9](https://github.com/offdarecord/tScore/issues/9))

### Event files

* **Junior classes.** An event setup can now mark a class as junior, which is used to show junior riders' surnames as an initial in published results. Classes with "Junior", "Youth", "Boys" or "Girls" in their name count as junior unless marked otherwise. Setup files from 0.1.0 still open unchanged.

## 0.1.0 (2026-11-22)


### Added

* event setup and results file formats (draft) ([#4](https://github.com/offdarecord/tScore/issues/4)) ([2c76371](https://github.com/offdarecord/tScore/commit/2c76371246893823c2a7651367530701d3503aa0))

## Changelog

All notable changes to tScore are recorded here. This file is maintained by
[release-please](https://github.com/googleapis/release-please) from pull request titles, then
reworded for volunteers before each release.

Sections: **Added**, **Changed**, **Fixed**, plus **Event files** (schema version, migrations)
and **Results format** (`tscore.results/n`) whenever those change.
