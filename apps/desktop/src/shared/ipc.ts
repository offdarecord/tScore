/**
 * The typed bridge between the renderer and the main process.
 *
 * Every channel is listed here; the preload exposes only these, and the main process
 * validates the sender of every message. Add a channel here first, then implement it.
 */
import type {
  CardCredit,
  CardSetupReading,
  ClassNote,
  CardProfile,
  EntryList,
  EntryPlaceEvent,
  StartingCardTypes,
  EntryStatus,
  EventSetup,
  ImportChoices,
  LabelLayout,
  LabelLayoutChoice,
  LabelSkip,
  Results,
  RideOffDecision,
  RideOffTie,
  ScanStats,
  CompetitionStatus,
  SeriesRules,
  SeriesTally,
  SectionRule,
  Lap2Start,
  ValidationIssue,
  TestTrialCheck,
  UnreadReading,
} from '@tscore/core';

export const IPC = {
  appInfo: 'app:info',
  welcomeState: 'welcome:state',
  closeWelcome: 'welcome:close',
  stopTestTrialReminder: 'welcome:no-reminder',
  closePlaceHowTo: 'welcome:place-how-to',
  languageChoice: 'language:choice',
  chooseLanguage: 'language:choose',
  screenSize: 'screen-size:choice',
  chooseScreenSize: 'screen-size:choose',
  openPlace: 'app:open-place',
  openLicences: 'app:open-licences',
  listSeries: 'series:list',
  newSeries: 'series:new',
  seriesView: 'series:view',
  updateSeries: 'series:update',
  addSeriesRoundFile: 'series:add-round-file',
  deleteSeries: 'series:delete',
  exportSeries: 'series:export',
  emailSuggestion: 'suggest:email',
  copySuggestion: 'suggest:copy',
  saveSuggestion: 'suggest:save',
  cardProfiles: 'card-profiles:list',
  startingCardTypes: 'card-profiles:starting',
  cardProfileImage: 'card-profiles:image',
  importCardProfile: 'card-profiles:import',
  saveTaughtCard: 'card-profiles:teach-save',
  renameCardType: 'card-profiles:rename',
  saveCardShare: 'card-profiles:share-save',
  emailCardShare: 'card-profiles:share-email',
  showCardShareFile: 'card-profiles:share-show',
  copyContactEmail: 'card-profiles:copy-address',
  keepSetupPhoto: 'card-setup:keep',
  saveSetupPhoto: 'card-setup:save',
  cameraStarted: 'camera:started',
  cameraSetupEvent: 'camera:setup-event',
  cameraFound: 'camera:found',
  deskCutOffRun: 'scan:cut-off-run',
  deskDamagedFrames: 'scan:damaged-frames',
  deskSway: 'scan:sway',
  deskLight: 'scan:light',
  rendererError: 'app:screen-error',
  cameraTrackEvent: 'camera:track-event',
  cameraLightAdjusted: 'camera:light-adjusted',
  saveTestCard: 'camera:save-test-card',
  saveProblemReport: 'app:save-problem-report',
  shareServices: 'app:share-services',
  recentEvents: 'events:recent',
  createEvent: 'events:create',
  createEventFromList: 'events:create-from-list',
  openEventFile: 'events:open-file',
  openRecentEvent: 'events:open-recent',
  forgetEvent: 'events:forget',
  moveOffer: 'events:move-offer',
  moveEvents: 'events:move',
  moveNotNow: 'events:move-not-now',
  manageEvents: 'manage:list',
  removeCardScans: 'manage:remove-scans',
  deleteEvents: 'manage:delete',
  saveEventCopy: 'manage:save-copy',
  showEventFolder: 'manage:show-folder',
  keepEvent: 'manage:keep',
  remindTidyLater: 'manage:remind-later',
  currentEvent: 'event:current',
  updateSetup: 'event:update-setup',
  closeEvent: 'event:close',
  riders: 'event:riders',
  updateRider: 'event:update-rider',
  classChange: 'event:class-change',
  addLateEntry: 'event:add-late-entry',
  saveSampleRiderList: 'riders:save-sample',
  chooseEntryList: 'import:choose-file',
  entryPlaceState: 'entry-place:state',
  entryPlaceSignIn: 'entry-place:sign-in',
  entryPlaceCancelSignIn: 'entry-place:cancel-sign-in',
  entryPlaceSignOut: 'entry-place:sign-out',
  entryPlaceEvents: 'entry-place:events',
  entryPlaceEntrants: 'entry-place:entrants',
  importRiders: 'import:riders',
  cardDesk: 'cards:desk',
  scanStats: 'cards:scan-stats',
  saveCard: 'cards:save',
  saveScan: 'scan:save',
  keepUnreadCard: 'scan:keep-unread',
  reviewQueue: 'scan:review',
  reviewedCards: 'scan:reviewed',
  cardImage: 'scan:image',
  decideScores: 'scan:decide',
  discardCard: 'scan:discard',
  undoScan: 'scan:undo',
  undoTyped: 'cards:undo',
  removeCard: 'cards:remove',
  restoreCard: 'cards:restore',
  undoReview: 'scan:undo-review',
  setAutoSaving: 'scan:auto-saving',
  addPenalty: 'penalties:add',
  removePenalty: 'penalties:remove',
  results: 'results:view',
  checkTestTrial: 'results:check-test-trial',
  saveResultsPlan: 'results:save-plan',
  chooseResultsFolder: 'results:choose-folder',
  saveResults: 'results:save',
  stopSavingResults: 'results:save-stop',
  openResultsFolder: 'results:open-folder',
  saveResultsProgress: 'results:save-progress',
  riderSheetsPlan: 'results:rider-sheets-plan',
  saveRiderSheets: 'results:rider-sheets-save',
  openExport: 'results:open-export',
  backupStatus: 'backup:status',
  openBackupFolder: 'backup:open-folder',
  backupNow: 'backup:now',
  chooseBackupPlace: 'backup:choose-place',
  clearBackupPlace: 'backup:clear-place',
  setBackupPhotos: 'backup:photos',
  restoreFromBackup: 'backup:restore',
  importResultsFile: 'events:import-results-file',
  saveForMove: 'event:save-for-move',
  showSavedFile: 'event:show-saved-file',
  preEventCheck: 'check:pre-event',
  markFinal: 'results:mark-final',
  reopenResults: 'results:reopen',
  setupChanges: 'event:setup-changes',
  setClassNote: 'results:class-note',
  setCalledEarly: 'results:called-early',
  recordRideOff: 'results:ride-off',
  clearRideOff: 'results:ride-off-undo',
  liveScores: 'live:scores',
  liveMessage: 'live:message',
  setLiveMessage: 'live:set-message',
  logos: 'logos:list',
  chooseLogo: 'logos:choose',
  removeLogo: 'logos:remove',
  dropLogo: 'logos:drop',
  moveLogo: 'logos:move',
  showLiveScores: 'live:show',
  closeLiveScores: 'live:close',
  liveWindowState: 'live:state',
  toggleLiveFullScreen: 'live:fullscreen',
  labels: 'labels:view',
  saveLabels: 'labels:save',
  saveLabelTestPage: 'labels:save-test-page',
  setLabelOffset: 'labels:set-offset',
  course: 'course:view',
  updateStatus: 'updates:status',
  checkForUpdates: 'updates:check',
  /** Restart onto a downloaded update (#250). */
  restartToUpdate: 'updates:restart',
  /** Main → renderer: the update status changed. */
  updateStatusChanged: 'updates:changed',
  /** A screen has unsaved changes, so closing the window asks first (#152). */
  setUnsaved: 'window:set-unsaved',
  /** Close the desk window after the unsaved-changes question was answered. */
  closeWindow: 'window:close',
  /** Main → renderer: the window is being closed while a screen has unsaved changes. */
  closeRequested: 'window:close-requested',
  /** Main → renderer: how many cards wait in the open event's Review queue (#201). */
  reviewCountChanged: 'scan:review-count',
} as const;

/** One lap on the Progress grid. */
export type CourseLap =
  /** unscored: in as a card the scan desk couldn't read, no score entered yet (#207). */
  | { readonly kind: 'in'; readonly total: number | null; readonly unscored?: true }
  | { readonly kind: 'due' | 'overdue' | 'dnf' | 'dns' | 'not_ridden' };

/** Progress and Still on course for one day, at the laptop's time. */
export interface CourseView {
  readonly day: number;
  readonly days: readonly number[];
  /** The day's lap 1 start (HH:MM), if set. */
  readonly startTime?: string;
  /** The start has passed (or there's no start time). */
  readonly started: boolean;
  /** When this was worked out (ISO). */
  readonly now: string;
  readonly marginMinutes: number;
  readonly mostLaps: number;
  readonly counts: {
    readonly cardsIn: number;
    readonly cardsExpected: number;
    readonly out: number;
    readonly waiting: number;
    readonly in: number;
    readonly overdue: number;
    readonly dnf: number;
    readonly dns: number;
  };
  /** Average lap per class, in minutes. */
  readonly averageLap: Readonly<Record<string, number>>;
  readonly riders: readonly {
    readonly number: number;
    readonly name: string;
    readonly className: string;
    readonly state: 'waiting' | 'out' | 'in' | 'dnf' | 'dns' | 'not_riding';
    readonly laps: number;
    readonly total: number;
    readonly lapStates: readonly CourseLap[];
    readonly lastCard?: { readonly lap: number; readonly at: string };
    readonly minutesOut?: number;
    readonly overdue?: {
      readonly lap: number;
      readonly minutes: number;
      readonly averageLap: number;
    };
    /** Cards the last hand-in brought, when more than one. */
    readonly carrying?: number;
    /** No card in on any day yet, so the desk may mark them DNS as well as DNF. */
    readonly noCards?: true;
  }[];
}

