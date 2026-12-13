export {
  planLabels,
  labelKey,
  lapsFor,
  qrPayload,
  textWidth,
  textPadding,
  PLAIN_PAD_MM,
  QR_COLUMN_MM,
  QR_PAD_LEFT_MM,
  QR_PAD_RIGHT_MM,
  QR_SIZE_MM,
  type CardLabel,
  type LabelLayout,
  type LabelLayoutChoice,
  type LabelOptions,
  type LabelPlan,
  type LabelSkip,
  type LabelSlot,
} from './plan.js';
export { fitName, textWidthMm, type FittedText } from './text.js';
export {
  LABEL_TEMPLATES,
  DEFAULT_LABEL_TEMPLATE,
  labelTemplate,
  checkLabelTemplate,
  type LabelTemplate,
} from './templates.js';
export { labelsDocx, alignmentTestDocx, type DocxOptions, type DocxSlot } from './docx.js';
export { qrMatrix, qrPng } from './qr.js';
