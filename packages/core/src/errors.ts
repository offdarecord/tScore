/**
 * The error catalogue (ADR 0012): every problem tScore shows the desk, with a public code, what it
 * means and what to do. It generates the guide's error-code page (`docs/guide/errors.md`,
 * `npm run gen:errors`), and the app links each error message to its entry there.
 *
 * Code throws errors with short internal names (`STORE_DAMAGED`); the desk sees the public code
 * (`TS-DB-003`). Several internal names can share one public code when the advice is the same.
 * Public codes never change meaning once released; retire a code rather than reuse it.
 */

export interface ErrorEntry {
  /** `TS-<AREA>-<NNN>`, shown to the desk and in support requests. */
  readonly code: string;
  /** Short heading, in the desk's words. */
  readonly title: string;
  /** What has happened, plainly. */
  readonly meaning: string;
  /** What to do next. */
  readonly fix: string;
  /** The internal names that show this code. */
  readonly internal: readonly string[];
}

/** The areas, in the order the guide lists them. */
export const ERROR_AREAS = [
  { area: 'APP', name: 'General' },
  { area: 'DB', name: 'Event files' },
  { area: 'SET', name: 'Event setup' },
  { area: 'RID', name: 'Riders' },
  { area: 'IMP', name: 'Importing entries' },
  { area: 'CARD', name: 'Cards and scores' },
  { area: 'RES', name: 'Results and penalties' },
  { area: 'LBL', name: 'Card labels' },
  { area: 'SER', name: 'Series points' },
] as const;

const ISSUES = 'https://github.com/offdarecord/tScore/issues';