/** Which card labels to print. */
export interface LabelRequest {
  readonly layout: LabelLayoutChoice;
  /** First position on the first sheet, from 1. */
  readonly start: number;
  readonly qr: boolean;
  /** Print minders' labels too (off by default: minders are left out). */
  readonly minders: boolean;
  /** Everyone, only labels not printed yet (late entries, added laps), or one rider. */
  readonly which: 'all' | 'unprinted' | { readonly rider: number };
}

/** Printer alignment for this laptop, in mm: + moves right / down. */
export interface LabelOffset {
  readonly x: number;
  readonly y: number;
}

/** One label as the preview draws it. */
export interface LabelPreview {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly lapText: string;
  readonly name: string;
  /** The name had to go down a size to fit. */
  readonly small: boolean;
  readonly classText: string;
  /** QR modules, a string of 0s and 1s per row (empty without QR codes). */
  readonly qr: readonly string[];
}

export interface LabelsView {
  readonly template: {
    readonly id: string;
    readonly name: string;
    readonly columns: number;
    readonly perSheet: number;
  };
  /** The layout used (auto resolved). */
  readonly layout: LabelLayout;
  readonly labels: number;
  readonly riders: number;
  readonly sheets: number;
  /** The first sheet's positions; null is left blank. */
  readonly firstSheet: readonly (LabelPreview | null)[];
  /** Riders who get no labels, and why. */
  readonly skipped: readonly (LabelSkip & { readonly name: string })[];
  /** Labels printed at least once, and labels the event needs that haven't been. */
  readonly printed: number;
  readonly notPrinted: number;
  readonly days: number;
  readonly offset: LabelOffset;
}

export type { LabelLayoutChoice };

/** One line of the pre-event check. */
export interface CheckItem {
  readonly id: 'setup' | 'riders' | 'labels' | 'clock' | 'backups' | 'synced';
  readonly state: 'ok' | 'warning' | 'problem' | 'info';
  readonly title: string;
  readonly detail: string;
  /** The screen that fixes it. */
  readonly fix?: 'setup' | 'riders' | 'labels' | 'backup';
  /** For the clock: the laptop's time when checked (ISO). */
  readonly clock?: string;
}

export interface PreEventCheck {
  readonly items: readonly CheckItem[];
  readonly summary: string;
  /** Nothing must be fixed first (warnings are allowed). */
  readonly ready: boolean;
  /** Card labels not printed yet: the event's side menu shows how many. */
  readonly labelsToPrint: number;
}

/** Backups of the open event, and the second place they're copied to (this laptop). */
export interface BackupStatus {
  /** Where the event is saved. */
  readonly folder: string;
  /** Backups in the event's backups folder. */
  readonly backups: number;
  /** The last backup this session made. */
  readonly lastAt?: string;
  /** A USB stick or another drive each backup is also copied to. */
  readonly secondPlace?: string;
  readonly secondPlaceAvailable?: boolean;
  /** The last backup couldn't be copied there. */
  readonly problem?: WordsRef;
  /**
   * When Documents is synced and events are kept out of it (#168): each backup is also copied
   * to this folder (Documents	Score backups), which the sync service keeps off this laptop.
   */
  readonly documentsCopy?: string;
  readonly documentsCopySyncedBy?: SyncService;
  /** The card photos are copied to every copy off this laptop too (off unless turned on). */
  readonly documentsCopyPhotos?: boolean;
  /** When a backup was last copied to the second place / Documents copy, this session (#307). */
  readonly secondLastAt?: string;
  readonly documentsLastAt?: string;
  /** Why the last copy there failed. */
  readonly secondProblem?: WordsRef;
  readonly documentsProblem?: WordsRef;
  /** When the event was last saved as one file, this session. */
  readonly savedAsFileAt?: string;
}

/** The backup places Event setup can open: automatic backups, the second copy, Documents. */
export type BackupFolder = 'backups' | 'second' | 'documents';

/** A service that keeps a folder in the cloud. */
export type SyncService = 'onedrive' | 'dropbox' | 'googleDrive' | 'icloud';

/** The one-time offer to move events out of a synced Documents folder (#168). */
export interface MoveOffer {
  /** Where they are now (Documents	Score). */
  readonly from: string;
  /** Where they'd go: where new events are saved. */
  readonly to: string;
  readonly events: number;
  readonly series: number;
  readonly syncedBy: SyncService;
}

/** What moving the events did. */
export interface MovedEventsInfo {
  readonly events: number;
  readonly series: number;
  readonly to: string;
  /** Old folders that couldn't be removed once their copy was in use: safe to delete. */
  readonly leftBehind: readonly string[];
}

export type ExportKind = 'pdf' | 'csv';
/**
 * One rider's score sheet, for a rider at the desk who asks (every rider's are saved with Save
 * results…, #551). `juniorInitials` shortens junior surnames to an initial, as on the results.
 */
export interface RiderSheetsRequest {
  readonly number: number;
  readonly juniorInitials?: boolean;
}

/**
 * What Save results… can save into one folder (#551), in the order they're written. `sheets`
 * is one PDF per rider, in a subfolder; `sheets-pdf` every rider in one PDF, to print; `csv`
 * the summary and sections CSVs; `results-file` the JSON results websites read.
 */
export const SAVE_RESULTS_ITEMS = [
  'pdf',
  'pdf-summary',
  'sheets-pdf',
  'sheets',
  'html',
  'html-summary',
  'pictures',
  'csv',
  'results-file',
] as const;
export type SaveResultsItem = (typeof SAVE_RESULTS_ITEMS)[number];

/** The items in the groups Choose what to save shows, as the folder holds them. */
export const SAVE_RESULTS_GROUPS: readonly {
  readonly id: 'pdfs' | 'sheets' | 'html' | 'pictures' | 'csv';
  readonly items: readonly SaveResultsItem[];
}[] = [
  { id: 'pdfs', items: ['pdf', 'pdf-summary', 'sheets-pdf'] },
  { id: 'sheets', items: ['sheets'] },
  { id: 'html', items: ['html', 'html-summary'] },
  { id: 'pictures', items: ['pictures'] },
  { id: 'csv', items: ['csv', 'results-file'] },
];

/** What Save results… would save, for its dialog. */
export interface SaveResultsPlan {
  /** Where: the event's exports folder, or the one last chosen with Change…. */
  readonly folder: string;
  /** The items chosen last time for this event; every item until one is unticked. */
  readonly items: readonly SaveResultsItem[];
  /** How many files each item makes (a rider sheet each, two CSVs …). */
  readonly files: Readonly<Record<SaveResultsItem, number>>;
  /** Cards still to come or scores undecided: the results say PROVISIONAL. */
  readonly provisional: boolean;
}

/** Save results… as the window asks: the folder must be the plan's, or one chosen with Change…. */
export interface SaveResultsRequest {
  readonly folder: string;
  readonly items: readonly SaveResultsItem[];
  readonly juniorInitials: boolean;
}

/** How far a save has got, sent while it runs. */
export interface SaveResultsProgress {
  readonly item: SaveResultsItem;
  /** Files written so far, of every file in the save. */
  readonly done: number;
  readonly of: number;
  /** Of this item's files (e.g. "Rider sheets: 34 of 84"). */
  readonly itemDone: number;
  readonly itemOf: number;
  /** Roughly how long is left, once it can be told; null before. */
  readonly secondsLeft: number | null;
}

/** What a save did. */
export interface SaveResultsDone {
  readonly folder: string;
  /** Stopped part-way: what's written stays. */
  readonly stopped: boolean;
  /** Files written, by group (`pdfs`, `sheets`, `csv`). */
  readonly written: Readonly<Record<string, number>>;
}

/** What a request for score sheets would print, shown before saving. */
export interface RiderSheetsPlan {
  readonly riders: number;
  readonly pages: number;
  readonly photos: number;
  /** Cards missing or scores undecided: every sheet says PROVISIONAL. */
  readonly provisional: boolean;
  /** For one rider: who, and what their sheet will show. */
  readonly rider?: {
    readonly number: number;
    readonly name: string;
    readonly className: string;
    /** "2nd", "NC", …; empty when not placed yet. */
    readonly place: string;
    readonly placed: number;
    readonly total: number | null;
    readonly cards: number;
    readonly expected: number;
    /** The class rides more than one day: laps are named "Day 1 lap 2". */
    readonly multiDay: boolean;
    /** Laps typed in, so their sheet has no photo there. */
    readonly byHand: readonly { readonly day: number; readonly lap: number }[];
    readonly nonCompetitive: boolean;
  };
}

