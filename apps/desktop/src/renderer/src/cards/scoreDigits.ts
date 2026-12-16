import { scoreTemplates, type DigitTemplate } from '@tscore/vision';
import { digitPictures } from '../digitPictures';

/**
 * Fonts a card's scores are read by (#445): common ones, plain and bold, on both Windows and
 * Mac. Between them they read most other fonts too. One that isn't on this computer is drawn in
 * its usual font, which does no harm.
 */
const FONTS = [
  'Arial',
  'bold Arial',
  'Arial Narrow',
  'Times New Roman',
  'bold Times New Roman',
  'Verdana',
  'Georgia',
  'Trebuchet MS',
  'Tahoma',
  'bold Courier New',
].map((f) => {
  const bold = f.startsWith('bold ');
  return `${bold ? 'bold ' : ''}80px "${bold ? f.slice(5) : f}"`;
});

let drawn: DigitTemplate[] | null = null;

/** The digits printed scores are matched with, drawn when a card type is first set up. */
export function scoreDigits(): readonly DigitTemplate[] {
  drawn ??= scoreTemplates(FONTS.map(digitPictures).filter((g) => g.length > 0));
  return drawn;
}