export const ERROR_CATALOGUE: readonly ErrorEntry[] = [
  // General
  {
    code: 'TS-APP-001',
    title: 'Something went wrong',
    meaning:
      "tScore hit a problem it doesn't have a plain message for. Everything saved before it happened is still saved.",
    fix:
      `Try again. If it happens again, close tScore and open it again. If it keeps happening, ` +
      `tell the maintainers at <${ISSUES}>: say what you were doing, give the code, and attach ` +
      `the log file: About → Open folder beside Log opens its folder (it holds rider numbers, never names).`,
    internal: ['APP_UNEXPECTED'],
  },
  {
    code: 'TS-APP-002',
    title: 'Something on the form is missing',
    meaning: "A box was left empty or a choice wasn't made, so nothing was saved.",
    fix: 'The message says which box. Fill it in and try again.',
    internal: ['APP_BAD_REQUEST'],
  },
  {
    code: 'TS-APP-003',
    title: 'No event is open',
    meaning:
      "The screen needed an open event, but none is open, or the event file doesn't hold one.",
    fix:
      'Choose **All events** and open the event again. If the event file itself has no event in ' +
      'it, it is damaged: restore it from a backup (see [Backups and restore](backups.md)).',
    internal: ['APP_NO_EVENT', 'STORE_NO_EVENT'],
  },
  {
    code: 'TS-APP-004',
    title: "That event isn't in the recent list",
    meaning: 'The event was removed from the list on the home screen, or moved.',
    fix: 'Choose **Open event file…** and find the event file (`event.sqlite`) in its folder.',
    internal: ['APP_NOT_RECENT'],
  },
  {
    code: 'TS-APP-005',
    title: "Couldn't open the file",
    meaning:
      "Windows couldn't open the saved file (for example a results PDF) in its usual program.",
    fix:
      'The file is saved. Open it from its folder, or install a program for that kind of file ' +
      '(a PDF reader for PDFs).',
    internal: ['APP_OPEN_FAILED'],
  },
  {
    code: 'TS-APP-006',
    title: "Couldn't save the file",
    meaning:
      "Windows wouldn't let tScore write the file there (the folder may be read-only, full or gone).",
    fix: 'Choose another folder, such as Documents, and save again.',
    internal: ['APP_SAVE_FAILED'],
  },
  {
    code: 'TS-APP-007',
    title: "That isn't a Test trial answer key",
    meaning:
      "Check a test trial needs the `answer-key.json` file from the Test trial kit, and the file chosen isn't one.",
    fix: 'Choose `answer-key.json` from the unzipped Test trial kit (download it from the latest release).',
    internal: ['APP_NOT_A_KEY'],
  },

  // Event files
  {
    code: 'TS-DB-001',
    title: 'No tScore event in this folder',
    meaning: "The folder or file chosen isn't a tScore event.",
    fix:
      'Each event has its own folder with an `event.sqlite` file in it. Choose that file. Events ' +
      'are kept in `Documents\\tScore` unless they were saved somewhere else.',
    internal: ['STORE_NOT_AN_EVENT'],
  },
  {
    code: 'TS-DB-002',
    title: 'Saved by a newer tScore',
    meaning:
      "The event was saved by a newer version of tScore. Opening it in this version could lose data, so tScore won't.",
    fix: 'Update tScore on this laptop (see [Getting started](getting-started.md)), then open the event.',
    internal: ['STORE_NEWER_FILE'],
  },
  {
    code: 'TS-DB-003',
    title: 'The event file is damaged',
    meaning:
      'The event file failed its check when it was opened, so tScore stopped before using it.',
    fix: 'Restore the event from its latest backup (see [Backups and restore](backups.md)).',
    internal: ['STORE_DAMAGED'],
  },
  {
    code: 'TS-DB-004',
    title: 'The folder for a new event must be empty',
    meaning: 'A new event needs a folder of its own, and the one chosen already has files in it.',
    fix: 'Choose a new, empty folder, or let tScore make one in its events folder (shown at the foot of the home screen).',
    internal: ['STORE_FOLDER_NOT_EMPTY'],
  },
  {
    code: 'TS-DB-005',
    title: "That copy of the event can't be opened",
    meaning:
      "The file saved to move an event to another laptop isn't complete or has been damaged (for example the USB stick was pulled out while it was saving), or it isn't a tScore event file.",
    fix: 'On the first laptop, choose **Save as one file…** under **Share or move this event** again, wait for "Saved and checked", then open the new copy (see [Share or move this event](backups.md#share-or-move-this-event)).',
    internal: ['STORE_MOVE_FILE'],
  },
  {
    code: 'TS-DB-006',
    title: 'Type the event code to delete it',
    meaning:
      "Deleting an event needs its code typed in, so nobody deletes the wrong one by accident. What was typed doesn't match.",
    fix: 'Type the code shown in the message (for example `ECT`), then choose **Delete** again.',
    internal: ['STORE_CONFIRM_CODE'],
  },
  {
    code: 'TS-DB-007',
    title: "That event can't be tidied while it's open",
    meaning:
      "Card scans can't be removed, and an event can't be deleted, while it's the open event.",
    fix: 'Close the event (**← All events**), then use **Manage events** on the home screen.',
    internal: ['STORE_EVENT_OPEN'],
  },
  {
    code: 'TS-DB-008',
    title: "That folder isn't one of this laptop's events",
    meaning:
      "Manage events only tidies event folders it lists: ones in tScore's events folder or on the recent list. The folder may have been moved or deleted since the list was shown.",
    fix: 'Close **Manage events** and open it again to refresh the list.',
    internal: ['STORE_NOT_MANAGED'],
  },
  {
    code: 'TS-DB-009',
    title: "Events can't be moved while one is open",
    meaning:
      'Moving events out of a synced folder (such as OneDrive) copies and checks each event file, so no event may be open while it happens.',
    fix: 'Close the event (**← All events**), then choose **Move events** on **Manage events**.',
    internal: ['STORE_MOVE_WHILE_OPEN'],
  },
  {
    code: 'TS-DB-010',
    title: "The events weren't moved",
    meaning:
      "An event couldn't be copied out of the synced folder, or its copy didn't pass its check (the message says which). Every copy made was removed again, so all the events are still where they were and nothing was lost.",
    fix: 'Keep scoring as you are: the events still open from where they were. Try **Move events** on **Manage events** again later (if the synced folder keeps files only online, let them download first). If it keeps failing, send the log to the maintainers (see [Saving and backup](backups.md)).',
    internal: ['STORE_EVENTS_NOT_MOVED'],
  },
  {
    code: 'TS-DB-011',
    title: 'That file is too big to be a tScore event',
    meaning:
      'An event saved as one file (`.tscore`) can hold up to 2 GB, enough for 250 riders over 3 days of 5 laps with a photo of every card. This one holds more than that, or a single file inside it is far bigger than any card photo, so tScore refused it before opening it. Nothing on this laptop was changed.',
    fix: "Check it's the right file. If it is, ask for a new copy, saved with **Save as one file…** on the laptop it came from (see [Share or move this event](backups.md#share-or-move-this-event)).",
    internal: ['STORE_MOVE_TOO_BIG'],
  },
  {
    code: 'TS-DB-012',
    title: 'This event is too big to save as one file',
    meaning:
      'One file can hold up to 2 GB and 10,000 files, with no photo or other file over 25 MB, so that any laptop can open it. This event has more. The event itself is fine: keep scoring, and its backups still work.',
    fix: "If the message names a file, something that isn't tScore's was probably put in the event's folder: move it out and try again. Otherwise the card photos take the space: close the event, choose **Remove card scans…** for it on **Manage events** (a small copy of each card is kept), then save it as one file from there.",
    internal: ['STORE_MOVE_TOO_BIG_TO_SAVE'],
  },

  // Event setup
  {
    code: 'TS-SET-001',
    title: "The event setup isn't valid",
    meaning:
      "Something in Event setup is missing or contradicts something else, so it wasn't saved.",
    fix: 'Each problem is marked on the Event setup screen. Fix those, then save again.',
    internal: ['STORE_BAD_SETUP'],
  },
  {
    code: 'TS-SET-002',
    title: 'That class has riders',
    meaning: "A class can't be removed or renamed while riders are entered in it.",
    fix: 'On **Riders**, move its riders to another class first, then change the class.',
    internal: ['STORE_CLASS_IN_USE'],
  },
  {
    code: 'TS-SET-003',
    title: 'Cards already use that section',
    meaning:
      "A section can't be taken away from a class while a card already in has scores for it. (Laps can be lowered after cards are in: see Calling an event early, in Event day.)",
    fix: 'Check the setup is right. If the card is wrong, correct it on **Manual entry** first, then change the setup.',
    internal: ['STORE_CARD_IN_USE'],
  },
  {
    code: 'TS-SET-004',
    title: 'A day has no date',
    meaning: 'Every day of the event needs a date before results can be worked out.',
    fix: 'Set the date for each day in **Event setup**.',
    internal: ['STORE_NO_DATE'],
  },
  {
    code: 'TS-SET-005',
    title: "That picture can't be a logo",
    meaning: 'Logos must be PNG or JPEG pictures.',
    fix: 'Save the logo as a PNG or JPEG (most image programs can), then choose it again.',
    internal: ['STORE_LOGO_TYPE'],
  },
  {
    code: 'TS-SET-006',
    title: 'That logo is too big',
    meaning: 'Logos can be up to 1 MB each, so backups and the results PDF stay small.',
    fix: 'Save a smaller copy (about 1000 pixels wide is plenty for print), then choose it again.',
    internal: ['STORE_LOGO_SIZE'],
  },
  {
    code: 'TS-SET-007',
    title: 'Too many sponsor logos',
    meaning: 'The results have room for up to 8 sponsor logos.',
    fix: 'Remove one before adding another.',
    internal: ['STORE_LOGO_COUNT'],
  },
  {
    code: 'TS-SET-008',
    title: 'Say why the laps are changing',
    meaning:
      'Cards are already in for laps this change takes away, so tScore needs to know whether the event was called early or the setup was wrong.',
    fix: 'Save **Event setup** again and answer the question about the laps.',
    internal: ['STORE_SHORTEN_UNCONFIRMED'],
  },
  {
    code: 'TS-SET-009',
    title: "The type of trial can't change now",
    meaning:
      'Cards are already in. The same holes in a card mean different scores in a normal trial and a gate trial, so changing the type would change every result.',
    fix: 'Put **Type of trial** back as it was, then save. If the type really is wrong, make a new event with the right one and enter the cards again.',
    internal: ['STORE_TRIAL_TYPE_LOCKED'],
  },

  // Riders
  {
    code: 'TS-RID-001',
    title: 'That rider number is taken',
    meaning:
      'Each number belongs to one rider for the whole event, and this one is already in use.',
    fix: 'Use another number. **Late entry…** shows the next free one.',
    internal: ['STORE_DUPLICATE_RIDER', 'APP_NUMBER_TAKEN'],
  },
  {
    code: 'TS-RID-002',
    title: 'No rider with that number',
    meaning: "There's no rider entered with the number given.",
    fix: 'Check the number on the card or list. If they are new, add them on **Riders** with **Late entry…**.',
    internal: ['STORE_NO_RIDER'],
  },
  {
    code: 'TS-RID-003',
    title: 'A rider detail is missing or too long',
    meaning:
      'A rider needs a first name or a surname, and names, clubs and machines have a length limit.',
    fix: 'The message says which detail. Shorten or fill it in, then save again.',
    internal: ['STORE_BAD_NAME', 'STORE_BAD_CLUB', 'STORE_BAD_MACHINE'],
  },
  {
    code: 'TS-RID-004',
    title: 'No class with that name',
    meaning: "The class given isn't one of the event's classes.",
    fix: 'Choose a class from the list, or add the class in **Event setup** first.',
    internal: ['STORE_NO_CLASS'],
  },
  {
    code: 'TS-RID-005',
    title: 'A rider must be in one or two classes',
    meaning: 'Each rider rides one class, and can also enter a second class with the same number.',
    fix: 'Choose one class, or two at most.',
    internal: ['STORE_CLASS_COUNT'],
  },
  {
    code: 'TS-RID-006',
    title: "Choose the days they didn't finish",
    meaning:
      "On an event of more than one day, a rider marked Did not finish needs at least one of the event's days they didn't finish.",
    fix: "On **Riders**, choose **Change**, tick each day they didn't finish under **Riding status**, then save.",
    internal: ['STORE_BAD_DNF_DAYS'],
  },

  // Importing entries
  {
    code: 'TS-IMP-001',
    title: 'Not a spreadsheet',
    meaning: 'An entry list must be an Excel workbook (.xlsx or .xls) or a CSV file.',
    fix: 'Download the entry list again from the entry system as Excel or CSV, and choose that file.',
    internal: ['STORE_ENTRY_FILE_TYPE'],
  },
  {
    code: 'TS-IMP-002',
    title: "That file couldn't be found",
    meaning:
      'The file was moved, renamed or deleted after it was chosen, or is on a USB stick that was taken out.',
    fix: 'Choose the file again from where it is now.',
    internal: ['STORE_ENTRY_FILE_MISSING'],
  },
  {
    code: 'TS-IMP-003',
    title: 'That file is too big to be an entry list',
    meaning: 'The file is far bigger than any entry list, so it is probably the wrong file.',
    fix: 'Check you chose the entry list export, not another file.',
    internal: ['STORE_ENTRY_FILE_TOO_BIG'],
  },
  {
    code: 'TS-IMP-004',
    title: "That file couldn't be read",
    meaning: "tScore couldn't read the file as a spreadsheet. Often it is still open in Excel.",
    fix: 'If the file is open in Excel, save it, close Excel and try again. Otherwise download it again.',
    internal: ['STORE_ENTRY_FILE_UNREADABLE'],
  },
  {
    code: 'TS-IMP-005',
    title: "tScore doesn't recognise this file",
    meaning:
      "The spreadsheet isn't an Entryplace or Ridernet export, or a list in the tScore rider-list format.",
    fix:
      'Download the riders export from the entry system again, unchanged. For any other list, ' +
      'copy it into the tScore rider-list format (see [tScore rider list](before-the-event.md#tscore-rider-list)).',
    internal: ['IMPORT_UNKNOWN_FORMAT'],
  },
  {
    code: 'TS-IMP-006',
    title: 'That is a different export',
    meaning:
      'tScore recognised the file, but it is another report from the entry system, not the riders export.',
    fix: 'The message names the file to choose instead. Download that one and import it.',
    internal: ['IMPORT_OTHER_EXPORT'],
  },
  {
    code: 'TS-IMP-007',
    title: 'A column is missing',
    meaning: 'The entry list is missing a column tScore needs: first name, surname or class.',
    fix: "Download the export again without removing columns. Don't edit it in Excel before importing.",
    internal: ['IMPORT_MISSING_COLUMN'],
  },
  {
    code: 'TS-IMP-008',
    title: 'Some choices still need a decision',
    meaning:
      "Someone in the list is entered in more than one class, and which class they ride hasn't been decided yet.",
    fix: 'Work through the items marked on the import screen, then choose **Import** again.',
    internal: ['APP_IMPORT_NOT_READY'],
  },
  {
    code: 'TS-IMP-009',
    title: 'Choose the entry list again',
    meaning:
      'tScore no longer has the list that was being imported, for example after switching events.',
    fix: 'On **Riders**, choose **Import from entry list…** and pick the file again.',
    internal: ['APP_NO_ENTRY_LIST'],
  },
  {
    code: 'TS-IMP-010',
    title: "That isn't a results file",
    meaning:
      "**Import a results file…** reads results saved in the Trial Result Protocol (a JSON file whose protocol is `trials-result/0.1`). This file isn't one, or couldn't be read.",
    fix: 'Choose the results file again. Results sheets saved as PDF or spreadsheets need converting to the protocol first.',
    internal: ['IMPORT_NOT_RESULTS_FILE'],
  },
  {
    code: 'TS-IMP-011',
    title: "That results file can't be imported",
    meaning:
      "The results file holds something tScore can't keep as an event, such as totals without each section's score, timed tests, teams, or a missed section for a finisher. The message lists each problem.",
    fix: 'Nothing was saved. If the file can be corrected, correct it and import it again. See [Import a results file](results.md#import-a-results-file).',
    internal: ['IMPORT_RESULTS_FILE'],
  },
  {
    code: 'TS-IMP-012',
    title: "This copy of tScore can't connect to Entry Place",
    meaning:
      'Importing from Entry Place needs a copy of tScore downloaded from its releases page. Copies built from the source code, and copies made by other people, leave it out.',
    fix: 'Install tScore from its [releases page](https://github.com/offdarecord/tScore/releases), or download the riders export from Entry Place and choose **Import from entry list…**.',
    internal: ['ENTRY_PLACE_NOT_SET_UP'],
  },
  {
    code: 'TS-IMP-013',
    title: "Signing in to Entry Place didn't finish",
    meaning:
      "The browser didn't come back to tScore with a sign-in: it was closed, the sign-in was refused, or it took longer than 5 minutes.",
    fix: 'Choose **Sign in to Entry Place** again and finish signing in in the browser. If another program is using the same connection, close it and try again.',
    internal: ['ENTRY_PLACE_SIGN_IN_FAILED'],
  },
  {
    code: 'TS-IMP-014',
    title: 'Sign in to Entry Place again',
    meaning:
      "Entry Place no longer accepts this laptop's sign-in, for example after a long time unused or a sign-out elsewhere.",
    fix: 'Choose **Sign in to Entry Place** and sign in again. Nothing in the event has changed.',
    internal: ['ENTRY_PLACE_SIGNED_OUT'],
  },
  {
    code: 'TS-IMP-015',
    title: "Can't reach Entry Place",
    meaning: "tScore couldn't connect to Entry Place. This laptop may have no internet.",
    fix: 'Connect to the internet and try again. Without one, download the riders export from Entry Place on another device and choose **Import from entry list…**.',
    internal: ['ENTRY_PLACE_NO_SIGNAL'],
  },
  {
    code: 'TS-IMP-016',
    title: "Entry Place isn't answering",
    meaning: 'Entry Place is busy or down for the moment.',
    fix: 'Try again in a few minutes, or download the riders export and choose **Import from entry list…**.',
    internal: ['ENTRY_PLACE_UNAVAILABLE'],
  },
  {
    code: 'TS-IMP-017',
    title: "This sign-in can't see that event",
    meaning:
      "The person signed in to Entry Place doesn't run that club's events, or Entry Place no longer has the event.",
    fix: "Sign out, then sign in as someone who runs the club's events in Entry Place. Or ask them for the riders export.",
    internal: ['ENTRY_PLACE_NOT_ALLOWED', 'ENTRY_PLACE_NOT_FOUND'],
  },
  {
    code: 'TS-IMP-018',
    title: "Entry Place sent something tScore doesn't understand",
    meaning: "Entry Place's answer wasn't in the form tScore expects, so nothing was imported.",
    fix: `Use the riders export and **Import from entry list…** for now, and tell the maintainers at <${ISSUES}> with the code.`,
    internal: ['ENTRY_PLACE_BAD_ANSWER'],
  },

  // Cards and scores
  {
    code: 'TS-CARD-001',
    title: 'That card is already in',
    meaning: 'A card for this rider, day and lap has already been entered.',
    fix: 'Check the rider number and lap on the card. To change the scores, open the card and edit it instead.',
    internal: ['STORE_DUPLICATE_CARD'],
  },
  {
    code: 'TS-CARD-002',
    title: 'No card yet',
    meaning: "There's no card in for this rider, day and lap, so there is nothing to change.",
    fix: 'Enter the card first.',
    internal: ['STORE_NO_CARD'],
  },
  {
    code: 'TS-CARD-003',
    title: "The number of scores doesn't match",
    meaning: "The card has a different number of scores from the sections the rider's class rides.",
    fix: "Check every section has a score. If the class's sections are wrong, fix them in **Event setup**.",
    internal: ['STORE_WRONG_SECTION_COUNT'],
  },
  {
    code: 'TS-CARD-004',
    title: "That isn't a score",
    meaning: "A section has a value the event's scoring doesn't allow.",
    fix: 'The message lists the scores allowed. Correct that section.',
    internal: ['STORE_BAD_SCORE'],
  },
  {
    code: 'TS-CARD-005',
    title: "The rider's class doesn't ride that day",
    meaning: "The day given isn't one the rider's class rides.",
    fix: "Check the day on the card, and the class's days in **Event setup**.",
    internal: ['STORE_NO_DAY'],
  },
  {
    code: 'TS-CARD-006',
    title: 'No such lap',
    meaning: "The lap given is more than the rider's class rides that day.",
    fix: "Check the lap on the card, and the class's laps in **Event setup**.",
    internal: ['STORE_NO_LAP'],
  },
  {
    code: 'TS-CARD-007',
    title: "That section isn't on this card",
    meaning: "The section given is more than the rider's class rides.",
    fix: 'Check the section number.',
    internal: ['STORE_NO_SECTION'],
  },
  {
    code: 'TS-CARD-008',
    title: "That isn't a time",
    meaning: "A time couldn't be understood.",
    fix: 'Type the time as hours and minutes, for example 09:30.',
    internal: ['STORE_BAD_TIME'],
  },
  {
    code: 'TS-CARD-009',
    title: "That isn't a card profile tScore can use",
    meaning:
      "The file chosen isn't a `.tscore-card` file, or it's damaged or incomplete, or it was changed after it was saved. The message says what's wrong with it. Nothing was imported.",
    fix: 'Ask whoever sent it to share the card type again from tScore (**Card types**, then **Share…** on its menu) and send the new file. Open it straight from the email or USB stick, without changing it.',
    internal: ['CARD_SHARE_BAD_FILE'],
  },
  {
    code: 'TS-CARD-010',
    title: 'That card type is built into tScore',
    meaning:
      'The file is for a card type that already comes with tScore. A built-in card type is never replaced by a file, so nothing was imported.',
    fix: 'Nothing to do: choose the built-in card type. If its readings look wrong, tell the maintainers.',
    internal: ['CARD_SHARE_BUILT_IN'],
  },
  {
    code: 'TS-CARD-011',
    title: "The card type isn't finished",
    meaning:
      'Something the card type needs is missing, so it was not saved. The message says what is missing.',
    fix: 'Go back to the step the message names, fill it in, then save again.',
    internal: ['APP_CARD_TYPE_INCOMPLETE'],
  },
  {
    code: 'TS-CARD-012',
    title: "The blank card's picture couldn't be kept",
    meaning:
      "tScore couldn't turn the blank card's picture into a file to keep with the card type, so the card type was not saved.",
    fix: 'Choose save again. If it happens again, take the picture of the blank card again, or close tScore, open it again and start the card type again.',
    internal: ['APP_BLANK_PICTURE'],
  },
  {
    code: 'TS-CARD-013',
    title: 'That lap was cancelled',
    meaning:
      "The event was shortened in **Event setup**, so this lap no longer counts for the rider's class. The card wasn't saved.",
    fix: 'Keep the paper card for the clerk. If the lap should count, set the laps back in **Event setup**.',
    internal: ['STORE_LAP_CANCELLED'],
  },
  {
    code: 'TS-CARD-014',
    title: "That card isn't waiting in the Review queue",
    meaning:
      'Only a card with a section still to decide can be discarded and scanned again. This one has every score, so it is settled.',
    fix: 'To change a settled card, open it on **Manual entry** and edit it.',
    internal: ['STORE_NOT_IN_REVIEW'],
  },
  {
    code: 'TS-CARD-015',
    title: 'That card was changed since it was scanned',
    meaning:
      "The scan desk's **Undo** only takes back a card as the desk saved it. This card has been changed since, on **Manual entry**, in the **Review queue** or by a correction, so it wasn't undone.",
    fix: 'Open the card on **Manual entry** and change it there.',
    internal: ['STORE_NOT_AS_SCANNED'],
  },
  {
    code: 'TS-CARD-017',
    title: 'That card was changed since the Review queue saved it',
    meaning:
      "The Review queue's **Undo** only takes back a card as the queue left it. This card has been changed since, on **Manual entry**, by a correction or by scanning it again, so it wasn't undone.",
    fix: 'Open the card on **Manual entry** and change it there.',
    internal: ['STORE_NOT_AS_REVIEWED'],
  },
  {
    code: 'TS-CARD-019',
    title: 'Say why the card is coming out',
    meaning:
      'Removing a card on **Manual entry** needs a reason (wrong rider, wrong lap or day, entered twice, or something else), so the record shows why it went. With "Something else", say what.',
    fix: 'Choose a reason, then choose **Remove card** again.',
    internal: ['STORE_NEED_REMOVE_REASON'],
  },
  {
    code: 'TS-CARD-020',
    title: "That card can't be put back",
    meaning:
      '**Put back** only returns a removed card while its lap is still empty. A card for that lap has been scanned or typed since, so the removed one stays out.',
    fix: 'Compare the two on **Manual entry** and edit the card that is in, if it needs it.',
    internal: ['STORE_NOT_REMOVED'],
  },
  {
    code: 'TS-CARD-021',
    title: 'That card was changed since it was typed in',
    meaning:
      "**Undo** straight after a save on **Manual entry** only takes back a card as it was typed. This card has been changed since, so it wasn't undone.",
    fix: 'Find the card under **Earlier cards** on **Manual entry**, then edit it or choose **Remove this card…**.',
    internal: ['STORE_NOT_AS_TYPED'],
  },
  {
    code: 'TS-CARD-016',
    title: "Automatic saving couldn't be changed",
    meaning:
      'Automatic saving at the scan desk is either on or off, with a delay of 0 to 10 whole seconds. The setting asked for was outside that, so it was left as it was.',
    fix: 'Choose a delay from 0 to 10 seconds under **Automatic saving** on the Scan desk.',
    internal: ['STORE_BAD_AUTO_SAVING'],
  },
  {
    code: 'TS-CARD-018',
    title: 'tScore reads punched cards only',
    meaning:
      "The card type is marked with a pen (a hole made with a pen, or an ink mark). The scan desk can't read pen marks reliably, so tScore no longer adds such card types. Nothing was imported.",
    fix: "Type these cards in on **Manual entry**. If the club's observers can punch their cards instead, set the card type up again from a blank card.",
    internal: ['CARD_SHARE_PEN_MARKED'],
  },

  // Results and penalties
  {
    code: 'TS-RES-001',
    title: 'Results are final',
    meaning: 'Results have been marked final, so nothing that changes them can be saved.',
    fix:
      'To correct something, reopen the results on **Results** with a reason, make the change, then ' +
      'mark them final again (see [Results](results.md#reopen-to-correct-something)).',
    internal: ['STORE_RESULTS_FINAL'],
  },
  {
    code: 'TS-RES-002',
    title: "The results aren't final",
    meaning: 'This needs final results, and they are still provisional.',
    fix: 'Mark the results final on **Results** first.',
    internal: ['STORE_NOT_FINAL'],
  },
  {
    code: 'TS-RES-003',
    title: 'No results yet',
    meaning: 'There are no results to mark final, because no cards are in.',
    fix: 'Enter the cards first.',
    internal: ['APP_RESULTS_INCOMPLETE'],
  },
  {
    code: 'TS-RES-004',
    title: 'Say why',
    meaning: 'Reopening final results needs a reason, so the record shows why they changed.',
    fix: 'Type the reason, then choose **Reopen results** again.',
    internal: ['STORE_NEED_REASON'],
  },
  {
    code: 'TS-RES-005',
    title: 'The results changed',
    meaning:
      'Something changed the results while this was being done, for example on another screen.',
    fix: 'Look at the results again, then try again.',
    internal: ['STORE_REVISION_CHANGED'],
  },
  {
    code: 'TS-RES-006',
    title: 'No such revision',
    meaning: "That version of the final results doesn't exist.",
    fix: 'Choose a revision from the list on **Results**.',
    internal: ['STORE_NO_REVISION'],
  },
  {
    code: 'TS-RES-007',
    title: 'That penalty is not in force',
    meaning: 'The penalty was already removed.',
    fix: 'Nothing to do. The list of penalties shows the ones in force.',
    internal: ['STORE_NO_PENALTY'],
  },
  {
    code: 'TS-RES-008',
    title: 'Say what the penalty is for',
    meaning:
      'A penalty with the reason "Other" needs a note, so the results can say what it was for.',
    fix: 'Type a short note, then add the penalty again.',
    internal: ['APP_PENALTY_NOTE'],
  },
  {
    code: 'TS-RES-009',
    title: 'That note is too long',
    meaning: 'A note on the results can be up to 500 characters.',
    fix: 'Shorten the note, then save it again.',
    internal: ['STORE_NOTE_TOO_LONG'],
  },
  {
    code: 'TS-RES-010',
    title: 'No rider score sheets to print',
    meaning:
      "With the choices made, there's no rider to print a score sheet for: no rider in the class " +
      'has a card in yet, or the rider is in no scored class.',
    fix: 'Check the class or the rider number, and that their cards are in (see [Results](results.md#rider-score-sheets)).',
    internal: ['APP_NO_SHEETS'],
  },
  {
    code: 'TS-RES-011',
    title: 'A ride-off is needed',
    meaning:
      'Riders on a podium place (1st to 3rd) are still level after every count-back: the same ' +
      'total and the same number of 0s, 1s, 2s, 3s and 5s. Results wait until the place is decided.',
    fix:
      'Hold the ride-off, then choose **Record ride-off** in the red box on **Results**. If the ' +
      'club decides not to hold one, choose **Leave place shared** and say why (see ' +
      '[Results](results.md#ride-offs)).',
    internal: ['APP_RIDE_OFF_NEEDED'],
  },
  {
    code: 'TS-RES-012',
    title: 'Say how the ride-off was decided',
    meaning:
      'A ride-off result, or a place left shared, needs a reason, so the record shows how the ' +
      'place was decided.',
    fix: 'Type how the ride-off was decided (or why the place is shared), then save again.',
    internal: ['STORE_RIDE_OFF_REASON'],
  },
  {
    code: 'TS-RES-013',
    title: "Those riders aren't level any more",
    meaning:
      'The ride-off was for riders who are no longer level on a podium place, for example because ' +
      'a score was corrected while the box was open.',
    fix: 'Look at the results again. The red box on **Results** lists the ride-offs still needed.',
    internal: ['APP_RIDE_OFF_NOT_TIED', 'STORE_RIDE_OFF_BAD'],
  },
  {
    code: 'TS-RES-014',
    title: "Couldn't save results to that folder",
    meaning:
      "tScore couldn't make the results folder, or write a file in it: the folder may be " +
      'read-only, on a USB stick that was taken out, or a file in it may be open in another ' +
      'program (such as a PDF viewer).',
    fix:
      'Close any results file that is open, then save again. If it still fails, choose **Change…** ' +
      'and save to another folder, such as Documents.',
    internal: ['APP_RESULTS_FOLDER'],
  },
  {
    code: 'TS-RES-015',
    title: 'The disk filled up while saving results',
    meaning:
      'The laptop or USB stick ran out of space part-way through. The files written before it ' +
      'filled up are kept; the rest are not saved.',
    fix:
      'Free some space (empty the Recycle Bin or Trash, or remove old card scans on **Manage events**), or ' +
      'choose **Change…** and save to a drive with more room, then save again.',
    internal: ['APP_DISK_FULL'],
  },
  {
    code: 'TS-RES-016',
    title: "Couldn't draw the class pictures",
    meaning:
      "The laptop's graphics couldn't draw the class pictures (PNG) for sharing in chats. The " +
      'files saved before the pictures are kept; the ones after them were not saved.',
    fix:
      'Choose **Choose what to save**, untick **Pictures**, then save again: everything else is ' +
      "saved. Updating the laptop's graphics driver may let the pictures work too. Tell the " +
      'maintainers, with the log file, so it can be fixed.',
    internal: ['APP_PICTURES_FAILED'],
  },
  {
    code: 'TS-RES-017',
    title: 'That message is too long for the big screen',
    meaning:
      'A message on the live big screen can be up to 90 characters, so it can be read from ' +
      'across the room.',
    fix: 'Shorten the message, then choose **Show message** again.',
    internal: ['STORE_LIVE_MESSAGE_TOO_LONG'],
  },
  {
    code: 'TS-RES-018',
    title: 'tScore is still saving results',
    meaning:
      'Results are saved one folder at a time, and the last **Save results…** is still going.',
    fix: 'Wait for it to finish, or choose **Stop**, then save again. What it has written is kept.',
    internal: ['APP_SAVE_RUNNING'],
  },

  // Card labels
  {
    code: 'TS-LBL-001',
    title: 'No labels to print',
    meaning: 'With the settings chosen, there are no riders to print labels for.',
    fix: 'Check the riders are entered and the classes or numbers chosen include them.',
    internal: ['APP_NO_LABELS'],
  },

  // Series points
  {
    code: 'TS-SER-001',
    title: 'The series needs a name',
    meaning: 'A series is saved under its name, so it needs one.',
    fix: 'Type a name, for example "Winter Series 2027", then save again.',
    internal: ['STORE_SERIES_NAME'],
  },
  {
    code: 'TS-SER-002',
    title: "That series isn't on this laptop any more",
    meaning: 'The series file was deleted or moved while the screen was open.',
    fix: 'Go back to **Series points** and choose it again, or make it again.',
    internal: ['APP_NO_SERIES'],
  },
  {
    code: 'TS-SER-003',
    title: "Those two classes can't be counted as one",
    meaning:
      'One round ran both classes side by side, so each has its own places and its own winner. Counted as one class, that round would have two winners.',
    fix: "Leave the two classes apart in the series. If a round's class name was simply wrong, the club can correct it in that round and send it again.",
    internal: ['APP_SERIES_CLASS_CLASH'],
  },
];

