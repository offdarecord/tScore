import { cardProfile, type CardProfile } from '@tscore/core';
import { syntheticCard, syntheticLitMat } from '@tscore/vision';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackgroundReader, READER_QUIET_MS, type ReaderWorker } from './backgroundReader';
import { deskReader, type DeskReader } from './deskCardTypes';
import type { FromReader, ToReader } from './readFrame';

// The scan desk's background reader, with a pretend worker. Cards are drawn in code.

const scores = [0, 1, 2, 3, 5, 0, 0, 1, 5, 3, 2, 0, 1, 2, 0, 2];
const card = syntheticCard({ punches: scores.map((s) => [s]) });
const type = deskReader(cardProfile('regional-16') as CardProfile, true, null) as DeskReader;
const types = [type];

/** A pretend worker: what it's sent, as a real one would get it, and what it answers. */
function pretend(answer: (m: ToReader, w: ReaderWorker) => void) {
  const sent: ToReader[] = [];
  const worker: ReaderWorker = {
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    terminate: vi.fn(),
    postMessage: (m: ToReader) => {
      const copy = structuredClone(m);
      sent.push(copy);
      answer(copy, worker);
    },
  };
  return { worker, sent };
}
const say = (w: ReaderWorker, data: FromReader) =>
  void Promise.resolve().then(() => w.onmessage?.({ data } as MessageEvent<FromReader>));

afterEach(() => vi.useRealTimers());

describe('BackgroundReader', () => {
  it('sends the card types once, whole, then each frame, and names the type read', async () => {
    const reading = { rows: [] } as never;
    const { worker, sent } = pretend((m, w) => {
      if (m.kind === 'frame') {
        say(w, {
          kind: 'read',
          result: { ok: true, card: reading, type: 0 },
          view: null,
          held: null,
        });
      }
    });
    const reader = new BackgroundReader(() => worker, vi.fn());
    const r = await reader.read(card, types, null, true);
    await reader.read(card, types, null, true);
    expect(sent.map((m) => m.kind)).toEqual(['types', 'frame', 'frame']);
    expect(sent[0]).toEqual({ kind: 'types', types });
    expect(r?.result).toEqual({ ok: true, reading: { card: reading, type } });
    expect(r?.result.ok && r.result.reading.type).toBe(type);
  });

  it('reads on the screen’s thread from then on when it fails, and logs it once', async () => {
    const start = vi.fn(
      () =>
        pretend(
          (_m, w) =>
            void Promise.resolve().then(() => w.onerror?.({ message: 'no' } as ErrorEvent)),
        ).worker,
    );
    const report = vi.fn();
    const reader = new BackgroundReader(start, report);
    for (let i = 0; i < 2; i++) {
      const r = await reader.read(card, types, null, true);
      expect(r?.result.ok && r.result.reading.card.rows.map((x) => x.value)).toEqual(scores);
    }
    expect(start).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('does the same when it can’t start at all', async () => {
    const report = vi.fn();
    const reader = new BackgroundReader(() => {
      throw new Error('blocked');
    }, report);
    const r = await reader.read(syntheticLitMat(), types, null, true);
    expect(r?.result.ok).toBe(false);
    expect(r?.view).not.toBeNull();
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('gives up on one that goes quiet', async () => {
    vi.useFakeTimers();
    const { worker } = pretend(() => undefined);
    const report = vi.fn();
    const reading = new BackgroundReader(() => worker, report).read(card, types, null, false);
    await vi.advanceTimersByTimeAsync(READER_QUIET_MS);
    expect((await reading)?.result.ok).toBe(true);
    expect(worker.terminate).toHaveBeenCalled();
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('answers nothing, and logs nothing, once the desk has closed', async () => {
    const { worker } = pretend(() => undefined);
    const report = vi.fn();
    const reader = new BackgroundReader(() => worker, report);
    const reading = reader.read(card, types, null, false);
    reader.close();
    expect(await reading).toBeNull();
    expect(await reader.read(card, types, null, false)).toBeNull();
    expect(worker.terminate).toHaveBeenCalled();
    expect(report).not.toHaveBeenCalled();
  });
});