/** Something stopping results being final (a card not in yet, or a score not decided). */
export interface ResultsGapInfo {
  readonly kind: 'missing_card' | 'undecided_score';
  readonly number: number;
  readonly className: string;
  readonly day: number;
  readonly lap: number;
  readonly section?: number;
}

/** Results as the Results screen shows them: full names (this laptop only). */
export interface ResultsView {
  readonly results: Results;
  readonly gaps: readonly ResultsGapInfo[];
  /** Classes whose surnames become an initial in anything saved to share, if the desk chooses. */
  readonly juniorClasses: readonly string[];
  /** The latest revision marked final, if any. Reopened: being corrected. */
  readonly final?: {
    readonly revision: number;
    readonly markedAt: string;
    readonly reopened: boolean;
    readonly reopenReason?: string;
  };
  /** The revision the next "mark final" makes. */
  readonly nextRevision: number;
  /** While reopened: the places that would change from the last final revision. */
  readonly changes?: readonly string[];
  /** Cards that went through the Review queue and are settled (#634). */
  readonly reviewed: number;
  /** Each class's note on the results, and whether it was called early (#164, #165). */
  readonly notes: readonly ClassNote[];
  /** Ride-offs (#437): podium places still level after every count-back. */
  readonly rideOffs: {
    /** Ties still to decide. Empty until every card is in and every score decided. */
    readonly needed: readonly RideOffTie[];
    /** Ride-offs recorded and places left shared, for ties that are still there. */
    readonly decided: readonly RideOffDecided[];
  };
}

/** A ride-off decision with the tie it decided: the place shared and the total (#437). */
export type RideOffDecided = RideOffDecision & Pick<RideOffTie, 'place' | 'total'>;

/** A ride-off to record (#437): its finishing order, winner first, or `null` to leave it shared. */
export interface RideOffChange {
  readonly className: string;
  readonly numbers: readonly number[];
  readonly order: readonly number[] | null;
  readonly reason: string;
}

/** A class and day whose laps a new setup lowers (#164). */
export interface LapChangeInfo {
  readonly className: string;
  readonly day: number;
  readonly fromLaps: number;
  /** 0 when the class no longer rides that day. */
  readonly toLaps: number;
  /** A card is in for this class on this day already: the desk says why. */
  readonly cardsIn: boolean;
  /** Cards for the laps taken away: kept, not counted. */
  readonly setAside: readonly { readonly number: number; readonly lap: number }[];
  /** Penalties given on the laps taken away: they still count until the desk moves them. */
  readonly penalties: readonly LapPenaltyInfo[];
}

/** A penalty given on one lap. */
export interface LapPenaltyInfo {
  readonly id: string;
  readonly number: number;
  readonly lap: number;
  readonly points: number;
  readonly reason: PenaltyReason;
}

/** What stops counting on one day when a rider changes class (#501). */
export interface ClassChangeDayInfo {
  readonly day: number;
  /** The new class's laps and sections that day; 0 when it doesn't ride that day. */
  readonly toLaps: number;
  readonly toSections: number;
  /** Laps with a card in that the new class doesn't ride. */
  readonly laps: readonly number[];
  /** Laps that still count, but whose card has scores past the new class's last section. */
  readonly cutLaps: readonly number[];
  /** Penalties on laps the new class doesn't ride: they still count until they are moved. */
  readonly penalties: readonly LapPenaltyInfo[];
}

/** Why laps are lowered after cards are in (#164). */
export interface ShortenChoice {
  readonly calledEarly: boolean;
  readonly reason?: string;
  /** Move penalties on the laps taken away to the last lap left that day. */
  readonly movePenalties?: boolean;
}

/** A change to a class's note (#165): text null goes back to tScore's suggested text. */
export interface ClassNoteUpdate {
  readonly text?: string | null;
  readonly basis?: string;
  readonly marker?: boolean;
}

/** A series on this laptop, for the list. */
export interface SeriesSummary {
  readonly file: string;
  readonly name: string;
  readonly rounds: number;
}

export interface SeriesRoundView {
  readonly round: number;
  readonly folder: string;
  readonly name: string;
  readonly code: string;
  readonly date?: string;
  /** Only final rounds count. */
  readonly state: 'final' | 'provisional' | 'reopened' | 'missing' | 'unreadable';
  readonly revision?: number;
}

export interface SeriesView {
  readonly file: string;
  readonly name: string;
  readonly rules: SeriesRules;
  readonly rounds: readonly SeriesRoundView[];
  /** A label per counted round, matching the tally's columns. */
  readonly roundLabels: readonly string[];
  readonly tally: SeriesTally;
  /** Rounds not counted yet, and why. */
  readonly notCounted: readonly string[];
  /** Every class name in the counted rounds, and what each counts as (#383). */
  readonly classes: readonly SeriesClassView[];
}

/** A class name in the series' counted rounds (#383). */
export interface SeriesClassView {
  readonly name: string;
  /** Round numbers it appears in. */
  readonly rounds: readonly number[];
  /** The class it counts as, if the keeper chose one. */
  readonly countsAs?: string;
  /** Set when that merge isn't applied: the round that ran both classes. */
  readonly refusedRound?: number;
}

export interface SeriesChange {
  readonly name?: string;
  readonly rules?: SeriesRules;
  /** Count one class as another (#383); `to: null` counts it as itself again. */
  readonly countAs?: { readonly from: string; readonly to: string | null };
  /**
   * "Same rider?" (#126): two riders' name keys in a class are the same rider or different
   * riders; `same: null` takes the answer back.
   */
  readonly rider?: {
    readonly class: string;
    readonly riders: readonly [string, string];
    readonly same: boolean | null;
  };
  /** An event folder from the recent list. */
  readonly addRound?: string;
  readonly removeRound?: string;
}

/** A card profile this laptop knows (issue #108). */
export interface CardProfileInfo {
  readonly profile: CardProfile;
  /** Shipped with tScore; otherwise imported or taught on this laptop. */
  readonly builtIn: boolean;
}

/** A blank card's picture, ready to show. */
export interface BlankImageView {
  readonly type: 'png' | 'jpg';
  /** A `data:` URL. */
  readonly url: string;
}

/** A `.tscore-card` file just saved to share. */
export interface CardShareSaved {
  readonly file: string;
  readonly fileName: string;
}

/** How a suggestion left tScore (never sent by tScore itself). */
/** What the card setup found on one photo (#193), kept in the JSON beside it. */
/** A camera started at the scan desk or in card setup (#237), for the log. */
export interface CameraStartedInfo {
  readonly camera: string;
  /** The picture as it arrives, before tScore turns it. */
  readonly delivered: { readonly width: number; readonly height: number };
  /** The camera's whole frame, from its capabilities, or null if it doesn't say. */
  readonly whole: { readonly width: number; readonly height: number } | null;
  readonly rotation: number;
  readonly cropped: boolean;
  /** A size gave a real picture (#273); if not, `delivered` is what the camera last sent. */
  readonly picture: boolean;
  /** The size asked for that was kept, e.g. `2592x1944`, or `default` for none. */
  readonly asked: string;
  /** The sizes tried first that gave no picture, largest first. */
  readonly failed: readonly string[];
  /**
   * The picture's shape against the size kept (#298): `turned` (being rotated) or `wrongShape`
   * (another shape, not a turn), which the desk explains.
   */
  readonly shape?: 'ok' | 'turned' | 'wrongShape';
  /** It was another shape, so the camera was opened once more asking for the size (#298). */
  readonly retried?: boolean;
}

/** Something done in Camera setup that the log should show (#296). */
/**
 * The desk's remembered camera, looked for among those listed (#324): matched by its USB id and
 * name after its deviceId changed, not listed, or more than one like it. Names and USB ids only.
 */
export interface CameraFoundInfo {
  readonly what: 'matched' | 'missing' | 'ambiguous';
  readonly camera: string;
  readonly usb: string | null;
  readonly listed: readonly { readonly name: string; readonly usb: string | null }[];
}

/**
 * The scan desk saw "card cut off" for a long run with nothing on the mat (#328): logged once,
 * with the picture's levels, to diagnose a light mat taken for a card's edge.
 */
export interface DeskCutOffRunInfo {
  readonly frames: number;
  readonly measures: { readonly mat: number; readonly paper: number; readonly matShare: number };
}

/**
 * Frames damaged on their way from the camera (#393), counted at the scan desk since it opened:
 * logged at the first, the 10th, the 100th…, and each time the desk says the picture is
 * breaking up, so a bad cable or port shows in the log and the problem report.
 */
export interface DeskDamagedFramesInfo {
  readonly damaged: number;
  readonly frames: number;
  readonly breakingUp: boolean;
}

/**
 * The camera swaying in the wind at the scan desk (#397), logged as each windy spell starts, so
 * windy conditions show in the problem report.
 */
export interface DeskSwayInfo {
  /** Frames that jumped, of the recent frames looked at. */
  readonly swayed: number;
  readonly frames: number;
  /** The most the picture shifted from one frame to the next, a share of its width. */
  readonly most: number;
  /** Frames left out of readings as blurred since the desk opened. */
  readonly blurred: number;
}

/**
 * The camera's picture ending (the camera unplugged, or taken by another app) or stopping and
 * starting again (`muted` / `unmuted`: no frames for a while), for the log (#413).
 */