const GENERAL: ErrorEntry = ERROR_CATALOGUE.find((e) => e.code === 'TS-APP-001') as ErrorEntry;
const BY_INTERNAL = new Map(ERROR_CATALOGUE.flatMap((e) => e.internal.map((i) => [i, e] as const)));

/** The catalogue entry for an internal error name; the general one if it isn't listed. */
export function errorEntry(internal: string): ErrorEntry {
  return BY_INTERNAL.get(internal) ?? GENERAL;
}

/** The public code (`TS-…`) for an internal error name. */
export function publicErrorCode(internal: string): string {
  return errorEntry(internal).code;
}

/** The entry for a public code, if there is one. */
export function errorByCode(code: string): ErrorEntry | undefined {
  return ERROR_CATALOGUE.find((e) => e.code === code);
}

/** The heading anchor of a code on the error-code page (GitHub's own heading ids). */
export function errorAnchor(code: string): string {
  return code.toLowerCase();
}

/**
 * One language's wording for the error-code page (#310), kept in `docs/guide/<lang>/errors.json`
 * and turned into `docs/guide/<lang>/errors.md` by `npm run gen:errors`. Codes and their order
 * always come from the catalogue; an entry not translated yet shows in English.
 */
export interface ErrorPageText {
  /** The page's heading, e.g. "Códigos de error". */
  readonly title: string;
  /** Paragraphs under the heading (Markdown), each one string. */
  readonly intro: readonly string[];
  /** "What to do", as the button on an error message says it. */
  readonly whatToDo: string;
  /** Each area's heading, by area (APP, DB…). */
  readonly areas: Readonly<Partial<Record<string, string>>>;
  /** Each code's wording, and the English it was translated from (`errorFingerprint`). */
  readonly codes: Readonly<
    Partial<Record<string, { title: string; meaning: string; fix: string; from: string }>>
  >;
}

