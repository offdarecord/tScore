import { digitTemplates, type DigitTemplate } from '@tscore/vision';
import { digitPictures } from '../digitPictures';

/** The labels' font (core/labels/docx.ts): the rider's number is printed in it, bold. */
const LABEL_FONT = 'bold 120px Arial';

let drawn: DigitTemplate[] | null = null;

/**
 * The digits 0–9 as the label prints them (#299), drawn from this computer's own Arial when the
 * desk first needs them, to read a label's printed number by. Empty if there's no canvas to draw on.
 */
export function labelDigits(): readonly DigitTemplate[] {
  drawn ??= digitTemplates(digitPictures(LABEL_FONT));
  return drawn;
}