export interface CameraTrackEventInfo {
  readonly camera: string;
  readonly what: 'ended' | 'muted' | 'unmuted';
}

/** An error on a screen (#413), for the log. Main keeps its name, message and where it was. */
export interface RendererErrorInfo {
  /** `error`: thrown and not caught; `rejection`: a promise failed unhandled; `react`: a screen. */
  readonly kind: 'error' | 'rejection' | 'react';
  /** Which window: the desk or the big screen. */
  readonly screen: string;
  readonly name: string;
  readonly message: string;
  readonly stack: string;
}

/** The camera settings the scan desk logs with its light: exposure, brightness, white balance. */
export const DESK_LIGHT_SETTINGS = [
  'exposureMode',
  'exposureTime',
  'exposureCompensation',
  'brightness',
  'contrast',
  'whiteBalanceMode',
  'colorTemperature',
  'frameRate',
] as const;

/** What a camera's control reaches: a range, or the modes it has. */
export type DeskLightRange =
  { readonly min: number; readonly max: number; readonly step?: number } | readonly string[];

/**
 * The camera's light at the scan desk, for the log: its exposure settings and how bright its
 * picture was since the last line, so flicker or exposure hunting shows in the problem report.
 * Logged when the desk starts, every two minutes, and when the settings change.
 */
export interface DeskLightInfo {
  readonly camera: string;
  readonly why: 'start' | 'every' | 'changed';
  /** "Adjust the camera for the light" is on. */
  readonly adjusting: boolean;
  /** From the camera's track: exposure, brightness, white balance, frame rate. */
  readonly settings: Readonly<Record<string, number | string>>;
  /**
   * When the desk starts: what the camera lets tScore change (#595), each a range or its modes.
   * A camera's own button may move its brightness without `settings` showing it.
   */
  readonly can?: Readonly<Record<string, DeskLightRange>>;
  readonly frames: number;
  /** The whole picture's mean grey level (0–255) since the last line. */
  readonly level: { readonly min: number; readonly mean: number; readonly max: number } | null;
  /** Still frames whose level jumped from the frame before, and the biggest jump. */
  readonly flickers: number;
  readonly biggestStep: number;
  readonly seconds: number;
  /** How fast the desk went over the same time: frames, cards saved and their times (ms). */
  readonly pace?: {
    readonly frames: number;
    readonly loopMs: { readonly mean: number; readonly max: number } | null;
    /** The part of each frame's time the screen's own thread was busy for. */
    readonly screenMs: { readonly mean: number; readonly max: number } | null;
    readonly slowFrames: number;
    readonly cards: number;
    readonly saveMs: { readonly mean: number; readonly max: number } | null;
    /** From a card's going to the desk being ready again; and cards swapped before it saw that. */
    readonly liftMs?: { readonly mean: number; readonly max: number } | null;
    readonly swaps?: number;
    /** How long the desk rested, what woke it, and cards it was slow to notice. */
    readonly rest?: {
      readonly restedMs: number;
      readonly woke: number;
      readonly missed: number;
      readonly stopped: boolean;
    };
  };
}

/** The scan desk adjusting the camera for the light (#326), for the log. */
export interface CameraLightInfo {
  readonly camera: string;
  /** `adjusted`: a control stepped; `button`: tScore's control is at its end. */
  readonly what: 'adjusted' | 'button';
  /** Cards too bright or too dark. */
  readonly why: 'bright' | 'dark';
  readonly control?: string;
  readonly from?: number;
  readonly to?: number;
  /** The last card's measures: paper level, and mat and column as shares of it. */
  readonly measures?: {
    readonly paper: number;
    readonly matShare: number;
    readonly columnShare: number | null;
  };
}

export interface CameraSetupEventInfo {
  readonly camera: string;
  /**
   * `reset`: put back on the camera's own settings; `restored`: a failed check left the camera as
   * it was; `dismissed`: the desk hid its Camera setup line (#297).
   */
  readonly what: 'reset' | 'restored' | 'dismissed';
}

export interface SuggestionSent {
  readonly via: 'email' | 'email-and-clipboard' | 'clipboard' | 'file' | 'none';
  readonly file?: string;
}

/** The big screen's content (see main/live.ts). */
export interface LiveScores {
  /** The event's results language (#310): the big screen shows its words in it. */
  readonly language: string;
  readonly results: Results;
  /** Expected cards not in yet. */
  readonly missingCards: number;
  /** The desk's message at the foot of every page (#567), or null for none. */
  readonly message: string | null;
  /** Data URIs. */
  readonly logos: {
    readonly event?: string;
    readonly club?: string;
    readonly sponsors: readonly string[];
  };
}

/** A logo on Event setup, with its picture as a data URI. */
export interface LogoView {
  readonly id: string;
  readonly role: 'event' | 'club' | 'sponsor';
  readonly uri: string;
  readonly bytes: number;
}

/** Whether the big-screen window is open, and whether it found a second screen. */
export interface LiveWindowState {
  readonly open: boolean;
  readonly secondScreen: boolean;
}

/** How large the screens are drawn on this laptop, smallest first. `fit`: to suit its screen. */
export const SCREEN_SIZES = ['smaller', 'fit', 'larger'] as const;
export type ScreenSize = (typeof SCREEN_SIZES)[number];

/** The screens' language on this laptop (#310). */
export interface LanguageChoice {
  /** The language chosen in the top bar, or null to match the laptop's. */
  readonly chosen: string | null;
  /** The language the screens show now, e.g. "es" (English when the laptop's has no translation). */
  readonly showing: string;
}

/** The first-run welcome and the test-trial reminder (#156), for this laptop. */
export interface WelcomeState {
  /** Show the welcome (first start on this laptop). */
  readonly welcome: boolean;
  /** Remind Event setup of a real event to run a test trial first. */
  readonly remindTestTrial: boolean;
  /** Show "How to place the circles" by itself the next time a card is set up from a photo. */
  readonly placeHowTo: boolean;
  /** Show the camera brightness reminder the first time the scan desk opens (each start). */
  readonly cameraReminder: boolean;
}

export interface AppInfo {
  readonly name: string;
  readonly version: string;
  readonly electron: string;
  readonly platform: string;
  readonly arch: string;
  /** e.g. "Windows 11 Home (10.0.26200)", for feature suggestions. */
  readonly os: string;
  /** Where new events are saved. */
  readonly eventsDir: string;
  /** The diagnostic log this session writes to (ADR 0012). */
  readonly logFile: string;
  /** Where tScore keeps things on this laptop, for About (#388). */
  readonly places: readonly Place[];
}

/** A folder tScore keeps things in (#388). `backups` only when backups are copied for the cloud. */
export type PlaceId = 'events' | 'backups' | 'settings' | 'log';

export interface Place {
  readonly id: PlaceId;
  /** The real path on this laptop (the log's is its file). */
  readonly path: string;
}

/**
 * Where updating tScore has got to, for Home and About (#137).
 * - `off`: a copy run from source, which never updates.
 * - `byHand`: the unsigned Mac beta, which updates by hand (#61).
 * - `eventOpen`: a check was asked for, but updates wait while an event is open.
 */
export type UpdateState =
  | { readonly kind: 'off' }
  | { readonly kind: 'byHand' }
  | { readonly kind: 'idle' }
  | { readonly kind: 'checking' }
  | { readonly kind: 'latest' }
  | { readonly kind: 'eventOpen' }
  | { readonly kind: 'offline' }
  | { readonly kind: 'downloading'; readonly version: string; readonly percent: number }
  | { readonly kind: 'ready'; readonly version: string };

export interface UpdateStatus {
  readonly state: UpdateState;
  /** When tScore last finished a check (ISO date-time), or null if it never has. */
  readonly lastChecked: string | null;
  /** The version this copy was updated from, on the first start after an update. */
  readonly updatedFrom: string | null;
  /** An update is ready and no event is open: the Restart and update button can show (#250). */
  readonly canRestart: boolean;
}

/** An event in the recent list. */
export interface RecentEventInfo {
  readonly folder: string;
  readonly name: string;
  readonly code: string;
  readonly date?: string;
  readonly days: number;
  readonly lastOpened: string;
  /** The folder has gone (moved, deleted, or on a USB stick that isn't plugged in). */
  readonly missing: boolean;
}

/** An event folder as Manage events shows it. */
export interface ManagedEventInfo {
  readonly folder: string;
  readonly name: string;
  readonly code: string;
  readonly firstDate?: string;
  readonly lastDate?: string;
  readonly days: number;
  readonly cardFiles: number;
  readonly cardBytes: number;
  readonly otherBytes: number;
  /** Results marked final and not reopened since. */
  readonly final: boolean;
  /** When its card photos were shrunk to small copies (ISO). */
  readonly scansRemovedAt?: string;
  /** When its newest backup reached the second place (ISO), if that's plugged in. */
  readonly lastSecondCopy?: string;
  /** The open event: listed, but not tidied until it's closed. */
  readonly open: boolean;
  /** The desk chose Keep: never offered for tidying. */
  readonly keep: boolean;
}

export interface ManageView {
  readonly events: readonly ManagedEventInfo[];
  /** Don't offer old events again before this (ISO). */
  readonly remindAfter?: string;
  /** A second place for backups is chosen on this laptop. */
  readonly secondPlaceChosen: boolean;
  /** Events still in a synced Documents folder, ready to move (even after "Not now"). */
  readonly moveOffer?: MoveOffer;
}