/**
 * A short fingerprint of some English text (FNV-1a, 32 bits: enough to notice a change). A
 * translation records the fingerprint of the English it was made from, so
 * `check:translations` can list the ones whose English has changed since (#310). Line endings
 * don't count.
 */
export function translationFingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (const ch of text.replace(/\r\n/g, '\n')) {
    h ^= ch.codePointAt(0) ?? 0;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** The fingerprint of a code's English wording, which its translation records as `from`. */
export function errorFingerprint(e: Pick<ErrorEntry, 'title' | 'meaning' | 'fix'>): string {
  return translationFingerprint([e.title, e.meaning, e.fix].join('\n'));
}

/** A heading's id as GitHub makes it from English words ("Event files" → "event-files"). */
const headingId = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s/g, '-');

/**
 * `docs/guide/errors.md`, generated from the catalogue; with `text`, the page in another
 * language (`docs/guide/<lang>/errors.md`), keeping the English heading ids.
 */
export function renderErrorCatalogue(text?: ErrorPageText): string {
  const id = (english: string) => (text ? ` <a id="${headingId(english)}"></a>` : '');
  const out = [
    text
      ? '<!-- Generated from packages/core/src/errors.ts and errors.json beside it by `npm run gen:errors`. Do not edit: translate errors.json. -->'
      : '<!-- Generated from packages/core/src/errors.ts by `npm run gen:errors`. Do not edit. -->',
    '',
    `# ${text?.title ?? 'Error codes'}${id('Error codes')}`,
    '',
    ...(text
      ? text.intro.flatMap((p) => [p, ''])
      : [
          'When tScore shows a problem, the message ends with a code like **TS-DB-003**. Find the code',
          'below to see what it means and what to do. In tScore, choose **What to do** on the message to',
          'come straight here.',
          '',
          'If a problem keeps happening, see [Troubleshooting](troubleshooting.md).',
          '',
        ]),
  ];
  const whatToDo = text?.whatToDo ?? 'What to do';
  for (const { area, name } of ERROR_AREAS) {
    out.push(`## ${text?.areas[area] ?? name}${id(name)}`, '');
    for (const e of ERROR_CATALOGUE.filter((x) => x.code.split('-')[1] === area)) {
      const w = text?.codes[e.code] ?? e;
      out.push(
        `### ${e.code}`,
        '',
        `**${w.title}.** ${w.meaning}`,
        '',
        `**${whatToDo}:** ${w.fix}`,
        '',
      );
    }
  }
  return out.join('\n');
}
