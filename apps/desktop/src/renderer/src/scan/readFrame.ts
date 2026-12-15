/**
 * Reading one frame for the scan desk: the work the background reader (`readWorker.ts`) does, and
 * what the two say to each other. The same code runs on the screen's own thread if the background
 * reader can't be used.
 */
import { lookOnMat, type CardReading, type RgbaImage } from '@tscore/vision';
import { cutFull, type Turned } from '../camera/turned';
import { readAsAccepted, type DeskReader, type TypedResult } from './deskCardTypes';

export type MatLook = ReturnType<typeof lookOnMat>;

/** The camera's whole picture as it was when the frame was taken, and how the frame was made. */
export interface HeldPicture {
  readonly picture: ImageBitmap;
  readonly turned: Turned;
}

/** Holds the camera's picture as it is now, when it has more pixels than the frame. */
export async function holdPicture(
  video: HTMLVideoElement | null,
  turned: Turned | undefined,
): Promise<HeldPicture | null> {
  if (!video || !turned) return null;
  try {
    return { picture: await createImageBitmap(video), turned };
  } catch {
    return null; // The camera went away just now: the frame is read without.
  }
}

/** A frame read: its card, or why not, and then what lies on the mat. */
export interface FrameRead {
  readonly result: TypedResult;
  /** What lies on the mat, when no card was read and the desk asked. */
  readonly view: MatLook | null;
}

export function readFrame(
  frame: RgbaImage,
  types: readonly DeskReader[],
  looks: Map<string, number>,
  held: HeldPicture | null,
  wantView: boolean,
): FrameRead {
  const result = readAsAccepted(
    frame,
    types,
    held ? { fullResolution: (box) => cutFull(held.picture, held.turned, box) } : {},
    looks,
  );
  return { result, view: !result.ok && wantView ? lookOnMat(frame) : null };
}

/** To the background reader: the card types to read, sent when they change; then each frame. */
export type ToReader =
  | { readonly kind: 'types'; readonly types: readonly DeskReader[] }
  | {
      readonly kind: 'frame';
      readonly frame: RgbaImage;
      readonly held: HeldPicture | null;
      readonly wantView: boolean;
    };

/**
 * From it: the frame read, with the card type as its place in the list sent, and the held picture
 * handed back; or the error it met.
 */
export type FromReader =
  | {
      readonly kind: 'read';
      readonly result:
        | { readonly ok: true; readonly card: CardReading; readonly type: number }
        | Extract<TypedResult, { ok: false }>;
      readonly view: MatLook | null;
      readonly held: HeldPicture | null;
    }
  | {
      readonly kind: 'failed';
      readonly error: { readonly name: string; readonly message: string; readonly stack: string };
    };