/** The open event, as the screens need it. */
export interface OpenEvent {
  readonly folder: string;
  readonly setup: EventSetup;
  /** Riders entered in each class (a rider in two classes counts in both). */
  readonly ridersByClass: Readonly<Record<string, number>>;
  readonly riders: number;
  readonly cards: number;
  /** The event's folder is synced to the cloud (#168): scoring works, but the desk is warned. */
  readonly syncedBy?: SyncService;
  /** Opened from a `.tscore` file that carried card types (#550): what became of them. */
  readonly cardTypesBrought?: CardTypesBrought;
}

/** The card types an event file carried (#550), by name (`failed`: by id). */
export interface CardTypesBrought {
  /** New to this laptop, now kept here. */
  readonly imported: readonly string[];
  /** Already here but set up differently: this laptop's own was kept. */
  readonly kept: readonly string[];
  /** Couldn't be kept here: import them from their `.tscore-card` files. */
  readonly failed: readonly string[];
}

/** A rider (or sidecar crew), as the screens show them. Licence numbers stay in the main process. */
export interface RiderInfo {
  readonly number: number;
  readonly riders: readonly { readonly givenName: string; readonly familyName: string }[];
  readonly club?: string;
  /** Make and model, e.g. "Beta Evo 300". For the desk only, never published. */
  readonly machine?: string;
  readonly competitionStatus: CompetitionStatus;
  readonly status: EntryStatus;
  /** For a DNF rider, the days they didn't finish (#416). Missing on riders marked DNF before. */
  readonly dnfDays?: readonly number[];
  /** One class, or two for a second-class entry. */
  readonly classes: readonly string[];
  /** Some of this rider's card labels have been saved for printing. */
  readonly labelsPrinted?: boolean;
}

export interface RiderChange {
  /** One name per rider on the entry (driver then passenger for a sidecar), in order. */
  readonly riders?: readonly { readonly givenName: string; readonly familyName: string }[];
  /** null or "" clears it. */
  readonly club?: string | null;
  /** null or "" clears it. */
  readonly machine?: string | null;
  readonly classes?: readonly string[];
  /** With `classes`: move penalties on laps the new class doesn't ride to its last lap (#501). */
  readonly movePenalties?: boolean;
  readonly competitionStatus?: CompetitionStatus;
  readonly status?: EntryStatus;
  /**
   * With `status: 'dnf'`, the days they didn't finish (#416). Left out, every day of the event.
   * A rider who didn't finish day 1 can still ride day 2.
   */
  readonly dnfDays?: readonly number[];
}

/** A rider entered on the day (late entry). */
export interface NewRider {
  /** Leave out for the next free number. */
  readonly number?: number;
  /** One rider, or driver then passenger for a sidecar. */
  readonly riders: readonly { readonly givenName: string; readonly familyName: string }[];
  readonly club?: string;
  readonly machine?: string;
  readonly className: string;
  readonly competitionStatus: CompetitionStatus;
}

/**
 * An entry list the desk picked, reduced to the columns its preset reads (no dates of birth,
 * contact or medical details: those never leave the main process).
 */
export interface EntryListFile {
  readonly fileName: string;
  readonly list: EntryList;
}

/** Whether this copy of tScore can reach Entry Place, and whether someone is signed in (ADR 0017). */
export interface EntryPlaceState {
  /** False in a build without Entry Place's client ID (running from source, a fork). */
  readonly available: boolean;
  readonly signedIn: boolean;
}

export type { EntryPlaceEvent };

/** A rider as Manual entry needs them: who, and how many sections and laps they ride each day. */
export interface DeskRider extends RiderInfo {
  /** By day number. Their first class decides (a second class shares the same cards). */
  readonly rides: Readonly<Record<number, { readonly sections: number; readonly laps: number }>>;
}

export type CardSource = 'scan' | 'review' | 'manual' | 'amend' | 'import';

export interface CardRow {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly scores: readonly (number | null)[];
  /** ISO 8601. */
  readonly receivedAt: string;
  /** How it was first entered. */
  readonly source: CardSource;
  readonly edited: boolean;
  /** The card type it was read as, when scanned (#150). */
  readonly cardType?: string;
  /** How the scan desk found its rider (#313), for a card it scanned. */
  readonly rider?: ScanRider;
  /** A card the scan desk couldn't read (#207): in, with no score entered yet. */
  readonly unread?: true;
  /** Every score is as the scan desk last saved it, so its Undo may take it back (#292). */
  readonly asScanned?: true;
  /** For a lap cancelled when the event was shortened (#164): kept, not counted. */
  readonly notCounted?: true;
}

/** A card type an event accepts, as the desk needs it (#150). */
export interface DeskCardType {
  /** The card profile id. */
  readonly id: string;
  /** Its name; the id when it isn't on this laptop. */
  readonly name: string;
  /** Section rows on the card; null when it isn't on this laptop. */
  readonly rows: number | null;
  /** The scores its cards can hold, among the event's score values. */
  readonly scoreValues: readonly number[];
  /** Kept on this laptop (built in, taught or imported). */
  readonly onLaptop: boolean;
}

export type PenaltyReason = 'time' | 'dissent' | 'outside_assistance' | 'course_cutting' | 'other';

export interface PenaltyRow {
  readonly id: string;
  readonly number: number;
  readonly points: number;
  readonly reason: PenaltyReason;
  readonly note?: string;
  readonly day?: number;
  readonly lap?: number;
  readonly createdAt: string;
}

/** Everything the Manual entry screen shows. */
export interface CardDesk {
  readonly riders: readonly DeskRider[];
  /** Newest first. */
  readonly cards: readonly CardRow[];
  readonly penalties: readonly PenaltyRow[];
  readonly scoreValues: readonly number[];
  /**
   * A gate trial (ADR 0018): each section scores the sum of the gates punched, 0 to 11 on a
   * 0/1/2/3/5 card. Unset: one value per section.
   */
  readonly sectionRule?: SectionRule;
  /** Rows on the event's default scorecard (16 on the regional card). */
  readonly cardRows: number;
  /** Every card type the event accepts (#150), the default first. */
  readonly cardTypes: readonly DeskCardType[];
  readonly days: readonly { readonly day: number; readonly date?: string }[];
  /** The scan desk's automatic saving for this event (#314): off until the desk switches it on. */
  readonly autoSaving: AutoSavingSetting;
  /** Cards taken out on Manual entry and still out, newest first: they can be put back. */
  readonly removed: readonly RemovedRow[];
  /** Laps each card holds (#513): 1, or 2 when one card holds two laps. */
  readonly lapsOnCard: 1 | 2;
  /** With two laps on one card and a lap shorter than half the card: where lap 2 starts. */
  readonly lap2Start?: Lap2Start;
}

/** Why a card is taken out on Manual entry. */
export type RemoveReason = 'wrong_rider' | 'wrong_lap' | 'twice' | 'other';

/** Take a card out on Manual entry (an emergency remove): audited, and it can be put back. */
export interface RemoveCard extends CardKey {
  readonly reason: RemoveReason;
  /** Required for `other`. */
  readonly note?: string;
}

/** A card taken out on Manual entry and still out. */
export interface RemovedRow extends CardKey {
  readonly scores: readonly (number | null)[];
  /** ISO 8601. */
  readonly removedAt: string;
  readonly reason: RemoveReason;
  readonly note?: string;
  /** Penalties on that lap that went with it. */
  readonly penalties: number;
}

/** Automatic saving at the scan desk (#314): clear cards of every card type save after a delay. */
export interface AutoSavingSetting {
  readonly on: boolean;
  /** 0 to 10 seconds. */
  readonly delaySeconds: number;
}

export interface SaveCard {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly scores: readonly number[];
  /** ISO 8601. Ignored when editing (the card keeps its time). */
  readonly receivedAt: string;
  /** Replace the scores of a card that's already in. */
  readonly editing: boolean;
}

/** A card read on the Scan desk. Undecided sections are null, with the reader's reason. */
export interface SaveScan {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly scores: readonly (number | null)[];
  readonly confidence: readonly (number | null)[];
  readonly reasons: readonly (string | null)[];
  /** The frame the card was read from, as a JPEG. */
  readonly image: Uint8Array;
  /** The card type it was read as (#150). */
  readonly cardType?: string;
  /** Where the card and its rows are in the photo, so the Review queue can show the card (#227). */
  readonly view?: CardPhotoView;
  /** The desk saw a shadow on the card's paper (#271). */
  readonly shadow?: boolean;
  /**
   * The QR code only read on a second look: in the camera's full-size picture (#299), or with the
   * label softened, or by a damaged code's grid. For the diagnostic log only.
   */
  readonly labelLook?: 'fullSize' | 'softened' | 'grid';
  /** Frames of this card its label's QR code was looked for in (#595). For the log only. */
  readonly labelTries?: number;
  /**
   * How light the card's paper was in the picture (#595): its commonest level (0–255), and the
   * share of the paper on it, high when the paper is burnt out. For the log only.
   */
  readonly paper?: { readonly level: number; readonly flat: number };
  /**
   * The card's rows (from 1) its frames differed on: `outvoted`, unclear in some, and the clear
   * reading taken; `between`, the hole reaching a second number in some, so sent to a person. For
   * the log only.
   */
  readonly framesDiffer?: {
    readonly outvoted: readonly number[];
    readonly between: readonly number[];
  };
  /** Sent to the Review queue with R: its probable sections left for a person to check there. */
  readonly probableToReview?: boolean;
  /** How the card's rider was found (#313). */
  readonly rider?: ScanRider;
  /** Where the lap came from when not from the QR code (#408): for the diagnostic log only. */
  readonly lapFrom?: 'printed' | 'next' | 'chosen';
  /**
   * A card holding two laps (#513): for each lap on it, from `lap` on, the card's rows (0 = row 1)
   * its sections are on. The scores, confidence and reasons run through the laps in this order.
   * Omit for a card holding one lap.
   */
  readonly lapRows?: readonly (readonly number[])[];
}

