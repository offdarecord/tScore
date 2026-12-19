/**
 * The scan desk's line about the camera's light, for the log: checked and cut down to known
 * settings, numbers and short words, so nothing else from the renderer reaches the log (ADR 0012).
 * Pure, so a test can say what's kept.
 */
import { DESK_LIGHT_SETTINGS, type DeskLightInfo } from '../shared/ipc';

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : null);

/** The line to log, or null if the message isn't one. */
export function deskLightLine(info: unknown): DeskLightInfo | null {
  const i = (info ?? {}) as Record<string, unknown>;
  const why = i['why'];
  if (why !== 'start' && why !== 'every' && why !== 'changed') return null;
  const raw = (i['settings'] ?? {}) as Record<string, unknown>;
  const settings: Record<string, number | string> = {};
  for (const k of DESK_LIGHT_SETTINGS) {
    const v = raw[k];
    if (num(v) !== null) settings[k] = v as number;
    else if (typeof v === 'string' && /^[a-z-]{1,24}$/i.test(v)) settings[k] = v;
  }
  const l = i['level'] as Record<string, unknown> | null | undefined;
  const min = num(l?.['min']);
  const mean = num(l?.['mean']);
  const max = num(l?.['max']);
  const p = i['pace'] as Record<string, unknown> | null | undefined;
  const span = (x: unknown) => {
    const o = x as Record<string, unknown> | null | undefined;
    const mean = num(o?.['mean']);
    const max = num(o?.['max']);
    return mean !== null && max !== null ? { mean, max } : null;
  };
  const rest = p?.['rest'] as Record<string, unknown> | null | undefined;
  const pace = p
    ? {
        frames: num(p['frames']) ?? 0,
        loopMs: span(p['loopMs']),
        screenMs: span(p['screenMs']),
        slowFrames: num(p['slowFrames']) ?? 0,
        cards: num(p['cards']) ?? 0,
        saveMs: span(p['saveMs']),
        ...(rest && {
          rest: {
            restedMs: num(rest['restedMs']) ?? 0,
            woke: num(rest['woke']) ?? 0,
            missed: num(rest['missed']) ?? 0,
            stopped: rest['stopped'] === true,
          },
        }),
      }
    : null;
  return {
    camera: typeof i['camera'] === 'string' ? i['camera'].slice(0, 120) : '',
    why,
    adjusting: i['adjusting'] === true,
    settings,
    frames: num(i['frames']) ?? 0,
    level: min !== null && mean !== null && max !== null ? { min, mean, max } : null,
    flickers: num(i['flickers']) ?? 0,
    biggestStep: num(i['biggestStep']) ?? 0,
    seconds: num(i['seconds']) ?? 0,
    ...(pace && { pace }),
  };
}
