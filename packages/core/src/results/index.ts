export * from './model.js';
export {
  computeResults,
  ResultsNotFinalError,
  type ResultsGap,
  type ResultsReport,
} from './compute.js';
export { makeComparator, rank, parseTieBreak, type RankKey, type Placed } from './ranking.js';
export {
  classNoteHtml,
  classSummary,
  dnfDays,
  dnfWords,
  entryName,
  gapWords,
  lapColumns,
  lapLineLabel,
  isSkipped,
  sectionColumns,
  sectionsCsv,
  sectionsCsvPath,
  SKIPPED,
  lapTotal,
  noCardYet,
  ordinal,
  penaltyPoints,
  placeLabels,
  countBackWords,
  placeChanges,
  resultsCsv,
  resultsHtml,
  tieBreakWords,
  type LapColumn,
  type PrintOptions,
  type RevisionNote,
  thanksFromSetup,
  type Thanks,
} from './output.js';
export {
  classesFromSetup,
  isJuniorClassName,
  juniorClassesFromSetup,
  scoringFromSetup,
} from './from-setup.js';
export {
  CLASS_NOTE_MAX,
  cardsNotCounted,
  classNotes,
  suggestedNote,
  withClassNotes,
  type ClassNote,
  type ClassNoteEdit,
  type Shortening,
} from './notes.js';
export {
  LINES,
  LINE_BORDER,
  LINE_COLOURS,
  LINE_PLUS,
  classLine,
  isLine,
  lineBackground,
  LINE_MARK_CSS,
  lineMarkHtml,
  lineOnResults,
  lineWords,
  type Line,
} from './lines.js';
export { COUNT_BACK_MARK, countBackRiders, countBacks, type CountBack } from './countback.js';