/**
 * How a scanned card's rider was found (#313): its label's QR code, a rider suggested from the
 * label's printed number and confirmed (#299), or typed by the desk.
 */
export interface ScanRider {
  readonly by: 'qr' | 'printed-number' | 'typed';
  /** For printed-number: the rider number suggested. */
  readonly suggested?: number;
  /** For printed-number: the suggestion was taken as shown. */
  readonly accepted?: boolean;
}

/**
 * Where a scanned card lies in its photo (#227), kept beside the photo: the card's corners in the
 * frame it was read from, and each section's row on the card, so the Review queue can show the
 * card straightened and ring the rows in question.
 */
export interface CardPhotoView {
  /** The frame the corners are in, in pixels (the saved photo may be bigger). */
  readonly width: number;
  readonly height: number;
  /** The card's corners: top left, top right, bottom right, bottom left (header at the top). */
  readonly corners: readonly { readonly x: number; readonly y: number }[];
  readonly card: { readonly width_mm: number; readonly height_mm: number };
  /** Each section's row, section 1 first: millimetres down from the card's top edge. */
  readonly rows: readonly { readonly top: number; readonly bottom: number }[];
  /**
   * How the desk read each row, section 1 first (#285): each value cell's change from the blank
   * card (0–1), the threshold used and where it came from, and the margin. Kept so the reader can
   * be checked and tuned against real cards later; cards scanned before 0.9.2 have none.
   */
  readonly reading?: readonly RowReadingKept[];
}

/** One row as the desk read it (#285). */
export interface RowReadingKept {
  readonly cells: readonly number[];
  readonly threshold: number;
  readonly from: 'row' | 'card' | 'fixed' | 'hole';
  readonly margin: number;
}

/** A scanned card waiting for a person (the Review queue). */
export interface ReviewItem {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly name: string;
  readonly className: string;
  readonly imagePath: string | null;
  readonly receivedAt: string;
  /** Every section's current score; null = undecided. */
  readonly scores: readonly (number | null)[];
  /** The card type it was read as (#150): its name, and the scores its cards can hold. */
  readonly cardType: { readonly id: string; readonly name: string } | null;
  readonly scoreValues: readonly number[];
  /** A gate trial (ADR 0018): each section is a sum of gates. Unset: one value. */
  readonly sectionRule?: SectionRule;
  /** The undecided sections and why. */
  readonly sections: readonly { readonly section: number; readonly reason: string | null }[];
  /** A card the scan desk couldn't read (#207): every score is entered by hand. */
  readonly unread: boolean;
  /** Where the card lies in its photo (#227); null for a card scanned before 0.9.0. */
  readonly view: CardPhotoView | null;
  /** How the scan desk found its rider (#313); not said for a card scanned before 0.9.4. */
  readonly rider?: ScanRider;
}

/**
 * A card that went through the Review queue, to look over again (#634). `sections` are the ones
 * a person decided, and why the reader hadn't.
 */
export interface ReviewedItem extends ReviewItem {
  /** When those sections were last given a score. */
  readonly decidedAt: string;
}

/** One rider's card for one lap of one day. */
export interface CardKey {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
}

export interface DecideScores {
  readonly number: number;
  readonly day: number;
  readonly lap: number;
  readonly scores: readonly {
    readonly section: number;
    readonly value: number;
    /** Scored as a missed section (#291): the value is the event's `missedSectionScore`. */
    readonly missed?: true;
  }[];
}

/**
 * Undo the Review queue's last action on a card: the sections it decided (saved, or scored as
 * missed) go back to undecided, the sections it changed on a card looked over again (#634) go
 * back to the scores they had, or a discarded card comes back as it was.
 */
export type UndoReview =
  | (CardKey & { readonly action: 'decided' | 'changed'; readonly sections: readonly number[] })
  | (CardKey & { readonly action: 'discarded' });

export interface NewPenalty {
  readonly number: number;
  readonly points: number;
  readonly reason: PenaltyReason;
  readonly note?: string;
  readonly day?: number;
  readonly lap?: number;
}

/** A problem to show the desk, in plain words, with its public code (`TS-…`, ADR 0012). */
/** A results file imported as a past event (#146). */
export interface ImportedResultsInfo {
  readonly event: OpenEvent;
  /** What the file held that tScore left out or changed. */
  readonly notes: readonly string[];
  /** Where tScore's places differ from the places the file printed. */
  readonly differences: readonly string[];
  /** The results were marked final (every card in). */
  readonly final: boolean;
}

/**
 * A message as its key in the message files and its values, for a screen to put into words when
 * it draws it, so it follows the Language choice (#310). A value can be a message itself.
 */
export interface WordsRef {
  readonly key: string;
  readonly values?: Readonly<
    Record<string, string | number | boolean | null | undefined | WordsRef>
  >;
}

export interface AppError {
  readonly code: string;
  /** In the language chosen when it happened; shown when there's no `words`. */
  readonly message: string;
  /** The same message, for the screen to show in the language chosen now. */
  readonly words?: WordsRef;
  /** For an invalid setup: every problem, with where it is. */
  readonly issues?: readonly ValidationIssue[];
}

/** Results of calls that can fail in ways the desk should see (not exceptions). */
export type Outcome<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: AppError };

