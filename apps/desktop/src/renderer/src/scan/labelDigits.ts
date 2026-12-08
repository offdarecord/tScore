import { digitTemplates, type DigitTemplate } from '@tscore/vision';

/** The labels' font (core/labels/docx.ts): the rider's number is printed in it, bold. */
const LABEL_FONT = 'bold 120px Arial';

let drawn: DigitTemplate[] | null = null;

/**
 * The digits 0–9 as the label prints them (#299), drawn from this computer's own Arial when the
 * desk first needs them, to read a label's printed number by. Nothing drawn from a font is kept
 * in tScore. Empty if there's no canvas to draw on.
 */
export function labelDigits(): readonly DigitTemplate[] {
  if (drawn) return drawn;
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const pictures = Array.from({ length: 10 }, (_, digit) => {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000';
    ctx.font = LABEL_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(digit), canvas.width / 2, canvas.height / 2);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return { width: img.width, height: img.height, data: img.data };
  });
  drawn = digitTemplates(pictures);
  return drawn;
}
