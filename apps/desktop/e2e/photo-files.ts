import type { Page } from '@playwright/test';
import type { RgbaImage } from '@tscore/vision';

// Opening a drawn card as a photo file, wherever a screen offers Use a photo….

/** A drawn card as PNG bytes, as a phone or scanner would save it. */
async function png(window: Page, frame: RgbaImage): Promise<Buffer> {
  const b64 = await window.evaluate(
    ({ width, height, data }) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const bytes = Uint8ClampedArray.from(atob(data), (c) => c.charCodeAt(0));
      canvas.getContext('2d')?.putImageData(new ImageData(bytes, width, height), 0, 0);
      return canvas.toDataURL('image/png').split(',')[1] ?? '';
    },
    { width: frame.width, height: frame.height, data: Buffer.from(frame.data).toString('base64') },
  );
  return Buffer.from(b64, 'base64');
}

/** Choose Use a photo… and open the file given. */
export async function choosePhoto(window: Page, name: string, frame: RgbaImage) {
  const bytes = await png(window, frame);
  const chooser = window.waitForEvent('filechooser');
  await window.getByRole('button', { name: 'Use a photo…' }).click();
  await (await chooser).setFiles({ name, mimeType: 'image/png', buffer: bytes });
}
