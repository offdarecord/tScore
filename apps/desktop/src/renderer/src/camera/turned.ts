/**
 * Drawing the camera's picture turned the way the desk turns it. No screen needed, so the desk's
 * background reader cuts the full-size picture exactly as the screen does.
 */
import type { FrameBox, RgbaImage } from '@tscore/vision';
import type { Rotation, Size } from './cameraLogic';

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Set the canvas up so drawing the camera's picture at (0, 0, width, height) turns it. */
export function turnContext(ctx: Context, size: Size, rotation: Rotation) {
  if (rotation === 90) {
    ctx.translate(size.height, 0);
    ctx.rotate(Math.PI / 2);
  } else if (rotation === 180) {
    ctx.translate(size.width, size.height);
    ctx.rotate(Math.PI);
  } else if (rotation === 270) {
    ctx.translate(0, size.width);
    ctx.rotate(-Math.PI / 2);
  }
}

export function frameOf(ctx: Context, canvas: Size): RgbaImage {
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { width: d.width, height: d.height, data: d.data };
}

/** How the reading frame was made from the camera's picture: its size, its turn, its shrinking. */
export interface Turned {
  readonly native: Size;
  readonly rotation: Rotation;
  readonly scale: number;
}

/** Part of the whole turned picture (#206), at its full size: `box` in the reading frame. */
export function cutFull(
  source: CanvasImageSource,
  { native, rotation, scale }: Turned,
  box: FrameBox,
): RgbaImage | null {
  const width = Math.round(box.width / scale);
  const height = Math.round(box.height / scale);
  if (!(width > 0) || !(height > 0)) return null;
  const part = new OffscreenCanvas(width, height);
  const c = part.getContext('2d', { willReadFrequently: true });
  if (!c) return null;
  c.translate(-box.x / scale, -box.y / scale);
  turnContext(c, native, rotation);
  c.drawImage(source, 0, 0, native.width, native.height);
  c.setTransform(1, 0, 0, 1, 0, 0);
  return frameOf(c, part);
}
