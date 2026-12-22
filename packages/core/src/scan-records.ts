/**
 * What the scan desk and card setup keep about their readings. The desktop app's bridge and the
 * store both use these shapes, so each is written once, here. Numbers and codes only: no riders.
 */

/** What the setup found on one photo, as kept in the JSON beside it. */
export interface CardSetupReading {
  /** `ok`, or the problem's code, such as `NO_ROWS`. */
  readonly result: string;
  /** A card tScore drew to practise with, not a camera picture. */
  readonly drawn: boolean;
  /** The camera's name, when it was a camera. */
  readonly camera: string | null;
  /** The picture read, in pixels. */
  readonly resolution: { readonly width: number; readonly height: number };
  readonly found: {
    readonly rows?: number;
    readonly corners?: readonly { readonly x: number; readonly y: number }[];
    readonly card?: { readonly width_mm: number; readonly height_mm: number };
    readonly columns?: number;
    readonly pattern?: boolean;
    /** Each column's score, and which of them (by index) were only guesses (#445). */
    readonly scores?: readonly number[];
    readonly guessed?: readonly number[];
    readonly upside_down?: boolean;
  };
}

/** What the desk knew about a frame it couldn't read, as kept in the JSON beside it. */
export interface UnreadReading {
  /** The reader's reason, such as `NO_CARD` or `UNSURE`. */
  readonly reason: string;
  /** Every card type tried, with its result (`ok` or a reason). */
  readonly tried: readonly { readonly cardType: string; readonly result: string }[];
  /** The label's QR, when one was read. */
  readonly label: {
    readonly event: string;
    readonly number: number;
    readonly day: number;
    readonly lap: number;
  } | null;
  /** The camera's name, when it was a camera. */
  readonly camera: string | null;
  /** The frame read, in pixels. */
  readonly resolution: { readonly width: number; readonly height: number };
  /** The full-resolution frame's size, when one was kept. */
  readonly fullResolution: { readonly width: number; readonly height: number } | null;
  /**
   * What the reader measured on the frame (#275), so a camera's tones can be checked: grey
   * levels (0–255), shares of the paper's level, the card's size in pixels, and how sharp the
   * column's edges are (0–1). Null when not measured.
   */
  readonly measured: {
    readonly mat: number;
    readonly paper: number;
    readonly matShare: number;
    readonly columnShare: number | null;
    readonly card: { readonly length: number; readonly width: number } | null;
    readonly sharpness: number | null;
  } | null;
  /**
   * The frame showed no label, and the camera's full-size picture was looked at too (#299):
   * whether its label was read there. Unset: no full-size look.
   */
  readonly labelFullSize?: boolean;
}

/**
 * How the scan desk is doing for an event (#230), counted from the stored score versions. Counts
 * only: no riders.
 */
export interface ScanStats {
  /** Every card in the event. */
  readonly cards: number;
  /** Cards first entered from the scan desk. */
  readonly scanned: number;
  /** Of those, cards saved with every section read (none sent to the review queue). */
  readonly unaided: number;
  /** Of those, cards the desk couldn't read at all (sent to be entered by hand, #207). */
  readonly notRead: number;
  /** Cards first typed in on Manual entry. */
  readonly manual: number;
  /** Sections sent to the review queue from scanned cards, by the reader's reason. */
  readonly reasons: Readonly<Record<string, number>>;
  /** Sections the scan desk read (a score, not sent to review). */
  readonly sectionsRead: number;
  /** Of those, sections a person later changed (in Review or on Manual entry). */
  readonly sectionsChanged: number;
  /** Scanned cards the desk saw a shadow on (#271), as each was last scanned. */
  readonly shadowed: number;
  /** How the desk found each scanned card's rider, as last scanned (#313). */
  readonly riderFound: {
    readonly qr: number;
    readonly printedNumber: number;
    /** Of the printed-number ones, suggestions the desk changed. */
    readonly printedChanged: number;
    readonly typed: number;
    /** Cards scanned before this was kept. */
    readonly notRecorded: number;
  };
  /** Sections saved from a probable reading a person confirmed at the desk (#315). */
  readonly probable: number;
  /** Of those, sections a person later changed (in Review or on Manual entry). */
  readonly probableChanged: number;
}
