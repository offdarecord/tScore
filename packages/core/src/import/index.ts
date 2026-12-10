export {
  readEntryList,
  ImportError,
  type FileDiagnostics,
  type EntryList,
  type SourceRow,
  type SourceTable,
} from './extract.js';
export {
  machineOf,
  planImport,
  tidyClass,
  tidyName,
  type ClassMatch,
  type Duplicate,
  type ImportChoices,
  type ImportPlan,
  type MatchedBy,
} from './plan.js';
export { IMPORT_PRESETS, detectPreset, type ImportMapping } from './presets.js';
export {
  CLASS_CATALOGUE,
  UNKNOWN_CLASS_ORDER,
  checkCatalogue,
  classDefaults,
  classOrder,
  commonClasses,
  compareClassNames,
  tidyClassName,
  type CatalogueClass,
  type ClassCatalogue,
  type ClassDefaults,
} from './catalogue.js';
