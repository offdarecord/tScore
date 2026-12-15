/**
 * The scan desk's background reader: reads each frame off the screen's thread, so typing, buttons
 * and the camera's picture never wait for a card that's slow to read. It keeps nothing and
 * reaches nothing: a frame comes in, its reading goes back.
 */
import type { DeskReader } from './deskCardTypes';
import { readFrame, type FromReader, type ToReader } from './readFrame';

let types: readonly DeskReader[] = [];
let looks = new Map<string, number>();

const answer = (message: FromReader, hand: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(message, hand);

self.onmessage = ({ data }: MessageEvent<ToReader>) => {
  if (data.kind === 'types') {
    types = data.types;
    looks = new Map();
    return;
  }
  try {
    const { result, view } = readFrame(data.frame, types, looks, data.held, data.wantView);
    answer(
      {
        kind: 'read',
        result: result.ok
          ? { ok: true, card: result.reading.card, type: types.indexOf(result.reading.type) }
          : result,
        view,
        held: data.held,
      },
      data.held ? [data.held.picture] : [],
    );
  } catch (e) {
    const { name, message, stack } = e instanceof Error ? e : new Error(String(e));
    answer({ kind: 'failed', error: { name, message, stack: stack ?? '' } });
  }
};
