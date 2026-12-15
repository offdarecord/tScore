/**
 * The screen's side of the background reader (`readWorker.ts`): sends it one frame at a time and
 * waits for the reading. If it can't start, fails or goes quiet, that is logged once and the desk
 * reads on its own thread from then on, as it did before: slower to the touch, never stopped.
 */
import type { RgbaImage } from '@tscore/vision';
import { reportScreenError } from '../screenErrors';
import type { DeskReader } from './deskCardTypes';
import {
  readFrame,
  type FrameRead,
  type FromReader,
  type HeldPicture,
  type ToReader,
} from './readFrame';

/** No answer in this long: the background reader is taken to be stuck. */
export const READER_QUIET_MS = 15_000;

/** The parts of a Worker used here, so tests can stand in for one. */
export type ReaderWorker = Pick<Worker, 'postMessage' | 'terminate'> & {
  onmessage: ((e: MessageEvent<FromReader>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  onmessageerror: ((e: MessageEvent) => void) | null;
};

const startWorker = (): ReaderWorker =>
  new Worker(new URL('./readWorker.ts', import.meta.url), { type: 'module' });

/** A reading, with the held picture back from the reader (null if it was lost with it). */
export interface BackgroundRead extends FrameRead {
  readonly held: HeldPicture | null;
}

export class BackgroundReader {
  readonly #start: () => ReaderWorker;
  readonly #report: (e: unknown) => void;
  #worker: ReaderWorker | null = null;
  #failed = false;
  #closed = false;
  /** The card types the background reader has. */
  #sent: readonly DeskReader[] | null = null;
  #looks = new Map<string, number>();
  /** Gives up the frame being waited for. */
  #giveUp: ((e: Error) => void) | null = null;

  constructor(
    start: () => ReaderWorker = startWorker,
    report: (e: unknown) => void = (e) => reportScreenError('error', e),
  ) {
    this.#start = start;
    this.#report = report;
  }

  /** Reads a frame, one at a time. Null once closed. */
  async read(
    frame: RgbaImage,
    types: readonly DeskReader[],
    held: HeldPicture | null,
    wantView: boolean,
  ): Promise<BackgroundRead | null> {
    if (this.#closed) return null;
    if (!this.#failed) {
      try {
        return await this.#ask(frame, types, held, wantView);
      } catch (e) {
        if (this.#isClosed()) return null;
        this.#failed = true;
        this.#stop();
        this.#report(e);
        // The held picture may have gone with it: this frame is read without.
        return { ...readFrame(frame, types, this.#looks, null, wantView), held: null };
      }
    }
    return { ...readFrame(frame, types, this.#looks, held, wantView), held };
  }

  close(): void {
    this.#closed = true;
    this.#giveUp?.(new Error('closed'));
    this.#stop();
  }

  // Read afresh after waiting: the desk may have closed meanwhile.
  #isClosed(): boolean {
    return this.#closed;
  }

  #stop() {
    this.#worker?.terminate();
    this.#worker = null;
  }

  #ask(
    frame: RgbaImage,
    types: readonly DeskReader[],
    held: HeldPicture | null,
    wantView: boolean,
  ): Promise<BackgroundRead> {
    const worker = (this.#worker ??= this.#start());
    return new Promise<BackgroundRead>((resolve, reject) => {
      const quiet = setTimeout(
        () => done(() => reject(new Error('The background card reader stopped answering'))),
        READER_QUIET_MS,
      );
      const done = (then: () => void) => {
        clearTimeout(quiet);
        this.#giveUp = null;
        then();
      };
      this.#giveUp = (e) => done(() => reject(e));
      worker.onerror = (e) =>
        done(() => reject(new Error(`The background card reader failed: ${e.message}`)));
      worker.onmessageerror = () =>
        done(() => reject(new Error('The background card reader sent an unreadable answer')));
      worker.onmessage = ({ data }) =>
        done(() => {
          if (data.kind === 'failed') {
            reject(Object.assign(new Error(data.error.message), data.error));
            return;
          }
          const { result: r, view, held } = data;
          if (!r.ok) {
            resolve({ result: r, view, held });
            return;
          }
          const type = types[r.type];
          if (!type) reject(new Error('The background card reader named no card type'));
          else resolve({ result: { ok: true, reading: { card: r.card, type } }, view, held });
        });
      const send = (message: ToReader, hand: Transferable[] = []) =>
        worker.postMessage(message, hand);
      if (this.#sent !== types) {
        send({ kind: 'types', types });
        this.#sent = types;
      }
      send({ kind: 'frame', frame, held, wantView }, held ? [held.picture] : []);
    });
  }
}