export interface TscoreApi {
  getAppInfo(): Promise<AppInfo>;
  /** Whether to show the first-run welcome and the test-trial reminder (#156). */
  welcomeState(): Promise<WelcomeState>;
  /** The welcome was closed: never shown again on this laptop. */
  closeWelcome(): Promise<void>;
  /** "Don't remind me": the test-trial reminder never shows again on this laptop. */
  stopTestTrialReminder(): Promise<void>;
  /** "How to place the circles" was closed: it doesn't open by itself again on this laptop. */
  closePlaceHowTo(): Promise<void>;
  /** The screens' language: chosen on this laptop, or the laptop's own (#310). */
  languageChoice(): Promise<LanguageChoice>;
  /** Choose the screens' language on this laptop (null: match the laptop's). */
  chooseLanguage(language: string | null): Promise<LanguageChoice>;
  /** How large the screens are drawn on this laptop. */
  screenSize(): Promise<ScreenSize>;
  /** Choose how large the screens are drawn on this laptop. */
  chooseScreenSize(size: ScreenSize): Promise<void>;
  /** Open one of the places in About's "Where tScore keeps things" in the file manager. */
  openPlace(id: PlaceId): Promise<void>;
  /** Open the libraries' licences, a text file installed with tScore. */
  openLicences(): Promise<void>;
  listSeries(): Promise<Outcome<SeriesSummary[]>>;
  newSeries(name: string): Promise<Outcome<SeriesView>>;
  seriesView(file: string): Promise<Outcome<SeriesView>>;
  updateSeries(file: string, change: SeriesChange): Promise<Outcome<SeriesView>>;
  /** Shows the open dialog for an event file and adds it as a round. `null` if cancelled. */
  addSeriesRoundFile(file: string): Promise<Outcome<SeriesView | null>>;
  deleteSeries(file: string): Promise<Outcome<SeriesSummary[]>>;
  /** Shows the save dialog, then saves. The saved path, or `null` if the desk cancels. */
  exportSeries(
    file: string,
    kind: ExportKind,
    juniorInitials: boolean,
  ): Promise<Outcome<string | null>>;
  /** Opens the mail app with the suggestion (via the clipboard if it's long). */
  emailSuggestion(text: string): Promise<Outcome<SuggestionSent>>;
  copySuggestion(text: string): Promise<Outcome<SuggestionSent>>;
  /** Shows the save dialog, then saves the suggestion as a text file. */
  saveSuggestion(text: string): Promise<Outcome<SuggestionSent>>;
  /** Built-in card profiles, then those imported on this laptop. */
  cardProfiles(): Promise<Outcome<CardProfileInfo[]>>;
  /**
   * The card types a new event for this club starts with, from the laptop or tScore's list (#347).
   * `entryPlaceId`: the club's id there, when the event came from Entry Place.
   */
  startingCardTypes(club: string, entryPlaceId?: string): Promise<Outcome<StartingCardTypes>>;
  cardProfileImage(id: string): Promise<Outcome<BlankImageView | null>>;
  /** Shows the open dialog, then imports a `.tscore-card` file. `null` if the desk cancels. */
  importCardProfile(): Promise<
    Outcome<{ readonly profile: CardProfile; readonly replaced: boolean } | null>
  >;
  /**
   * Keeps a card type taught on the card setup screen, with its straightened blank card (a
   * PNG). Always kept `assisted`.
   */
  saveTaughtCard(
    profile: CardProfile,
    blank: Uint8Array,
  ): Promise<Outcome<{ readonly profile: CardProfile; readonly replaced: boolean }>>;
  /** Rename a card type added on this laptop (#153): its name only. */
  renameCardType(id: string, name: string): Promise<Outcome<CardProfile>>;
  /** Shows the save dialog, then saves the profile as a `.tscore-card` file. */
  saveCardShare(id: string, credit: CardCredit): Promise<Outcome<CardShareSaved | null>>;
  /** Opens the mail app, addressed to the maintainers, saying which saved file to attach. */
  emailCardShare(file: string): Promise<Outcome<void>>;
  /** Shows a file this session saved to share in Explorer or Finder. */
  showCardShareFile(file: string): Promise<Outcome<void>>;
  copyContactEmail(): Promise<Outcome<string>>;
  /**
   * Keeps a photo read when setting up a card type from one photo (#193), as a PNG, with what
   * was found on it, in the app's data folder (the latest 20). Logs the result. The photo's
   * name, or `null` if it couldn't be kept.
   */
  keepSetupPhoto(png: Uint8Array, reading: CardSetupReading): Promise<Outcome<string | null>>;
  /** Shows the save dialog, then saves a kept setup photo's PNG. The path, or `null`. */
  saveSetupPhoto(name: string): Promise<Outcome<string | null>>;
  /** Logs what a camera delivers when it starts (#237). */
  cameraStarted(info: CameraStartedInfo): Promise<void>;
  /** Logs a Camera setup event (#296): `camera-setup: reset`, and so on. */
  cameraSetupEvent(info: CameraSetupEventInfo): Promise<void>;
  /** Log how the desk's remembered camera was found, or not (#324). */
  cameraFound(info: CameraFoundInfo): Promise<void>;
  /** Log a long run of "card cut off" on an empty mat (#328). */
  deskCutOffRun(info: DeskCutOffRunInfo): Promise<void>;
  /** Log frames damaged on their way from the camera (#393). */
  deskDamagedFrames(info: DeskDamagedFramesInfo): Promise<void>;
  /** Log the camera swaying in the wind (#397). */
  deskSway(info: DeskSwayInfo): Promise<void>;
  deskLight(info: DeskLightInfo): Promise<void>;
  /** An error on a screen, for the log: its kind, name, message and stack (checked in main). */
  rendererError(info: RendererErrorInfo): Promise<void>;
  /** The camera's picture ending (unplugged) or stopping and starting again, for the log. */
  cameraTrackEvent(info: CameraTrackEventInfo): Promise<void>;
  /** Logs the scan desk adjusting the camera for the light (#326), or asking for its button. */
  cameraLightAdjusted(info: CameraLightInfo): Promise<void>;
  /**
   * Camera setup (#277): shows the save dialog, then saves tScore's printable test card as a
   * PDF. The path, or `null` if cancelled.
   */
  saveTestCard(): Promise<Outcome<string | null>>;
  /**
   * Report a problem: shows the save dialog, then saves a zip of the logs and versions, with the
   * card setup photos and the open event's unread scan desk frames (#203) only when
   * `withSetupPhotos`. The path, or `null` if cancelled.
   */
  saveProblemReport(withSetupPhotos: boolean): Promise<Outcome<string | null>>;
  /** The services set up on this laptop to share a big report from by a link (Dropbox…). */
  shareServices(): Promise<SyncService[]>;
  recentEvents(): Promise<RecentEventInfo[]>;
  createEvent(setup: EventSetup): Promise<Outcome<OpenEvent>>;
  /**
   * Make a new event from the entry list chosen for it (#379): `setup` without classes, and the
   * desk's choices. Its classes are the list's; its riders are imported with it, all in one go.
   */
  createEventFromList(setup: EventSetup, choices: ImportChoices): Promise<Outcome<OpenEvent>>;
  /** Shows the open dialog. `null` if the desk cancels. */
  openEventFile(): Promise<Outcome<OpenEvent | null>>;
  openRecentEvent(folder: string): Promise<Outcome<OpenEvent>>;
  forgetEvent(folder: string): Promise<void>;
  /**
   * The offer to move events out of a synced Documents folder, if there are any to move, no
   * event is open, and the desk hasn't said "Not now".
   */
  moveOffer(): Promise<MoveOffer | null>;
  /** Move them: each copied and checked before the original goes. Only with no event open. */
  moveEvents(): Promise<Outcome<MovedEventsInfo>>;
  /** Don't offer to move them again at start-up. */
  moveNotNow(): Promise<void>;
  /** Every event folder on this laptop, for Manage events. */
  manageEvents(): Promise<Outcome<ManageView>>;
  /** Shrink these events' card photos to small copies. */
  removeCardScans(folders: string[]): Promise<Outcome<{ images: number; bytesFreed: number }>>;
  /** Move these events to the Recycle Bin, each confirmed by its code. */
  deleteEvents(chosen: { folder: string; code: string }[]): Promise<Outcome<{ deleted: number }>>;
  /** Shows the save dialog, then saves a closed event as one file. `null` if cancelled. */
  saveEventCopy(folder: string): Promise<Outcome<{ file: string; bytes: number } | null>>;
  /** Opens one of tScore's own event folders. `false` if it isn't one, or it has gone. */
  showEventFolder(folder: string): Promise<boolean>;
  keepEvent(folder: string): Promise<Outcome<ManageView>>;
  remindTidyLater(): Promise<Outcome<ManageView>>;
  /** The open event, if any (e.g. after the window reloads). */
  currentEvent(): Promise<OpenEvent | null>;
  updateSetup(setup: EventSetup, shorten?: ShortenChoice): Promise<Outcome<OpenEvent>>;
  /** What a new setup would do to laps that already have cards (#164). Saves nothing. */
  setupChanges(setup: EventSetup): Promise<Outcome<LapChangeInfo[]>>;
  closeEvent(): Promise<void>;
  riders(): Promise<RiderInfo[]>;
  updateRider(number: number, change: RiderChange): Promise<Outcome<RiderInfo[]>>;
  /** What changing a rider's classes would stop counting (#501). Nothing is saved. */
  classChange(number: number, classes: readonly string[]): Promise<Outcome<ClassChangeDayInfo[]>>;
  /** Add a rider on the day. Returns the number given and the updated list. */
  addLateEntry(
    rider: NewRider,
  ): Promise<Outcome<{ readonly number: number; readonly riders: RiderInfo[] }>>;
  /**
   * Shows the open dialog and reads the file. `null` if the desk cancels. `forNewEvent`: for
   * an event not made yet (#379), imported with `createEventFromList`.
   */
  chooseEntryList(forNewEvent?: boolean): Promise<Outcome<EntryListFile | null>>;
  /** Whether Entry Place can be used here, and whether someone is signed in. */
  entryPlaceState(): Promise<EntryPlaceState>;
  /** Sign in to Entry Place in the browser. False if cancelled. */
  entryPlaceSignIn(): Promise<Outcome<boolean>>;
  /** Stop a sign-in waiting for the browser. */
  entryPlaceCancelSignIn(): Promise<void>;
  entryPlaceSignOut(): Promise<Outcome<null>>;
  /** The signed-in person's coming events, to pick one. */
  entryPlaceEvents(): Promise<Outcome<EntryPlaceEvent[]>>;
  /** One event's riders, ready for Import riders (as if an entry list file had been chosen). */
  entryPlaceEntrants(eventId: string, forNewEvent?: boolean): Promise<Outcome<EntryListFile>>;
  /** Shows the save dialog, then saves the sample tScore rider list. `null` if cancelled. */
  saveSampleRiderList(): Promise<Outcome<string | null>>;
  /** Import the chosen list's riders, with the desk's choices. */
  importRiders(choices: ImportChoices): Promise<Outcome<OpenEvent>>;
  cardDesk(): Promise<Outcome<CardDesk>>;
  /** How the scan desk is doing for the open event (#230): counts only. */
  scanStats(): Promise<Outcome<ScanStats>>;
  /** Save a typed card, or an edit of one. Checked again in the main process. */
  saveCard(card: SaveCard): Promise<Outcome<CardDesk>>;
  addPenalty(penalty: NewPenalty): Promise<Outcome<CardDesk>>;
  /** Save a card read on the Scan desk, with its photo. */
  saveScan(scan: SaveScan): Promise<Outcome<CardDesk>>;
  /**
   * Keeps a frame the scan desk couldn't read (#203), with the full-resolution frame if there is
   * one, in the open event's `cards/unread/` (the latest 200), and logs the reason and file. The
   * frame's name, or `null` if it couldn't be kept.
   */
  keepUnreadCard(
    jpeg: Uint8Array,
    full: Uint8Array | null,
    info: UnreadReading,
  ): Promise<Outcome<string | null>>;
  reviewQueue(): Promise<Outcome<ReviewItem[]>>;
  /** Cards that went through the review queue and are settled, to look over again (#634). */
  reviewedCards(): Promise<Outcome<ReviewedItem[]>>;
  /** A card photo (from the review queue) as a data URI. */
  cardImage(path: string): Promise<Outcome<string>>;
  /** Decide undecided sections from the review queue, or change ones decided there. */
  decideScores(decision: DecideScores): Promise<Outcome<ReviewItem[]>>;
  /**
   * Discard a card waiting in the review queue so it can be scanned again (#228): its scores are
   * set aside (kept as history, audited), its photo stays. The queue as it is now.
   */
  discardCard(card: CardKey): Promise<Outcome<ReviewItem[]>>;
  /** Undo a card the scan desk saved, still as it saved it (#292). */
  undoScan(card: CardKey): Promise<Outcome<CardDesk>>;
  /** Undo a card just typed in on Manual entry, still as it was typed. Penalties stay. */
  undoTyped(card: CardKey): Promise<Outcome<CardDesk>>;
  /**
   * Take a card out on Manual entry: entered against the wrong rider, lap or day, or twice. The
   * lap is then not in; penalties on it go too. Kept in the history and audited.
   */
  removeCard(card: RemoveCard): Promise<Outcome<CardDesk>>;
  /** Put back a card taken out on Manual entry, with its penalties, while its lap is empty. */
  restoreCard(card: CardKey): Promise<Outcome<CardDesk>>;
  /** Undo the Review queue's last action on a card, if nothing has changed it since. The queue. */
  undoReview(undo: UndoReview): Promise<Outcome<ReviewItem[]>>;
  /** Switch automatic saving on or off for the open event, or change its delay (#314); audited. */
  setAutoSaving(setting: AutoSavingSetting): Promise<Outcome<CardDesk>>;
  removePenalty(id: string): Promise<Outcome<CardDesk>>;
  results(): Promise<Outcome<ResultsView>>;
  /** Shows the open dialog for a Test trial answer key, then checks the event against it. */
  checkTestTrial(): Promise<Outcome<TestTrialCheck | null>>;
  /** What Save results… would save, and where (#551). */
  saveResultsPlan(juniorInitials: boolean): Promise<Outcome<SaveResultsPlan>>;
  /** Shows the folder dialog for Save results…; the folder, or `null` if the desk cancels. */
  chooseResultsFolder(): Promise<Outcome<string | null>>;
  /**
   * Save the chosen results into one folder (#551). Progress comes by `onSaveResultsProgress`;
   * `stopSavingResults` stops it, keeping what's written.
   */
  saveResults(request: SaveResultsRequest): Promise<Outcome<SaveResultsDone>>;
  stopSavingResults(): Promise<void>;
  /** Open the folder results were just saved to. */
  openResultsFolder(): Promise<Outcome<null>>;
  /** What one rider's score sheet would print. */
  riderSheetsPlan(request: RiderSheetsRequest): Promise<Outcome<RiderSheetsPlan>>;
  /** Shows the save dialog, then saves the rider's score sheet. `null` if the desk cancels. */
  saveRiderSheets(request: RiderSheetsRequest): Promise<Outcome<string | null>>;
  /** Open the file just saved. */
  openExport(): Promise<Outcome<null>>;
  backupStatus(): Promise<Outcome<BackupStatus>>;
  /**
   * Opens one of the open event's backup places (only these, never a path from the screen).
   * `false` if the folder isn't there (moved, deleted or unplugged).
   */
  openBackupFolder(which: BackupFolder): Promise<boolean>;
  /** Make a backup now (kept, never pruned). */
  backupNow(): Promise<Outcome<BackupStatus>>;
  /** Shows a folder dialog for the second place. `null` if the desk cancels. */
  chooseBackupPlace(): Promise<Outcome<BackupStatus | null>>;
  clearBackupPlace(): Promise<Outcome<BackupStatus>>;
  /** Copy card photos with the backups copied to Documents, or stop. */
  setBackupPhotos(on: boolean): Promise<Outcome<BackupStatus>>;
  /** Shows the open dialog, then opens the backup as a new event folder. `null` if cancelled. */
  /**
   * Shows the save dialog, then saves the whole event as one `.tscore` file to carry to another
   * laptop (Home → Open event file… there). `null` if the desk cancels.
   */
  saveForMove(): Promise<
    Outcome<{
      readonly file: string;
      readonly bytes: number;
      readonly files: number;
      /** The event's own card types carried in the file (#550). */
      readonly cardTypes: number;
    } | null>
  >;
  /** Show the file the event was last saved as, in its folder (#307). False if it's gone. */
  showSavedFile(): Promise<boolean>;
  /** Check the event is ready for the first card. */
  preEventCheck(): Promise<Outcome<PreEventCheck>>;
  restoreFromBackup(): Promise<
    Outcome<{ readonly event: OpenEvent; readonly from: string } | null>
  >;
  /** Shows the open dialog for a results file (#146); the new event, or `null` if cancelled. */
  importResultsFile(): Promise<Outcome<ImportedResultsInfo | null>>;
  /** Freeze the results as the next revision. */
  markFinal(): Promise<Outcome<ResultsView>>;
  logos(): Promise<Outcome<LogoView[]>>;
  /**
   * Shows the open dialog for a PNG or JPEG. The logos after, or `null` if cancelled. With
   * `replace`, the picture goes in that logo's place (#308).
   */
  chooseLogo(
    role: 'event' | 'club' | 'sponsor',
    replace?: string,
  ): Promise<Outcome<LogoView[] | null>>;
  /** A picture dragged onto a logo tile (#308): added, or put in `replace`'s place. */
  dropLogo(
    role: 'event' | 'club' | 'sponsor',
    data: Uint8Array,
    replace?: string,
  ): Promise<Outcome<LogoView[]>>;
  /** Move a sponsor logo to place `to` (0 = first) (#308). */
  moveLogo(id: string, to: number): Promise<Outcome<LogoView[]>>;
  removeLogo(id: string): Promise<Outcome<LogoView[]>>;
  /** The big screen's content, or null with no event open. */
  liveScores(): Promise<Outcome<LiveScores | null>>;
  /** The desk's message on the big screen (#567), or null for none. */
  liveMessage(): Promise<Outcome<string | null>>;
  /** Show a message on the big screen, or clear it with null; gives back what's up now. */
  setLiveMessage(message: string | null): Promise<Outcome<string | null>>;
  /** Open the big-screen window (full screen on a second screen if there is one). */
  showLiveScores(): Promise<LiveWindowState>;
  closeLiveScores(): Promise<LiveWindowState>;
  liveWindowState(): Promise<LiveWindowState>;
  toggleLiveFullScreen(): Promise<void>;
  /** Reopen final results to correct something, saying why. */
  reopenResults(reason: string): Promise<Outcome<ResultsView>>;
  /** Edit, clear or restore a class's note, or its heading marker (#165). */
  setClassNote(className: string, change: ClassNoteUpdate): Promise<Outcome<ResultsView>>;
  /** Switch a shortened class between "called early" and "setup mistake" (#164). */
  setCalledEarly(className: string, calledEarly: boolean): Promise<Outcome<ResultsView>>;
  /** Record a ride-off, or leave a podium place shared, with a reason (#437). */
  recordRideOff(change: RideOffChange): Promise<Outcome<ResultsView>>;
  /** Undo a ride-off decision: the riders are level again (#437). */
  clearRideOff(className: string, numbers: readonly number[]): Promise<Outcome<ResultsView>>;
  labels(request: LabelRequest): Promise<Outcome<LabelsView>>;
  /** Shows the save dialog, then saves the Word document. `null` if the desk cancels. */
  saveLabels(
    request: LabelRequest,
  ): Promise<Outcome<{ readonly path: string; readonly labels: number } | null>>;
  /** Shows the save dialog, then saves the plain-paper alignment test page. */
  saveLabelTestPage(): Promise<Outcome<string | null>>;
  setLabelOffset(offset: LabelOffset): Promise<Outcome<LabelOffset>>;
  /** Progress and Still on course for a day (default: today's day, else day 1). */
  course(day?: number): Promise<Outcome<CourseView>>;
  updateStatus(): Promise<UpdateStatus>;
  /** Check now (About → Check for updates). Never while an event is open. */
  checkForUpdates(): Promise<UpdateStatus>;
  /** Close tScore, install the ready update and open it again (#250). False if it can't now. */
  restartToUpdate(): Promise<boolean>;
  /** Calls back whenever the update status changes. Returns a function that stops it. */
  onUpdateStatus(listener: (status: UpdateStatus) => void): () => void;
  /** Whether a screen has unsaved changes: closing the window then asks first (#152). */
  setUnsaved(unsaved: boolean): Promise<void>;
  /** Close the window, the unsaved-changes question answered. */
  closeWindow(): Promise<void>;
  /** Calls back when the window is closed with unsaved changes. Returns a function that stops it. */
  onCloseRequested(listener: () => void): () => void;
  /**
   * Calls back whenever the number of cards waiting in the Review queue may have changed (#201).
   * Returns a function that stops it.
   */
  onReviewCount(listener: (count: number) => void): () => void;
  /** Calls back as Save results… writes each file (#551). Returns a function that stops it. */
  onSaveResultsProgress(listener: (progress: SaveResultsProgress) => void): () => void;
}
