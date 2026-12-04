/** Pictures for the Teach a card wizard (#107): pictures to show and keep. */
import type { GreyImage, RgbaImage } from '@tscore/vision';

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** A colour picture as a PNG data URL, to show. */
export function rgbaUrl(frame: RgbaImage): string {
  const canvas = canvasOf(frame.width, frame.height);
  canvas
    .getContext('2d')
    ?.putImageData(
      new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height),
      0,
      0,
    );
  return canvas.toDataURL('image/png');
}

/** A colour picture as PNG bytes, to keep (#193). */
export async function rgbaPng(frame: RgbaImage): Promise<Uint8Array> {
  const canvas = canvasOf(frame.width, frame.height);
  canvas
    .getContext('2d')
    ?.putImageData(
      new ImageData(new Uint8ClampedArray(frame.data), frame.width, frame.height),
      0,
      0,
    );
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error("The picture couldn't be made.");
  return new Uint8Array(await blob.arrayBuffer());
}

function greyCanvas(img: GreyImage) {
  const canvas = canvasOf(img.width, img.height);
  const rgba = new Uint8ClampedArray(img.width * img.height * 4);
  for (let i = 0; i < img.data.length; i++) {
    const g = img.data[i] ?? 0;
    rgba[i * 4] = g;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = g;
    rgba[i * 4 + 3] = 255;
  }
  canvas.getContext('2d')?.putImageData(new ImageData(rgba, img.width, img.height), 0, 0);
  return canvas;
}

/** A grey picture as a PNG data URL, to show. */
export function greyUrl(img: GreyImage): string {
  return greyCanvas(img).toDataURL('image/png');
}

/** A grey picture as PNG bytes, to keep with the card type. */
export async function greyPng(img: GreyImage): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((done) => greyCanvas(img).toBlob(done, 'image/png'));
  if (!blob) throw new Error("The blank card's picture couldn't be made.");
  return new Uint8Array(await blob.arrayBuffer());
}
