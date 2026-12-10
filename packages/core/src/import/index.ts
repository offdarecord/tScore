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
  type NewClassPlan,
} from './plan.js';
export { withNewClasses, withUsualClasses, type NewClass } from './new-classes.js';
export { IMPORT_PRESETS, detectPreset, type ImportMapping } from './presets.js';
export {
  CLASS_CATALOGUE,
  UNKNOWN_CLASS_ORDER,
  catalogueClassOf,
  checkCatalogue,
  classDefaults,
  classOrder,
  commonClasses,
  compareClassNames,
  isNearMiss,
  tidyClassName,
  type CatalogueClass,
  type ClassCatalogue,
  type ClassDefaults,
} from './catalogue.js';
