export {
  SCORE_VALUES,
  isScoreValue,
  sectionScores,
  gateTieBreaks,
  missedSectionScore,
  countedScores,
  penaltyEffect,
  type ScoreValue,
  type SectionRule,
} from './scores.js';
export {
  readTypedScores,
  typeGateScores,
  describeTypedScoreProblem,
  singleDigitScores,
  type TypedScores,
  type TypedScoreProblem,
} from './typed-scores.js';

export type { CardSetupReading, ScanStats, UnreadReading } from './scan-records.js';
export type { ValidationIssue, ValidationResult } from './validation.js';
export { validateEventSetup, CARD_PROFILE_ROWS, DEFAULT_CARD_PROFILE } from './setup-validation.js';
export { validateResults } from './results-validation.js';
// Card profiles (#105; presets in presets/card-profiles/).
export {
  acceptedCardTypes,
  CARD_PROFILES,
  CARD_PROFILE_ALIASES,
  canonicalCardType,
  isRetiredCardType,
  CARD_TYPE_NAME_MAX,
  cardTypeNameProblem,
  AWAITING_REAL_RUN,
  REAL_CARDS_TO_TRUST,
  trustFromRecord,
  cardProfile,
  cardScoreValues,
  defaultCardType,
  checkCardProfile,
  PUNCH_THRESHOLDS,
  readByCamera,
  type CardColumn,
  type MarkingStyle,
  type CardProfile,
  type CardThresholds,
  type CardTunedFrom,
  type EventCardTypes,
} from './card-profiles.js';
// Card types the camera could take for each other (#658).
export { looksAlike, lookAlikesOf, lookAlikeSets, type CardShape } from './card-look-alikes.js';
// Sharing card profiles as .tscore-card files (#108).
export {
  BLANK_IMAGE_MAX_BYTES,
  CARD_SHARE_EXTENSION,
  CARD_SHARE_MAX_BYTES,
  CARD_SHARE_PROFILE,
  CardShareError,
  badCardFile,
  blankImageName,
  blankImageType,
  cardShareFileName,
  cardShareMailto,
  importedCardProfile,
  penMarkedCard,
  sharedCardProfile,
  type BlankImageType,
  type CardCredit,
} from './card-share.js';
export { CONTACT, checkContact, type Contact } from './contact.js';
export * from './results/index.js';

// Types generated from schemas/ (ADR 0008).
export type { EventSetup } from './generated/event-setup.js';
export type { Results } from './generated/results.js';
export type * as EventSetupTypes from './generated/event-setup.js';
export type * as ResultsTypes from './generated/results.js';
export {
  newEventSetup,
  suggestEventCode,
  isEventCode,
  STARTER_SECTIONS,
  STARTER_LAPS,
} from './setup-defaults.js';

// The card types a new event starts with, from its club (#347; presets/club-card-types/).
export {
  CLUB_CARD_TYPES,
  startingCardTypes,
  sameCardTypes,
  type ClubCardChoice,
  type StartingCardTypes,
} from './club-card-types.js';

// Rider import (architecture §8; presets in presets/import-mappings/).
export * from './import/index.js';

// Results files in the Trial Result Protocol, imported as past events (#146, ADR 0013).
export * from './trp/index.js';

// Card labels (architecture §8.1; templates in presets/label-templates/).
export * from './labels/index.js';

// Series points across the rounds of a series (issue #14).
export * from './series.js';

// Suggest a feature: one list of questions for the app, the public page and the issue form.
export * from './suggestion.js';

// The error catalogue (ADR 0012; docs/guide/errors.md).
export * from './errors.js';

// Two laps on one card (#513, ADR 0020).
export * from './card-laps.js';
// Progress and still on course (architecture §9).
export * from './course.js';
export * from './test-trial.js';
export * from './words.js';
// The tScore credit on results (#110).
export * from './credit.js';
